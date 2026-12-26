// Mémoire : ce qu'il sait de la personne (memoire.json) et la recherche dans les anciennes discussions. Tout reste sur la machine.
const { randomUUID } = require('crypto');
const OLLAMA = 'http://127.0.0.1:11434', size = require('./taille');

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

module.exports = ({ read, write, model, active, enabled }) => {
  let store = { facts: [], done: {} }, chats = [], timer = null, ctrl = null, index = null;
  const save = () => write('memoire.json', store);
  function load(all) {
    store = { facts: [], done: {}, ...read('memoire.json', {}) };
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
    store.facts.push({ id: randomUUID(), text, at: Date.now() }); if (store.facts.length > 500) store.facts.shift();
    save(); return true;
  }
  function remove(id) { store.facts = store.facts.filter((f) => f.id !== id); save(); }
  function skip() { for (const c of chats) store.done[c.id] = c.messages.length; save(); } // ne rien apprendre de ce qui a déjà été dit
  function clear() { store.facts = []; skip(); }
  function known(query) {
    let list = store.facts;
    if (list.reduce((n, f) => n + f.text.length + 3, 0) > 4000) { // trop pour tout donner : d'abord ce qui touche au sujet, puis le plus récent
      const q = new Set(tokens(query)), rank = (f) => tokens(f.text).filter((w) => q.has(w)).length * 1e14 + f.at;
      let left = 4000; list = [...list].sort((a, b) => rank(b) - rank(a)).filter((f) => (left -= f.text.length + 3) > 0);
    }
    return 'Tu as une mémoire qui dure d’une discussion à l’autre : ne dis jamais que tu ne peux pas te souvenir.'
      + (list.length ? ` Ce que la personne t’a déjà appris sur elle :\n${list.map((f) => '- ' + f.text).join('\n')}\nSers-t’en naturellement quand c’est utile, sans le réciter ni dire que tu l’as noté. Si elle te contredit, crois-la.` : '');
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
    if (!enabled()) return { facts: '', before: '', after: '' };
    const after = orders(text, chatId);
    return { facts: known(text), before: !after && excerpts ? recall(text, chatId) : '', after };
  }

  // ---------- apprentissage ----------
  // Un peu après la discussion, si le modèle est encore chargé, il relit les nouveaux messages et note ce qui compte.
  const LEARN = `Tu tiens la mémoire d'un assistant personnel. On te donne ce qui est déjà noté sur la personne (numéroté), puis ses nouveaux messages.
Note seulement ce que LA PERSONNE dit d'elle-même et qui servira encore dans un mois : prénom, proches, lieu de vie, travail, études, matériel, projets, goûts, habitudes, décisions, façon dont elle veut qu'on lui réponde.
Ignore : les questions, les demandes du moment, ce que dit l'assistant, les suppositions, les plaisanteries, ce qui est déjà noté. N'écris jamais de mot de passe, de clé ni de numéro de carte ou de compte.
Une phrase courte et précise par information, en français, à la troisième personne (« S'appelle Léa. », « Préfère le thé au café. »).
Si une information remplace une note existante, mets le numéro de l'ancienne dans "remplace". S'il n'y a rien à retenir, renvoie des listes vides : c'est le cas le plus fréquent.`;
  const FORMAT = { type: 'object', properties: { nouveau: { type: 'array', items: { type: 'string' } }, remplace: { type: 'array', items: { type: 'integer' } } }, required: ['nouveau', 'remplace'] };
  function next() {
    for (const c of [...chats].sort((a, b) => (b.messages.at(-1)?.at || 0) - (a.messages.at(-1)?.at || 0))) {
      let i = Math.min(store.done[c.id] || 0, c.messages.length), size = 0; const lines = [];
      for (; i < c.messages.length && lines.length < 12 && size < 5000; i++) {
        const m = c.messages[i]; if (m.role !== 'user' || !m.content || SECRET.test(m.content) || KEEP.test(m.content) || DROP.test(m.content)) continue;
        const before = c.messages[i - 1]?.content, line = `${before ? `(l'assistant venait de dire : « ${cut(before.slice(-160), 160)} »)\n` : ''}La personne : ${cut(m.content, 900)}`;
        lines.push(line); size += line.length;
      }
      if (lines.length) return { c, upTo: i, lines };
      if (i > (store.done[c.id] || 0)) store.done[c.id] = i;
    }
    return null;
  }
  async function learn(left) {
    if (!enabled() || active()) return;
    const job = next(); if (!job) return;
    ctrl = new AbortController(); const mine = ctrl;
    try {
      const { models = [] } = await (await fetch(OLLAMA + '/api/ps', { signal: AbortSignal.timeout(2500) })).json();
      const use = models.find((m) => m.name === model()) || models[0]; if (!use || mine.signal.aborted) return; // jamais recharger un modèle juste pour ça
      const known = store.facts.slice(-120), snapshot = known.map((f) => f.id);
      const res = await fetch(OLLAMA + '/api/chat', { method: 'POST', signal: AbortSignal.any([mine.signal, AbortSignal.timeout(90000)]), body: JSON.stringify({
        model: use.name, stream: false, think: false, format: FORMAT, options: { num_ctx: size(use.name), num_predict: 500, temperature: 0 },
        messages: [{ role: 'system', content: LEARN }, { role: 'user', content: `Nous sommes le ${new Date().toLocaleDateString('fr-FR', { dateStyle: 'full' })}. Remplace « demain », « mardi », etc. par la vraie date.\n\nDéjà noté :\n${known.map((f, i) => `${i + 1}. ${f.text}`).join('\n') || '(rien)'}\n\nNouveaux messages :\n${job.lines.join('\n')}` }] }) });
      if (!res.ok) throw new Error(`Ollama a répondu ${res.status}`);
      const out = JSON.parse((await res.json()).message.content);
      if (mine.signal.aborted) return;
      const fresh = (Array.isArray(out.nouveau) ? out.nouveau : []).filter((t) => typeof t === 'string' && t.trim().length > 5 && t.length <= 220).slice(0, 8);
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
  return { load, setChats, context, pause, later, list: () => store.facts, add, remove, clear, skip };
};
