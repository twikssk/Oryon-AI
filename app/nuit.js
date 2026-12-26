// L'entraînement de nuit. En boucle : le modèle invente un problème difficile avec sa solution et ses tests, la bulle vérifie que tout se tient,
// puis il essaie de le résoudre plusieurs fois SANS voir la solution. On ne garde que les raisonnements dont le code passe les tests, et seulement
// sur les problèmes où il s'est aussi trompé : ceux qu'il réussit toujours ne lui apprendraient rien.
const fs = require('fs'), path = require('path'), { powerSaveBlocker } = require('electron');
const { list, dur, join, SYSTEM } = require('./examen'), { main } = require('./essai');
const SUJETS = `analyse de texte et petits langages;tokeniseur et analyseur récursif;automates et machines à états;graphes pondérés et plus courts chemins;arbres et parcours avec contraintes;programmation dynamique à deux dimensions;programmation dynamique sur des intervalles;recherche avec retour en arrière et élagage;fenêtre glissante et deux pointeurs;files de priorité et simulation d'événements;structure de données sur mesure avec opérations rapides;arbre binaire indexé ou arbre de segments;union-find et composantes;géométrie exacte avec des entiers;calendrier, dates et créneaux horaires;arithmétique exacte, fractions et arrondis;codage, décodage et compression;gestion de versions et fusion de modifications;ordonnancement avec dépendances et ressources;gestion de stock ou de comptes avec règles métier;moteur de règles avec priorités et exceptions;cache avec politique d'expiration;itérateurs et générateurs paresseux;matrices et grilles avec obstacles;jeux à deux joueurs et stratégie optimale;chaînes de caractères, motifs et sous-séquences;combinatoire et comptage modulo;planification au moindre coût;formats de fichiers texte avec cas particuliers;correction d'un code fourni qui contient plusieurs erreurs subtiles;API à concevoir avec erreurs précises;reconstruction d'une solution optimale, pas seulement sa valeur`.split(';');
const PLUS = ['Ajoute des égalités à départager avec une règle précise.', 'Ajoute une contrainte de rapidité sur une grande entrée.', 'Ajoute trois cas limites qui piègent une solution naïve.', 'Combine deux idées qui ne vont pas d’habitude ensemble.', 'Demande une classe avec plusieurs méthodes qui interagissent.', 'Demande des erreurs précises (ValueError ou Error) pour les entrées invalides.'];
const CREE = (sujet, plus, js, vus) => `Invente un exercice de programmation ORIGINAL et DIFFICILE en ${js ? 'JavaScript' : 'Python'}, pour un très bon développeur.
Thème : ${sujet}. ${plus}
Règles :
- L'énoncé est en français, précis et complet : quelqu'un doit pouvoir trouver exactement les résultats attendus sans deviner. Il donne le nom exact de la fonction ou de la classe, et tous les cas particuliers testés.
- Pas de module externe, d'Internet, de fichier, de clavier ni de hasard. ${js ? 'JavaScript seul.' : 'Bibliothèque standard de Python seulement.'}
- Les tests appellent le code avec des ${js ? 'assert.deepStrictEqual / assert.strictEqual / assert.throws (assert existe déjà, ne le déclare pas)' : 'assert'} : au moins 8 vérifications, dont les cas limites, et moins de 8 secondes en tout. Vérifie bien chaque valeur attendue à la main.
- N'utilise pas un exercice connu tel quel, ni ces noms : ${vus.join(', ') || 'aucun'}.
Réponds avec exactement trois blocs, dans cet ordre :
\`\`\`enonce
(l'énoncé)
\`\`\`
\`\`\`solution
(le code complet, sans test)
\`\`\`
\`\`\`tests
(seulement les vérifications)
\`\`\``;
const block = (t, n) => (t.match(new RegExp('```' + n + '[^\\n]*\\n([\\s\\S]*?)\\n```(?=\\s|$)')) || [])[1]?.trim() || '';
const nameOf = (c) => (c.match(/^(?:export\s+)?(?:async\s+)?(?:def|class|function\*?)\s+(\w+)/m) || [])[1] || '';
const grams = (t) => { const w = t.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, ' ').trim().split(' '); return new Set(w.slice(0, -2).map((_x, i) => w.slice(i, i + 3).join(' '))); };
const EXAM = [...list, ...dur].map((e) => ({ g: grams(e.q), names: [...e.q.matchAll(/`(\w+)\(/g)].map((m) => m[1].toLowerCase()) }));
// Rien qui ressemble à l'examen : sinon la note ne voudrait plus rien dire.
const close = (q, name) => { const g = grams(q); return EXAM.some((e) => e.names.includes(name.toLowerCase()) || [...g].filter((x) => e.g.has(x)).length / Math.max(1, Math.min(g.size, e.g.size)) > 0.3); };

module.exports = ({ dir, ask, run, busy, send }) => {
  let on = false, call = null, model = '', what = '', blocker = null, last = 0;
  const file = () => path.join(dir(), 'raisonnements.jsonl'), info = () => path.join(dir(), 'etat.json');
  const zero = { essais: 0, valides: 0, faciles: 0, rates: 0, gardes: 0, raisonnements: 0, secs: 0, noms: [] };
  const read = () => { try { return { ...zero, ...JSON.parse(fs.readFileSync(info(), 'utf8')) }; } catch { return { ...zero }; } };
  let st = null; const count = () => (st ||= read());
  const keep = (o) => { Object.assign(count(), o); fs.mkdirSync(dir(), { recursive: true }); const f = info(); fs.writeFileSync(f + '.tmp', JSON.stringify(st)); fs.renameSync(f + '.tmp', f); };
  const state = (extra) => { const { noms, ...c } = count(); return { ...c, on, model, what, ...extra }; }, tell = (t) => { what = t; send(state()); }, wait = (ms) => new Promise((r) => setTimeout(r, ms));
  class Stop extends Error {}
  // Une question au modèle. Si la personne se sert d'Oryon, on lui laisse la place et on recommence après.
  async function say(messages, system) {
    for (;;) {
      if (!on) throw new Stop(); if (busy()) { const w = what; tell('En pause : tu te sers d’Oryon'); while (on && busy()) await wait(1500); if (on) tell(w); continue; }
      call = new AbortController(); const c = call;
      try { return await ask(model, messages, system, c.signal); } catch (e) { if (!on) throw new Stop(); if (c.signal.aborted) { await wait(1500); continue; } throw e; } finally { if (call === c) call = null; }
    }
  }
  async function one() {
    const s = count(), js = s.essais % 5 === 4, lang = js ? 'js' : 'python', pick = (l) => l[Math.floor(Math.random() * l.length)]; keep({ essais: s.essais + 1 });
    tell('Il invente un problème difficile…');
    const made = (await say([{ role: 'user', content: CREE(pick(SUJETS), pick(PLUS), js, s.noms.slice(-40)) }], 'Tu conçois des exercices de programmation exigeants, exacts et sans ambiguïté.')).text;
    const q = block(made, 'enonce'), sol = block(made, 'solution'), test = block(made, 'tests'), name = nameOf(sol), e = { lang, q, test };
    if (!q || !sol || !test || !name || !q.includes(name) || (test.match(/\bassert\b/g) || []).length < 6 || test.includes(js ? `function ${name}` : `def ${name}`) || s.noms.includes(name) || close(q, name)) return;
    tell('Je vérifie que l’exercice tient debout…'); if (!(await run(lang, join(sol, e))).ok) return;
    keep({ valides: st.valides + 1, noms: [...st.noms, name].slice(-600) });
    const good = []; let bad = 0;
    for (let i = 0; i < 5; i++) {
      tell(`Il cherche la solution, essai ${i + 1}…`); const r = await say([{ role: 'user', content: q }], SYSTEM), b = main(r.text, lang);
      if (b && r.pense && (await run(lang, join(b.code, e))).ok) good.push(r); else bad++;
      if (good.length === 2 && !bad) { keep({ faciles: st.faciles + 1 }); return; } // trop facile pour lui
      if (good.length >= 2 && bad) break;
    }
    if (!good.length) { keep({ rates: st.rates + 1 }); return; } // jamais réussi : trop dur, ou test douteux
    if (!bad) { keep({ faciles: st.faciles + 1 }); return; }
    fs.appendFileSync(file(), good.map((r, i) => JSON.stringify({ id: `nuit-${name}-${i}`, mode: 'chat', source: 'nuit', model, lang, reussis: good.length, rates: bad, messages: [{ role: 'user', content: q }, { role: 'assistant', content: r.text }], pensees: [r.pense], test })).join('\n') + '\n');
    keep({ gardes: st.gardes + 1, raisonnements: st.raisonnements + good.length });
  }
  async function loop() {
    let errors = 0, error = '';
    while (on) {
      last = Date.now(); try { await one(); errors = 0; } catch (e) { if (e instanceof Stop) break; if (++errors >= 5) { error = e.message === 'fetch failed' ? 'Ollama ne répond plus.' : e.message; on = false; break; } await wait(5000 * errors); }
      keep({ secs: Math.round(count().secs + (Date.now() - last) / 1000) });
    }
    on = false; what = ''; if (blocker !== null) { powerSaveBlocker.stop(blocker); blocker = null; } send(state({ error }));
  }
  return {
    on: () => on, state,
    start(m) { if (on) return state(); model = m; on = true; fs.mkdirSync(dir(), { recursive: true }); blocker = powerSaveBlocker.start('prevent-app-suspension'); loop(); return state(); }, // le PC ne se met pas en veille pendant ce temps
    stop() { on = false; call?.abort(); },
    yield() { if (on) call?.abort(); },
    save(to) { if (!fs.existsSync(file())) throw new Error('Rien à enregistrer pour l’instant.'); fs.copyFileSync(file(), to); return count().raisonnements; },
  };
};
