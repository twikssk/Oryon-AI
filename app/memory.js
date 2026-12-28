// Mémoire : ce qu'il sait de la personne (memoire.json) et la recherche dans les anciennes discussions. Tout reste sur la machine.
const { randomUUID } = require('crypto');
const OLLAMA = 'http://127.0.0.1:11434', size = require('./taille'), eco = require('./economie');

const flat = (t) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const STOP = new Set(('a ai aie as au aussi autre aux avec avoir avait avais bien bon bonjour c ca car ce cela ces cet cette ceux chez comme comment d dans de deja des dire dis dit donc dont du elle elles en encore entre es est et etait etais ete etre eu faire fais fait faut fois font hier il ils j je jour l la le les leur lui m ma mais me meme mes moi mon n ne nous on ont ou oui par parle parler pas peu peut peux plus pour pourquoi qu quand que quel quelle quelles quels qui quoi rien s sa salut sais sait sans se ses si sois son sont souviens sur t ta te tes toi ton tous tout toute tres trop tu un une va vais vas vers veut veux vois voir vos votre vous y merci stp ok rappelle rappelles derniere discute'
  + ' the a an and or of to in on for with is are was were be been it its this that these those i you he she we they me my your what when where who how why do does did can could would should have has had not no yes please about from').split(' '));
const stem = (w) => { if (w.length > 4) w = w.replace(/(?:aient|ais|ait|ent|er|ez|es|s|x|e)$/, ''); return w.slice(0, 7); };
const tokens = (t) => flat(t).split(' ').filter((w) => w.length > 1 && !STOP.has(w)).map(stem);
// Jamais de mot de passe, de clé ou de numéro de carte dans la mémoire.
const SECRET = /gh[pousr]_\w{10}|github_pat_|sk-[\w-]{12}|mot de passe|password|passwd|\bcvv\b|code pin|\b(?:\d[ -]?){13,19}\b|\bapi[ _-]?key/i;

