// Modèles : ceux de la machine (Ollama) et ceux en ligne (OpenRouter, une seule clé pour tous).
const { app, safeStorage } = require('electron');
const fs = require('fs'), path = require('path'), strong = require('./strong.js');

const HOME = require('./modele.js');
const OLLAMA = 'http://127.0.0.1:11434', ONLINE = process.env.TWIKS_ONLINE_API || 'https://openrouter.ai/api/v1';
const PREFIX = 'openrouter/', keyFile = path.join(app.getPath('userData'), 'cle-modeles.bin');
let cache = null, cacheAt = 0, pulling = null;

// ---------- clés ----------
// Une clé par service, chacune chiffrée dans son fichier et envoyée à ce service seulement.
const BASE = { openrouter: ONLINE, ...(strong.VIA.gemini && { gemini: process.env.TWIKS_GEMINI_API || strong.VIA.gemini.url }), groq: process.env.TWIKS_GROQ_API || strong.VIA.groq.url }, fileOf = (v) => (v === 'openrouter' ? keyFile : path.join(app.getPath('userData'), `cle-${v}.bin`));
const online = (model) => /^(?:openrouter|gemini|groq)\//.test(model), idOf = (model) => (model.startsWith(PREFIX) ? model.slice(PREFIX.length) : model);
function getKey(v = 'openrouter') { try { return safeStorage.decryptString(fs.readFileSync(fileOf(v))); } catch { return ''; } }
const keys = () => Object.fromEntries(Object.keys(BASE).map((v) => [v, !!getKey(v)]));
async function setKey(k) {
  k = k.trim(); const v = strong.keyOf(k); if (!v) return { error: `Je ne reconnais pas cette clé. ${strong.VIA.gemini ? 'Google commence par AIza ou AQ., ' : ''}OpenRouter par sk-or-, Groq par gsk_.` };
  if (!safeStorage.isEncryptionAvailable()) return { error: 'Impossible de protéger la clé sur cette machine.' };
  try {
    const res = await fetch(BASE[v] + strong.VIA[v].test, { headers: { Authorization: `Bearer ${k}` }, signal: AbortSignal.timeout(15000) });
    if (!res.ok) return { error: `Clé refusée par ${strong.VIA[v].name}.` };
  } catch { return { error: `${strong.VIA[v].name} est injoignable.` }; }
  fs.writeFileSync(fileOf(v), safeStorage.encryptString(k), { mode: 0o600 }); strong.wake();
  return { ...(await account()), added: v };
}
const removeKey = (v = 'openrouter') => { if (Object.hasOwn(BASE, v)) fs.rmSync(fileOf(v), { force: true }); return account(); };
// Envoie une demande au bon service. Une erreur porte un message clair, et met le modèle au repos s'il le faut.
async function post(model, opts, more, signal) {
  const id = idOf(model), v = strong.via(id), key = getKey(v); if (!key) throw new Error(`Ajoute ta clé ${strong.VIA[v].name} dans la fenêtre Modèles.`); let res;
  try { res = await fetch(BASE[v] + '/chat/completions', { method: 'POST', signal, headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ ...strong.body(id, opts), ...more, messages: strong.fit(id, more.messages) }) }); } catch (e) { if (signal?.aborted) throw e; strong.tire(id, strong.trouble(0, '', id)); throw new Error(`${strong.VIA[v].name} est injoignable.`); }
  if (res.ok) return res; const text = await res.text().catch(() => ''), t = strong.trouble(res.status, text, id); strong.tire(id, t); throw Object.assign(new Error(t?.text || (v === 'openrouter' && ERRORS[res.status]) || `${strong.VIA[v].name} a répondu ${res.status}`), { status: res.status, detail: text });
}
async function account() {
  const key = getKey();
  if (!key) return { hasKey: false, keys: keys() };
  try {
    const { data } = await (await fetch(ONLINE + '/key', { headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(15000) })).json();
    return { hasKey: true, keys: keys(), usage: data.usage, limit: data.limit, left: data.limit_remaining };
  } catch { return { hasKey: true, keys: keys() }; }
}

