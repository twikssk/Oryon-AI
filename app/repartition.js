// Répartir un modèle entre la carte graphique et la mémoire vive, selon le PC (processus principal).
// Ollama fait déjà le partage quand on ne lui impose rien : il remplit la carte, puis met le reste en mémoire vive. Ici on l'aide sur ce qu'il ne fait pas :
// la mémoire de travail (num_ctx), qu'il garde telle qu'on la demande même si elle chasse une partie du modèle hors de la carte ; et le mode « Partagé », où l'on garde exprès de la place.
const os = require('os'), OLLAMA = 'http://127.0.0.1:11434', MAC = process.platform === 'darwin', G = 1e9, LOW = 24576;
const STEPS = (base) => (base > LOW ? [base, 32768, LOW].filter((v, i, l) => v <= base && l.indexOf(v) === i) : [base]);

// Ce qu'on a mesuré après un chargement → la taille de mémoire de travail à prendre la prochaine fois
// m : { base, ctx, size, vram, weights } ; gpu : la mémoire de la carte, en octets (0 si inconnue) ; tried : on a déjà réduit une fois
function decide(m, gpu, tried) {
  const spill = Math.max(0, m.size - m.vram), full = spill < m.size * 0.03; if (full) return { ctx: m.ctx, state: 'carte' };
  if (!m.vram) return { ctx: m.base, state: 'vive', wait: true }; // rien sur la carte : un jeu, un pilote… on n'en tire aucune leçon
  if (gpu && m.vram < Math.min(gpu, m.size) * 0.6) return { ctx: m.ctx, state: 'partage', wait: true }; // la carte était prise par autre chose
  if (tried) return { ctx: m.base, state: 'partage' }; // la réduction n'a pas suffi : autant garder toute la mémoire de travail
  const per = Math.max(0, m.size - m.weights - 0.4 * G) / m.ctx, to = STEPS(m.base).find((s) => s < m.ctx && (m.ctx - s) * per >= spill + 0.15 * G);
  return to ? { ctx: to, state: 'partage', cut: true } : { ctx: m.ctx, state: 'partage' };
}
// Où ira un modèle, avant même de l'avoir téléchargé. size : la taille du fichier. moe : un modèle à « experts », qui supporte bien d'être partagé
function place(size, pc, moe) {
  const need = size * 1.05 + Math.min(3 * G, 0.9 * G + size * 0.08); if (pc.mac) return need <= pc.ram * 0.7 ? { state: 'carte', text: 'Tient dans la mémoire de ton Mac' } : { state: 'trop', text: 'Trop gros pour ton Mac' };
  const gpu = Math.max(0, pc.gpu - 0.9 * G), spare = Math.max(0, pc.ram - Math.max(3.5 * G, Math.min(7 * G, pc.ram * 0.35))); if (gpu >= need) return { state: 'carte', text: 'Tient dans ta carte : rapide' };
  if (need > gpu + spare) return { state: 'trop', text: 'Trop gros pour ton PC' }; const p = Math.round(gpu / need * 100);
  if (p < 15) return { state: 'vive', text: 'Surtout en mémoire vive : lent' }; return { state: 'partage', part: p, text: `${p} % sur ta carte, ${100 - p} % en mémoire vive${moe ? '' : p < 40 ? ' : très lent' : p < 85 ? ' : lent' : ' : un peu plus lent'}` };
}

