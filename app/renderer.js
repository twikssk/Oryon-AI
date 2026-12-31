const $ = (id) => document.getElementById(id);
let settings, chats, current = null, ready = false, busy = null;

const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
let trash = []; const save = () => { globalThis.sync?.touche(); return api.saveChats([...chats, ...trash]); }; // ce qui vient d'être supprimé reste récupérable quelques secondes

function applySettings() {
  $('appName').textContent = document.title = settings.name;
  const a = settings.accent, n = parseInt(a.slice(1), 16);
  const lum = 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
  document.documentElement.style.setProperty('--accent', a);
  document.documentElement.style.setProperty('--on-accent', lum > 135 ? '#101215' : '#ffffff');
  document.documentElement.style.setProperty('--warm', settings.warm);
  orb.color(a, settings.warm); globalThis.spheres?.apply(); globalThis.horloge?.apply();
  $('clock').hidden = !settings.clock;
  $('input').placeholder = 'ou écris ici';
}
// Horloge : une mise à jour par seconde, calée sur le changement de seconde.
function tick() {
  const d = new Date();
  globalThis.horloge?.tick(d);
  setTimeout(tick, 1000 - d.getMilliseconds());
}
const netModel = (id) => /^(?:openrouter|gemini|groq)\//.test(id), online = () => netModel(settings.model);
const auto = () => settings.model === 'auto', canSend = () => (ready && !globalThis.arrivee?.waiting) || online() || (auto() && picker.keyed);
// Sous une réponse : quel modèle a répondu, et ce qu'elle a coûté
const metaOf = (asked, r) => (asked === 'auto' || netModel(asked) || r.by ? [asked === 'auto' && 'Automatique', picker.label(r.used || r.by || asked), r.by && r.thought != null && (r.thought ? `a réfléchi ${r.thought < 90 ? `${r.thought} s` : `${Math.round(r.thought / 60)} min`}` : 'sans réflexion'), r.cost && `${r.cost.toLocaleString('fr-FR', { minimumFractionDigits: 4, maximumFractionDigits: 4 })} $`, r.relay && `(${r.relay.replace(/\.$/, '')})`].filter(Boolean).join(' · ') : '');
const pics0 = () => { try { return pieces; } catch { return {}; } }; // pas encore chargé au tout premier affichage
function refresh() {
  $('send').ariaLabel = $('send').title = busy ? 'Arrêter' : 'Envoyer'; $('send').classList.toggle('stop', !!busy);
  $('send').disabled = !busy && ((!canSend() && !globalThis.arrivee?.waiting && !plugins.order($('input').value.trim())) || (!$('input').value.trim() && !pics0().any) || pics0().busy);
  $('where').textContent = auto() ? (picker.keyed ? 'choisit le meilleur modèle à chaque message' : 'sans clé en ligne, reste sur ta machine') : online() ? 'en ligne : tes messages partent sur ses serveurs' : saving.cpu ? (saving.game ? 'sur ton processeur, la carte graphique est à ton jeu' : 'sur ton processeur') : 'sur ta machine';
  globalThis.coder?.refresh();
  $('send').hidden = !!busy && talk.on; // en vocal, « Arrêter » est déjà à gauche
  $('talk').disabled = !canSend() && !talk.on;
}
let lastState = null;
async function setStatus(s) {
  if (!settings) return; // l'état est redonné par init
  ready = s.state === 'ready';
  $('bannerText').textContent = s.text; await picker.fill(); refresh();
  $('banner').className = s.absent && picker.keyed ? 'ready' : s.state; lastState = s; globalThis.welcomeLook?.(s); // sans Ollama, les modèles en ligne suffisent
}

