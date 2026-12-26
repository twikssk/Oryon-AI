// Texte d'un PDF (pdf.js, Apache 2.0), pour les fichiers des projets. Dans un fil à part : un gros fichier ne bloque pas l'appli.
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
if (isMainThread) module.exports = (bytes) => new Promise((ok, ko) => { const w = new Worker(__filename, { workerData: new Uint8Array(bytes), resourceLimits: { maxOldGenerationSizeMb: 700 } }), t = setTimeout(() => { w.terminate(); ko(new Error('trop long')); }, 60000), end = (f) => (x) => { clearTimeout(t); f(x); w.terminate(); }; w.on('message', end((m) => (m.error ? ko(new Error(m.error)) : ok(m.text)))); w.on('error', end(ko)); });
else (async () => {
  console.log = console.warn = () => {}; globalThis.pdfjsWorker = await import('./vendor/pdf.worker.min.mjs'); const lib = await import('./vendor/pdf.min.mjs');
  const doc = await lib.getDocument({ data: workerData, isEvalSupported: false, disableFontFace: true, verbosity: 0 }).promise; let out = '';
  for (let i = 1; i <= Math.min(doc.numPages, 400) && out.length < 4e5; i++) { const t = await (await doc.getPage(i)).getTextContent(); out += t.items.map((x) => (x.str || '') + (x.hasEOL ? '\n' : '')).join('') + '\n\n'; } parentPort.postMessage({ text: out });
})().catch((e) => parentPort.postMessage({ error: String(e?.message || e) }));
