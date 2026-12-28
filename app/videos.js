// Création de vidéos sur la machine (processus principal) : le même moteur que les images (stable-diffusion.cpp), avec deux modèles.
// « rapide » : FastWan 2.2 TI2V 5B (Apache 2.0), sans son, en 3 étapes ; les longues vidéos s'enchaînent, chaque morceau partant de la dernière image du précédent.
// « son » : LTX-2.3 distillé (licence communautaire LTX-2), qui crée l'image et le son ensemble, jusqu'à 20 secondes d'un coup.
// Rien ne part en ligne : seul le premier téléchargement a besoin d'Internet. La fenêtre (films.js) assemble ensuite le MP4.
const { app, dialog, shell, nativeImage } = require('electron'), fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto'), { spawn, spawnSync } = require('child_process');
const images = require('./images.js'), avi = require('./avi.js'), kit = images.kit, WIN = process.platform === 'win32', MAC = process.platform === 'darwin';
const HF = process.env.TWIKS_HF_URL || 'https://huggingface.co/', dir = process.env.TWIKS_VIDEOS_DIR || path.join(app.getPath('userData'), 'videos'), at = (...p) => path.join(dir, ...p), model = (n) => at('modeles', n), L = 'unsloth/LTX-2.3-GGUF';
const KITS = {
  // Le modèle officiel pèse 10 Go : il est allégé une fois sur la machine (5,4 Go), puis l'original est effacé
  rapide: { ram: MAC ? 23 : 15, tell: MAC ? 24 : 16, light: { from: 'raw', name: 'fastwan-ti2v-5b-q8_0.gguf', gb: 5.4 }, files: { vae: ['Comfy-Org/Wan_2.2_ComfyUI_Repackaged', 'split_files/vae/wan2.2_vae.safetensors', 1.41], text: ['city96/umt5-xxl-encoder-gguf', 'umt5-xxl-encoder-Q5_K_M.gguf', 4.15], raw: ['FastVideo/FastWan2.2-TI2V-5B-FullAttn-Diffusers', 'transformer/diffusion_pytorch_model.safetensors', 10, 'fastwan-original.safetensors'] } },
  son: { ram: 30, tell: 32, files: { audio: [L, 'vae/ltx-2.3-22b-distilled_audio_vae.safetensors', 0.37], vae: [L, 'vae/ltx-2.3-22b-distilled_video_vae.safetensors', 1.45], links: [L, 'text_encoders/ltx-2.3-22b-distilled_embeddings_connectors.safetensors', 2.31], text: ['unsloth/gemma-3-12b-it-qat-GGUF', 'gemma-3-12b-it-qat-UD-Q4_K_XL.gguf', 7.43], dit: [L, 'distilled-1.1/ltx-2.3-22b-distilled-1.1-Q4_K_M.gguf', 14.2] } },
};
const SIZES = { paysage: [832, 480], portrait: [480, 832], carre: [640, 640] }, SILENT = { 3: [49], 5: [81], 10: [81, 81], 20: [81, 81, 81, 81] }, LOUD = { 5: 121, 10: 241, 20: 481 };
const file = (k, f) => model(KITS[k].files[f][3] || path.basename(KITS[k].files[f][1])), has = (p) => fs.existsSync(p), light = (k) => KITS[k].light && model(KITS[k].light.name), missing = (k) => Object.keys(KITS[k].files).filter((f) => !has(file(k, f)) && !(KITS[k].light?.from === f && has(light(k)))), need = (k) => missing(k).reduce((n, f) => n + KITS[k].files[f][2], 0);
let notify = () => {}, prepare = async () => {}, load = null, job = null, failed = { k: '', text: '' }; const raw = new Map(); // vidéos créées, pas encore assemblées
const ready = (k) => has(kit.bin()) && !missing(k).length && (!light(k) || has(light(k)));
const why = (k) => { if (!kit.supported()) return 'La création de vidéos n’est pas disponible sur cette machine.'; const ram = os.totalmem() / 1e9; return !process.env.TWIKS_SD_BIN && ram < KITS[k].ram ? `Il faut ${KITS[k].tell} Go de mémoire vive pour créer des vidéos ${k === 'son' ? 'avec le son' : ''}. Cette machine en a ${Math.round(ram)}.`.replace(' .', '.') : ''; };
const state = () => ({ kits: Object.fromEntries(Object.keys(KITS).map((k) => [k, { ready: ready(k), size: need(k), why: why(k), error: failed.k === k ? failed.text : '' }])), load: load && { kind: load.kind, percent: load.percent, label: load.label }, busy: !!job }), tell = (m) => notify({ ...state(), ...m });
const env = () => ({ ...process.env, LD_LIBRARY_PATH: path.dirname(kit.bin()), DYLD_LIBRARY_PATH: path.dirname(kit.bin()) });
function kill(c) { if (!c?.pid) return; if (WIN) spawnSync('taskkill', ['/PID', String(c.pid), '/T', '/F'], { windowsHide: true }); else c.kill('SIGKILL'); }
const run = (args, mine, onText) => new Promise((ok) => { let log = ''; const c = (mine.child = spawn(kit.bin(), args, { cwd: path.dirname(kit.bin()), windowsHide: true, env: env() })), read = (d) => { const t = d.toString(); log = (log + t).slice(-8000); onText?.(t); }; c.stdout.on('data', read); c.stderr.on('data', read); c.on('error', (e) => ok({ code: -1, log: log + e.message })); c.on('close', (code) => ok({ code, log })); c.on('exit', (code) => { if (mine.stopped) ok({ code, log }); }); });
const keepLog = (log) => { try { fs.writeFileSync(path.join(app.getPath('userData'), 'videos.log'), log); } catch { /* sans importance */ } }, trash = (l) => { for (const f of l) fs.rmSync(at(f), { force: true }); };

