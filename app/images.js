// Création d'images sur la machine (processus principal) : stable-diffusion.cpp et FLUX.2 Klein 4B (licence Apache 2.0).
// Rien ne part en ligne : seul le premier téléchargement a besoin d'Internet.
const { app, nativeImage, clipboard, ClipboardItem, dialog, shell } = require('electron');
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { spawn, spawnSync } = require('child_process'), { Readable } = require('stream'), { pipeline } = require('stream/promises');
const { unzip } = require('./objects.js');

const WIN = process.platform === 'win32', MAC = process.platform === 'darwin';
const HF = process.env.TWIKS_HF_URL || 'https://huggingface.co/';
// Version et empreinte fixées ici : le moteur ne change pas tout seul, et un fichier différent est refusé.
const TAG = 'master-1307-0a45f1e', GH = `https://github.com/leejet/stable-diffusion.cpp/releases/download/${TAG}/`;
const ENGINE = process.env.TWIKS_SD_ENGINE ? process.env.TWIKS_SD_ENGINE.split('|') : WIN ? [GH + 'sd-master-0a45f1e-bin-win-vulkan-x64.zip', 'c5243240d92027d2b59e835e8e863d83bfad5494b2ba551707189767ef56b8f8']
  : [GH + 'sd-master-0a45f1e-bin-Darwin-macOS-26.7.3-arm64.zip', '01c76ce533a1b1071a6e9c790de6a48f0cbdf254b19f039948e4b94caa6b3b11'];
const dir = process.env.TWIKS_IMAGES_DIR || path.join(app.getPath('userData'), 'images'), at = (...p) => path.join(dir, ...p);
const FILES = {
  dit: MAC ? ['leejet/FLUX.2-klein-4B-GGUF', 'flux-2-klein-4b-Q4_0.gguf', 2.46] : ['leejet/FLUX.2-klein-4B-GGUF', 'flux-2-klein-4b-Q8_0.gguf', 4.3],
  llm: ['unsloth/Qwen3-4B-GGUF', 'Qwen3-4B-Q4_K_M.gguf', 2.5], vae: ['black-forest-labs/FLUX.2-small-decoder', 'full_encoder_small_decoder.safetensors', 0.25],
};
const NEED = Object.values(FILES).reduce((n, f) => n + f[2], 0) + 0.05;
const SIZES = { carre: [1024, 1024], paysage: [1344, 768], portrait: [768, 1344] };
let notify = () => {}, prepare = async () => {}, load = null, job = null, installError = '';

const bin = () => process.env.TWIKS_SD_BIN || at('moteur', TAG, WIN ? 'sd-cli.exe' : 'sd-cli'), model = (k) => at('modeles', FILES[k][1]);
const ready = () => fs.existsSync(bin()) && Object.keys(FILES).every((k) => fs.existsSync(model(k)));
const state = () => ({ ready: ready(), size: NEED, load: load && { percent: load.percent, label: load.label }, busy: !!job, error: installError, supported: WIN ? process.arch === 'x64' : MAC ? process.arch === 'arm64' : !!(process.env.TWIKS_SD_BIN || process.env.TWIKS_SD_ENGINE) });
const tell = (m) => notify({ ...state(), ...m });