// Bouton copier : deux feuilles, puis une coche quand c'est fait
function copier(text) {
  const b = el('button', 'copy'), name = (t) => { b.ariaLabel = b.title = t; }; let back; b.type = 'button'; name('Copier');
  b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8.500" y="8.500" width="12" height="12" rx="2.500"/><path d="M15.500 5.500v-.5A1.500 1.500 0 0 0 14 3.500H5A1.500 1.500 0 0 0 3.500 5v9A1.500 1.500 0 0 0 5 15.500h.5"/></svg><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.500 4.500 4.500L19 7.500"/></svg>';
  b.onclick = async () => { await navigator.clipboard.writeText(text); b.classList.add('done'); name('Copié'); clearTimeout(back); back = setTimeout(() => { b.classList.remove('done'); name('Copier'); }, 1500); };
  return b;
}
function markdown(text) {
  const box = el('div', 'body');
  box.innerHTML = DOMPurify.sanitize(marked.parse(text, { breaks: true }), { FORBID_TAGS: ['style', 'img', 'form', 'input'], FORBID_ATTR: ['style'] });
  box.querySelectorAll('a').forEach((a) => { a.target = '_blank'; });
  box.querySelectorAll('pre').forEach((pre) => {
    pre.append(copier(pre.textContent)); const lang = pre.querySelector('code')?.className.match(/language-([\w+#-]+)/)?.[1]; pre.dataset.lang = lang || 'code';
  });
  return box;
}
function sourcesOf(list) { const b = el('div', 'srcs'); b.append(el('span', '', 'Sources')); for (const { t, u } of list) { let h; try { h = new URL(u); } catch { continue; } if (!/^https?:$/.test(h.protocol)) continue; const a = el('a', '', h.hostname.replace(/^www\./, '')); a.href = h.href; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.title = t; b.append(a); } return b; }
async function againBlind(m) { // reprend le message et son image, sans laisser l'essai raté dans la discussion
  if (globalThis.coder?.again(m) || busy || !current) return; const i = current.messages.indexOf(m), u = current.messages[i - 1]; if (i < 1 || !u?.images) return;
  current.messages.splice(i - 1, 2); drawAll(); await pieces.put(u.images); $('input').value = u.content || ''; grow(); send();
}
function fillBot(node, m) {
  node.replaceChildren();
  if (m.note) node.append(el('div', 'note', m.note));
  if (m.content) node.append(markdown(m.content));
  if (m.sources?.length && m.content) node.append(sourcesOf(m.sources)); if (m.error) node.append(el('div', 'err', m.error));
  if (m.blind) node.append(pieces.blind(() => againBlind(m)));
  if (m.link && !busy) { const b = el('button', 'linkup', `Connecter ${m.link.name}`); b.type = 'button'; b.onclick = () => { $('openSettings').click(); setTab($('tab-plug')); connectors.show(m.link.id); }; node.append(b); }
  if (m.skills?.length) node.append(el('div', 'note meta skUsed', `${m.skills.length > 1 ? 'Skills' : 'Skill'} : ${m.skills.join(', ')}`)); if (m.meta) node.append(el('div', 'note meta', m.meta));
  node.classList.toggle('wait', !m.content && !m.error && !m.blind);
  if (m.content && !(busy && m === current?.messages.at(-1))) {
    const box = el('div', 'mActs'), copy = copier(m.content), hear = el('button', 'hear'), name = (t) => { hear.ariaLabel = hear.title = t; }; name('Écouter');
    hear.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.500v5h3.500l5 4v-13l-5 4z"/><path d="M16 9.300a4 4 0 0 1 0 5.400M18.700 6.800a7.500 7.500 0 0 1 0 10.400"/></svg><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="7" width="10" height="10" rx="2"/></svg>';
    hear.onclick = async () => { // un clic lit, un autre arrête
      if (hear.classList.contains('on')) return talk.pause(); if (busy) return;
      hear.classList.add('on'); name('Arrêter'); try { await talk.read(m.content); } finally { hear.classList.remove('on'); name('Écouter'); }
    }; box.append(copy, hear, ...tester.button(m)); node.append(box);
  }
  node.append(...tester.badge(m), ...creer.verdict(m)); if (m.made) node.append(...creer.badge(m));
}
function draw(m) {
  if (m.role === 'user') { const n = el('div', 'user'); if (m.images?.length) { n.classList.add('has'); n.append(pieces.show(m.images)); } if (m.content) n.append(el('div', '', m.content)); return n; }
  const n = el('div', 'bot'); fillBot(n, m); return n;
}
// ---------- liste des discussions ----------
let menuFor = null;
const fold = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const lastAt = (c) => { for (let i = c.messages.length - 1; i >= 0; i--) if (c.messages[i].at) return c.messages[i].at; return 0; };
const byDate = (list) => [...list].sort((a, b) => lastAt(b) - lastAt(a));
const plain = (t) => t.replace(/```[^\n]*\n?[\s\S]*?(?:```|$)/g, ' (code) ').replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/^[ \t]*(?:#+|[-*+>]|\d+\.)[ \t]+/gm, '').replace(/[*_`|~]+/g, '').replace(/\s+/g, ' ').trim();
// Titre parlant : le premier message qui dit vraiment quelque chose, sauf si tu l'as renommée
function titleOf(c) {
  const mine = c.messages.filter((m) => m.role === 'user'), first = mine[0]?.content || ''; if (c.named || (first && c.title !== first.slice(0, 60))) return c.title;
  const good = mine.find((m) => (m.content.match(/\p{L}+/gu) || []).length >= 3 && m.content.replace(/\P{L}/gu, '').length >= 10)?.content || first, t = plain(good).slice(0, 60) || (mine.some((m) => m.images) ? 'Image' : c.title); return t.charAt(0).toUpperCase() + t.slice(1);
}
const SVG = { folder: '<path d="M3.500 7a2 2 0 0 1 2-2h4l2 2.500h7a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>', bubble: '<path d="M12 4c5 0 9 3.300 9 7.500S17 19 12 19c-1.100 0-2.200-.2-3.200-.5L4 20.500l1.300-3.700C3.900 15.400 3 13.500 3 11.500 3 7.300 7 4 12 4z"/>', image: '<rect x="3" y="4.500" width="18" height="15" rx="3"/><circle cx="8.500" cy="9.800" r="1.600"/><path d="m3.500 17 5-4.500 3.500 3 4-4.500 5 5"/>', pin: '<path d="M9 3.500h6l-.8 6 3.300 3.500v2h-11v-2l3.300-3.500zM12 15v6"/>', pen: '<path d="M4 20l1-4.500L16 4.500l3.500 3.500L8.500 19zM13.500 7l3.500 3.500"/>', bin: '<path d="M4 7h16M9.500 7V4.500h5V7M6.500 7l.8 12.500h9.400L17.500 7M10 11v5M14 11v5"/>', check: '<path d="m5 12.500 4.500 4.500L19 7.500"/>' };
const pict = (n, tag = 'span', label = '') => { const b = el(tag, 'pict ' + n); b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${SVG[n]}</svg>`; if (label) b.ariaLabel = b.title = label; return b; };
const daysAgo = (at) => Math.round((new Date().setHours(0, 0, 0, 0) - new Date(at).setHours(0, 0, 0, 0)) / 864e5);
const groupOf = (c) => { const at = lastAt(c), d = daysAgo(at); return !at ? 'Plus ancien' : d <= 0 ? 'Aujourd’hui' : d === 1 ? 'Hier' : d < 7 ? '7 derniers jours' : d < 30 ? '30 derniers jours' : 'Plus ancien'; };
function when(at) {
  if (!at) return ''; const d = daysAgo(at), t = new Date(at);
  return d <= 0 ? t.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : d < 7 && d > 1 ? t.toLocaleDateString('fr-FR', { weekday: 'short' }) : d === 1 ? 'hier' : t.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', ...(t.getFullYear() !== new Date().getFullYear() && { year: '2-digit' }) });
}
// Recherche dans le titre et dans les messages, sans tenir compte des accents ni des majuscules
function hit(c, q) {
  if (fold(titleOf(c)).includes(q)) return { text: '' };
  for (const m of c.messages) if (m.content && fold(m.content).includes(q)) return { text: plain(m.content) };
  return null;
}
function excerpt(text, q) { // l'extrait autour du mot trouvé, surligné
  const chars = [...text.normalize('NFC')], at = chars.map((x) => fold(x)[0] || ' ').join('').indexOf(q), box = document.createDocumentFragment();
  if (at < 0) { box.append(chars.slice(0, 110).join('')); return box; }
  const from = Math.max(0, at - 22), n = q.length; box.append((from ? '…' : '') + chars.slice(from, at).join(''), el('mark', '', chars.slice(at, at + n).join('')), chars.slice(at + n, at + n + 90).join('')); return box;
}
function drawList() {
  const q = fold($('find').value.trim()), parts = [], sorted = byDate(chats);
  if (q) {
    const found = sorted.map((c) => [c, hit(c, q)]).filter(([, h]) => h);
    parts.push(el('h2', '', found.length ? `${found.length} résultat${found.length > 1 ? 's' : ''}` : 'Aucun résultat'), ...found.map(([c, h]) => chatRow(c, q, h.text)));
  } else {
    const pinned = sorted.filter((c) => c.pinned); if (pinned.length) parts.push(el('h2', '', 'Épinglées'), ...pinned.map((c) => chatRow(c)));
    let g = ''; for (const c of sorted) { if (c.pinned) continue; const n = groupOf(c); if (n !== g) parts.push(el('h2', '', g = n)); parts.push(chatRow(c)); }
    if (!chats.length) parts.push(el('p', 'none', 'Rien pour l’instant. Écris ou parle, ta discussion apparaîtra ici.'));
  }
  $('list').replaceChildren(...parts); $('dCount').textContent = chats.length || ''; $('dPick').hidden = chats.length < 2; bar();
}
$('find').oninput = drawList;
$('find').onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); if ($('find').value.trim()) $('list').querySelector('.t')?.click(); } else if (e.key === 'Escape' && $('find').value) { e.stopPropagation(); e.preventDefault(); $('find').value = ''; drawList(); } };
// ---------- choisir, épingler, supprimer ----------
let picked = null, undoT = 0;
function bar() { // en bas du panneau : ce qui est coché, ou « Annuler » après une suppression
  const n = picked?.size; $('dBar').hidden = !picked && !trash.length; $('dBar').className = picked ? 'pick' : ''; $('dPick').textContent = picked ? 'Terminé' : 'Sélectionner'; $('dPick').setAttribute('aria-pressed', !!picked);
  if (picked) { $('dBarText').textContent = n ? `${n} choisie${n > 1 ? 's' : ''}` : 'Coche les discussions à supprimer'; $('dBarGo').textContent = 'Supprimer'; $('dBarGo').disabled = !n; } else if (trash.length) { $('dBarText').textContent = trash.length > 1 ? `${trash.length} discussions supprimées` : 'Discussion supprimée'; $('dBarGo').textContent = 'Annuler'; $('dBarGo').disabled = false; }
}
function empty() { clearTimeout(undoT); if (!trash.length) return; trash = []; save(); bar(); }
function toss(list) {
  list = list.filter((c) => !(busy && c === current)); if (!list.length) return; empty(); trash = list; chats = chats.filter((c) => !list.includes(c)); save();
  if (list.includes(current)) { current = null; drawAll(); } else drawList(); undoT = setTimeout(empty, 8000);
}
$('dBarGo').onclick = () => { if (picked) { const l = [...picked]; picked = null; toss(l); drawList(); } else { clearTimeout(undoT); chats.push(...trash); trash = []; save(); drawList(); } };
$('dPick').onclick = () => { picked = picked ? null : new Set(); drawList(); };
function pin(c) { c.pinned = !c.pinned; save(); drawList(); }
function chatRow(c, q = '', found = '') {
  const row = el('div', 'chat' + (c === current ? ' on' : '') + (picked?.has(c) ? ' picked' : '')), t = el('button', 't'), name = el('b'), last = c.messages.findLast((m) => m.content), under = el('small'), title = titleOf(c), text = plain(last?.content.slice(0, 400) || '').slice(0, 110);
  if (q) { name.append(excerpt(title, q)); under.append(found ? excerpt(found, q) : text); } else { name.textContent = title; under.textContent = text; } const proj = projects.name(c); if (proj) under.prepend(el('i', 'inProj', proj));
  const kind = picked ? 'check' : c.pinned ? 'pin' : c.messages.some((m) => m.images) ? 'image' : 'bubble', body = el('span', 'txt'); body.append(name, el('time', '', when(lastAt(c))), under); t.append(pict(kind), body); t.title = title; if (c === current) t.setAttribute('aria-current', 'true'); if (picked) t.setAttribute('aria-pressed', picked.has(c));
  t.onclick = () => { if (picked) { picked.has(c) ? picked.delete(c) : picked.add(c); return drawList(); } if (busy) return; if (c !== current) { current = c; drawAll(); } drawer(false); }; row.append(t);
  if (!picked) {
    const acts = el('span', 'do'), a = (n, label, f) => { const b = pict(n, 'button', label); b.onclick = f; acts.append(b); }; a('pin', c.pinned ? 'Désépingler' : 'Épingler', () => pin(c)); a('pen', 'Renommer', () => rename(c, row)); a('folder', 'Projet', () => projects.choose(c)); a('bin', 'Supprimer', () => toss([c])); row.append(acts);
    row.oncontextmenu = (e) => { e.preventDefault(); openMenu(c, row, e.clientX, e.clientY); };
  }
  return row;
}
function openMenu(c, row, x, y) {
  menuFor = { c, row };
  $('mPin').textContent = c.pinned ? 'Désépingler' : 'Épingler';
  const m = $('menu'); m.showPopover();
  m.style.left = Math.min(x, innerWidth - m.offsetWidth - 8) + 'px';
  m.style.top = Math.min(y, innerHeight - m.offsetHeight - 8) + 'px';
}
function rename(c, row) {
  const box = el('input', 'rename'); const was = titleOf(c); box.value = was; box.maxLength = 80; box.setAttribute('aria-label', 'Nouveau nom');
  let over = false;
  const end = (keep) => {
    if (over) return; over = true;
    const name = box.value.trim();
    if (keep && name && name !== was) { c.title = name; c.named = true; save(); }
    drawList();
  };
  box.onkeydown = (e) => { if (e.key === 'Enter' && !e.isComposing) end(true); else if (e.key === 'Escape') end(false); };
  box.onblur = () => end(true);
  row.replaceChildren(box); box.focus(); box.select();
}
// Le noyau s'efface derrière le texte, et reprend toute la place à l'oral ou quand rien n'est ouvert.
function stageLight() { orb.dim(!current || $('stage').classList.contains('voice') ? 1 : 0.09); }
function drawAll() {
  drawList(); projects.sync(); stageLight(); document.body.classList.toggle('reading', !!current);
  const box = $('messages');
  $('stage').classList.toggle('talk', !!current);
  if (!current) {
    return box.replaceChildren();
  }
  box.replaceChildren(...current.messages.map(draw));
  box.scrollTop = box.scrollHeight;
}

const TOOLS = { moteur: 'Préparation de la recherche web…', web_search: 'Recherche sur Internet…', web_read: 'Lecture des pages…', think: 'Réflexion…', calculator: 'Calcul…' };
// ---------- plugins ----------
plugins.use({ pc: true, settings: () => settings || {}, save: (o) => { settings = { ...settings, ...o }; return api.saveSettings(o); }, pick: () => api.plugin('pick'), launch: (s) => api.plugin('open', s.id) });
// La réponse d'un raccourci entre dans la discussion, comme celle d'un modèle
async function plugTalk(text, o, spoken) {
  if (busy) return ''; if (!current || current.id === 'demo') { current = { id: crypto.randomUUID(), title: text.slice(0, 60), messages: [], ...projects.born() }; chats.unshift(current); }
  const chat = current, reply = { role: 'assistant', content: '', note: `${o.name}…` }; chat.messages.push({ role: 'user', content: text, at: Date.now() }, reply); drawAll(); const r = await plugins.run(o);
  if (r?.ask) { chat.messages.splice(-2); if (!chat.messages.length) { chats = chats.filter((c) => c !== chat); current = null; } if (!canSend()) return 'Le modèle n’est pas encore prêt.'; if (spoken) { const rd = talk.reader(); await sendMessage(r.ask, { spoken: true, onText: rd.push }); await rd.end(); return ''; } await sendMessage(r.ask); return ''; }
  reply.content = String(r); reply.note = ''; reply.meta = o.meta || `Raccourci ${o.name}`; if (current === chat) { const n = $('messages').lastElementChild; if (n) fillBot(n, reply); $('messages').scrollTop = $('messages').scrollHeight; } save(); return reply.content;
}
// « transforme ce plan en modèle 3D, je veux m'y balader », avec une image jointe ou envoyée juste avant : ça se passe dans Plan 3D
let moving = false;
async function into3d(text) {
  const w = text && globalThis.photo3d?.wants(text); if (!w || moving || busy || pieces.busy) return false; const sent = !pieces.any && w.refers ? current?.messages.slice(-6).filter((m) => m.images?.length).at(-1)?.images : null; const h = $('hint'), tell = (t) => { h.textContent = t; setTimeout(() => { if (h.textContent === t) h.textContent = ''; }, 6000); }; if (!pieces.any && !sent) { if (!w.plan || !w.refers || !/3 ?d\b/i.test(text)) return false; tell('Ajoute l’image du plan : colle-la ici ou glisse-la, puis renvoie ta phrase.'); return true; } if (planner.busy) { tell('Je construis déjà un plan 3D. Attends qu’il soit fini.'); return true; }
  moving = true; const l = pieces.any ? pieces.take() : sent; try { const u = await api.pics('read', l[0].id); if (!u) throw new Error('image introuvable'); $('input').value = ''; grow(); await capture.send(u, text); if (l.length > 1) planner.say('Je prends la première image. Les autres, ce sera une par une.'); } catch (e) { console.error('vers 3D', e); if (!sent) await pieces.put(l); $('input').value = text; tell('Cette image n’a pas pu partir en 3D. Réessaie.'); } finally { moving = false; } return true;
}
let listening0 = false; // une phrase est en train d'être comprise
async function send() {
  let text = $('input').value.trim(); if (listening0) return; if (await into3d(text)) return;
  const skilled = !!text && skills.called(text); if (text && !busy && !pieces.any && !skilled && views.at === 'chat') { // pas une commande connue : a-t-il voulu dire autre chose ?
    const h = $('hint'); if (/^(?:Tu veux dire|D’accord\. Redis|Pardon, j’ai mal)/.test(h.textContent)) h.textContent = ''; const old = h.textContent; listening0 = true; let r; try { r = await ouie.hear(text, { wait: () => { h.textContent = 'Je cherche ce que tu veux dire…'; } }); } catch (e) { console.error(e); r = { text }; } finally { listening0 = false; if (h.textContent === 'Je cherche ce que tu veux dire…') h.textContent = old; }
    if ($('input').value.trim() !== text) return; if (r.say) { $('input').value = ''; grow(); h.textContent = r.say; setTimeout(() => { if (h.textContent === r.say) h.textContent = old; }, 9000); if (settings.readAloud && !talk.on) talk.read(r.say); return; }
    if (r.guess) { text = r.text; $('input').value = text; }
  }
  const plug = text && !busy && !pieces.any && !skilled && scene.order(text); if (plug?.plugin) { $('input').value = ''; grow(); talk.pause(); const say = await plugTalk(text, plug); if (say && settings.readAloud && !talk.on) talk.read(trade.aloud(say)); $('input').focus(); return; }
  const tale = text && !busy && !pieces.any && !skilled && scene.order(text); if ((tale?.any?.about || tale?.ask) && tale.alone) { // « c'est quoi la Joconde ? » : la chose apparaît, sa description est lue
    listening0 = true; $('input').value = ''; grow(); talk.pause(); const chat = current; current = null; drawAll(); let r; current = chat; const going = scene.run(text); current = null; try { r = await going; } catch (e) { console.error(e); } finally { listening0 = false; }
    if (r && !r.none) { if (r.say) { $('hint').textContent = r.say; talk.read(r.spoken || r.say, undefined, undefined, 'fr').catch(console.error); } return; } current = chat; drawAll(); if (!$('input').value) $('input').value = text; else return; if (!canSend()) return; // rien trouvé : la question part au modèle, dans la discussion où l'on était
  } else if (text && !busy && !pieces.any && !skilled && scene.order(text)?.alone) {
    const quiet = scene.order(text); if ((quiet.music || quiet.pc || quiet.chart || quiet.orbs || quiet.guild || quiet.cry || quiet.agent || quiet.multi?.every((t) => { const q = scene.order(t); return q?.music || q?.pc || q?.chart || q?.orbs; })) && current) { $('input').value = ''; grow(); const { say } = await scene.run(text), h = $('hint'), old = h.textContent; if (say) { h.textContent = say; setTimeout(() => { if (h.textContent === say) h.textContent = old; }, 5000); if (settings.readAloud && !talk.on) talk.read(trade.aloud(say)); } return; } // la musique ne ferme pas la discussion
    // « fais apparaître la Terre » : on revient à l'écran d'accueil pour la voir
    $('input').value = ''; grow(); current = null; drawAll(); const before = $('hint').textContent, { say } = await scene.run(text);
    if (say) $('hint').textContent = say; setTimeout(() => { if ($('hint').textContent === say) $('hint').textContent = before; }, quiet.multi ? 8000 : 4000);
    if (say && settings.readAloud && !talk.on) talk.read(trade.aloud(say)); return;
  }
  if (text && !canSend() && globalThis.arrivee?.waiting) return arrivee.patience(); // une vraie question pendant l'installation
  if ((!text && !pieces.any) || pieces.busy || !canSend() || busy) return;
  talk.pause();
  if (!settings.readAloud && !talk.on) return void await sendMessage(text);
  const r = talk.reader();
  await sendMessage(text, { onText: r.push });
  if (await r.end()) talk.listen();
}
// Consignes ajoutées à la fin du message pour le modèle, sans les afficher.
function notes({ now }, { spoken, heard, cut, shown, formal }) {
  const n = [], l = now && tongue.name(now);
  if (spoken) n.push(`Spoken message${heard ? `, detected language: ${tongue.name(heard)}` : ''}. Answer in a few short sentences meant to be read aloud, no markdown, no emoji. Sound like a kind, relaxed friend talking: warm, natural and humble, never curt, bossy, smug or condescending. The transcription may contain misheard words: use the context and similar-sounding words to work out what they most likely said, and answer that without commenting on it. Only if you really cannot tell, say you may have misheard and gently ask them to repeat.`);
  if (l) n.push(`The user asked you to speak ${l}. Write your whole reply in ${l}, even if this message or earlier ones are in another language. This overrides any other language instruction. You can speak ${l}: never say you cannot, and do not translate your reply.`);
  else if (spoken) n.push('Reply in that language unless asked otherwise.');
  if (formal && (!now ? (heard || settings.lang) === 'fr' : now === 'fr')) n.push('En français, quand tu t’adresses à la personne, tutoie-la, même si tu l’as vouvoyée avant.');
  if (cut) n.push(`They interrupted you while you were saying: "${cut}". Answer what they just said.`);
  return (shown ? `\n\n[${shown}]` : '') + (n.length ? `\n\n[Notes for you only. Follow them silently, never mention or answer them: ${n.join(' ')}]` : ''); // sinon un petit modèle répond à la note au lieu de la question
}
// Envoie un message et renvoie la réponse. « spoken » : dit au micro, dans la langue « heard ».
let shooting = false;
async function sendMessage(text, o) { // une erreur en route ne doit jamais laisser Oryon « occupé » pour toujours
  const was = busy; try { return await sendIt(text, o); } catch (e) { console.error('réponse', e); if (busy && busy !== was) { busy = null; orb.set({ mode: 'idle' }); const m = current?.messages.at(-1); if (m?.role === 'assistant') { m.note = ''; if (!m.content) m.error = 'Quelque chose a planté pendant la réponse. Redemande-moi.'; } refresh(); drawAll(); save(); } return ''; }
}
async function sendIt(text, { spoken, heard, cut, onText } = {}) {
  if (busy || shooting) return ''; if (spoken && await into3d(text)) return ''; if (!canSend()) return '';
  let blind = ''; if (!pieces.any && pc.screen(text)) { shooting = true; if (!spoken) $('input').value = ''; const h = $('hint'), was = h.textContent; h.textContent = 'Je regarde ton écran…'; try { blind = await pc.shoot(); } catch (e) { console.error(e); blind = 'la capture n’a pas marché.'; } finally { shooting = false; if (h.textContent === 'Je regarde ton écran…') h.textContent = was; } }
  if (!current) { current = { id: crypto.randomUUID(), title: text.slice(0, 60) || 'Image', messages: [], ...projects.born() }; if (globalThis.invoque) current.messages.push(...invoque.past(current.id)); chats.unshift(current); }
  const images = pieces.take(), LOOK = 'Regarde cette image et dis-moi ce que tu vois.';
  current.messages.push({ role: 'user', content: text, at: Date.now(), ...(spoken && { voice: true }), ...(images.length && { images }) });
  const own = current, history = current.messages.filter((m) => m.content || m.images).map(({ role, content, images }) => ({ role, content: content || LOOK, ...(images && { images }) }));
  const speech = tongue.plan(current, text, heard);
  talk.speakIn(speech.now || heard, speech.once);
  let o = !images.length && scene.order(text); if (o?.alone && (o.any?.about || (o.seek && o.ask))) o = null; /* déjà cherché, rien trouvé : le modèle répond */ const shown = blind ? `Impossible de voir l’écran : ${blind} Dis-le simplement, sans inventer ce qu’il affiche.` : o && scene.note(o); if (o) scene.run(text);
  history.at(-1).content = (text || LOOK) + notes(speech, { spoken, heard, cut, formal: history.slice(-7, -1).some((m) => m.role === 'assistant' && /\b(?:vous|votre|vos)\b/i.test(m.content)), shown: [shown, globalThis.invoque?.facts(own.id), globalThis.meteo?.facts()].filter(Boolean).join(' ') });
  const reply = { role: 'assistant', content: '', note: 'Réflexion…' };
  current.messages.push(reply);
  if (!spoken) $('input').value = '';
  grow(); drawAll();
  const node = $('messages').lastElementChild, box = $('messages');
  let queued = false;
  const paint = () => {
    if (queued) return; queued = true;
    requestAnimationFrame(() => {
      queued = false;
      const stick = box.scrollHeight - box.scrollTop - box.clientHeight < 120;
      fillBot(node, reply); if (stick) box.scrollTop = box.scrollHeight;
    });
  };
  const id = crypto.randomUUID();
  busy = { id, on(m) {
    if (m.type === 'step') { reply.note = m.data; return paint(); } if (m.type === 'text') onText?.(m.data);
    if (m.type === 'tool') reply.note = m.data.startsWith('@') ? `Je regarde dans ${m.data.slice(1)}…` : TOOLS[m.data] || `Outil : ${m.data}`;
    else { reply.note = ''; reply.content += m.data; if (!onText) orb.set({ mode: 'speak' }); }
    paint();
  } };
  refresh(); orb.set({ mode: 'think' });
  const asked = settings.model, how = skills.now(text, own.messages.filter((m) => m.content && m !== reply).slice(0, -1)), want = how.goal || how.rest || text; agent.start();
  const r = await api.chat({ id, model: asked, messages: history, spoken: spoken ? text : '', typed: text || LOOK, screen: agent.screen(), chart: bourse.open ? { syms: bourse.shown.syms, span: bourse.shown.key } : null, chat: current.id, priv: current.messages.some((m) => m.priv), project: projects.context(current, history.filter((m) => m.role === 'user').slice(-2).map((m) => m.content).join(' '), netModel(asked) ? 60000 : 12000) });
  if (r.text?.length > reply.content.length) { onText?.(r.text.slice(reply.content.length)); reply.content = r.text; } // la fin peut arriver après le signal de fin
  reply.note = r.stopped ? 'Réponse arrêtée.' : ''; if (r.sources?.length && reply.content) reply.sources = r.sources;
  if (r.skills) reply.skills = r.skills; if (r.link) reply.link = r.link; if (r.blind) reply.blind = true; else if (!r.ok) reply.error = `Pas de réponse : ${r.error}`;
  else if (!reply.content && !r.stopped) reply.error = 'Réponse vide. Reformule ou réessaie.';
  if (r.priv) reply.priv = true; if (reply.content && metaOf(asked, r)) reply.meta = metaOf(asked, r);
  if (r.ok && !r.stopped && !r.cut && !images.length && reply.content.includes('```')) { // il a écrit un programme : on en fait un vrai fichier
    const past = own.messages.find((m) => m.made), fresh = how.kept || creer.fresh(want), again = !fresh && past, list = !creer.asks(want) && (fresh || again) ? creer.parse(reply.content, fresh ? want : past.made.files[0].split('/').pop().replace(/(?:-\d+)?\.\w+$/, '')) : [];
    const mine = list.filter((x) => !x.extra).map(({ name, text: t }) => ({ name, text: t })); if (mine.length) { // vérifié et corrigé avant d'être enregistré
      const vid = crypto.randomUUID(); busy = { id: vid, on(x) { if (x.type === 'step') { reply.note = x.data; paint(); } } }; reply.note = 'Je vérifie le code…'; paint(); orb.set({ mode: 'think' });
      const v = await api.soin({ id: vid, model: asked, question: want, files: mine, exist: [], priv: !!reply.priv }).catch(() => null); reply.note = ''; if (v && v.state !== 'non') { const { files: done, ...rest } = v; reply.check = rest; for (const x of done || []) { const it = list.find((y) => y.name === x.name && !y.extra); if (it && it.text !== x.text) { reply.content = creer.swap(reply.content, it.text, x.text); it.text = x.text; } } }
    }
    if (list.length) { const k = await api.code('make', { files: list, group: creer.slug(want) }); if (k.ok) reply.made = { ...k.ok, dir: 'Documents\\Oryon', ...(list.next && { next: list.next }) }; else reply.error = `Le fichier n’a pas pu être créé : ${k.error}`; }
  }
  busy = null; if (!onText) orb.set({ mode: 'idle' }); paint(); refresh(); save(); $('input').focus(); if (reply.content && !reply.error && !reply.made) globalThis.distance?.verifie(reply.content).then((x) => { if (!x) return; reply.content += '\n\n' + x; paint(); save(); }).catch(() => {});
  if (agent.moved && !spoken && current === own && !reply.error) { current = null; drawAll(); const h = $('hint'), t = reply.content.slice(0, 220); h.textContent = t; setTimeout(() => { if (h.textContent === t) h.textContent = ''; }, 7000); } // on laisse voir ce qu'il vient d'afficher ; la discussion reste dans la liste
  return reply.content;
}

function grow() { const i = $('input'); i.style.height = 'auto'; i.style.height = i.scrollHeight + 1 + 'px'; refresh(); }

$('mPin').onclick = () => { const { c } = menuFor; $('menu').hidePopover(); pin(c); };
$('mRename').onclick = () => { $('menu').hidePopover(); rename(menuFor.c, menuFor.row); };
$('mProject').onclick = () => { $('menu').hidePopover(); projects.choose(menuFor.c); };
$('mDelete').onclick = () => { $('menu').hidePopover(); toss([menuFor.c]); };
$('composer').onsubmit = (e) => { e.preventDefault(); busy ? api.stop(busy.id) : send(); };
// Le modèle se charge dès que tu commences à écrire, pas après l'envoi.
let warmed = 0;
$('input').oninput = () => { grow(); if (ready && !online() && Date.now() - warmed > 240e3) { warmed = Date.now(); api.warm(settings.model); } };
$('input').onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); } };
for (let i = 0; i < 10; i++) $('sVoice').add(new Option(`Voix ${i + 1} (${i < 5 ? 'aiguë' : 'grave'})`, i));
$('try').onclick = () => talk.preview($('try'), 'Hello, this is my voice. How can I help you today?', +$('sVoice').value, '', 'en');
$('tryFr').onclick = () => talk.preview($('tryFr'), `Salut, je suis ${settings.name}. Dis-moi comment je peux t'aider aujourd'hui.`, +$('sVoice').value, $('sVoiceFr').value, 'fr');
// ---------- menu ----------
function drawer(open) { if (open === document.body.classList.contains('drawer')) return; picked = null; if (open) { $('find').value = ''; drawList(); $('list').scrollTop = 0; } document.body.classList.toggle('drawer', open); $('goList').setAttribute('aria-expanded', open); }
$('goList').onclick = (e) => { e.stopPropagation(); drawer(!document.body.classList.contains('drawer')); };
$('dClose').onclick = () => drawer(false);
$('goNew').onclick = () => $('new').click();
$('goModels').onclick = () => picker.open();
$('goRando').onclick = () => { drawer(false); rando.show(); }; $('goProjects').onclick = () => { drawer(false); projects.show(); };
$('composer').before(projects.tag); skills.slash($('input'));
$('goSettings').onclick = () => $('openSettings').click();
addEventListener('click', (e) => { const path = e.composedPath(); if (!path.includes(document.querySelector('aside')) && !path.includes($('menu'))) drawer(false); });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !e.target.closest?.('.rename') && !document.querySelector('dialog[open]')) drawer(false); });
// Le logo ramène au menu principal, d'où qu'on soit. Une réponse en cours continue et reste dans Discussions.
$('home').onclick = async () => {
  if (demo.on) return demo.stop(); drawer(false); projects.leave(); if (talk.on) talk.stop(); talk.pause(); if (atelier.open) atelier.show(false);
  current = null; drawAll(); if (views.at !== 'chat') await views.go('chat'); if (city.at) city.leave(); if (orb.body || orb.vehicle || orb.place) await scene.go(''); $('input').focus();
};
$('new').onclick = () => { projects.leave(); drawer(false); if (!busy) { current = null; drawAll(); $('input').focus(); } };
$('retry').onclick = () => api.retry();
$('log').onclick = () => api.openLog();
$('openSettings').onclick = () => {
  $('sUser').value = settings.user || ''; $('sName').value = settings.name; $('sAccent').value = settings.accent; $('sShortcut').value = settings.shortcut; $('sMini').value = settings.mini; $('sAide').value = settings.aide; $('sMiniEar').checked = settings.miniEar !== false; $('sMiniCoin').value = settings.miniCoin; $('sAuto').checked = settings.autostart; $('sVoice').value = settings.voice; $('sVoiceFr').value = settings.voiceFr; $('sLang').value = settings.lang; $('sRead').checked = settings.readAloud; $('sClock').checked = settings.clock; $('sWarm').value = settings.warm; $('sTitles').checked = settings.titles; $('sBarge').checked = settings.barge; $('sWeb').checked = settings.web !== false; $('sThink').checked = settings.think !== false; talk.mics(); $('sWake').checked = settings.wake; $('sMemory').checked = settings.memory;
  $('sMsg').textContent = $('voiceMsg').textContent = ''; $('settings').showModal();
};
if (/^https:\/\//.test(EDITION.don || '')) { $('donRow').hidden = false; $('donGo').onclick = () => window.open(EDITION.don); }
if (EDITION.public) { $('uKey').closest('.row').hidden = true; $('sVoiceFr').querySelector('[value="tom-medium"]')?.remove(); }
// Rubriques des réglages : clic, ou flèches du clavier
const setTabs = [...document.querySelectorAll('#settings [role=tab]')];
const DANS = { 'tab-skills': 'tab-plug', 'tab-pc': 'tab-app', 'tab-o1': 'tab-more' }; // une page rangée dans une autre rubrique
function setTab(t) { if (t.id === 'tab-more') drawEco(); if (t.id === 'tab-pc') pc.draw($('pcList')); if (t.id === 'tab-o1') { oryon1.draw($('o1List')); exam.draw($('o1Exam')); veille.draw($('o1Nuit')); } if (t.id === 'tab-app') sync.draw($('appList')); if (t.id === 'tab-skills') skills.draw($('skList')); if (t.id === 'tab-plug') { connectors.draw($('conList')); plugins.draw($('plugList')); } for (const b of setTabs) { const on = b === t; b.classList.toggle('ici', b.id === DANS[t.id]); b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; $(b.getAttribute('aria-controls')).hidden = !on; } $('setMain').scrollTop = 0; $('sMsg').textContent = ''; }
setTabs.forEach((b) => { b.onclick = () => setTab(b); b.onkeydown = (e) => { const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); const l = setTabs.filter((x) => !x.hidden && x.isConnected), n = l[(l.indexOf(b) + d + l.length) % l.length]; setTab(n); n.focus(); }; });
$('sClose').onclick = () => $('settings').close(); for (const b of document.querySelectorAll('#settings [data-vers]')) b.onclick = () => setTab($(b.dataset.vers)); if (EDITION.public) document.querySelector('#settings [data-vers=tab-o1]')?.remove();
$('persona').onclick = () => api.openPersona();
// ---------- mémoire ----------
let clearing = null;
function drawMemory(list) {
  $('memClear').hidden = !list.length; $('memClear').textContent = 'Tout effacer'; clearTimeout(clearing); clearing = null;
  $('memList').replaceChildren(...(list.length ? [...list].reverse().map((f) => {
    const r = el('div'), b = el('button', '', 'Oublier'); b.type = 'button'; b.setAttribute('aria-label', `Oublier : ${f.text}`);
    b.onclick = async () => drawMemory(await api.memory('remove', f.id)); const t = el('span', '', f.text); if (f.wish) { const l = el('label', 'wish'), c = el('input'); c.type = 'checkbox'; c.setAttribute('role', 'switch'); c.checked = !!f.on; c.onchange = async () => drawMemory(await api.memory('follow', { id: f.id, on: c.checked })); l.append(c, 'Le faire à chaque réponse'); t.append(l); } r.append(t, b); return r;
  }) : [el('p', '', 'Rien pour l’instant. Discute avec lui, ou dis-lui « souviens-toi que… ».')]));
}
$('memOpen').onclick = async () => { drawMemory(await api.memory('list')); $('memory').showModal(); };
$('memClose').onclick = () => $('memory').close();
$('memForm').onsubmit = async (e) => { e.preventDefault(); const t = $('memText').value.trim(); if (!t) return; $('memText').value = ''; drawMemory(await api.memory('add', t)); };
$('memClear').onclick = async () => { if (clearing) return drawMemory(await api.memory('clear')); $('memClear').textContent = 'Clique encore pour tout effacer'; clearing = setTimeout(() => { clearing = null; $('memClear').textContent = 'Tout effacer'; }, 4000); };
globalThis.saving = { cpu: false, game: '' }; api.onEco((s) => { globalThis.saving = s; refresh(); }); // sur quoi tourne le modèle
async function drawEco() {
  $('gpuMode').value = settings.gpu || 'auto'; const s = await api.eco().catch(() => null); if (!s) return; const go = (n) => (n / 1e9).toLocaleString('fr-FR', { maximumFractionDigits: 1 }) + ' Go';
  $('gpuNow').textContent = s.loaded.length ? s.loaded.map((m) => (m.vram && m.size - m.vram > m.size * 0.03 ? `${picker.label(m.name)} : ${Math.round(m.vram / m.size * 100)} % sur ta carte graphique (${go(m.vram)}), ${100 - Math.round(m.vram / m.size * 100)} % en mémoire vive (${go(m.size - m.vram)}).` : m.vram ? `${picker.label(m.name)} tient en entier dans ta carte graphique (${go(m.vram)}).` : `${picker.label(m.name)} tourne sur ton processeur, avec ${go(m.size)} de mémoire vive.`)).join(' ') : 'Rien en ce moment : ta carte graphique est libre.';
  const p = await api.partage('voir', []).catch(() => null); if (!p) return; $('gpuPc').textContent = [p.pc.mac ? `Ton Mac a ${p.pc.ram} Go, partagés entre le processeur et la carte.` : `${p.pc.gpu ? `Ta carte a ${p.pc.gpu} Go` : 'Je ne trouve pas la taille de ta carte'}, ton PC ${p.pc.ram} Go de mémoire vive.`, !p.pc.mac && 'Oryon mesure chaque modèle après sa première réponse et règle sa mémoire de travail pour en garder le plus possible sur la carte.', p.old && 'Ton Ollama est ancien : mets-le à jour, les versions 0.30 et plus répartissent mieux les gros modèles.'].filter(Boolean).join(' ');
}
$('sSignale').onclick = () => { $('settings').close(); signale.ouvre(() => api.journal()); };
$('gpuMode').onchange = async () => { settings = (await api.saveSettings({ gpu: $('gpuMode').value })).settings; setTimeout(drawEco, 900); };
$('gpuRedo').onclick = async () => { await api.partage('refaire'); $('sMsg').textContent = 'C’est noté : la répartition sera mesurée de nouveau aux prochaines réponses.'; setTimeout(drawEco, 900); };
$('gpu').onclick = async () => { setTimeout(drawEco, 900); $('sMsg').textContent = (await api.freeGpu()) ? 'Carte graphique libérée. Le modèle se rechargera au prochain message.' : 'Ollama ne répond pas.'; };
// Chaque réglage s'enregistre dès qu'on le change
const REGLAGES = { sUser: ['user', (e) => e.value.replace(/\s+/g, ' ').trim()], sName: ['name', (e) => e.value.trim() || 'Oryon AI'], sAccent: ['accent'], sWarm: ['warm'], sShortcut: ['shortcut', (e) => e.value.trim()], sMini: ['mini', (e) => e.value.trim()], sAide: ['aide', (e) => e.value.trim()], sMiniEar: ['miniEar'], sMiniCoin: ['miniCoin'], sAuto: ['autostart'], sVoice: ['voice', (e) => +e.value], sVoiceFr: ['voiceFr'], sLang: ['lang'], sRead: ['readAloud'], sClock: ['clock'], sTitles: ['titles'], sBarge: ['barge'], sWeb: ['web'], sThink: ['think'], sMic: ['mic'], sWake: ['wake'], sMemory: ['memory'] };
let msgFin = 0; const dit = (t, bad) => { clearTimeout(msgFin); $('sMsg').textContent = t; $('sMsg').classList.toggle('bad', !!bad); if (t && !bad) msgFin = setTimeout(() => { $('sMsg').textContent = ''; }, 1600); };
async function regler(e) {
  const r0 = REGLAGES[e.id]; if (!r0) return; const [k, f] = r0, v = f ? f(e) : e.type === 'checkbox' ? e.checked : e.value; if (settings[k] === v || (v === false && settings[k] == null)) return;
  try { const r = await api.saveSettings({ [k]: v }); settings = r.settings; applySettings(); if (k === 'mic') talk.remic(); if (k === 'name' || k === 'user') drawAll(); if (['mic', 'wake', 'barge', 'lang'].includes(k)) talk.standby(); if (k === 'name') e.value = settings.name; if (r.warning) { e.value = settings[k]; dit(r.warning, true); } else dit('Enregistré'); } catch (x) { console.error('réglage', x); dit('Ce réglage n’a pas pu être enregistré.', true); }
}
$('settingsForm').addEventListener('change', (e) => regler(e.target)); $('settingsForm').onsubmit = (e) => { e.preventDefault(); if (REGLAGES[document.activeElement?.id]) regler(document.activeElement); }; $('settings').addEventListener('close', () => { for (const id of ['sUser', 'sName', 'sShortcut', 'sMini', 'sAide']) regler($(id)); }); $('settings').addEventListener('click', (e) => { if (e.target === $('settings')) $('settings').close(); });
function showUpdate(u) {
  $('updateNow').hidden = u.state !== 'ready'; $('tab-maj').classList.toggle('dot', u.state === 'ready');
  $('uVersion').textContent = u.version; $('uText').textContent = u.text;
  $('uKey').placeholder = u.hasKey ? 'Clé enregistrée, colle-en une autre pour la remplacer' : 'Clé GitHub (lecture seule)';
  $('uCheck').disabled = !u.hasKey || u.state === 'checking';
}
function showVoices(v) {
  $('voicesBox').hidden = !['loading', 'failed'].includes(v.state);
  $('voicesText').textContent = v.state === 'failed' ? `Voix non installées : ${v.error}.` : `Installation des voix, ${v.percent ?? 0} %`;
  $('voicesBar').hidden = v.state !== 'loading'; $('voicesBar').value = v.percent ?? 0; $('voicesRetry').hidden = v.state !== 'failed';
}
$('voicesRetry').onclick = () => { showVoices({ state: 'loading', percent: 0 }); api.installVoices(); };
api.onVoices(showVoices);
// Redémarrer marche toujours : une réponse en cours est arrêtée d'abord, et on voit que le clic est pris
$('updateNow').onclick = async () => {
  const b = $('updateNow'); if (b.disabled) return; b.disabled = true; b.textContent = 'Redémarrage…'; if (busy) { api.stop(busy.id); const end = Date.now() + 2500; while (busy && Date.now() < end) await new Promise((r) => setTimeout(r, 50)); try { save(); } catch (e) { console.error(e); } }
  try { await api.update('restart'); } catch (e) { console.error('redémarrage', e); } b.disabled = false; b.textContent = 'Redémarrer pour mettre à jour'; // encore là : il a choisi de garder un fichier non enregistré
};
$('uCheck').onclick = async () => showUpdate(await api.update('check'));
$('uSave').onclick = async () => { const k = $('uKey').value; if (!k.trim()) return; $('uKey').value = ''; showUpdate(await api.update('key', k)); };
$('uKey').onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); $('uSave').click(); } };
api.onUpdate(showUpdate);
api.onChat((m) => { if (busy?.id === m.id) busy.on(m); });
api.onStatus(setStatus);
(async () => {
  const s = await api.init();
  settings = s.settings; chats = s.chats;
  if (s.mac) { document.body.classList.add('mac'); $('autoText').textContent = 'Lancer à l’ouverture de session'; }
  await projects.use({ load: () => api.projects('load'), save: (l) => api.projects('save', l), chats: () => chats, current: () => current, title: titleOf, at: lastAt, keep: () => save(), busy: () => !!busy, refresh: drawList, pdf: (b) => api.projects('pdf', new Uint8Array(b)), open: (c) => { current = c; drawAll(); }, fresh: () => { $('new').click(); } });
  trade.mount(); applySettings(); tick(); drawAll(); setStatus(s.status); showVoices(s.voices); showUpdate(await api.update()); $('input').focus(); sync.start();
})();