async function install(k) {
  if (!KITS[k] || load || ready(k) || why(k)) return state(); failed = { k: '', text: '' }; const K = KITS[k], ctrl = new AbortController(), mine = (load = { ctrl, kind: k, percent: 0, label: 'Préparation' }); tell(); const all = Math.max(0.1, need(k)) + 0.05, done = {}, top = K.light ? 94 : 99;
  const progress = (f, b) => { done[f] = b; const p = Math.min(top, Math.floor((Object.values(done).reduce((a, c) => a + c, 0) / (all * 1e9)) * top)); if (p !== mine.percent) { mine.percent = p; tell(); } };
  try {
    fs.mkdirSync(at('modeles'), { recursive: true }); let free = Infinity; try { const s = fs.statfsSync(dir); free = s.bavail * s.bsize; } catch { /* inconnu */ }
    const must = need(k) + (K.light && !has(light(k)) ? K.light.gb : 0) + 1; if (free < must * 1e9) throw new Error(`Il faut ${Math.ceil(must)} Go libres sur le disque${K.light ? ' le temps de l’installation' : ''}.`);
    mine.label = 'Moteur'; await kit.engine(ctrl.signal, (b) => progress('bin', b));
    for (const f of missing(k)) { mine.label = k === 'son' ? 'Modèle avec le son' : 'Modèle de vidéos'; await kit.fetchFile(`${HF}${K.files[f][0]}/resolve/main/${K.files[f][1]}`, file(k, f), null, ctrl.signal, (b) => progress(f, b)); }
    if (K.light && !has(light(k))) {
      mine.label = 'Je prépare le modèle, ça prend quelques minutes'; mine.percent = 95; tell(); const tmp = light(k).replace(/\.gguf$/, '.tmp.gguf'); fs.rmSync(tmp, { force: true }); ctrl.signal.addEventListener('abort', () => { mine.stopped = true; kill(mine.child); });
      const r = await run(['-M', 'convert', '--diffusion-model', file(k, K.light.from), '--type', 'q8_0', '-o', tmp], mine); if (ctrl.signal.aborted) throw new Error('arrêté'); if (r.code !== 0 || !has(tmp)) { keepLog(r.log); fs.rmSync(tmp, { force: true }); throw new Error('Le modèle n’a pas pu être préparé. Le détail est dans le journal « videos ».'); } fs.renameSync(tmp, light(k)); fs.rmSync(file(k, K.light.from), { force: true });
    }
  } catch (e) { failed = { k, text: ctrl.signal.aborted ? '' : e.message }; } load = null; tell(); return state();
}

