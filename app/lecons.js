// Ce que l'IA apprend de ses erreurs de code (lecons.json, sur cette machine). Trois sources, jamais une supposition :
// une erreur constatée par la vérification puis corrigée, un test qui ratait puis passe, ou un bug signalé par la personne et réparé ensuite. Les leçons utiles sont relues avant d'écrire du code.
const crypto = require('crypto');
const flat = (t) => String(t || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9+#.]+/g, ' ').trim(), MAX = 120;
const SECRET = /gh[pousr]_\w{10}|github_pat_|sk-[\w-]{12}|[\w-]{23,28}\.[\w-]{6,7}\.[\w-]{27,}|mot de passe|password|passwd|\btoken\s*[:=]\s*['"`]|\b(?:\d[ -]?){13,19}\b|api[ _-]?key\s*[:=]|[\w.+-]+@[\w-]+\.\w{2,}|[A-Z]:\\Users\\/i;
const LANG = { js: 'JavaScript', mjs: 'JavaScript', cjs: 'JavaScript', javascript: 'JavaScript', node: 'JavaScript', html: 'HTML', htm: 'HTML', css: 'CSS', py: 'Python', pyw: 'Python', python: 'Python', python3: 'Python', json: 'JSON' }, WEB = new Set(['JavaScript', 'HTML', 'CSS', 'JSON']);
const langOf = (n) => LANG[String(n).split('.').pop().toLowerCase()] || '';
// Une même erreur revient sous plusieurs noms : on retient la règle, pas le détail
const RULES = [
  [/incomplet ici/, 'trou', 'Écris tout le code jusqu’au bout, jamais « le reste du code ici ».'],
  [/constante \(const\)/, 'const', 'Déclare avec let, pas const, ce qui change de valeur ensuite.'],
  [/^« .+ » n’existe pas/, 'nom', 'Avant d’utiliser un nom, vérifie qu’il est bien déclaré ou importé, écrit pareil partout.'],
  [/paquet npm/, 'npm', 'N’utilise que des paquets npm qui existent vraiment.'],
  [/fichier « .+ » est demandé/, 'fichier', 'Ne demande pas un fichier que tu ne fournis pas : mets le code dans la page, ou donne le fichier.'],
  [/balise <script> n’est jamais fermée/, 'script', 'Ferme chaque balise <script>.'],
  [/aucun élément n’a l’identifiant/, 'id', 'Chaque identifiant cherché par le script doit exister dans la page, écrit pareil.'],
  [/ce bouton appelle/, 'bouton', 'Une fonction appelée par un bouton doit exister pour toute la page (pas cachée dans un module ou une autre fonction).'],
  [/boucle sans fin/, 'boucle', 'Chaque boucle doit pouvoir s’arrêter ; pour une animation, utilise requestAnimationFrame.'],
  [/existait a disparu/, 'perdu', 'Quand tu ajoutes quelque chose, garde toutes les fonctions qui existaient déjà.'],
  [/après « Rejouer »/, 'rejouer', 'Avant de relancer un jeu, arrête l’ancienne boucle (cancelAnimationFrame ou clearInterval), sinon il accélère.'],
  [/reçoit « (?:NaN|undefined) »|affiche « .*(?:NaN|undefined)/, 'nan', 'Donne une valeur de départ à chaque variable, et vérifie qu’un calcul ne donne jamais NaN.'],
  [/jeu est figé/, 'fige', 'Lance la boucle du jeu au bon moment, et redessine tout à chaque image.'],
  [/(?:page|jeu) reste vide/, 'vide', 'Dessine quelque chose dès l’ouverture, et lance le programme au chargement.'],
  [/JSON est mal écrit/, 'json', 'Un fichier JSON n’a ni commentaire ni virgule finale, et ses guillemets sont doubles.'],
  [/accolade/, 'accolade', 'Compte les accolades : chacune ouverte doit être fermée.'],
  [/faute de syntaxe|SyntaxError|IndentationError|TabError/, 'syntaxe', 'Relis la syntaxe avant de répondre : parenthèses, accolades, guillemets, indentation.'],
];
const short = (l) => { const t = String(l || '').trim().replace(/(["'`])((?:(?!\1).){31,})\1/g, '$1…$1').replace(/\s+/g, ' '); return !t || t.length > 130 || SECRET.test(t) ? '' : t; };
// La ligne fautive et celle qui la remplace
function swap(was, now, line, name = '') {
  const A = was.split('\n'), B = now.split('\n'), inA = new Set(A.map((x) => x.trim())), inB = new Set(B.map((x) => x.trim())); let at = -1; const gone = (l) => l?.trim() && !inB.has(l.trim()) && (!name || l.includes(name)); for (const d of [0, 1, -1, 2, -2, 3, -3]) { const l = A[line - 1 + d]; if (line && gone(l)) { at = line - 1 + d; break; } } if (at < 0 && name) at = A.findIndex(gone); if (at < 0) return null; // la ligne doit parler du nom en cause
  const words = (x) => new Set(x.match(/[\p{L}_$][\p{L}\p{N}_$]*/gu) || []), W = words(A[at]); let best = '', top = 0.34; for (const l of B) { if (!l.trim() || inA.has(l.trim())) continue; const V = words(l); let n = 0; for (const w of W) if (V.has(w)) n++; const s = n / Math.max(1, Math.max(W.size, V.size)); if (s > top) { top = s; best = l; } }
  const a = short(A[at]), b = short(best); return a && b && a !== b ? { a, b } : null;
}
const LIBS = /(?:require\(\s*|from\s+|^\s*import\s+)["'`]?(@?[\w./-]+)/gm, libs = (t) => [...new Set([...String(t).matchAll(LIBS)].map((m) => flat(m[1]).split(' ')[0]).filter((x) => x.length > 2 && !/^\./.test(x)))].slice(0, 12);
// La phrase où le modèle dit lui-même ce qui n'allait pas
const WHY = /\b(?:probl[eè]me|erreur|bug|venait|vient de|cause|manquait|oubli|parce qu|n['’]était|n['’]avait|au lieu|il fallait|ne (?:pouvait|marchait|fonctionnait))/i;
function reason(t) { const s = String(t).split('```')[0].replace(/[*_#>`]+/g, '').replace(/\s+/g, ' ').match(/[^.!?]+(?:\.(?=\S)[^.!?]+)*[.!?]+/g) || []; const l = s.map((x) => x.trim()).find((x) => x.length > 24 && x.length < 230 && WHY.test(x) && !/\?$|\baucune? (?:erreur|problème|bug)|\b(?:désolé|excuse)/i.test(x)); return l && !SECRET.test(l) ? l : ''; }
const COMPLAIN = /\b(?:marche|marchent|fonctionne|fonctionnent|demarre|s ouvre|s affiche|affiche|lance|bouge|charge|repond|clique|va) (?:toujours )?(?:pas|plus|mal|rien)\b|\bbugs?\b|\bbugue?\b|\bplante\b|\berreurs?\b|\bcrash|\bcasse\b|\brien ne\b/, HAPPY = /\b(?:ca marche|marche (?:bien|nickel|super|maintenant)|nickel|parfait|merci|super|genial|top|bravo|c est bon|excellent|cool)\b/;

module.exports = ({ read, write }) => {
  const load = () => { const s = read('lecons.json', {}); return { on: s.on !== false, list: Array.isArray(s.list) ? s.list : [] }; }, save = (s) => write('lecons.json', s), wait = new Map();
  function put(o) { // la même erreur une deuxième fois : elle compte plus
    const s = load(); if (!s.on) return 0; const old = s.list.find((x) => x.key === o.key), now = Date.now();
    if (old) { old.n++; old.at = now; for (const k of ['tags', 'words']) old[k] = [...new Set([...(o[k] || []), ...(old[k] || [])])].slice(0, k === 'tags' ? 12 : 24); if (o.ex) old.ex = [o.ex, ...(old.ex || []).filter((x) => x.a !== o.ex.a)].slice(0, 3); if (o.names) old.names = [...new Set([...o.names, ...(old.names || [])])].slice(0, 5); old.net = old.net && o.net; }
    else { s.list.push({ id: crypto.randomUUID(), n: 1, at: now, ...o, ex: o.ex ? [o.ex] : [] }); if (s.list.length > MAX) { const worst = s.list.filter((x) => x.src !== 'toi').sort((a, b) => a.n - b.n || a.at - b.at)[0]; s.list = s.list.filter((x) => x !== (worst || s.list[0])); } }
    save(s); return 1;
  }
  const bag = (q) => [...new Set(flat(q).split(' ').filter((w) => w.length > 3))].slice(0, 16);
  return {
    // solved : [{ error: { file, line, msg }, was, now }], le texte du fichier avant et après la correction
    healed(solved, question, net = false) {
      const done = new Set(); let n = 0; for (const { error: e, was, now } of solved || []) {
        const r = RULES.find(([x]) => x.test(e.msg)), msg = e.msg.replace(/^(?:au lancement|erreur quand on s’en sert) : /, '').slice(0, 200), lang = langOf(e.file); if (!r && SECRET.test(msg)) continue;
        const key = `${/^(?:nom|syntaxe|trou)$/.test(r?.[1]) ? lang : ''}|${r ? r[1] : flat(msg.replace(/['"«`][^'"»`]*['"»`]/g, '@')).replace(/\d+/g, '0')}`; if (done.has(key)) continue; done.add(key); const name = (/« ([^»]{2,40}?)(?:\(\))? »/.exec(e.msg) || [])[1], ex = swap(was || '', now || '', e.line, name);
        n += put({ key, lang, rule: r ? r[2] : `Évite cette erreur : ${msg}`, plain: !!r, net, src: 'verif', tags: libs(was), words: bag(question), ...(ex && { ex }), ...(name && !SECRET.test(name) && r?.[1] !== 'fichier' && { names: [name] }) });
      } return n;
    },
    tested(why, lang, code, question, net = false) { const t = reason(why); return t ? put({ key: 'dit|' + flat(t).slice(0, 80), lang: LANG[lang] || '', rule: t, net, src: 'test', tags: libs(code), words: bag(question) }) : 0; },
    // Chaque message : un bug signalé, puis réparé, devient une leçon seulement si la personne ne se plaint plus au message suivant
    heard(said, last, reply, net = false) {
      if (!load().on) return 0; const n = flat(said).slice(0, 700), bad = COMPLAIN.test(n) && !/\b(?:pas|plus|aucune?|sans) (?:de |d )?(?:bugs?|erreurs?)\b/.test(n), k = String(last || '').slice(0, 160), p = wait.get(k); let got = 0;
      if (p) { wait.delete(k); if (!bad && Date.now() - p.t < 864e5) got = put(p.o); }
      if (bad && /```/.test(last || '') && /```/.test(reply || '')) { const t = reason(reply), code = (/```([\w+#]*)[^\n]*\n([\s\S]*?)```/.exec(reply) || []); if (t) { wait.set(String(reply).slice(0, 160), { t: Date.now(), o: { key: 'dit|' + flat(t).slice(0, 80), lang: LANG[(code[1] || '').toLowerCase()] || '', rule: t, net, src: 'signale', tags: libs(code[2] || ''), words: bag(said) } }); if (wait.size > 30) wait.delete(wait.keys().next().value); } }
      return got;
    },
    // Ce qu'il relit avant de coder : les leçons qui touchent à cette demande, les plus répétées d'abord. En ligne, rien qui vienne de fichiers de la machine.
    tips(text, { net = false, room = 1300 } = {}) {
      const s = load(); if (!s.on || !s.list.length) return ''; const t = String(text || '').slice(-24000), n = ` ${flat(t.slice(-6000))} `, tags = new Set(libs(t)), langs = new Set([...t.matchAll(/```(\w+)/g)].map((m) => LANG[m[1].toLowerCase()]).concat([...t.matchAll(/\b[\w-]+\.(html?|js|mjs|cjs|css|pyw?|json)\b/gi)].map((m) => LANG[m[1].toLowerCase()])).filter(Boolean));
      if (/ python | pygame | tkinter /.test(n)) langs.add('Python'); if (/ (?:javascript|node|bot discord|discord\.js) /.test(n)) langs.add('JavaScript'); if (/ (?:html|site|page web|jeu web|css) /.test(n)) langs.add('HTML'); const web = [...langs].some((l) => WEB.has(l)), py = langs.has('Python');
      const score = (x) => { if (x.src === 'toi') return 100; if (langs.size && x.lang && !(WEB.has(x.lang) ? web : x.lang === 'Python' ? py : true)) return -1; return (x.lang && langs.size ? 2 : 0) + (x.tags || []).filter((g) => tags.has(g) || n.includes(` ${g} `)).length * 3 + Math.min(3, (x.words || []).filter((w) => n.includes(` ${w} `)).length) + Math.min(4, x.n) + (Date.now() - x.at < 30 * 864e5 ? 1 : 0); };
      const out = []; let left = room; for (const { x } of s.list.filter((x) => !net || x.plain || x.net || x.src === 'toi').map((x) => ({ x, s: score(x) })).filter((y) => y.s >= 2).sort((a, b) => b.s - a.s || b.x.at - a.x.at)) {
        const more = net && !x.net ? '' : x.ex?.[0] ? ` Tu avais écrit \`${x.ex[0].a}\`, il fallait \`${x.ex[0].b}\`.` : x.names?.length ? ` Déjà raté avec : ${x.names.slice(0, 3).join(', ')}.` : '', l = `- ${x.lang && x.src !== 'toi' ? x.lang + ' : ' : ''}${x.rule}${more}${x.n > 2 ? ` (déjà fait ${x.n} fois : fais très attention)` : ''}`; if (l.length > left) continue; left -= l.length; out.push(l); if (out.length >= 8) break; }
      return out.length ? `\n\nCe que tu as appris de tes erreurs de code passées. Applique-le sans en parler :\n${out.join('\n')}` : '';
    },
    list: () => { const s = load(); return { on: s.on, list: [...s.list].sort((a, b) => b.at - a.at).map(({ id, rule, lang, n, at, src, ex, names }) => ({ id, rule, lang, n, at, src, ex: ex?.[0], names })) }; },
    set: (on) => { const s = load(); s.on = !!on; save(s); }, remove: (id) => { const s = load(); s.list = s.list.filter((x) => x.id !== id); save(s); }, clear: () => { const s = load(); s.list = []; save(s); wait.clear(); },
    add: (t) => { t = String(t || '').trim().replace(/\s+/g, ' ').slice(0, 240); if (t.length > 3 && !SECRET.test(t)) put({ key: 'toi|' + flat(t).slice(0, 80), lang: '', rule: t, net: true, src: 'toi', tags: [], words: [] }); },
  };
};
Object.assign(module.exports, { reason, swap });
