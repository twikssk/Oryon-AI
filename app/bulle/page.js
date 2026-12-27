// Un worker neuf à chaque essai. S'il dépasse le temps, on le coupe.
let worker;
globalThis.run = (lang, code, ms) => new Promise((resolve) => {
  worker?.terminate(); let out = '', timer; const py = lang === 'python' || lang === 'pyverif';
  const w = worker = new Worker(py ? 'py.mjs' : 'js.js', py ? { type: 'module' } : undefined);
  const end = (r) => { clearTimeout(timer); w.terminate(); resolve({ out: out.trim(), ...r }); };
  timer = setTimeout(end, 60000, { ok: false, skip: 'la bulle met trop de temps à démarrer' });
  w.onmessage = ({ data: d }) => {
    if (d.t === 'pret') { clearTimeout(timer); timer = setTimeout(() => { out += `\nLe code ne se termine pas (arrêté après ${ms / 1000} secondes).`; end({ ok: false }); }, ms); }
    if (d.t === 'out' && (out.length < 20000 || d.x.includes('@@'))) out += d.x;
    if (d.t === 'fin') { if (d.x) out += `\n${d.x}`; end({ ok: d.ok, skip: d.skip }); }
  };
  w.onerror = (e) => { out += `\n${e.message}`; end({ ok: false }); };
  w.postMessage(lang === 'pyverif' ? { verif: JSON.parse(code) } : code);
});