// ---------- création ----------
const HARM = /(?<![\p{L}\d])(?:suicid\w*|automutil\w*|scarifi\w*|se (?:tue|tuer|pend|pendre|taillad\w+)|d[eé]capit\w*|[eé]gorg\w*|tortur\w*|gore|self[- ]?harm|behead\w*)(?![\p{L}\d])/iu;
const refused = (t) => (images.refused(t) || kit.strip(t) ? 'Je ne crée pas de vidéos de nu ou à caractère sexuel.' : HARM.test(t.normalize('NFC')) ? 'Je ne crée pas ce genre de vidéo.' : '');
const book = () => { try { return JSON.parse(fs.readFileSync(at('liste.json'), 'utf8')).filter((i) => has(at(i.file))); } catch { return []; } }, write = (l) => { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(at('liste.json.tmp'), JSON.stringify(l)); fs.renameSync(at('liste.json.tmp'), at('liste.json')); return l; };
const find = (id) => { const i = book().find((x) => x.id === id); if (!i) throw new Error('Vidéo introuvable.'); return i; };
function stop() { if (!job) return; job.stopped = true; kill(job.child); }
// La première image d'une vidéo : l'image choisie, recadrée au bon format
function first(i, W, H) { const m = nativeImage.createFromPath(kit.path(i)), s = m.getSize(); if (!s.width) throw new Error('Cette image ne peut pas être lue.'); const k = Math.max(W / s.width, H / s.height), w = Math.max(W, Math.round(s.width * k)), h = Math.max(H, Math.round(s.height * k)), f = at('depart.png'); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(f, m.resize({ width: w, height: h, quality: 'best' }).crop({ x: Math.floor((w - W) / 2), y: Math.floor((h - H) / 2), width: W, height: H }).toPNG({ scaleFactor: 1 })); return f; }
const SPACE = MAC ? [] : ['--max-vram', '-1.5'];
const quick = (W, H, frames) => ['--diffusion-model', light('rapide'), '--vae', file('rapide', 'vae'), '--t5xxl', file('rapide', 'text'), '--sampling-method', 'lcm', '--steps', '3', '--cfg-scale', '1', '--sigmas', '1,0.757,0.522,0', '-W', String(W), '-H', String(H), '--video-frames', String(frames), '--fps', '16', '--vae-tiling', '--vae-tile-size', '256x256', '--flash-attn', 'off,diffusion=on', '--offload-to-cpu', ...SPACE];
// Le lecteur de texte (7 Go) ne sert qu'au début : il reste sur le disque, pour tenir dans 32 Go de mémoire
const loud = (W, H, frames) => ['--diffusion-model', file('son', 'dit'), '--vae', file('son', 'vae'), '--audio-vae', file('son', 'audio'), '--llm', file('son', 'text'), '--embeddings-connectors', file('son', 'links'), '--sampling-method', 'euler', '--steps', '8', '--cfg-scale', '1', '--sigmas', '1,0.99375,0.9875,0.98125,0.975,0.909375,0.725,0.421875,0', '-W', String(W), '-H', String(H), '--video-frames', String(frames), '--fps', '24', '--vae-tiling', '--vae-tile-size', '256x256', '--temporal-tiling', '--offload-to-cpu', '--params-backend', 'te=disk', ...SPACE];
async function create({ prompt, size, length, sound, image }) {
  prompt = String(prompt || '').replace(/\s+/g, ' ').trim().slice(0, 2000); if (!prompt && !image) return { error: 'Décris la vidéo que tu veux.' }; const no = refused(prompt); if (no) return { error: no }; const k = sound ? 'son' : 'rapide';
  if (job) return { error: 'Une vidéo est déjà en cours.' }; if (images.busy()) return { error: 'Une image est en cours. Attends qu’elle soit finie.' }; if (why(k)) return { error: why(k) }; if (!ready(k)) return { error: 'Le modèle de vidéos n’est pas encore téléchargé.' };
  const mine = (job = { stopped: false }), id = Date.now().toString(36) + crypto.randomBytes(3).toString('hex'), t0 = Date.now(), parts = []; let src = null;
  try {
    for (const f of fs.existsSync(dir) ? fs.readdirSync(dir) : []) if (/\.avi$/.test(f)) trash([f]); raw.clear(); // restes d'une vidéo jamais assemblée
    if (image) { // une photo importée ne s'anime que s'il n'y a personne dessus, comme pour la modifier
      src = kit.find(image); if (src.photo) { let who; try { who = await kit.someone(src, tell); } catch (e) { console.error('garde', e.message); return { error: 'Je n’ai pas pu vérifier cette photo, donc je ne l’anime pas. Réessaie avec Internet.' }; } if (who) return { error: 'Je vois quelqu’un sur cette photo : je n’anime pas les photos de personnes. Tu peux animer un paysage, un objet, ou une image créée ici.' }; }
      const s = nativeImage.createFromPath(kit.path(src)).getSize(), r = s.width / s.height; size = r > 1.2 ? 'paysage' : r < 0.83 ? 'portrait' : 'carre'; if (mine.stopped) return { stopped: true };
    }
    size = SIZES[size] ? size : 'paysage'; length = (sound ? LOUD : SILENT)[length] ? +length : 5; const [W, H] = SIZES[size], plan = sound ? [LOUD[length]] : SILENT[length], steps = sound ? 8 : 3, words = prompt || (sound ? 'Natural, subtle motion with matching ambient sound. The camera slowly moves closer.' : 'Natural, subtle motion. The camera slowly moves closer.');
    tell({ step: 'Je libère la carte graphique…', percent: 2 }); await prepare(); if (mine.stopped) return { stopped: true }; let start = src && first(src, W, H);
    for (let n = 0; n < plan.length; n++) {
      const out = `${id}-${n}.avi`, lead = plan.length > 1 ? `Partie ${n + 1}/${plan.length} : ` : '', say = (step, p) => tell({ step: lead ? lead + step[0].toLowerCase() + step.slice(1) : step, percent: Math.round(((n + p / 100) / plan.length) * 95) + 2 }); parts.push(out); let stage = 0; say('Je charge le modèle…', 3);
      const r = await run(['-M', 'vid_gen', '-p', words, ...(start ? ['-i', start] : []), ...(sound ? loud : quick)(W, H, plan[n]), '-o', at(out), '-s', String(crypto.randomInt(1, 2 ** 31 - 1))], mine, (t) => {
        if (!stage && /sampling (?:started|using|with)/i.test(t)) { stage = 1; say('Je crée le mouvement…', 28); } for (const [, a, b] of [...t.matchAll(/[|\]]\s*(\d+)\/(\d+)/g)].slice(-1).map((m) => m.map(Number))) { if (b === steps && stage < 2) { stage = a === b ? 2 : 1; say(a === b ? 'J’assemble les images…' : `Je crée ${sound ? 'l’image et le son' : 'le mouvement'}… ${a}/${b}`, 28 + (a / b) * 47); } else if (stage === 2) say('J’assemble les images…', 75 + (a / b) * 23); else if (!stage) say('Je charge le modèle…', 3 + (a / b) * 24); }
      });
      if (mine.stopped) { trash(parts); return { stopped: true }; }
      if (r.code !== 0 || !has(at(out)) || fs.statSync(at(out)).size < 2000) { keepLog(r.log); trash(parts); return { error: /out of memory|OutOfDeviceMemory|failed to alloc|ErrorOutOf|bad_alloc/i.test(r.log) ? `Plus assez de mémoire. Ferme tes jeux et tes autres applis, ou prends une vidéo plus courte${sound ? ', ou sans le son' : ''}.` : 'La vidéo n’a pas pu être faite. Le détail est dans le journal « videos ».' }; }
      if (n < plan.length - 1) { const l = avi.parse(new Uint8Array(await fs.promises.readFile(at(out)))).frames.at(-1); if (!l) throw new Error('morceau vide'); start = at('suite.jpg'); fs.writeFileSync(start, l); }
    }
    tell({ step: 'Je finis la vidéo…', percent: 98 }); raw.set(id, { parts, t0, meta: { id, prompt: prompt || 'Image animée', size, length, ...(sound && { sound: true }), ...(src && { image: src.id }) } }); return { raw: { id, parts: parts.length } };
  } catch (e) { console.error('vidéo', e); trash(parts); return { error: e.message }; } finally { job = null; trash(['depart.png', 'suite.jpg']); if (!raw.has(id)) tell({ step: '', percent: 0 }); }
}
const MP4 = (b) => b.length > 2000 && b.length < 400e6 && b.toString('latin1', 4, 8) === 'ftyp';
async function finish({ id, bytes, poster }) { // la fenêtre rend le MP4 assemblé
  const r = raw.get(id); if (!r) return { error: 'Cette vidéo n’existe plus.' }; raw.delete(id); const b = Buffer.from(bytes || []), p = Buffer.from(poster || []); tell({ step: '', percent: 0 }); if (!MP4(b)) { trash(r.parts); return { error: 'La vidéo a été créée, mais je n’ai pas réussi à l’assembler. Réessaie.' }; }
  const o = { ...r.meta, file: id + '.mp4', at: Date.now(), time: Math.round((Date.now() - r.t0) / 1000) }; await fs.promises.writeFile(at(o.file), b); if (p.length > 100 && p.length < 3e6 && p.readUInt16BE(0) === 0xffd8) await fs.promises.writeFile(at(id + '.jpg'), p); trash(r.parts); write([o, ...book()]); return { video: o };
}
async function handle(action, v, win) {
  if (action === 'state') return state(); if (action === 'install') return install(v); if (action === 'cancelInstall') { load?.ctrl.abort(); return state(); } if (action === 'create') return create(v || {}); if (action === 'finish') return finish(v || {}); if (action === 'stop') { stop(); return true; }
  if (action === 'part') { const r = raw.get(v?.id), f = r?.parts[v.n]; if (!f) throw new Error('Morceau introuvable.'); return fs.promises.readFile(at(f)); }
  if (action === 'list') return book().map((i) => ({ ...i, poster: has(at(i.id + '.jpg')) })); if (action === 'read') return fs.promises.readFile(at(find(v).file)); if (action === 'poster') return fs.promises.readFile(at(find(v).id + '.jpg'));
  if (action === 'remove') { const i = find(v); await shell.trashItem(at(i.file)).catch(() => trash([i.file])); trash([i.id + '.jpg']); return write(book().filter((x) => x.id !== v)); }
  if (action === 'save') { const i = find(v.id), old = !i.file.endsWith('.mp4') && v.bytes ? Buffer.from(v.bytes) : null, made = old && MP4(old), ext = made ? 'mp4' : path.extname(i.file).slice(1), n = i.prompt.normalize('NFD').replace(/\p{M}/gu, '').replace(/[^\w -]+/g, '').trim().slice(0, 50) || 'video', r = await dialog.showSaveDialog(win, { defaultPath: path.join(app.getPath('videos'), `${n}.${ext}`), filters: [{ name: `Vidéo ${ext.toUpperCase()}`, extensions: [ext] }] }); if (r.canceled) return false; if (made) await fs.promises.writeFile(r.filePath, old); else await fs.promises.copyFile(at(i.file), r.filePath); return true; }
  throw new Error('action inconnue');
}
module.exports = { handle, pathOf: (id) => at(find(id).file), busy: () => !!job, stop: () => { load?.ctrl.abort(); stop(); }, init: (n, p) => { notify = n; prepare = p; }, refused };