// ---------- téléchargement ----------
// Reprend là où il s'est arrêté, puis vérifie l'empreinte annoncée par le site.
async function fetchFile(url, out, sha, signal, onBytes) {
  const part = out + '.part'; let fails = 0; fs.mkdirSync(path.dirname(out), { recursive: true });
  if (!sha) { try { const h = await fetch(url, { method: 'HEAD', redirect: 'manual', signal }), t = (h.headers.get('x-linked-etag') || '').replace(/"/g, ''); if (/^[a-f0-9]{64}$/.test(t)) sha = t; } catch (e) { if (signal.aborted) throw e; } }
  for (;;) {
    let have = fs.existsSync(part) ? fs.statSync(part).size : 0; const before = have;
    try {
      const res = await fetch(url, { headers: have ? { Range: `bytes=${have}-` } : {}, signal });
      if (res.status !== 416) {
        if (res.status === 404) throw Object.assign(new Error('Fichier introuvable sur le serveur.'), { fatal: true });
        if (!res.ok) throw new Error(`Téléchargement refusé (${res.status}).`); if (res.status !== 206) have = 0;
        const total = have + +res.headers.get('content-length'), src = Readable.fromWeb(res.body); src.on('data', (c) => { have += c.length; onBytes(have); });
        await pipeline(src, fs.createWriteStream(part, { flags: res.status === 206 ? 'a' : 'w' }), { signal }); if (total && have < total) throw new Error('Téléchargement incomplet.');
      }
      break;
    } catch (e) {
      if (signal.aborted || e.fatal) throw e; if (e.code === 'ENOSPC') throw new Error('Plus de place sur le disque.');
      fails = have > before ? 1 : fails + 1; if (fails >= 5) throw new Error(e.message === 'fetch failed' ? 'Pas de connexion à Internet.' : e.message); await new Promise((r) => setTimeout(r, 1500 * fails));
    }
  }
  if (sha) { const h = crypto.createHash('sha256'); await pipeline(fs.createReadStream(part), h, { signal }); if (h.digest('hex') !== sha) { fs.rmSync(part, { force: true }); throw new Error('Le fichier reçu est abîmé. Relance le téléchargement.'); } }
  fs.renameSync(part, out);
}
async function install() {
  if (load) return state(); if (ready()) return state();
  installError = ''; const ctrl = new AbortController(); load = { ctrl, percent: 0, label: 'Préparation' }; tell();
  const done = {}; const progress = (k, b) => { done[k] = b; const p = Math.min(99, Math.floor(Object.values(done).reduce((a, c) => a + c, 0) / (NEED * 1e9) * 100)); if (load && p !== load.percent) { load.percent = p; tell(); } };
  try {
    fs.mkdirSync(dir, { recursive: true }); let free = Infinity; try { const s = fs.statfsSync(dir); free = s.bavail * s.bsize; } catch { /* inconnu */ }
    const missing = Object.keys(FILES).filter((k) => !fs.existsSync(model(k))).reduce((n, k) => n + FILES[k][2], 0); if (free < (missing + 1) * 1e9) throw new Error(`Il faut ${Math.ceil(missing + 1)} Go libres sur le disque.`);
    if (!fs.existsSync(bin())) {
      load.label = 'Moteur';
      const zip = at('moteur', 'moteur.zip'), tmp = at('moteur', TAG + '.tmp'), out = at('moteur', TAG); await fetchFile(ENGINE[0], zip, ENGINE[1], ctrl.signal, (b) => progress('bin', b));
      fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true }); for (const [n, d] of unzip(fs.readFileSync(zip))) { const f = path.posix.basename(n.replace(/\\/g, '/')); if (/^[\w.+ -]+$/.test(f)) fs.writeFileSync(path.join(tmp, f), d, { mode: 0o755 }); }
      fs.rmSync(out, { recursive: true, force: true }); fs.renameSync(tmp, out); fs.rmSync(zip, { force: true }); if (!fs.existsSync(bin())) throw new Error('Le moteur d’images est incomplet.');
    }
    for (const k of ['vae', 'llm', 'dit']) { const [repo, name, gb] = FILES[k]; if (!fs.existsSync(model(k))) { load.label = 'Modèle d’images'; await fetchFile(`${HF}${repo}/resolve/main/${name}`, model(k), null, ctrl.signal, (b) => progress(k, b)); } progress(k, gb * 1e9); }
  } catch (e) { installError = ctrl.signal.aborted ? '' : e.message; }
  load = null; tell(); return state();
}

// ---------- création ----------
// Pas de nu ni de contenu sexuel, et rien de tel avec des mineurs.
const NO = /(?<![\p{L}\d])(?:nue?s?|nudes?|naked|topless|nudit[eé]|seins? nus?|poitrine nue|porno?\w*|hentai|nsfw|sexe|sexuel\w*|sex(?:y|ual\w*)?|[eé]roti\w+|erotic\w*|lingerie|orgasm\w*|p[eé]nis|vagin\w*|genital\w*|g[eé]nita\w+|strip[- ]?tease\w*|d[eé]shabill\w+|undress\w*|sans v[eê]tements?|without clothes|loli\w*|shota\w*)(?![\p{L}\d])/iu;
const refused = (t) => NO.test(t.normalize('NFC')) || NO.test(t.normalize('NFD').replace(/\p{M}/gu, ''));
const book = () => { try { return JSON.parse(fs.readFileSync(at('liste.json'), 'utf8')).filter((i) => fs.existsSync(at(i.file))); } catch { return []; } };
const write = (l) => { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(at('liste.json.tmp'), JSON.stringify(l)); fs.renameSync(at('liste.json.tmp'), at('liste.json')); return l; };
const find = (id) => { const i = book().find((x) => x.id === id); if (!i) throw new Error('Image introuvable.'); return i; };
function stop() { if (!job) return; job.stopped = true; if (WIN) spawnSync('taskkill', ['/PID', String(job.child?.pid), '/T', '/F'], { windowsHide: true }); else job.child?.kill('SIGKILL'); }
async function create({ prompt, size }) {
  prompt = String(prompt || '').replace(/\s+/g, ' ').trim().slice(0, 1500); if (!prompt) return { error: 'Décris l’image que tu veux.' };
  if (job) return { error: 'Une image est déjà en cours.' }; if (!ready()) return { error: 'Le modèle d’images n’est pas encore téléchargé.' };
  if (refused(prompt)) return { error: 'Je ne crée pas d’images de nu ou à caractère sexuel.' };
  const mine = job = { stopped: false }, id = Date.now().toString(36) + crypto.randomBytes(3).toString('hex'), file = id + '.png', [W, H] = SIZES[size] || SIZES.carre, seed = crypto.randomInt(1, 2 ** 31 - 1), t0 = Date.now(); tell({ step: 'Je libère la carte graphique…', percent: 2 });
  try {
    await prepare(); if (mine.stopped) return { stopped: true }; // le modèle de discussion quitte la carte graphique : elle ne tient pas les deux
    const args = ['--diffusion-model', model('dit'), '--vae', model('vae'), '--llm', model('llm'), '-p', prompt, '--cfg-scale', '1.0', '--steps', '4', '-W', String(W), '-H', String(H), '--seed', String(seed), '-o', at(file), ...(MAC ? [] : ['--offload-to-cpu'])];
    let log = ''; const code = await new Promise((ok) => {
      const c = mine.child = spawn(bin(), args, { cwd: path.dirname(bin()), windowsHide: true, env: { ...process.env, LD_LIBRARY_PATH: path.dirname(bin()), DYLD_LIBRARY_PATH: path.dirname(bin()) } });
      let sampling = false; const read = (d) => {
        const t = d.toString(); log = (log + t).slice(-6000); const m = [...t.matchAll(/[|\]]\s*(\d+)\/(\d+)/g)].at(-1); if (/sampling started/i.test(t)) { sampling = true; tell({ step: 'Je dessine…', percent: 35 }); }
        if (m && +m[2] === 4) { sampling = true; tell(m[1] === '4' ? { step: 'Dernières touches…', percent: 88 } : { step: `Je dessine… ${m[1]}/4`, percent: 35 + m[1] * 12 }); }
        else if (m && !sampling) tell({ step: 'Je charge le modèle…', percent: 5 + Math.round(m[1] / m[2] * 25) });
      }; c.stdout.on('data', read); c.stderr.on('data', read); c.on('error', (e) => { log += e.message; ok(-1); }); c.on('close', ok); c.on('exit', (n) => { if (mine.stopped) ok(n); });
    });
    if (mine.stopped) { fs.rmSync(at(file), { force: true }); return { stopped: true }; }
    if (code !== 0 || !fs.existsSync(at(file))) { fs.writeFileSync(path.join(app.getPath('userData'), 'images.log'), log); return { error: /out of memory|OutOfDeviceMemory|failed to alloc|ErrorOutOf/i.test(log) ? 'Plus assez de mémoire sur la carte graphique. Ferme tes jeux, puis réessaie.' : 'L’image n’a pas pu être créée. Le détail est dans le journal « images ».' }; }
    const o = { id, file, prompt, size: SIZES[size] ? size : 'carre', seed, at: Date.now(), time: Math.round((Date.now() - t0) / 1000) }; write([o, ...book()]); return { image: o };
  } finally { job = null; tell({ step: '', percent: 0 }); }
}
async function handle(action, v, win) {
  if (action === 'state') return state(); if (action === 'install') return install(); if (action === 'cancelInstall') { load?.ctrl.abort(); return state(); }
  if (action === 'create') return create(v); if (action === 'stop') { stop(); return true; }
  if (action === 'list') return book(); if (action === 'read') return fs.promises.readFile(at(find(v).file));
  if (action === 'thumb') return nativeImage.createFromPath(at(find(v).file)).resize({ height: 160, quality: 'good' }).toJPEG(82);
  if (action === 'remove') { const i = find(v); await shell.trashItem(at(i.file)).catch(() => fs.rmSync(at(i.file), { force: true })); return write(book().filter((x) => x.id !== v)); }
  if (action === 'copy') { await clipboard.write([new ClipboardItem({ 'image/png': new Blob([await fs.promises.readFile(at(find(v).file))], { type: 'image/png' }) })]); return true; }
  if (action === 'save') { const i = find(v), n = i.prompt.normalize('NFD').replace(/\p{M}/gu, '').replace(/[^\w -]+/g, '').trim().slice(0, 50) || 'image', r = await dialog.showSaveDialog(win, { defaultPath: path.join(app.getPath('pictures'), n + '.png'), filters: [{ name: 'Image PNG', extensions: ['png'] }] }); if (r.canceled) return false; await fs.promises.copyFile(at(i.file), r.filePath); return true; }
  throw new Error('action inconnue');
}
module.exports = { handle, stop: () => { load?.ctrl.abort(); stop(); }, init: (n, p) => { notify = n; prepare = p; }, refused };
