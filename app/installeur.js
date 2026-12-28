// « Tout installer » (processus principal) : Ollama puis un modèle adapté au PC, sans rien demander d'autre. Windows seulement.
// Même méthode que le script officiel d'Ollama (scripts/install.ps1) : l'installeur vient d'ollama.com, sa signature est vérifiée, puis il tourne sans fenêtre et sans droits d'administrateur.
const { app, powerSaveBlocker } = require('electron'), { spawn } = require('child_process'), { Readable } = require('stream'), { pipeline } = require('stream/promises'), fs = require('fs'), os = require('os'), path = require('path');
const T = !app.isPackaged && process.env.TWIKS_INSTALL_TEST, WIN = process.platform === 'win32', CAN = WIN || !!T, URL0 = T ? T + '/OllamaSetup.exe' : 'https://ollama.com/download/OllamaSetup.exe', SETUP = 1.4e9;
const HOME = require('./modele.js'), MODELS = { ...(HOME.nom && { [HOME.court]: HOME.octets }), 'qwen3.5:9b': 6.6e9, 'qwen3.5:4b': 3.4e9, 'qwen3.5:2b': 2.7e9 }, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), go = (n) => (n / 1e9).toLocaleString('fr-FR', { maximumFractionDigits: 1 });
class Oops extends Error {} // un message déjà écrit pour la personne

// Lance un programme de Windows et rend ce qu'il écrit. Un chemin passe par l'environnement, jamais dans la commande.
function out(exe, args, more = {}, ms = 60000) {
  return new Promise((ok, ko) => {
    const env = { ...process.env, ...more }; for (const k of Object.keys(env)) if (/^psmodulepath$/i.test(k)) delete env[k];
    const c = spawn(exe, args, { windowsHide: true, env, stdio: ['ignore', 'pipe', 'ignore'] }); let t = ''; const end = setTimeout(() => { c.kill(); ko(new Error('trop long')); }, ms);
    c.stdout.on('data', (d) => { t += d; }); c.on('error', (e) => { clearTimeout(end); ko(e); }); c.on('close', () => { clearTimeout(end); ok(t.trim()); });
  });
}
const ask = async (p) => (await fetch(T + p)).text(), ps = (cmd, env) => out('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', cmd], env);
// Mémoire de la carte graphique en Go, 0 si on ne sait pas
async function vram() {
  if (T) return +(await ask('/gpu')); const best = (t) => Math.max(0, ...String(t).split(/\s+/).map(Number).filter(Number.isFinite));
  try { const m = best(await out('nvidia-smi', ['--query-gpu=memory.total', '--format=csv,noheader,nounits'], {}, 8000)); if (m) return m / 1024; } catch { /* pas de carte NVIDIA */ }
  try { return best(await ps("Get-ItemProperty 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Class\\{4d36e968-e325-11ce-bfc1-08002be10318}\\0*' -ErrorAction SilentlyContinue | ForEach-Object { $_.'HardwareInformation.qwMemorySize' }")) / 2 ** 30; } catch { return 0; }
}
// Oryon 1.5 dès qu'il tourne correctement : en entier sur la carte, ou aux trois quarts avec assez de mémoire vive
const fit = (gpu, ram, own = !!HOME.nom) => (own && (gpu >= 7.5 || (gpu >= 5.5 && ram >= 15)) ? HOME.court : gpu >= 7.5 ? 'qwen3.5:9b' : gpu >= 3.5 || ram >= 15 ? 'qwen3.5:4b' : 'qwen3.5:2b');
const signed = (t) => /^Valid\|/.test(t) && /(?:^|, )O=Ollama Inc\.(?:,|$)/.test(t.slice(6));
const room = (d) => { for (let p = d; ; p = path.dirname(p)) { try { const s = fs.statfsSync(p); return s.bavail * s.bsize; } catch { if (p === path.dirname(p)) return Infinity; } } };

