// Examen de code : 50 exercices corrigés automatiquement dans la bulle, pour comparer les modèles installés sur le PC.
// Ces exercices servent à noter, jamais à entraîner : sinon la note ne voudrait plus rien dire.
const list = require('./examen.json'), dur = require('./examen-dur.json');
const join = (code, e) => (e.lang === 'js' ? `${code}\n;{ const assert = require("assert");\n${e.test}\n}` : `${code}\n\n${e.test}`);
const SYSTEM = 'Tu es un excellent programmeur. Réponds avec le code demandé, complet et correct, dans un seul bloc de code. Garde exactement les noms demandés. N’ajoute ni saisie au clavier ni exemple d’utilisation.';
async function pass({ say, run, main, on, signal, only }) {
  const todo = only || list, out = []; const t0 = Date.now();
  for (const [i, e] of todo.entries()) {
    if (signal.aborted) return null; let good = false, why = '';
    const t = await say([{ role: 'user', content: e.q }], SYSTEM), b = main(t, e.lang) || (/```/.test(t) ? { code: (t.match(/```[^\n]*\n([\s\S]*?)```/) || [])[1] } : { code: t });
    if (signal.aborted) return null;
    if (!b.code) why = 'pas de code'; else { const r = await run(e.lang, join(b.code, e)); good = r.ok; why = r.ok ? '' : (r.skip || r.out.trim().split('\n').pop() || 'mauvais résultat').slice(0, 160); }
    out.push({ ok: good, why }); on({ done: i + 1, total: todo.length, good: out.filter((x) => x.ok).length });
  }
  return { note: out.filter((x) => x.ok).length, total: todo.length, secs: Math.round((Date.now() - t0) / 1000), rates: out.map((x, i) => (x.ok ? null : { n: i + 1, q: todo[i].q.split('\n')[0].slice(0, 160), why: x.why })).filter(Boolean) };
}
module.exports = { list, dur, join, pass, SYSTEM };