// ---------- en ligne ----------
async function catalog() {
  if (cache && Date.now() - cacheAt < 6 * 3600e3) return cache;
  const { data } = await (await fetch(ONLINE + '/models', { signal: AbortSignal.timeout(30000) })).json();
  cache = data.filter((m) => (m.architecture?.output_modalities || ['text']).join() === 'text' && +m.pricing?.prompt >= 0 && !m.id.startsWith('~') && !m.id.startsWith('openrouter/'))
    .sort((a, b) => b.created - a.created)
    .map((m) => ({ id: m.id, name: m.name, see: (m.architecture?.input_modalities || []).includes('image'), in: m.pricing.prompt * 1e6, out: m.pricing.completion * 1e6 }));
  cacheAt = Date.now();
  return cache;
}
const ERRORS = { 401: 'Clé OpenRouter refusée ou supprimée.', 402: 'Plus assez de crédit OpenRouter pour ce message.', 403: 'Ce modèle refuse la demande ou n’est pas accessible avec ta clé.', 404: 'Ce modèle n’est plus disponible.', 429: 'Trop de demandes d’un coup. Réessaie dans un instant.' };
const TU = 'Tutoie toujours la personne : « tu », jamais « vous ». Dans les autres langues, utilise aussi la forme familière. Exception : dans un mail, une lettre ou un texte destiné à quelqu’un d’autre, garde le ton adapté à cette personne.';
const TON = 'Ton : chaleureux, simple et détendu, comme un ami qui aide volontiers. Court ne veut pas dire sec. Jamais de ton supérieur, moqueur, cassant ou donneur de leçons : ne te vante pas, ne juge pas la question, ne dis pas « évidemment », « c’est pourtant simple » ni « comme je l’ai dit », et ne donne pas d’ordres. Si la personne se trompe, corrige-la avec tact. Si tu te trompes ou si tu n’es pas sûr, dis-le simplement.';
const BREF = 'Dans une discussion normale, réponds court : une ou deux phrases. À une vraie question, réponds bien et complètement : l’essentiel dès la première phrase, puis seulement les détails qui servent, en liste ou en tableau s’il y a plusieurs éléments à comparer. Donne des faits précis, sans remplissage ni introduction. Si tu n’es pas sûr d’un chiffre, d’un prix ou d’une date, dis-le au lieu de deviner. N’invente jamais une distance ni un temps de trajet entre deux lieux : si on ne te les a pas donnés, n’en parle pas. Ne répète pas ce que la personne vient de dire et n’ajoute pas de question juste pour relancer. Si tu n’as pas compris son message, dis-le gentiment et propose-lui de répéter : c’est peut-être toi qui as mal entendu. Ne parle pas de la date, du jour ni de l’heure si on ne te le demande pas. Tu ne sais pas programmer de rappel, d’alarme ni de minuteur : si on t’en demande un, dis-le en une phrase, sans jamais faire semblant.';
const CODER = 'La personne te demande du code. Donne-le complet, du début à la fin, dans un seul bloc : jamais de « … » ni de partie à compléter. Un code entier qui marche compte plus qu’une réponse courte. Respecte chaque point demandé, un par un. Si elle veut corriger ou améliorer un code de la discussion, pars exactement de ce code, garde tout ce qui marchait déjà et ne change que ce qu’elle demande. Avant de répondre, déroule le code dans ta tête : est-ce qu’il démarre, est-ce que chaque touche ou bouton agit, est-ce que l’écran se redessine, est-ce que chaque fonction écrite est bien appelée ? Pour un nouveau programme, écris son nom de fichier seul sur la ligne juste avant le bloc, par exemple `snake.html` : l’appli crée le fichier elle-même, ne demande donc pas de copier le code. Après le code, explique en quelques lignes comment s’en servir. Si on te demande seulement une explication, réponds sans réécrire tout le code.';
// La date n'est donnée au modèle que si l'échange en a besoin : sinon les petits modèles la glissent partout.
const DATED = /\b(?:date|jours?|journee|heures?|aujourd|demain|hier|matin|midi|soir|soiree|nuit|semaines?|week-?end|mois|ans?|annees?|quand|depuis|prochaine?s?|derniere?s?|bientot|age|anniversaire|noel|nouvel an|paques|ete|automne|hiver|printemps|vacances|planning|calendrier|agenda|echeance|delai|retard|rappel\w*|combien de temps|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre|20\d\d|\d+ ?h(?:\d\d)?|today|tomorrow|yesterday|tonight|morning|evening|day|days|week|month|year|time|when|birthday|christmas|now|maintenant|hoy|manana|fecha|hora|heute|morgen|gestern|datum|uhr|oggi|domani|hoje|amanha)\b/;
function clock(messages) {
  const asked = messages.filter((m) => m.role === 'user').slice(-2).map((m) => String(m.content)).join(' ').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’']/g, ' ');
  return DATED.test(asked) ? `Nous sommes le ${new Date().toLocaleString('fr-FR', { dateStyle: 'full', timeStyle: 'short' })}.` : '';
}
const today = () => `Nous sommes le ${new Date().toLocaleDateString('fr-FR', { dateStyle: 'full' })}.`;
// Une phrase mal entendue par le micro : quelle commande de l'appli voulait-elle dire ? '' si aucune
const SENS = (t) => `Message : « ${t} »\n\nLa personne veut-elle connaître une distance ou un temps de trajet vers un lieu (ville, lac, montagne, adresse…) ?\nSi oui, écris une seule ligne : DÉPART | ARRIVÉE | voiture, pied ou vélo\nRecopie les noms de lieux comme dans le message. Si le départ n’est pas dit, écris ICI. Si le moyen n’est pas dit, écris voiture.\nExemples : « ça me ferait un sacré bout de route jusqu’à Metz ? » → ICI | Metz | voiture. « Nancy Épinal à vélo, faisable en combien ? » → Nancy | Épinal | vélo.\nSinon, écris seulement NON.`;
const OUTILS = (t, screen) => `Message envoyé à un assistant : « ${t} »\nÀ l’écran : ${screen || 'rien'}.\n\nLa personne veut-elle que l’assistant FASSE une de ces choses ?\nRANDO | lieu : trouver où marcher, se promener\nVOITURE | marque ou modèle : voir une voiture en 3D\nLIEU | nom : voir une ville, un pays, un monument, une planète\nCOURS | bitcoin, or… : voir un graphique de prix\nMUSIQUE | pause, reprendre, suivante, précédente, plus fort, moins fort, couper ou paroles\nOUVRIR | nom : ouvrir une appli ou un site\nFERMER | nom : fermer une appli\nIMAGE | description : créer une image\n\nSi oui, écris une seule ligne : OUTIL | précision, avec les mots du message. Exemples : « ça me casse les oreilles ce son » → MUSIQUE | moins fort. « j’irais bien prendre l’air du côté de Metz » → RANDO | Metz.\nSi elle discute, donne son avis, pose une question ou demande une explication, ou si tu hésites, écris seulement NON.`;
async function command({ model, text, screen, signal, trajet, outils }) {
  if (!online(model)) await eco.look(false, model);
  const body = [{ role: 'user', content: outils ? OUTILS(text, screen) : trajet ? SENS(text) : `Une appli à commande vocale a entendu, sans doute mal : « ${text} »\nÀ l’écran : ${screen || 'rien'}.\n\nCommandes possibles, à compléter avec un nom :\nouvre les graphiques | ferme les graphiques | montre-moi le bitcoin (ou l’or, l’ethereum, solana, le nasdaq…) en 5 minutes | mets un TP et un SL sur l’or | montre-moi Saturne (planète) | montre-moi le système solaire | montre-moi Tokyo (ville, pays, monument) | montre-moi une Ferrari (voiture) | ouvre le garage | mets la voiture en bleu | mets les jantes en or | mets les étriers en rouge | mets un néon violet | ouvre les portes | ferme les portes | ouvre le capot | enlève l’aileron | teinte les vitres | rabaisse la voiture | zoome | dézoome | reviens au globe | mets la musique en pause | musique suivante | monte le son | baisse le son | affiche les paroles | enlève la discussion | lance la démo | ouvre YouTube | ouvre Discord\n\nSi la phrase SONNE comme une de ces commandes, écris la commande corrigée, seule. Si la personne discute, pose une question, parle d’autre chose, ou si tu hésites, écris seulement NON.` }], stop = AbortSignal.any([signal, AbortSignal.timeout((outils || trajet) && !online(model) ? 15000 : 7000)].filter(Boolean)); let t = '';
  if (online(model)) { const r = await post(model, { max: 200, fast: true }, { messages: body }, stop); t = (await r.json()).choices?.[0]?.message?.content || ''; }
  else { const demande = (doux) => fetch(OLLAMA + '/api/chat', { method: 'POST', signal: stop, body: JSON.stringify({ model, messages: body, stream: false, keep_alive: eco.KEEP, ...(doux || NOTHINK.has(model) ? {} : { think: false }), options: { ...eco.opts(model), num_ctx: size(model), num_predict: 30, temperature: 0 } }) }); let r = await demande(); if (r.status === 400) r = await demande(true); if (!r.ok) throw new Error('Ollama a répondu ' + r.status); t = (await r.json()).message?.content || ''; }
  t = t.replace(/<think>[\s\S]*?<\/think>/g, '').trim().split('\n').filter(Boolean)[0] || ''; t = t.replace(/["«»`*]/g, '').replace(/[.!]+$/, '').trim(); return /^(?:non|aucun)\b/i.test(t) || t.length < 4 || t.length > 90 ? '' : t;
}
// Un texte long en une fois (le plan 3D d'un objet, en JSON)
async function draft({ model, prompt, image, signal }) { // image : une photo à lire, en base64
  if (!online(model)) await eco.look(false, model);
  const messages = [{ role: 'user', content: !image ? prompt : online(model) ? [{ type: 'text', text: prompt }, { type: 'image_url', image_url: { url: 'data:image/jpeg;base64,' + image } }] : prompt, ...(image && !online(model) && { images: [image] }) }], stop = AbortSignal.any([signal, AbortSignal.timeout(image ? 420000 : 240000)].filter(Boolean));
  if (online(model)) { const r = await post(model, { pictured: !!image, max: 6000 }, { messages }, stop); return (await r.json()).choices?.[0]?.message?.content || ''; }
  const r = await fetch(OLLAMA + '/api/chat', { method: 'POST', signal: stop, body: JSON.stringify({ model, messages, stream: false, format: 'json', keep_alive: eco.KEEP, ...(NOTHINK.has(model) ? {} : { think: false }), options: { ...eco.opts(model), num_ctx: size(model), num_predict: 5000, temperature: 0.2 } }) }); if (!r.ok) throw new Error('modèle ' + r.status); return (await r.json()).message?.content || '';
}
// Une ligne courte et rapide : la requête à chercher sur Internet, ou rien si ce n'est pas utile.
async function query({ model, messages, sure, signal }) {
  if (!online(model)) await eco.look(false, model);
  const talk = messages.slice(-5).map((m) => `${m.role === 'user' ? 'Personne' : 'Assistant'} : ${String(m.content).slice(0, 500)}`).join('\n'), ask = `${talk}\n\n${today()} ${sure ? 'Écris la meilleure requête de recherche Internet pour répondre au dernier message de la personne.' : 'Pour bien répondre au dernier message, faut-il des informations récentes ou précises qu’on trouve sur Internet (prix, produit, entreprise, personne connue, actualité, horaires, règles, chiffres, lieu, sortie) ? Si oui, écris la requête de recherche. Si c’est une discussion, un avis personnel, un calcul, une explication générale que tu connais bien, ou une question sur la personne elle-même, écris seulement NON.'} Requête : 3 à 8 mots-clés, avec le nom exact du produit ou du sujet, et « France » si le prix ou la règle dépend du pays. Aucune information personnelle. Réponds par une seule ligne, sans guillemets.`, body = [{ role: 'user', content: ask }], stop = AbortSignal.any([signal, AbortSignal.timeout(20000)].filter(Boolean)); let t = '';
  if (online(model)) { const r = await post(model, { max: 600, fast: true }, { messages: body }, stop); t = (await r.json()).choices?.[0]?.message?.content || ''; }
  else { const r = await fetch(OLLAMA + '/api/chat', { method: 'POST', signal: stop, body: JSON.stringify({ model, messages: body, stream: false, keep_alive: eco.KEEP, ...(NOTHINK.has(model) ? {} : { think: false }), options: { ...eco.opts(model), num_ctx: size(model), num_predict: 40, temperature: 0 } }) }); if (!r.ok) return ''; t = (await r.json()).message?.content || ''; }
  t = t.replace(/<think>[\s\S]*?<\/think>/g, '').trim().split('\n').filter(Boolean).pop() || ''; t = t.replace(/^(?:requ[êe]te(?: de recherche)?|recherche)\s*:\s*/i, '').replace(/["«»`*]/g, '').trim(); return /^non\b/i.test(t) || t.length < 3 ? '' : t.slice(0, 140);
}
async function chat({ model, messages, name, memory, asked, code, coding, web, fast, signal, onText }) {
  const system = code || `Tu es ${name}, un assistant personnel. Réponds dans la langue de la personne qui te parle, simplement et en peu de mots. ${TU} ${TON} ${web ? web + ' ' + today() : coding ? CODER + (coding.tips || '') : `${BREF} ${clock(asked || messages)}`}${memory ? '\n\n' + memory : ''}`;
  const id = idOf(model), pictured = messages.some((m) => m.images), res = await post(model, { pictured, code: !!code || !!coding, fast, max: code || coding ? 16000 : 8000 }, { stream: true, messages: [{ role: 'system', content: system }, ...messages.map(({ images, ...m }) => (images ? { ...m, content: [{ type: 'text', text: m.content }, ...images.map((b) => ({ type: 'image_url', image_url: { url: 'data:image/jpeg;base64,' + b } }))] } : m))] }, signal);
  const dec = new TextDecoder(); let buf = '', cost = null, cut = false, used = '';
  for await (const part of res.body) {
    buf += dec.decode(part, { stream: true });
    const lines = buf.split('\n'); buf = lines.pop();
    for (const line of lines) {
      if (!line.startsWith('data: ') || line.startsWith('data: [DONE]')) continue;
      let d; try { d = JSON.parse(line.slice(6)); } catch { continue; }
      if (d.error) { const t = strong.trouble(+d.error.code || 500, JSON.stringify(d.error), id); strong.tire(id, t); throw new Error(t?.text || ERRORS[d.error.code] || d.error.message || 'Erreur du modèle'); }
      if (d.model) used = d.model; const t = d.choices?.[0]?.delta?.content; if (t) onText(t);
      if (d.choices?.[0]?.finish_reason === 'length') cut = true;
      if (d.usage?.cost != null) cost = d.usage.cost;
    }
  }
  used = strong.real(id, used); return { cost, cut, used: used && strong.full(used) };
}

// ---------- avec les applis connectées ----------
// Le modèle demande un outil, on l'appelle, on lui rend le résultat, et ainsi de suite jusqu'à sa réponse.
const lines = async (res, f) => { const dec = new TextDecoder(); let buf = ''; for await (const part of res.body) { buf += dec.decode(part, { stream: true }); const l = buf.split('\n'); buf = l.pop(); l.forEach((x) => x.trim() && f(x)); } if (buf.trim()) f(buf); };
const IDLE = /\b(?:je vais (?:v[ée]rifier|regarder|chercher|voir|consulter|lire|jeter|faire [çc]a)|je (?:v[ée]rifie|regarde|cherche|consulte)\b|laisse[- ]moi|un instant|je m['’]en occupe|(?:pas|aucun) (?:d['’])?acc[èe]s|je ne peux pas (?:voir|acc[ée]der|lire|consulter|ouvrir))/i;
async function withTools({ model, messages, asked, name, persona, memory, rules, box, short, signal, onText, onTool }) {
  if (!online(model)) await eco.look(false, model);
  const net = online(model), id = idOf(model);
  const system = `${net ? `Tu es ${name}, un assistant personnel. ${TU}` : `${persona}\n\n${TU}\n\nTu t'appelles ${name}.`} ${TON} ${BREF} Nous sommes le ${new Date().toLocaleString('fr-FR', { dateStyle: 'full', timeStyle: 'short' })}, fuseau ${Intl.DateTimeFormat().resolvedOptions().timeZone}. ${rules}${memory ? '\n\n' + memory : ''}`;
  const talk = [{ role: 'system', content: system }, ...messages.slice(-12).map(({ role, content }) => ({ role, content }))]; let cost = null, cut = false, wrote = false, pushed = false;
  for (let turn = 0; turn < 7; turn++) {
    const last = turn === 6, calls = []; let text = '', gap = wrote; cut = false; const add = (t) => { if (!t) return; if (gap) { onText('\n\n'); gap = false; } text += t; wrote = true; onText(t); }; if (last) talk.push({ role: 'user', content: '[Réponds maintenant avec ce que tu as trouvé.]' });
    if (net) {
      let res; try { res = await post(model, { max: 6000, fast: short }, { stream: true, messages: talk, tools: box.tools, ...(last && { tool_choice: 'none' }) }, signal); } catch (e) { if (/tool/i.test(e.detail || '') && [400, 404].includes(e.status)) throw new Error('ce modèle ne sait pas utiliser tes applis. Choisis-en un autre sous la barre de texte.'); throw e; }
      await lines(res, (l) => { if (!l.startsWith('data: ') || l.startsWith('data: [DONE]')) return; let d; try { d = JSON.parse(l.slice(6)); } catch { return; } if (d.error) throw new Error(strong.trouble(+d.error.code || 500, JSON.stringify(d.error), id)?.text || d.error.message || 'Erreur du modèle'); const m = d.choices?.[0]?.delta; add(m?.content); for (const c of m?.tool_calls || []) { let at = c.index ?? 0; if (c.id && calls[at]?.id && calls[at].id !== c.id) { const old = calls.findIndex((x) => x?.id === c.id); at = old < 0 ? calls.length : old; } const k = calls[at] ||= { id: '', name: '', args: '' }; if (c.id) k.id = c.id; if (c.extra_content) k.extra = c.extra_content;  if (c.function?.name) k.name = c.function.name; k.args += c.function?.arguments || ''; } if (d.choices?.[0]?.finish_reason === 'length') cut = true; if (d.usage?.cost != null) cost = (cost || 0) + d.usage.cost; });
    } else {
      const ask = () => fetch(OLLAMA + '/api/chat', { method: 'POST', signal, body: JSON.stringify({ model, messages: talk, ...(!last && { tools: box.tools }), stream: true, keep_alive: eco.KEEP, ...(NOTHINK.has(model) ? {} : { think: false }), options: { ...eco.opts(model), num_ctx: size(model), num_predict: short ? 700 : 3000, temperature: 0.3 } }) });
      let res = await ask(), why = res.ok ? '' : await res.text(); if (res.status === 400 && !/tool/i.test(why) && !NOTHINK.has(model)) { NOTHINK.add(model); res = await ask(); why = res.ok ? '' : await res.text(); }
      if (!res.ok) throw new Error(/tool/i.test(why) ? 'ce modèle ne sait pas utiliser tes applis. Prends qwen3.5:9b dans Modèles.' : `Ollama a répondu ${res.status}`);
      await lines(res, (l) => { const d = JSON.parse(l); if (d.error) throw new Error(d.error); add(d.message?.content); for (const c of d.message?.tool_calls || []) calls.push({ name: c.function?.name || '', args: c.function?.arguments || {} }); if (d.done_reason === 'length') cut = true; });
    }
    const list = calls.filter(Boolean).slice(0, 6);
    // « Je vais vérifier » sans rien vérifier, ou « je n'ai pas accès » alors qu'il a les outils : on le relance une fois
    if (!list.length && !last && !pushed && box.tools.length && text.length < 420 && IDLE.test(text)) { pushed = true; talk.push({ role: 'assistant', content: text }, { role: 'user', content: '[Tu n’as appelé aucun outil, alors que tu y as accès. Appelle maintenant l’outil qu’il faut, puis donne directement la réponse, sans t’excuser.]' }); continue; }
    if (!list.length || last) return { cost, cut };
    list.forEach((c, i) => { c.id ||= `appel_${turn}_${i}`; }); talk.push({ role: 'assistant', content: text, tool_calls: list.map((c) => (net ? { id: c.id, type: 'function', ...(c.extra && { extra_content: c.extra }), function: { name: c.name, arguments: c.args || '{}' } } : { function: { name: c.name, arguments: c.args } })) });
    for (const c of list) { if (signal.aborted) throw new Error('arrêt'); onTool(box.label(c.name)); let args = c.args, out; try { if (typeof args === 'string') args = JSON.parse(args || '{}'); } catch { args = null; } out = args ? await box.call(c.name, args) : 'Erreur : paramètres illisibles.'; talk.push(net ? { role: 'tool', tool_call_id: c.id, content: out } : { role: 'tool', tool_name: c.name, content: out }); }
  }
}

// ---------- sur la machine ----------
const size = require('./taille'), eco = require('./economie');
const NOTHINK = new Set(); // modèles qui refusent l'option « think »
async function warm(model) {
  await eco.look(false, model); eco.after(); return fetch(OLLAMA + '/api/generate', { method: 'POST', body: JSON.stringify({ model, keep_alive: eco.KEEP, options: { ...eco.opts(model), num_ctx: size(model) } }) }).then((r) => r.text()).catch(() => {});
}
// Réponse directe et immédiate, pour la conversation vocale : pas d'outils, pas de réflexion longue.
async function quick({ model, messages, asked, name, persona, signal, short, code, web, think, coding, info = {}, onThink, onText }) {
  const system = code || `${persona}${/tuto[iy]|vouvo/i.test(persona) ? '' : '\n\n' + TU}\n\nTu t'appelles ${name}. ${TON} ${web ? web + ' ' + today() : coding ? CODER + (coding.tips || '') : `${BREF} ${clock(asked || messages)}`}`.trim(), big = size(model) > 20000, t0 = Date.now();
  await eco.look(false, model); eco.after(); let deep = !!think && !NOTHINK.has(model) && !eco.cpu; // sur le processeur, réfléchir longtemps prendrait des minutes
  const ask = () => fetch(OLLAMA + '/api/chat', { method: 'POST', signal, body: JSON.stringify({ model, messages: [{ role: 'system', content: system }, ...messages.slice(-20)], stream: true, keep_alive: eco.KEEP, ...(NOTHINK.has(model) ? {} : { think: deep }), options: { ...eco.opts(model), num_ctx: size(model), num_predict: short ? 500 : deep ? (big ? 24000 : 11000) : code || coding ? (big ? 14000 : 9000) : 4096, temperature: deep ? 0.6 : code || coding ? 0.2 : web ? 0.25 : 0.7 } }) });
  const go = async () => {
    let res = await ask(); if (res.status === 400 && !NOTHINK.has(model)) { NOTHINK.add(model); deep = false; res = await ask(); }
    if (!res.ok) throw new Error(`Ollama a répondu ${res.status}`);
    let cut = false, said = false;
    await lines(res, (l) => { const d = JSON.parse(l); if (d.error) throw new Error(d.error); if (d.message?.thinking) onThink?.(d.message.thinking); if (d.message?.content) { if (!said && d.message.content.trim()) info.secs = Math.round((Date.now() - t0) / 1000); said = said || !!d.message.content.trim(); onText(d.message.content); } if (d.done_reason === 'length') cut = true; });
    return { cut, said };
  };
  let r = await go(); if (!r.said && deep && think !== 'seul') { deep = false; r = await go(); } // il a réfléchi sans jamais répondre : on lui redemande une réponse directe
  info.deep = deep; return r.cut;
}

async function local() {
  try { return (await (await fetch(OLLAMA + '/api/tags', { signal: AbortSignal.timeout(4000) })).json()).models.filter((m) => m.size > 1e6).map((m) => ({ name: m.name, size: m.size })); } catch { return []; }
}
async function pull(name, onProgress) {
  name = name.trim(); const own = HOME.nom && [HOME.court, HOME.nom].includes(name.replace(/:latest$/, '')); if (own) name = HOME.nom;
  if (pulling) return { error: 'Un téléchargement est déjà en cours.' };
  if (!/^[\w./-]+(:[\w.-]+)?$/.test(name)) return { error: 'Nom invalide. Exemple : gemma4:12b' };
  if (/cloud$/.test(name)) return { error: 'Les modèles « cloud » d’Ollama ne tournent pas sur ta machine.' };
  pulling = new AbortController();
  try {
    const res = await fetch(OLLAMA + '/api/pull', { method: 'POST', body: JSON.stringify({ model: name }), signal: pulling.signal });
    if (!res.ok) throw new Error(res.status === 404 ? 'introuvable' : `erreur ${res.status}`);
    const dec = new TextDecoder(), sizes = new Map(); let buf = '', ok = false, last = -1, beat = 0;
    for await (const part of res.body) {
      buf += dec.decode(part, { stream: true });
      const lines = buf.split('\n'); buf = lines.pop();
      for (const l of lines) {
        if (!l.trim()) continue;
        const d = JSON.parse(l);
        if (d.error) throw new Error(/not exist|not found/.test(d.error) ? 'introuvable' : d.error);
        if (d.status === 'success') ok = true;
        if (d.total) sizes.set(d.digest, [d.completed || 0, d.total]);
        const [c, t] = [...sizes.values()].reduce((a, b) => [a[0] + b[0], a[1] + b[1]], [0, 0]);
        const p = t ? Math.floor(c / t * 100) : 0;
        if (p !== last || (t && Date.now() - beat > 700)) { last = p; beat = Date.now(); onProgress({ name, percent: p, done: c, total: t }); }
      }
    }
    if (!ok) throw new Error('téléchargement interrompu, relance-le pour reprendre');
    if (own) { // il prend son nom court : « Oryon 1.5 » dans les listes, sans l'adresse
      const c = await fetch(OLLAMA + '/api/copy', { method: 'POST', body: JSON.stringify({ source: HOME.nom, destination: HOME.court }) }); if (!c.ok) throw new Error(`erreur ${c.status}`); await fetch(OLLAMA + '/api/delete', { method: 'DELETE', body: JSON.stringify({ model: HOME.nom }) }).catch(() => {});
    }
    return { ok: true };
  } catch (e) {
    return pulling.signal.aborted ? { stopped: true } : { error: `${name} : ${e.message === 'fetch failed' ? 'Ollama ne répond pas' : e.message}` };
  } finally { pulling = null; }
}
const stopPull = () => pulling?.abort();
async function remove(name) {
  try { const r = await fetch(OLLAMA + '/api/delete', { method: 'DELETE', body: JSON.stringify({ model: name }) }); return r.ok ? {} : { error: `Suppression refusée (${r.status})` }; } catch { return { error: 'Ollama ne répond pas.' }; }
}
// Ce modèle sait-il lire une image ? null si on ne peut pas le savoir.
const canSee = async (name) => { const r = await fetch(OLLAMA + '/api/show', { method: 'POST', body: JSON.stringify({ model: name }), signal: AbortSignal.timeout(8000) }); if (!r.ok) return null; const c = (await r.json()).capabilities; return Array.isArray(c) ? c.includes('vision') : null; };
async function sees(model) {
  try {
    if (online(model)) { const id = idOf(model), g = strong.get(id); if (g?.eyes) return { ok: true }; if (g) { const b = strong.line('image', await usable())[0]; return b ? { ok: true, by: strong.full(b) } : { ok: false, text: 'Ce modèle ne voit pas les images. Choisis Gemma 4 sous la barre de texte.' }; } if (strong.via(id) !== 'openrouter') return { ok: null }; const m = (await catalog()).find((x) => x.id === id); return !m || m.see ? { ok: m ? true : null } : { ok: false, text: 'Ce modèle ne voit pas les images. Choisis-en un autre sous la barre de texte.' }; }
    const ok = await canSee(model); if (ok !== false) return { ok };
    const { models: all } = await (await fetch(OLLAMA + '/api/tags', { signal: AbortSignal.timeout(8000) })).json(); let other = ''; for (const m of [...all].sort((a, b) => /^qwen4/.test(b.name) - /^qwen4/.test(a.name))) if (await canSee(m.name)) { other = m.name; break; }
    return { ok: false, other, text: other ? `Ce modèle ne voit pas les images. Choisis ${other} sous la barre de texte.` : 'Ce modèle ne voit pas les images. Installe qwen3.5:9b dans Modèles pour les lire.' };
  } catch { return { ok: null }; }
}
// Les modèles gratuits utilisables : on a la clé, et ceux d'OpenRouter sont encore gratuits
async function usable() { const k = keys(), c = k.openrouter ? await Promise.race([catalog().catch(() => null), new Promise((r) => setTimeout(r, 4000, null))]) : null; return (id) => k[strong.via(id)] && (strong.via(id) !== 'openrouter' || !c || c.some((m) => m.id === id && !(m.in + m.out))); }
const hasKey = () => Object.values(keys()).some(Boolean);
module.exports = { online, keys, usable, hasKey, sees, withTools, query, command, draft, TON, BREF, clock, PREFIX, warm, quick, setKey, removeKey, account, catalog, chat, local, pull, stopPull, remove };