module.exports = ({ read, write, send, up, start, pull, stopPull, exe, done }) => {
  const NOTE = 'installation.json', dir = path.join(app.getPath('userData'), 'telechargement'), file = path.join(dir, 'OllamaSetup.exe'), part = file + '.part', about = file + '.json';
  let info = { state: 'idle' }, ctrl = null, planned = null, awake = 0, speed = [];
  const tell = (x) => { info = x.state === 'on' ? { ...info, ...x } : x; send(info); return info; };
  const got = { setup: 0, model: 0 }, size = { setup: 0, model: 0 };
  function progress(text) {
    const n = got.setup + got.model, all = size.setup + size.model, now = Date.now(); if (speed.length && n < speed.at(-1)[1]) speed = []; speed.push([now, n]); while (speed.length > 2 && now - speed[0][0] > 25000) speed.shift();
    const [t0, n0] = speed[0], rate = now - t0 > 4000 ? (n - n0) / (now - t0) * 1000 : 0; tell({ state: 'on', text, percent: Math.min(99, Math.floor(n / all * 100)), left: rate > 1e4 ? Math.round((all - n) / rate) : null, pause: true, error: '' });
  }
  const has = async () => (await up()) || fs.existsSync(exe());
  async function plan() {
    if (!CAN) return { can: false }; const gpu = await vram().catch(() => 0), ram = os.totalmem() / 2 ** 30, ollama = await has(), model = fit(gpu, T ? 32 : ram), load = MODELS[model] + (ollama ? 0 : SETUP);
    return (planned = { can: true, model, ollama, gpu: Math.round(gpu), slow: gpu < 3.5, load });
  }
  // Reprend là où ça s'est arrêté, sauf si Ollama a sorti une autre version entre-temps
  async function fetchSetup(signal) {
    fs.mkdirSync(dir, { recursive: true }); let fails = 0;
    for (;;) {
      let have = 0, was = null; try { was = JSON.parse(fs.readFileSync(about, 'utf8')); have = fs.statSync(part).size; } catch { have = 0; } const before = have;
      try {
        let r = await fetch(URL0, { signal, headers: have ? { Range: `bytes=${have}-` } : {} }); const id = new URL(r.url).pathname, whole = +(r.headers.get('content-range') || '').split('/')[1] || 0;
        if (have && (r.status !== 206 || id !== was.id || whole !== was.total)) { await r.body?.cancel(); r = await fetch(URL0, { signal }); have = 0; }
        if (!r.ok) throw new Error(`ollama.com a répondu ${r.status}`);
        const total = have ? was.total : +r.headers.get('content-length') || 0; if (!have) fs.writeFileSync(about, JSON.stringify({ id: new URL(r.url).pathname, total }));
        if (total) size.setup = total; const src = Readable.fromWeb(r.body); let beat = 0; src.on('data', (d) => { have += d.length; got.setup = have; if (Date.now() - beat > 500) { beat = Date.now(); progress('Je télécharge le moteur'); } });
        await pipeline(src, fs.createWriteStream(part, { flags: have ? 'a' : 'w' }), { signal }); if (total && have < total) throw new Error('coupé'); return;
      } catch (e) {
        if (signal.aborted) throw e; if (e.code === 'ENOSPC') throw new Oops('Il n’y a plus de place sur ton disque.'); if (['EACCES', 'EPERM'].includes(e.code)) throw new Oops('Windows m’empêche d’écrire le fichier. Regarde si ton antivirus le bloque.');
        fails = have > before ? 1 : fails + 1; if (fails >= 6) throw new Oops('Le téléchargement n’avance plus. Vérifie ta connexion Internet.'); await sleep(T ? 50 : 2000 * fails);
      }
    }
  }
  async function setup(signal) {
    for (let n = 0; ; n++) { // un fichier abîmé est retéléchargé une fois
      await fetchSetup(signal); tell({ state: 'on', text: 'Je vérifie que le fichier vient bien d’Ollama', left: null, pause: false }); fs.rmSync(file, { force: true }); fs.renameSync(part, file); fs.rmSync(about, { force: true });
      const s = T ? await ask('/verify') : await ps("$s = Get-AuthenticodeSignature -LiteralPath $env:ORYON_FICHIER; $s.Status.ToString() + '|' + $s.SignerCertificate.Subject", { ORYON_FICHIER: file }); if (signed(s)) break;
      fs.rmSync(file, { force: true }); got.setup = 0; console.error('signature', s.slice(0, 200)); if (n) throw new Oops('La signature du fichier d’Ollama n’est pas bonne. Je l’ai supprimé et je n’ai rien installé.');
    }
    tell({ state: 'on', text: 'J’installe le moteur, ça prend une ou deux minutes', left: null, pause: false });
    try { const d = path.join(process.env.LOCALAPPDATA || dir, 'Ollama'); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, 'upgraded'), ''); } catch { /* sa fenêtre s'ouvrira, sans gravité */ } // comme le script officiel : l'appli Ollama démarre cachée
    const code = T ? +(await ask('/setup')) : await new Promise((ok, ko) => { const c = spawn(file, ['/VERYSILENT', '/NORESTART', '/SUPPRESSMSGBOXES'], { windowsHide: true, stdio: 'ignore' }), end = setTimeout(() => ko(new Oops('L’installation du moteur est trop longue. Redémarre ton PC, puis réessaie.')), 20 * 60e3); c.on('error', (e) => { clearTimeout(end); ko(new Oops(`Windows refuse de lancer l’installation (${e.code || e.message}).`)); }); c.on('exit', (x) => { clearTimeout(end); ok(x); }); });
    if (code !== 0) throw new Oops(`L’installation du moteur a échoué (code ${code}). Redémarre ton PC, puis réessaie.`);
    fs.rmSync(dir, { recursive: true, force: true }); got.setup = size.setup;
  }
  async function engine() { // Ollama se lance souvent tout seul après son installation : on lui laisse le temps avant de le démarrer
    tell({ state: 'on', text: 'Je démarre le moteur', left: null, pause: false }); for (let i = 0; i < (T ? 5 : 40) && !(await up()); i++) await sleep(500); await start(); if (!(await up())) throw new Oops('Ollama est installé, mais il ne démarre pas. Redémarre ton PC : je reprendrai tout seul.');
  }
  async function run(model) {
    if (ctrl) return info; model = Object.hasOwn(MODELS, model) ? model : (planned || await plan()).model; if (!CAN || !model || ctrl) return info;
    const mine = ctrl = new AbortController(); write(NOTE, { on: true, model }); speed = []; Object.assign(got, { setup: 0, model: 0 }); awake = powerSaveBlocker.start('prevent-app-suspension'); // le PC ne se met pas en veille au milieu
    try {
      tell({ state: 'on', model, text: 'Je prépare l’installation', percent: 0, left: null, pause: false, error: '' }); const there = await has(); size.setup = there ? 0 : SETUP; size.model = MODELS[model];
      const home = os.homedir(), store = process.env.OLLAMA_MODELS || home, need = there ? 0 : 5.5e9, free = room(home), away = path.parse(store).root !== path.parse(home).root;
      if (free < need + (away ? 0 : size.model) + 1e9) throw new Oops(`Il faut ${go(need + (away ? 0 : size.model) + 1e9)} Go libres sur ton disque, il en reste ${go(free)}.`); if (away && room(store) < size.model + 1e9) throw new Oops(`Il faut ${go(size.model + 1e9)} Go libres sur le disque ${path.parse(store).root}.`);
      if (!there) await setup(mine.signal); await engine(); // même déjà lancé : l'appli doit savoir qu'il est là
      for (let n = 0, newer = false; ;) {
        if (mine.signal.aborted) throw new Error('pause'); progress('Je télécharge mon cerveau'); const before = got.model;
        const r = await pull(model, (p) => { got.model = Math.min(size.model, Math.max(p.done || 0, 0)); if (p.total > size.model) size.model = p.total; progress('Je télécharge mon cerveau'); }); if (r.ok) break; if (r.stopped || mine.signal.aborted) throw new Error('pause');
        if (/newer version|erreur 412/.test(r.error) && !newer) { newer = true; size.setup = SETUP; await setup(mine.signal); await engine(); continue; } // un Ollama trop ancien : on le met à jour
        if (model === HOME.court && /introuvable|erreur 40[13]/.test(r.error)) { console.error('modèle maison', r.error); model = 'qwen3.5:9b'; size.model = MODELS[model]; got.model = 0; speed = []; write(NOTE, { on: true, model }); info = { ...info, model }; continue; } // retiré ou pas encore en ligne : son modèle de base prend la place
        n = got.model > before ? 1 : n + 1; console.error('modèle', r.error); if (/déjà en cours/.test(r.error)) throw new Oops(r.error); if (/espace|space/i.test(r.error)) throw new Oops('Il n’y a plus de place sur ton disque.'); if (n >= 6) throw new Oops('Le téléchargement n’avance plus. Vérifie ta connexion Internet.'); await sleep(T ? 50 : 3000 * n);
      }
      write(NOTE, { on: false, model }); done?.(model); return tell({ state: 'done', model, percent: 100 });
    } catch (e) {
      if (mine.signal.aborted) return tell({ state: 'paused', model, percent: info.percent, text: 'En pause' }); console.error('installation', e.message); return tell({ state: 'error', model, percent: info.percent, text: e instanceof Oops ? e.message : 'Ça n’a pas marché. Réessaie dans un instant.' });
    } finally { ctrl = null; if (powerSaveBlocker.isStarted(awake)) powerSaveBlocker.stop(awake); }
  }
  function pause() { if (!ctrl || !info.pause) return info; const n = read(NOTE, {}); write(NOTE, { ...n, on: false }); ctrl.abort(); stopPull(); return info; }
  // Appli fermée en plein milieu : ça reprend au démarrage suivant
  function resume() { const n = read(NOTE, null); if (CAN && n?.on && !ctrl) run(n.model); }
  return { handle: (action, v) => ({ plan, go: () => { run(v ? String(v) : ''); return info; }, pause, state: () => info, forget: () => tell({ state: 'idle' }) }[action]?.() ?? null), resume, get on() { return !!ctrl; } };
};
Object.assign(module.exports, { fit, signed, vram });
