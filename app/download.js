// SPDX-License-Identifier: GPL-3.0-only
// Télécharge les voix. Au premier lancement, tout s'installe en fond ; une voix demandée tout de suite passe devant.
const fs = require('fs'), path = require('path'), os = require('os');
const { Readable } = require('stream'), { pipeline } = require('stream/promises');
if (process.env.TWIKS_MODULES) module.paths.push(process.env.TWIKS_MODULES);
const bunzip = require('unbzip2-stream'), tar = require('tar-stream');

const port = process.parentPort, dir = process.env.TWIKS_VOICE_DIR;
const BASE = process.env.TWIKS_VOICE_URL || 'https://github.com/k2-fsa/sherpa-onnx/releases/download/';
const FR = (v) => ['tts-models', 'vits-piper-fr_FR-' + v, 67];
const ALL = [['asr-models', 'silero_vad.onnx', 1], FR('miro-high'), ['tts-models', 'sherpa-onnx-supertonic-3-tts-int8-2026-05-11', 129], ['asr-models', 'sherpa-onnx-whisper-turbo', 564], ['kws-models', 'sherpa-onnx-kws-zipformer-zh-en-3M-2025-12-20', 33], ...(require('./edition.js').public ? [] : [FR('tom-medium')]), FR('siwis-medium')]; // tailles en Mo
const TOTAL = ALL.reduce((n, a) => n + a[2], 0);
try { os.setPriority(os.constants.priority.PRIORITY_BELOW_NORMAL); } catch { /* sans importance */ }

const has = (name) => fs.existsSync(path.join(dir, name));
const post = (type, data) => port.postMessage({ type, ...data });
let jobs = [], current = null, running = false;

function overall(percent) {
  const done = ALL.filter((a) => has(a[1])).reduce((n, a) => n + a[2], 0), mine = ALL.find((a) => a[1] === current?.name);
  return Math.min(99, Math.floor((done + (mine ? mine[2] * (percent ?? 100) / 100 : 0)) / TOTAL * 100));
}
function progress(label, percent) { post('progress', { name: current.name, label, percent, overall: overall(percent) }); }

// Reprend là où ça s'est arrêté, même après un redémarrage de l'appli.
async function fetchFile(url, dest, label, signal) {
  let last = -1, fails = 0;
  for (;;) {
    let have = fs.existsSync(dest) ? fs.statSync(dest).size : 0, before = have;
    try {
      const res = await fetch(url, { headers: have ? { Range: `bytes=${have}-` } : {}, signal });
      if (res.status === 416) return; // déjà complet
      if (res.status === 404) return Promise.reject(new Error('Fichier introuvable'));
      if (!res.ok) throw new Error(`Téléchargement refusé (${res.status})`);
      if (res.status !== 206) have = before = 0;
      const total = have + +res.headers.get('content-length'), src = Readable.fromWeb(res.body);
      src.on('data', (c) => { have += c.length; const p = Math.floor(have / total * 100); if (p !== last) { last = p; progress(label, p); } });
      await pipeline(src, fs.createWriteStream(dest, { flags: res.status === 206 ? 'a' : 'w' }), { signal });
      if (have >= total) return;
      throw new Error('Téléchargement incomplet');
    } catch (e) {
      if (signal.aborted) throw e;
      if (['ENOSPC', 'EACCES', 'EPERM'].includes(e.code)) throw new Error(e.code === 'ENOSPC' ? 'Plus de place sur le disque' : 'Écriture refusée sur le disque');
      fails = have > before ? 1 : fails + 1; // tant que ça avance, on continue
      if (fails >= 5) throw new Error(e.message === 'fetch failed' ? 'Pas de connexion à Internet' : e.message);
      await new Promise((r) => setTimeout(r, 1500 * fails));
    }
  }
}
// Un dossier n'existe sous son vrai nom que s'il est complet.
async function install({ kind, name, label }, ctrl) {
  const out = path.join(dir, name), part = out + '.part', tmp = out + '.tmp', archive = !name.endsWith('.onnx');
  if (has(name)) return;
  fs.mkdirSync(dir, { recursive: true });
  await fetchFile(BASE + kind + '/' + name + (archive ? '.tar.bz2' : ''), part, label, ctrl.signal);
  if (!archive) return fs.renameSync(part, out);
  current.unpacking = true; progress('Décompression', null);
  fs.rmSync(tmp, { recursive: true, force: true });
  const ex = tar.extract();
  ex.on('entry', (h, stream, next) => {
    const rel = h.name.split('/').filter((s) => s && s !== '.').slice(1);
    if (h.type !== 'file' || !rel.length || rel.includes('..') || rel[0] === 'test_wavs' || /[\\:]/.test(h.name)) { stream.on('end', next); return stream.resume(); }
    const f = path.join(tmp, ...rel);
    fs.mkdirSync(path.dirname(f), { recursive: true });
    pipeline(stream, fs.createWriteStream(f)).then(() => next(), next);
  });
  try { await pipeline(fs.createReadStream(part), bunzip(), ex); }
  catch (e) {
    fs.rmSync(tmp, { recursive: true, force: true });
    if (e.code === 'ENOSPC') throw new Error('Plus de place sur le disque');
    fs.rmSync(part, { force: true }); throw new Error('Fichier abîmé, réessaie');
  }
  fs.renameSync(tmp, out); fs.rmSync(part, { force: true });
}
async function run() {
  if (running) return; running = true;
  while (jobs.length) {
    const job = current = jobs.shift(); job.ctrl = new AbortController(); job.unpacking = false;
    try { await install(job, job.ctrl); post('got', { name: job.name }); }
    catch (e) {
      if (job.ctrl.signal.aborted) jobs.splice(1, 0, job); // laissé de côté, repris juste après la voix urgente
      else {
        post('got', { name: job.name, error: e.message });
        if (job.back) { jobs = jobs.filter((j) => !j.back); post('failed', { error: e.message }); }
      }
    }
    current = null;
  }
  running = false;
  if (ALL.every((a) => has(a[1]))) post('complete', {});
}
port.on('message', ({ data: m }) => {
  if (m.type === 'all') {
    const need = ALL.filter((a) => !has(a[1]) && a[1] !== current?.name && !jobs.some((j) => j.name === a[1]));
    let free = Infinity; try { fs.mkdirSync(dir, { recursive: true }); const s = fs.statfsSync(dir); free = s.bavail * s.bsize; } catch { /* inconnu : on tente */ }
    if (need.length && free < 3e9) return post('failed', { error: 'Il faut 3 Go libres sur le disque' });
    // La voix française choisie passe en premier.
    const fr = 'fr_FR-' + String(m.fr || '').split('#')[0]; need.sort((a, b) => b[1].endsWith(fr) - a[1].endsWith(fr));
    jobs.push(...need.map(([kind, name]) => ({ kind, name, label: 'Téléchargement de la voix', back: true })));
  } else if (m.type === 'need') {
    if (current?.name === m.name) { current.back = false; return; }
    jobs = jobs.filter((j) => j.name !== m.name); jobs.unshift({ kind: m.kind, name: m.name, label: m.label });
    if (current?.back && !current.unpacking) current.ctrl.abort();
  }
  run();
});
