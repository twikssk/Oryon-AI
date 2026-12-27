// Le bot qui annonce tout seul sur Discord (processus principal) : les nouvelles versions d'Oryon, et si on veut une chaîne YouTube ou un site avec un flux RSS.
// Il tourne avec Oryon et rattrape ce qu'il a raté. Au premier passage d'une source, il note ce qui existe déjà sans rien publier. Seule la version PUBLIQUE d'Oryon est annoncée.
const crypto = require('crypto'), discord = require('./discord.js'), web = require('./web.js'), presence = require('./presence.js');
const T = process.env.TWIKS_WEB_TEST, RAW = T ? T + '/oryon/' : 'https://raw.githubusercontent.com/twikssk/oryon-ai/main/app/', EVERY = 15 * 60e3, WEEK = 7 * 864e5;
let io = null, timer = 0, busy = null, notify = () => {};
const ORYON = { id: 'oryon', kind: 'oryon', key: 'oryon', name: 'Oryon', color: '#5b7cfa' }, blank = () => ({ on: false, online: true, guild: '', channel: '', ping: '', sources: [{ ...ORYON }], error: '', last: 0, log: [] }), load = () => ({ ...blank(), ...io.read('annonces.json', {}) }), save = (s) => { io.write('annonces.json', s); return s; };
const change = (f) => { const s = load(); f(s); return save(s); }; // toujours relu : la fenêtre et la ronde peuvent écrire en même temps
// ---------- lire les sources ----------
const clean = (t, n) => { const s = web.plain(web.plain(String(t || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')).replace(/<[^>]*>/g, ' ')).replace(/\[\/?[a-z*][^\]]{0,80}\]/gi, ' ').replace(/https?:\/\/\S+/g, ' ').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n).replace(/\s+\S*$/, '') + '…' : s; };
const link = (u, base) => { try { const x = new URL(web.plain(String(u || '').replace(/<!\[CDATA\[|\]\]>/g, '').trim()), base); return /^https?:$/.test(x.protocol) ? x.href : ''; } catch { return ''; } };
const tag = (x, n) => (new RegExp(`<${n}(?:\\s[^>]*)?>([\\s\\S]*?)</${n}>`, 'i').exec(x) || [])[1] || '', attr = (x, n, a) => (new RegExp(`<${n}\\s[^>]*?${a}=["']([^"']+)["']`, 'i').exec(x) || [])[1] || '';
function feed(xml, base) { // RSS et Atom
  if (!/<(?:rss|feed|rdf:RDF)\b/i.test(xml.slice(0, 3000))) return null; const l = xml.match(/<(item|entry)\b[\s\S]*?<\/\1>/gi) || [];
  return { name: clean(tag(xml.replace(/<(item|entry)\b[\s\S]*$/i, ''), 'title'), 80), items: l.slice(0, 15).map((x) => { const alt = (x.match(/<link\b[^>]*>/gi) || []).find((k) => /href=/.test(k) && !/rel=["'](?!alternate)/i.test(k)), url = link(alt ? attr(alt, 'link', 'href') : tag(x, 'link'), base), at = Date.parse(tag(x, 'pubDate') || tag(x, 'published') || tag(x, 'updated') || tag(x, 'dc:date')) || 0, body = tag(x, 'description') || tag(x, 'media:description') || tag(x, 'summary') || tag(x, 'content:encoded');
    return { id: clean(tag(x, 'guid') || tag(x, 'id'), 300) || url, title: clean(tag(x, 'title'), 240), url, at, text: clean(body, 260), image: link(attr(x, 'media:thumbnail', 'url') || attr(x, 'enclosure', 'url') || (/<img[^>]+src=["']([^"']+)/i.exec(web.plain(body)) || [])[1], base) }; }).filter((i) => i.title && i.id) };
}
const newer = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
async function items(s) {
  if (s.kind === 'oryon') { const v = JSON.parse(await web.get(RAW + 'version.json')).version; if (!/^\d+\.\d+\.\d+$/.test(v)) throw new Error('version illisible'); const notes = await web.get(RAW + 'nouveautes.json').then(JSON.parse).catch(() => ({})), from = (s.seen || []).filter((x) => /^\d+\.\d+\.\d+$/.test(x)).sort((a, b) => (newer(a, b) ? -1 : 1))[0], l = Object.keys(notes).filter((k) => (!from || newer(k, from)) && !newer(k, v)).sort((a, b) => (newer(a, b) ? -1 : 1)).flatMap((k) => [].concat(notes[k])).slice(0, 15).map((x) => '• ' + clean(x, 200)); return [{ id: v, title: `Oryon ${v} est disponible`, url: 'https://github.com/twikssk/oryon-ai', at: 0, text: (l.length ? l.join('\n') + '\n\n' : '') + 'Pour l’avoir : Réglages > Mises à jour > Vérifier maintenant.', image: '' }]; }
  const f = feed(await web.get(s.url, null, 3e6), s.url); if (!f) throw new Error('flux illisible'); return f.items;
}
// ---------- publier ----------
const hue = (c) => parseInt(/^#[0-9a-f]{6}$/i.test(c || '') ? c.slice(1) : '5b7cfa', 16);
async function post(st, e, key) { const p = st.ping === 'everyone' ? ['@everyone', { parse: ['everyone'] }] : /^\d{15,22}$/.test(st.ping) ? [`<@&${st.ping}>`, { roles: [st.ping] }] : ['', { parse: [] }]; return discord.send(st.channel, { ...(p[0] && { content: p[0] }), embeds: [e], allowed_mentions: p[1], nonce: crypto.createHash('sha1').update(st.channel + key).digest('hex').slice(0, 24), enforce_nonce: true }); }
const card = (i, s) => ({ title: i.title.slice(0, 250), ...(i.url && { url: i.url }), description: i.text || undefined, color: hue(s.color), footer: { text: s.name.slice(0, 100) }, ...(i.image && { image: { url: i.image } }), ...(i.at && { timestamp: new Date(i.at).toISOString() }) });
const note = (s, title, name) => { s.log = [{ at: Date.now(), title, name }, ...s.log].slice(0, 12); };
const round = () => (busy ||= go().finally(() => { busy = null; notify(); }));
async function go() {
  let st = load(); if (!st.on || !st.channel || !st.sources.length) return; let trouble = '', shut = false;
  for (const s of st.sources) {
    let l; try { l = await items(s); change((x) => { const k = x.sources.find((y) => y.id === s.id); if (k) delete k.error; }); } catch (e) { console.error('annonces', s.name, e.message); change((x) => { const k = x.sources.find((y) => y.id === s.id); if (k) k.error = 'Je n’arrive pas à lire cette source en ce moment.'; }); continue; }
    if (!s.seen) { change((x) => { const k = x.sources.find((y) => y.id === s.id); if (k) k.seen = l.map((i) => i.id); }); continue; }
    const fresh = l.filter((i) => !s.seen.includes(i.id) && (s.kind !== 'oryon' || s.seen.every((v) => newer(i.id, v)))), out = fresh.filter((i) => !i.at || Date.now() - i.at < WEEK).slice(0, 3).reverse(), saw = (ids) => change((x) => { const k = x.sources.find((y) => y.id === s.id); if (k) k.seen = [...new Set([...ids, ...(k.seen || [])])].slice(0, 80); });
    const skip = fresh.filter((i) => !out.includes(i)).map((i) => i.id); if (skip.length) saw(skip);
    for (const i of out) { st = load(); if (!st.on || !st.sources.some((x) => x.id === s.id)) return; const e = i; try { await post(st, card(e, s), s.id + i.id); } catch (err) { trouble = err.message; shut = !!err.closed; console.error('annonces envoi', err.message); if (err.code === 50035) { saw([i.id]); continue; } break; } saw([i.id]); change((x) => note(x, e.title, s.name)); }
    if (trouble) break;
  }
  change((x) => { x.last = Date.now(); x.closed = shut; x.error = trouble && `Je n’ai pas pu publier. ${trouble[0].toUpperCase()}${trouble.slice(1)}${/[.!?]$/.test(trouble) ? '' : '.'}`; });
}
const plan = () => { clearInterval(timer); timer = 0; if (load().on) { timer = setInterval(() => round().catch((e) => console.error('annonces', e)), EVERY); timer.unref?.(); } };
// ---------- ajouter une source ----------
async function find(q) {
  q = String(q || '').trim(); const id = q.toLowerCase(); if (id === 'oryon') return ORYON;
  let u; try { u = new URL(/^@[\w.-]+$/.test(q) ? 'https://www.youtube.com/' + q : /^[\w-]+(\.[\w-]+)+(\/|$)/.test(q) ? 'https://' + q : q); } catch { throw new Error('Colle l’adresse d’une chaîne YouTube ou d’un site.'); }
  if (/(^|\.)youtube\.com$/.test(u.hostname) || (T && /^\/@/.test(u.pathname))) { let c = (/\/channel\/(UC[\w-]{22})/.exec(u.pathname) || [])[1]; if (!c) { const h = await web.get(u.href, null, 4e6).catch(() => ''); c = (/"(?:externalId|channelId)":"(UC[\w-]{22})"/.exec(h) || /channel_id=(UC[\w-]{22})/.exec(h) || /\/channel\/(UC[\w-]{22})/.exec(h) || [])[1]; } if (!c) throw new Error('Je ne trouve pas cette chaîne. Colle l’adresse qui commence par youtube.com/channel/UC…'); const url = `${T || 'https://www.youtube.com'}/feeds/videos.xml?channel_id=${c}`, f = feed(await web.get(url), url); return { kind: 'rss', key: c, url, name: f?.name || 'YouTube', color: '#ff3d3d' }; }
  const h = await web.get(u.href, null, 3e6).catch(() => { throw new Error('Cette adresse ne répond pas.'); }); let f = feed(h, u.href), url = u.href; if (!f) { const k = [...h.matchAll(/<link\b[^>]*>/gi)].map((x) => x[0]).find((x) => /application\/(?:rss|atom)\+xml/i.test(x)); url = k && link(attr(k, 'link', 'href'), u.href); f = url ? feed(await web.get(url, null, 3e6).catch(() => ''), url) : null; } if (!f?.items.length) throw new Error('Ce site n’a pas de flux d’actualités (RSS), je ne peux pas le suivre.'); return { kind: 'rss', key: url, url, name: f.name || u.hostname, color: '#5b7cfa' };
}
const view = () => { const s = load(); return { ...s, busy: !!busy, presence: presence.status(), sources: s.sources.map(({ seen, ...x }) => x) }; };
async function handle(action, v) {
  try {
    if (action === 'state') return view();
    if (action === 'set') { const o = {}; if (typeof v?.on === 'boolean') o.on = v.on; if (typeof v?.online === 'boolean') o.online = v.online; for (const k of ['guild', 'channel']) if (/^(?:\d{15,22})?$/.test(v?.[k] ?? 'x')) o[k] = v[k]; if (/^(?:everyone|\d{15,22})?$/.test(v?.ping ?? 'x')) o.ping = v.ping; const was = load(); change((s) => { Object.assign(s, o); s.error = ''; s.closed = false; if (!s.channel || !s.sources.length) s.on = false; }); const s = load(); if (s.on && !was.on) round().catch(console.error); if ('online' in o) { if (o.online) presence.refresh(); else presence.stop(); } plan(); return view(); }
    if (action === 'add') { const s = await find(v); if (load().sources.some((x) => x.key === s.key)) return { ...view(), error: `${s.name} est déjà suivi.` }; change((x) => { if (x.sources.length < 25) x.sources.push({ id: crypto.randomUUID(), ...s }); }); if (load().on) round().catch(console.error); return { ...view(), added: s.name }; }
    if (action === 'remove') { change((s) => { s.sources = s.sources.filter((x) => x.id !== v); if (!s.sources.length) s.on = false; }); plan(); return view(); }
    if (action === 'room') { const s = load(), id = await discord.room(s.guild); change((x) => { x.channel = id; x.error = ''; }); return { ...view(), made: true }; }
    if (action === 'rooms') return await discord.rooms(v);
    if (action === 'last') { const st = load(), s = st.sources.find((x) => x.id === v); if (!s || !st.channel) return { error: 'Choisis d’abord un salon.' }; const l = await items({ ...s, seen: null }), i = l[0]; if (!i) return { error: 'Cette source est vide.' }; const e = i; await post(st, card(e, s), 'test' + Date.now()); change((x) => { const k = x.sources.find((y) => y.id === s.id); if (k) k.seen = [...new Set([i.id, ...(k.seen || l.map((y) => y.id))])].slice(0, 80); note(x, e.title, s.name); }); return { ...view(), sent: e.title }; }
    if (action === 'say') { const st = load(), text = String(v?.text || '').trim().slice(0, 3500), title = String(v?.title || '').trim().slice(0, 200); if (!text && !title) return { error: 'Écris ton annonce.' }; if (!st.channel) return { error: 'Choisis d’abord un salon.' }; await post(st, { ...(title && { title }), description: text || undefined, color: hue('#5b7cfa') }, 'dit' + Date.now()); change((x) => note(x, title || clean(text, 80), 'Toi')); return { ...view(), sent: title || 'Ton annonce' }; }
    if (action === 'now') { await round(); return view(); }
  } catch (e) { console.error('annonces', action, e.message); return { ...view(), error: e.message[0].toUpperCase() + e.message.slice(1), closed: !!e.closed }; } throw new Error('action inconnue');
}
function init(o) { io = o; notify = o.notify; presence.init({ token: discord.token, gateway: discord.gateway, wanted: () => load().online, notify, soon: !!T }); plan(); if (load().on) setTimeout(() => round().catch((e) => console.error('annonces', e)), T ? 500 : 20000).unref?.(); }
module.exports = { init, handle, feed, newer, round };
