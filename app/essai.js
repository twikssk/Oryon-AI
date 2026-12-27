// Tester une réponse de code : le modèle écrit un test, la bulle le lance, et le modèle corrige sa réponse si ça rate (2 fois au plus).
const LANGS = { python: 'python', py: 'python', python3: 'python', js: 'js', javascript: 'js', node: 'js', mjs: 'js' };
const blocks = (t) => [...String(t).matchAll(/```([\w+#.-]*)[^\n]*\n([\s\S]*?)```/g)].map((m) => ({ lang: LANGS[m[1].toLowerCase()], code: m[2] })).filter((b) => b.lang);
const main = (t, lang) => blocks(t).filter((b) => !lang || b.lang === lang).sort((a, b) => b.code.length - a.code.length)[0] || null;
const ASK = (q, a, lang) => `Tu vérifies une réponse de programmation.

Demande de la personne :
<<<
${q.slice(0, 6000)}
>>>

Réponse à vérifier :
<<<
${a.slice(0, 14000)}
>>>

Écris UN script ${lang === 'python' ? 'Python' : 'JavaScript'} autonome qui teste vraiment le code de cette réponse :
- recopie le code de la réponse, en ne changeant que ce qui est indispensable pour le tester (chemins, entrées, réglages) ;
- crée toi-même ce dont il a besoin ${lang === 'python' ? 'dans le dossier courant (fichiers, dossiers, fausses données)' : '(fausses données)'} ;
- vérifie avec des ${lang === 'python' ? 'assert' : 'assert (const assert = require("assert"))'} que le résultat est bien celui que la personne attend, pas seulement que « ça ne plante pas » ;
- pas d'Internet, pas de saisie au clavier, pas de fenêtre, et moins de 15 secondes ;
- permis : ${lang === 'python' ? 'la bibliothèque standard de Python, PIL et numpy' : 'JavaScript seul, sans module à part assert'}.
Si ce code ne peut pas être testé ainsi (fenêtre, page web, réseau, bot, Windows seulement, simple extrait), réponds seulement : NON_TESTABLE
Sinon, réponds uniquement avec le script, dans un seul bloc \`\`\`${lang === 'python' ? 'python' : 'javascript'}.`;
const FIX = (out) => `J'ai lancé un test de ton code, et il échoue. Voici ce qu'il affiche :
\`\`\`
${out.slice(-1500) || '(rien)'}
\`\`\`
Si c'est le test qui se trompe et que ton code est bon, réponds seulement : TEST_FAUX
Sinon, réécris ta réponse complète à ma demande, avec le code corrigé en entier. Commence par dire en une phrase ce qui n'allait pas.`;

// say(messages, system) rend le texte du modèle ; run(lang, code) lance dans la bulle ; step(texte) dit où on en est.
async function check({ question, answer, before = [] }, { say, run, step, max = 2 }) {
  let code = main(answer), fixes = 0, last = '', cause = ''; if (!code) return { state: 'non', why: 'il n’y a pas de code Python ou JavaScript' };
  for (;;) {
    step(fixes ? 'J’écris un nouveau test…' : 'J’écris un test…');
    const t = await say([{ role: 'user', content: ASK(question, answer, code.lang) }], 'Tu écris des tests de code précis et courts.'), script = main(t, code.lang);
    if (/NON_TESTABLE/.test(t.slice(0, 400)) || !script) return { state: 'non', why: 'ce code demande une fenêtre, Internet ou un vrai PC', ...(fixes && { answer, fixes }) };
    step('Je lance le code…'); const r = await run(code.lang, script.code); last = r.out;
    if (r.skip) return { state: 'non', why: r.skip, ...(fixes && { answer, fixes }) };
    if (r.ok) return { state: 'ok', fixes, cause, lang: code.lang, code: code.code, out: r.out, test: script.code, ...(fixes && { answer }) };
    if (fixes >= max) return { state: 'ko', fixes, out: last, test: script.code, answer };
    step(`Le test échoue, je corrige (${fixes + 1}/${max})…`);
    const n = await say([...before, { role: 'user', content: question }, { role: 'assistant', content: answer }, { role: 'user', content: FIX(last) }]), next = main(n, code.lang);
    if (/TEST_FAUX/.test(n.slice(0, 300)) || !next) return { state: 'doute', fixes, out: last, test: script.code, ...(fixes && { answer }) };
    cause ||= n; answer = n; code = next; fixes++;
  }
}
module.exports = { check, main, blocks };