module.exports = ({ read, write, vram, base, cpu, mode, busy }) => {
  const FILE = 'repartition.json'; let pc = null, asking = null, layers = new Map(), version = null, live = null;
  const load = () => { const s = read(FILE, {}); return s && typeof s === 'object' && s.models ? s : { models: {} }; }, save = (s) => write(FILE, s); live = load();
  const machine = () => (pc ? Promise.resolve(pc) : (asking ||= (async () => {
    let gpu = 0; if (!MAC) try { gpu = await vram() * 2 ** 30; } catch { gpu = 0; } pc = { gpu, ram: os.totalmem(), mac: MAC };
    if (live.gpu != null && gpu && Math.abs(live.gpu - gpu) > 0.5 * G) live = { models: {} }; if (gpu && live.gpu !== gpu) { live.gpu = gpu; save(live); } return pc; // une autre carte : tout est à revoir
  })().finally(() => { asking = null; })));
  const json = async (p, body) => { const r = await fetch(OLLAMA + p, { signal: AbortSignal.timeout(4000), ...(body && { method: 'POST', body: JSON.stringify(body) }) }); if (!r.ok) throw new Error(`${p} ${r.status}`); return r.json(); };
  const key = (n) => (String(n).includes(':') ? String(n) : `${n}:latest`);
  // Mode « Partagé » : le nombre de couches à mettre sur la carte pour n'en prendre que la moitié
  async function prepare(model) {
    if (mode() !== 'partage' || MAC || layers.has(model)) return; try { const [i, t, m] = await Promise.all([json('/api/show', { model }), json('/api/tags'), machine()]), n = Object.entries(i.model_info || {}).find(([k]) => /\.block_count$/.test(k))?.[1], w = t.models?.find((x) => x.name === key(model))?.size; layers.set(model, n && w && m.gpu ? Math.max(1, Math.min(n + 1, Math.floor((n + 1) * Math.max(0.5 * G, m.gpu * 0.5 - 1 * G) / w))) : null); } catch (e) { console.error('partage', e.message); layers.set(model, null); }
  }
  // Après une réponse : comment le modèle s'est-il vraiment réparti ?
  async function learn(model) {
    if (MAC || cpu() || mode() === 'partage' || mode() === 'processeur') return null; const name = key(model);
    try {
      const m = await machine(), [p, t] = await Promise.all([json('/api/ps'), json('/api/tags')]), l = (p.models || []).find((x) => x.name === name), w = t.models?.find((x) => x.name === name); if (!l || !w || !l.size) return null; if ((p.models || []).length > 1 || busy()) return null; // deux modèles se partagent la carte : la mesure ne vaut rien
      const old = live.models[name], b = base(model), ctx = l.context_length || old?.ctx || b; if (old?.sure && old.weights === w.size && old.base === b) return old; const same = old && old.weights === w.size && old.base === b, d = decide({ base: b, ctx, size: l.size, vram: l.size_vram || 0, weights: w.size }, m.gpu, same && old.cut); if (d.wait) return null;
      const o = { weights: w.size, base: b, ctx: d.ctx, size: l.size, vram: l.size_vram || 0, state: d.state, ...(d.cut ? { cut: true } : { sure: true, ...(d.ctx < b && { less: true }) }) }; live.models[name] = o; save(live); return o;
    } catch (e) { console.error('répartition', e.message); return null; }
  }
  return {
    machine, learn, prepare,
    ctx: (model) => { const b = base(model), o = live.models[key(model)]; return o && o.base === b && o.ctx ? o.ctx : b; },
    opts: (model) => { const n = mode() === 'partage' && !MAC ? layers.get(model) : null; return n ? { num_gpu: n } : {}; },
    async places(list) { const m = await machine(); return { pc: { gpu: Math.round(m.gpu / 2 ** 30), ram: Math.round(m.ram / 2 ** 30), mac: m.mac }, at: Object.fromEntries((Array.isArray(list) ? list : []).slice(0, 100).map((x) => [String(x.name), place(+x.size || 0, m, !!x.moe)])) }; },
    async old() { try { version ??= (await json('/api/version')).version || ''; } catch { return false; } const v = /^(\d+)\.(\d+)/.exec(version); return !!v && +v[1] === 0 && +v[2] < 30; },
    of: (name) => live.models[key(name)] || null,
    reset() { live = { gpu: live.gpu, models: {} }; layers = new Map(); version = null; save(live); },
  };
};
Object.assign(module.exports, { decide, place });