const ASKS = /\btu te (?:souvien|rappel)|\bte souviens tu|\brappelle moi (?:ce|de quoi|l|d|quel|comment)|\bon (?:a|avait|en a) (?:deja )?(?:parle|dit|discute|fait|vu|decide|choisi)|\bje t (?:ai|avais|en ai)(?: deja)? (?:dit|parle|demande|raconte|explique)|\bla derniere fois|\bl autre (?:jour|fois)|\bdo you remember|\blast time|\bwe (?:talked|discussed)/;
const KEEP = /^(?:(?:ok|hey|et|alors|stp|oryon|orion|s'il te pla[iî]t)[ ,]+)*(?:souviens[- ]toi(?: bien)?|rappelle[- ]toi(?: bien)?|retiens(?: bien)?|m[ée]morise|note|garde en m[ée]moire|n['’]oublie (?:pas|jamais)|remember)(?:\s*[:,]\s*|\s+(?:que\s+|qu['’]|that\s+))(.{3,300})/is;
const DROP = /^(?:(?:ok|hey|et|alors|stp|oryon|orion)[ ,]+)*(?:oublie|efface de ta m[ée]moire|supprime de ta m[ée]moire|enl[eè]ve de ta m[ée]moire|forget)\s+(?:le fait\s+)?(?:que\s+|qu['’]|that\s+|ce que je t['’]ai dit (?:sur|de|à propos de)\s+)?(.{3,300})/is;

// Seul ce que la personne écrit clairement sur elle compte : « j'habite à Lyon », pas « montre-moi Lyon ». Renvoie ces phrases-là, sans les questions ni les ordres.
const SELF = new RegExp('\\b(?:' + ['je m appelle', '(?:mon|ma) (?:prenom|nom|pseudo|surnom|anniversaire|metier|travail|boulot|copine|copain|femme|mari|pere|mere|frere|soeur|fils|fille|chien|chat|voiture|pc|ordi|ville|equipe|ecole|jeu|film|projet|objectif|passion)', 'mes (?:parents|enfants|freres|soeurs|chiens|chats|etudes|passions|amis)', 'j habite', 'je vis', 'je viens d(?:e|u|es)?', 'je suis (?:ne|nee|de|du|un|une|au|en|etudiant|etudiante|lyceen|lyceenne|vegetarien|vegetarienne|vegan|gaucher|gauchere|developpeur|developpeuse|marie|mariee|celibataire|fan)', 'j ai (?:\\d+ ans|une?|des|deux|trois|quatre|demenage|achete|commence|arrete|change|toujours|jamais)', 'je (?:travaille|bosse|joue|code|conduis|collectionne|parle|supporte|fume|roule|prefere|deteste|kiffe|pars|demenage|prepare|cherche|passe)', 'j (?:etudie|aime|adore|utilise|ecoute|apprends)', 'je fais (?:du|de la|de l|des|un|une|mes)', 'je (?:ne )?(?:mange|bois|supporte|aime|fume|conduis) (?:pas|plus|jamais)', 'je vais (?:partir|demenager|passer|commencer)', '(?:reponds|parle|tutoie|vouvoie|appelle) moi', 'je veux que tu (?:me|m|repondes|parles|dises)'].join('|') + ')\\b');
const NOTME = /\b(?:bugs?|erreurs?|problemes?|questions?|soucis?|en train|pas sur|sure? que|perdue?|message|fichier|dossier|fenetre|ecran|page|capture|image|photo|playlist)\b/, ORDER = /^(?:(?:ok|oryon|orion|bon|allez|et|stp|hey) )*(?:montre|affiche|ouvre|lance|mets?|cherche|trouve|fais|fait|cree|dis|donne|joue|ecris|explique|transforme|coupe|ferme|arrete|va|zoome|traduis|resume|corrige|ajoute|enleve|change)\b/;
const mine = (text) => String(text).replace(/```[\s\S]*?(?:```|$)/g, ' ').split(/(?<=[.!?\n])\s+|\n+/).map((s) => s.trim()).filter((s) => { const n = flat(s); return s.length < 400 && !/\?\s*$/.test(s) && !/^(?:est ce|qui|que|quoi|quel|quelle|comment|pourquoi|ou|combien|quand|si)\b/.test(n) && !ORDER.test(n) && SELF.test(n) && !NOTME.test(n); });
// Une note doit venir mot pour mot d'une de ces phrases : chaque nom propre, chaque nombre et presque tous les mots
const LINK = new Set(tokens('habite vit réside vient originaire appelle prénomme nomme joue aime adore apprécie préfère déteste travaille bosse étudie possède utilise conduit parle est a ans âge âgé née métier intéresse passionné veut souhaite demande réponse prévoit part partir déménagé acheté cherche fait pratique personne actuellement ville'));
const backed = (note, said) => { const n = tokens(note).filter((w) => !LINK.has(w)), names = (note.replace(/^\S+/, '').match(/\p{Lu}[\p{L}\p{N}-]+|\d+/gu) || []).map(flat); return said.some((s) => { const S = new Set(tokens(s)), f = ` ${flat(s)} `; return names.every((x) => f.includes(` ${x} `)) && n.filter((w) => S.has(w)).length >= Math.max(n.length ? 1 : 0, n.length * 0.7) && (n.length > 0 || names.length > 0); }); };

// Une note peut être une consigne (« wallah à la fin des phrases ») ou un nom à utiliser, pas juste une info : elle se suit à chaque réponse. Renvoie l'ordre à donner au modèle, ou ''.
function wish(t) {
  t = String(t).trim().replace(/^Demande de retenir \([^)]*\) : «\s*(?:que |qu['’])?(.*?)\s*»$/s, '$1').replace(/[.!\s]+$/, ''); let m; const any = /^(?:une?|des|du|quelque|toujours une?) /i, quoted = (x) => `« ${x.replace(/^["'«“\s]+|["'»”\s]+$/g, '')} »`;
  if ((m = /^(?:(?:mon|ton|son) (?:pr[ée]nom|nom|pseudo|surnom)(?: c['’ ]?est| est| et|\s*:)|je m['’ ]?appel+e?|je suis appel[ée]e?|appel+e?[- ]moi|s['’]appel+e)\s+(?!comment\b|pas\b)(.{2,40})$/i.exec(t))) return `La personne s’appelle ${quoted(m[1])} : utilise ce nom quand tu t’adresses à elle.`;
  if ((m = /^(?:(?:dis|dit|mets?|ajoute|rajoute|[ée]cris|place|toujours|tu dis|que tu dises)(?: toujours)? )?(.{1,40}?),? (?:[aà]|en) (?:la )?fin (?:de |des |d['’])(?:toutes? |chaque |chacune de |tes |les )*(?:phrases?|r[ée]ponses?|messages?)(?: toujours| [aà] chaque fois)?$/i.exec(t)) && !any.test(m[1])) return `Termine ${/phrase/i.test(t) ? 'chaque phrase' : 'chaque réponse'} par ${quoted(m[1])}, avant le point.`;
  if ((m = /^(?:(?:dis|dit|mets?|ajoute|rajoute|[ée]cris|place|toujours)(?: toujours)? )?(.{1,40}?),? au d[ée]but (?:de |des |d['’])(?:toutes? |chaque |tes |les )*(?:phrases?|r[ée]ponses?|messages?)$/i.exec(t)) && !any.test(m[1])) return `Commence ${/phrase/i.test(t) ? 'chaque phrase' : 'chaque réponse'} par ${quoted(m[1])}.`;
  return /^(?:toujours|jamais|ne (?:dis|parle|mets|fais|r[ée]ponds|me)|r[ée]ponds|parle(?:[- ]moi| comme| en mode| avec)|tutoie|vouvoie|sois|arr[êe]te de|(?:commence|termine|finis) (?:tes|chaque|toujours|par)|dis (?:toujours|moi)|fais (?:toujours|des (?:phrases|r[ée]ponses|blagues))|(?:il faut|je veux) que tu)\b|\b(?:tes|les|des) (?:r[ée]ponses|phrases)\b/i.test(t) ? `Consigne de la personne : ${quoted(t)}.` : '';
}
module.exports = ({ read, write, model, active, enabled }) => {
  let store = { facts: [], done: {} }, chats = [], timer = null, ctrl = null, index = null;
  const save = () => write('memoire.json', store);
  function load(all) {
    store = { facts: [], done: {}, ...read('memoire.json', {}) };
    if (!store.sain) { // une seule fois : les notes prises toutes seules avant ce contrôle n'étaient pas fiables. Elles partent dans une copie, celles écrites par la personne restent.
      const guess = (f) => /^\p{Lu}.*\.$/su.test(f.text) && !/^Demande de retenir/.test(f.text), out = store.facts.filter(guess); if (out.length) write('memoire-avant.json', out); store.facts = store.facts.filter((f) => !guess(f)); store.sain = 1; store.done = Object.fromEntries(all.filter((c) => c.id).map((c) => [c.id, c.messages.length])); save();
    }
    let changed = false; for (const c of all) if (!c.id) { c.id = randomUUID(); changed = true; }
    chats = all; return changed;
  }
  function setChats(all) { chats = all; index = null; }

  // ---------- ce qu'il sait ----------
  const alike = (a, b) => { const A = new Set(tokens(a)), B = new Set(tokens(b)); let n = 0; for (const w of A) if (B.has(w)) n++; return n / Math.max(1, Math.min(A.size, B.size)); };
  function add(text) {
    text = text.trim().replace(/\s+/g, ' ').slice(0, 300);
    if (text.length < 3 || SECRET.test(text)) return false;
    if (store.facts.some((f) => flat(f.text) === flat(text))) return false;
    store.facts.push({ id: randomUUID(), text, at: Date.now(), ...(/\btoujours\b|tout le temps|[aà] chaque (?:r[ée]ponse|message)/i.test(text) && wish(text) && { on: true }) }); if (store.facts.length > 500) store.facts.shift();
    save(); return true;
  }
  function remove(id) { store.facts = store.facts.filter((f) => f.id !== id); save(); }
  function skip() { for (const c of chats) store.done[c.id] = c.messages.length; save(); } // ne rien apprendre de ce qui a déjà été dit
  function clear() { store.facts = []; skip(); }
  // Rappelé à la fin du message : un petit modèle oublie vite ce qui est dit au début
  const now = new Map(), wishes = (chatId) => { const l = [...new Set([...store.facts.filter((f) => f.on).map((f) => wish(f.text)), ...(now.get(chatId) || [])].filter(Boolean))].slice(-12); return l.length ? `\n\n[Pour cette réponse, sans en parler : ${l.join(' ').slice(0, 1200)} Ne le fais pas à l’intérieur d’un code, ni dans un texte destiné à quelqu’un d’autre.]` : ''; };
  // « réponds comme un pirate » dit dans la discussion : ça vaut pour cette discussion. « suis mes consignes » réveille celles de la mémoire, « parle normalement » arrête tout.
  function manner(text, chatId) {
    const n = flat(text), t = String(text).trim(); if (t.length > 160) return '';
    if (/^(?:(?:ok|bon|allez|maintenant|stp|oryon) )*(?:(?:re)?parle|repond[s]?|(?:re)?ecris)(?: moi)? (?:normalement|normal|comme avant|comme d habitude)\b|\b(?:arrete|stop|desactive|ne suis plus|plus besoin)\b.*\b(?:consignes?|de parler comme|de dire|de finir|de terminer|de commencer|de m appeler|avec les?)\b/.test(n)) { const had = store.facts.some((f) => f.on) || now.has(chatId); now.delete(chatId); store.facts = store.facts.map(({ on, ...f }) => f); save(); return had ? '\n\n[La personne ne veut plus de façon de parler spéciale : réponds normalement à partir de maintenant, sans imiter tes messages précédents. Confirme en quelques mots.]' : ''; }
    if (/^(?:(?:ok|bon|allez|maintenant|stp|oryon|tu peux) )*(?:suis|suivre|active[rs]?|applique[rs]?|respecte[rs]?|utilise[rs]?|fais|remets?)(?: toujours)? (?:mes|les|la|ma) consignes?\b|\bcomme (?:c est (?:ecrit|note|marque) )?dans (?:ta|la) memoire\b/.test(n)) { store.facts = store.facts.map((f) => (wish(f.text) ? { ...f, on: true } : f)); save(); return store.facts.some((f) => f.on) ? '' : '\n\n[Aucune consigne n’est notée dans ta mémoire : dis-le, et propose d’en ajouter une dans Réglages > Mémoire.]'; }
    if (/\?$/.test(t) || !/^(?:(?:ok|bon|allez|maintenant|stp|oryon|et|tu peux|je veux que tu) )*(?:appel+e?s? moi|parle[s]?(?: moi)? (?:comme|en mode|avec)|repond[s]?(?: moi)? (?:toujours|comme|en mode|avec)|sois|tutoie|vouvoie|(?:dis|dises|mets?|mettes|ajoute[s]?|fini[st]?|finisses|termine[s]?|commence[s]?|rajoute[s]?)\b.*\b(?:phrases?|reponses?|messages?)$)/.test(n)) return '';
    const bare = t.replace(/^(?:(?:ok|bon|allez|maintenant|stp|oryon|et|tu peux|je veux que tu)[ ,]+)+/i, ''), w = wish(bare) || `Consigne de la personne : « ${bare.replace(/[.!\s]+$/, '')} ».`; now.set(chatId, [...new Set([...(now.get(chatId) || []), w])].slice(-5)); if (now.size > 60) now.delete(now.keys().next().value); return '';
  }
  function known(query) {
    const kept = store.facts.filter((f) => !f.on && wish(f.text)).slice(-12); let list = store.facts.filter((f) => !wish(f.text));
    if (list.reduce((n, f) => n + f.text.length + 3, 0) > 4000) { // trop pour tout donner : d'abord ce qui touche au sujet, puis le plus récent
      const q = new Set(tokens(query)), rank = (f) => tokens(f.text).filter((w) => q.has(w)).length * 1e14 + f.at;
      let left = 4000; list = [...list].sort((a, b) => rank(b) - rank(a)).filter((f) => (left -= f.text.length + 3) > 0);
    }
    return 'Tu as une mémoire qui dure d’une discussion à l’autre : ne dis jamais que tu ne peux pas te souvenir.'
      + (list.length ? ` Ce que la personne t’a déjà appris sur elle :\n${list.map((f) => '- ' + f.text).join('\n')}\nSers-t’en naturellement quand c’est utile, sans le réciter ni dire que tu l’as noté. Si elle te contredit, crois-la.` : '')
      + (kept.length ? `\nNoté aussi, mais à ne faire QUE si elle te le demande : ${kept.map((f) => `« ${f.text} »`).join(', ')}. En attendant, parle normalement.` : '');
  }

  // ---------- anciennes discussions ----------
  function build() {
    const docs = [], df = new Map();
    for (const c of chats) c.messages.forEach((m, i) => {
      if (m.role !== 'user' || !m.content || SECRET.test(m.content)) return;
      const r = c.messages[i + 1], answer = r?.role === 'assistant' && !SECRET.test(r.content || '') ? r.content || '' : '';
      const mine = tokens(m.content), words = new Set([...mine, ...tokens(answer.slice(0, 1500))]);
      for (const w of words) df.set(w, (df.get(w) || 0) + 1);
      docs.push({ c, i, q: m.content, answer, mine: new Set(mine), words, at: m.at || 0 });
    });
    return { docs, df };
  }
  const when = (at) => (at ? 'le ' + new Date(at).toLocaleString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) : 'date inconnue');
  const cut = (t, n) => { t = t.replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n) + '…' : t; };
  const day = (n) => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime() - n * 864e5; };
  function recall(query, chatId) {
    index ||= build(); const n = flat(query), asks = ASKS.test(n);
    // Ce que le modèle a déjà sous les yeux (les 20 derniers messages de cette discussion) n'est pas répété.
    const docs = index.docs.filter((d) => d.c.id !== chatId || d.i < d.c.messages.length - 20);
    const q = [...new Set(tokens(query))].filter((w) => !/^(?:matin|soir|semain|autr)$/.test(w)), N = Math.max(1, index.docs.length);
    let found = docs.map((d) => {
      const hit = q.filter((w) => d.words.has(w));
      const score = hit.reduce((s, w) => s + Math.log(1 + N / (index.df.get(w) || 1)) * (d.mine.has(w) ? 1.5 : 1), 0);
      const rare = hit.some((w) => w.length > 4 && index.df.get(w) <= Math.max(3, N * 0.04));
      return { d, score, ok: asks ? hit.length > 0 : hit.length >= 2 && hit.length >= q.length * 0.34 && rare || (hit.length === 1 && q.length <= 2 && rare) };
    }).filter((x) => x.ok).sort((a, b) => b.score - a.score || b.d.at - a.d.at).slice(0, 4).map((x) => x.d);
    if (asks) { // « de quoi on a parlé hier ? »
      const span = /\bavant hier\b/.test(n) ? [day(2), day(1)] : /\bhier\b|\byesterday\b/.test(n) ? [day(1), day(0)] : /\bce matin\b|\baujourd hui\b|\btout a l heure\b/.test(n) ? [day(0), Infinity] : /\bsemaine derniere\b/.test(n) ? [day(14), day(0)] : null;
      if (span) { const then = docs.filter((d) => d.at >= span[0] && d.at < span[1]); found = [...found.filter((d) => then.includes(d)), ...then.slice(-8)]; }
      else if (!found.length && !q.length) found = [...docs].sort((a, b) => b.at - a.at).slice(0, 5);
    }
    found = [...new Set(found)].slice(0, 6).sort((a, b) => a.at - b.at);
    if (!found.length) return asks ? '[Aucun souvenir retrouvé à ce sujet : dis-le franchement, n’invente rien.]\n\n' : '';
    return `[Extraits de vos anciennes discussions, pour t’aider à te souvenir. Sers-toi seulement de ce qui est utile à la demande, et n’invente rien de plus.\n${found.map((d) => `• ${when(d.at)}. La personne : « ${cut(d.q, 350)} »${d.answer ? ` Toi : « ${cut(d.answer, 350)} »` : ''}`).join('\n')}]\n\n`;
  }

  // « Souviens-toi que… » et « oublie que… » : pris en compte tout de suite.
  function orders(text, chatId) {
    let m;
    if ((m = text.match(KEEP))) {
      if (SECRET.test(m[1])) return '\n\n[Tu ne gardes jamais de mot de passe, de clé ou de numéro de carte en mémoire : dis-le simplement.]';
      add(`Demande de retenir (${new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}) : « ${m[1].trim().replace(/[.!]+$/, '')} »`);
      return '\n\n[C’est noté dans ta mémoire pour toujours : confirme-le en quelques mots.]';
    }
    if ((m = text.match(DROP)) && !/^(?:ça|ca|tout|it|that|pas)\b[ .!]*$/i.test(m[1])) {
      const gone = tokens(m[1]).length ? store.facts.filter((f) => alike(m[1], f.text) >= 0.6) : [];
      store.facts = store.facts.filter((f) => !gone.includes(f));
      const c = chats.find((x) => x.id === chatId); if (c) store.done[c.id] = c.messages.length + 2; // ne pas le réapprendre juste après
      save();
      return gone.length ? `\n\n[Effacé de ta mémoire : ${gone.map((f) => f.text).join(' ; ')}. Confirme-le en quelques mots, sans répéter l’information.]`
        : '\n\n[Rien de tel dans ce que tu as noté sur la personne. Dis-le, et précise qu’elle peut tout voir dans Réglages > Mémoire.]';
    }
    return '';
  }
  function context(text, chatId, excerpts) {
    if (!enabled()) return { facts: '', before: '', after: '', wish: '' };
    const after = orders(text, chatId) || manner(text, chatId);
    return { facts: known(text), before: !after && excerpts ? recall(text, chatId) : '', after, wish: wishes(chatId) };
  }

  // ---------- apprentissage ----------
  // Un peu après la discussion, si le modèle est encore chargé, il relit les nouveaux messages et note ce qui compte.
  const LEARN = `Tu tiens la mémoire d'un assistant personnel. On te donne ce qui est déjà noté sur la personne (numéroté), puis ses nouveaux messages.
Note seulement ce que LA PERSONNE dit d'elle-même et qui servira encore dans un mois : prénom, proches, lieu de vie, travail, études, matériel, projets, goûts, habitudes, décisions, façon dont elle veut qu'on lui réponde.
Recopie ses mots exacts, sans rien deviner ni compléter.
Ignore : les questions, les demandes du moment, ce que dit l'assistant, les suppositions, les plaisanteries, ce qui est déjà noté. N'écris jamais de mot de passe, de clé ni de numéro de carte ou de compte.
Une phrase courte et précise par information, en français, à la troisième personne (« S'appelle Léa. », « Préfère le thé au café. »).
Si une information remplace une note existante, mets le numéro de l'ancienne dans "remplace". S'il n'y a rien à retenir, renvoie des listes vides : c'est le cas le plus fréquent.`;
  const FORMAT = { type: 'object', properties: { nouveau: { type: 'array', items: { type: 'string' } }, remplace: { type: 'array', items: { type: 'integer' } } }, required: ['nouveau', 'remplace'] };
  function next() {
    for (const c of [...chats].sort((a, b) => (b.messages.at(-1)?.at || 0) - (a.messages.at(-1)?.at || 0))) {
      let i = Math.min(store.done[c.id] || 0, c.messages.length), size = 0; const lines = [], said = [];
      for (; i < c.messages.length && lines.length < 12 && size < 5000; i++) {
        const m = c.messages[i]; if (m.role !== 'user' || !m.content || SECRET.test(m.content) || KEEP.test(m.content) || DROP.test(m.content) || m.voice) continue; // à l'oral, un mot mal entendu ne doit pas devenir un souvenir
        for (const s of mine(m.content)) { lines.push(`La personne : ${s}`); said.push(s); size += s.length; }
      }
      if (lines.length) return { c, upTo: i, lines, said };
      if (i > (store.done[c.id] || 0)) store.done[c.id] = i;
    }
    return null;
  }
  async function learn(left) {
    if (!enabled() || active() || eco.cpu) return; // jamais pendant un jeu
    const job = next(); if (!job) return;
    ctrl = new AbortController(); const mine = ctrl;
    try {
      const { models = [] } = await (await fetch(OLLAMA + '/api/ps', { signal: AbortSignal.timeout(2500) })).json();
      const use = models.find((m) => m.name === model()) || models[0]; if (!use || mine.signal.aborted) return; // jamais recharger un modèle juste pour ça
      const known = store.facts.slice(-120), snapshot = known.map((f) => f.id);
      const res = await fetch(OLLAMA + '/api/chat', { method: 'POST', signal: AbortSignal.any([mine.signal, AbortSignal.timeout(90000)]), body: JSON.stringify({
        model: use.name, stream: false, think: false, format: FORMAT, keep_alive: eco.KEEP, options: { ...eco.opts(use.name), num_ctx: size(use.name), num_predict: 500, temperature: 0 },
        messages: [{ role: 'system', content: LEARN }, { role: 'user', content: `Nous sommes le ${new Date().toLocaleDateString('fr-FR', { dateStyle: 'full' })}. Remplace « demain », « mardi », etc. par la vraie date.\n\nDéjà noté :\n${known.map((f, i) => `${i + 1}. ${f.text}`).join('\n') || '(rien)'}\n\nNouveaux messages :\n${job.lines.join('\n')}` }] }) });
      if (!res.ok) throw new Error(`Ollama a répondu ${res.status}`);
      const out = JSON.parse((await res.json()).message.content);
      if (mine.signal.aborted) return;
      const fresh = (Array.isArray(out.nouveau) ? out.nouveau : []).filter((t) => typeof t === 'string' && t.trim().length > 5 && t.length <= 220 && backed(t, job.said)).slice(0, 8);
      // Une note n'est remplacée que si une nouvelle parle bien de la même chose : un petit modèle peut se tromper de numéro.
      const old = new Set((fresh.length && Array.isArray(out.remplace) ? out.remplace : []).map((n) => snapshot[n - 1]).filter(Boolean));
      store.facts = store.facts.filter((f) => !(old.has(f.id) && fresh.some((t) => alike(t, f.text) >= 0.3)));
      for (const t of fresh) if (!store.facts.some((f) => alike(t, f.text) >= 0.95)) add(t);
      store.done[job.c.id] = job.upTo; save();
      if (left > 1) timer = setTimeout(() => learn(left - 1), 4000);
    } catch (e) { if (!mine.signal.aborted) { console.error('mémoire :', e.message); store.done[job.c.id] = job.upTo; save(); } } finally { if (ctrl === mine) ctrl = null; }
  }
  const pause = () => { clearTimeout(timer); ctrl?.abort(); };
  const later = (ms = +process.env.TWIKS_MEMOIRE || 20000) => { clearTimeout(timer); timer = setTimeout(() => learn(4), ms); };
  return { load, setChats, context, pause, later, list: () => store.facts.map((f) => ({ ...f, ...(wish(f.text) && { wish: true }) })), add, remove, clear, skip, follow(id, on) { store.facts = store.facts.map(({ on: _, ...f }) => (f.id === id ? { ...f, ...(on && { on: true }) } : { ...f, ...(_ && { on: true }) })); save(); } };
};
Object.assign(module.exports, { wish, mine, backed });
