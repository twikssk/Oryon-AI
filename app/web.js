// Recherche sur Internet pour les réponses : DuckDuckGo, puis lecture des meilleures pages. Rien d'autre que la requête n'est envoyé.
const dns = require('dns').promises, net = require('net');
const T = process.env.TWIKS_WEB_TEST, SEARCH = T ? T + '/html/' : 'https://html.duckduckgo.com/html/';
const { need, flat, RULES } = require('./need.js');
// ---------- réseau ----------
const inner = (ip) => (net.isIPv6(ip) ? /^(?:::1?$|f[cd]|fe[89ab]|::ffff:(?:10|127|192\.168|169\.254|172\.(?:1[6-9]|2\d|3[01]))\.)/i.test(ip) : /^(?:0|10|127|169\.254|192\.168|172\.(?:1[6-9]|2\d|3[01])|100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])|2[2-5]\d)\b/.test(ip));
async function open(url) { // une page trouvée en ligne ne doit jamais mener vers une machine de la maison
  const u = new URL(url); if (T && u.origin === T) return u; if (!/^https?:$/.test(u.protocol) || (u.port && !['80', '443'].includes(u.port))) throw new Error('adresse refusée'); const host = u.hostname.replace(/^\[|\]$/g, ''), l = net.isIP(host) ? [{ address: host }] : await dns.lookup(host, { all: true }); if (!l.length || l.some((x) => inner(x.address))) throw new Error('adresse refusée'); return u;
}
async function get(url, signal, max = 1.5e6) {
  const { session } = require('electron'), agent = session.defaultSession.getUserAgent(), stop = AbortSignal.any([signal, AbortSignal.timeout(7000)].filter(Boolean)); let u = await open(url);
  for (let hop = 0; hop < 5; hop++) {
    const r = await fetch(u.href, { signal: stop, redirect: 'manual', headers: { 'User-Agent': agent, 'Accept-Language': 'fr-FR,fr;q=0.9,en;q=0.6', Accept: 'text/html,application/xhtml+xml' } });
    if (r.status >= 300 && r.status < 400 && r.headers.get('location')) { u = await open(new URL(r.headers.get('location'), u)); continue; }
    if (r.status !== 200) throw new Error('réponse ' + r.status); if (!/html|text\/plain|xml/i.test(r.headers.get('content-type') || 'text/html')) throw new Error('pas une page'); const parts = []; let n = 0; for await (const p of r.body) { parts.push(p); if ((n += p.length) > max) break; } const b = Buffer.concat(parts.map((p) => Buffer.from(p))), set = (/charset=["']?([\w-]+)/i.exec(r.headers.get('content-type') || '') || /<meta[^>]+charset=["']?([\w-]+)/i.exec(b.toString('latin1', 0, 3000)) || [])[1]; try { return new TextDecoder(set || 'utf-8').decode(b); } catch { return b.toString('utf8'); }
  } throw new Error('trop de redirections');
}
// ---------- texte ----------
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', euro: '€', eacute: 'é', egrave: 'è', agrave: 'à', ecirc: 'ê', ccedil: 'ç', ocirc: 'ô', ucirc: 'û', icirc: 'î', acirc: 'â', rsquo: '’', lsquo: '‘', laquo: '«', raquo: '»', hellip: '…', ndash: '–', mdash: '—', pound: '£', deg: '°' };
const plain = (h) => h.replace(/<[^>]*>/g, '').replace(/&(?:#(\d+)|#x([0-9a-f]+)|(\w+));/gi, (m, d, x, n) => { const c = d ? +d : x ? parseInt(x, 16) : 0; return c ? (c < 0x110000 ? String.fromCodePoint(c) : '') : ENT[n] ?? m; });
function textOf(html) {
  const facts = [...html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)].flatMap((m) => { try { const out = [], walk = (o, name) => { if (!o || typeof o !== 'object') return; const n = typeof o.name === 'string' ? o.name : name; if (o.price != null || o.lowPrice != null) out.push(`${n || 'Offre'} : ${o.price ?? `${o.lowPrice} à ${o.highPrice ?? '?'}`} ${o.priceCurrency || ''}`.trim()); Object.values(o).forEach((v) => walk(v, n)); }; walk(JSON.parse(m[1])); return out; } catch { return []; } });
  const body = html.replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style|noscript|svg|template|iframe|nav|footer|select|form)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<\/(?:td|th)>/gi, ' | ').replace(/<(?:br|\/?(?:p|div|li|tr|h\d|section|article|table|ul|ol|dt|dd|main|header|blockquote))\b[^>]*>/gi, '\n');
  const seen = new Set(), l = plain(body).split('\n').map((s) => s.replace(/\s+/g, ' ').replace(/(?: \|)+ ?$/, '').trim()).filter((s) => s.length > 1 && !seen.has(s) && seen.add(s)); return [...new Set(facts)].slice(0, 20).concat(l).join('\n');
}
const STOP = new Set('avec dans pour plus mais donc cette quel quelle quels quelles comment sont fait est les des une que qui sur par pas and the what how much'.split(' ')), terms = (q) => [...new Set((flat(q).match(/[a-z0-9]{2,}/g) || []).filter((w) => !STOP.has(w)).map((w) => w.slice(0, 7)))];
function best(text, q, room) { // les passages de la page qui parlent de la question, dans l'ordre
  if (text.length <= room) return text; const want = terms(q), money = /prix|tarif|cout|coute|combien|abonn|price|cost/.test(flat(q)), bits = []; let s = ''; for (const l of text.split('\n')) { for (const p of l.match(/[\s\S]{1,500}/g) || []) { if (s.length + p.length > 500) { bits.push(s); s = ''; } s += p + '\n'; } } if (s) bits.push(s);
  const low = bits.map((b) => ' ' + flat(b).replace(/[^a-z0-9€$]+/g, ' ')), rare = want.map((w) => Math.log(1 + bits.length / (1 + low.filter((t) => t.includes(' ' + w)).length))), scored = bits.map((t, n) => ({ t, n, v: want.reduce((a, w, i) => a + (low[n].includes(' ' + w) ? rare[i] : 0), 0) + (money && /\d[\d ,.]*\s?(?:€|\$|£|eur|usd)|[€$£]\s?\d/i.test(t) ? 2.5 : 0) + (n ? 0 : 0.5) }));
  const out = []; let left = room; for (const b of scored.sort((a, c) => c.v - a.v || a.n - c.n)) { if (b.v <= 0 || b.t.length > left) continue; out.push(b); left -= b.t.length; if (left < 150) break; } return out.sort((a, c) => a.n - c.n).map((b) => b.t.trim()).join('\n[…]\n');
}
// ---------- recherche ----------
async function search(q, signal) {
  const html = await get(SEARCH + '?' + new URLSearchParams({ q, kl: 'fr-fr' }), signal), by = new Map();
  for (const m of html.matchAll(/<a\b[^>]*href="([^"]*[?&](?:amp;)?uddg=[^"]+)"[^>]*>([\s\S]*?)<\/a>/gi)) { let u; try { u = decodeURIComponent(/uddg=([^&]+)/.exec(plain(m[1]))[1]); if (!/^https?:/.test(u) || /duckduckgo\.com\/y\.js|bing\.com\/aclick/.test(u)) continue; } catch { continue; } const t = plain(m[2]).replace(/\s+/g, ' ').trim(); if (!t) continue; const r = by.get(u); if (!r) by.set(u, { url: u, title: t, note: '' }); else if (t.length > r.note.length && !/^\S+$/.test(t)) r.note = t; }
  return [...by.values()].slice(0, 8);
}
async function look(q, { signal, room = 9000, onRead } = {}) { // renvoie { text, sources } ; lève une erreur si la recherche ne répond pas
  const found = await search(q, signal); if (!found.length) throw new Error('aucun résultat'); onRead?.(); const pick = [], hosts = new Map(); for (const r of found) { const h = new URL(r.url).hostname.replace(/^www\./, ''), n = hosts.get(h) || 0; if (n > 1 || /\.pdf($|\?)|youtube\.com|facebook\.com|instagram\.com|tiktok\.com/i.test(r.url)) continue; hosts.set(h, n + 1); pick.push({ ...r, host: h }); if (pick.length === 5) break; }
  const pages = await Promise.all(pick.map((r) => get(r.url, signal).then((h) => textOf(h), () => ''))); signal?.throwIfAborted(); const good = pages.filter((t) => t.length > 200).length || 1, each = Math.floor((room - 1500) / Math.min(4, good)); let used = 0;
  const text = pick.map((r, i) => { const t = pages[i].length > 200 && used < 4 ? (used++, best(pages[i], q, each)) : ''; r.used = !!t || !!r.note; return `### ${r.title} (${r.host})\n${r.note}${t ? `\n${t}` : ''}`; }).join('\n\n').slice(0, room + 1500); return { text, sources: pick.filter((r) => r.used).slice(0, 4).map((r) => ({ t: r.title.slice(0, 120), u: r.url })) };
}
module.exports = { flat: (t) => flat(t).replace(/[^a-z0-9]+/g, ' ').trim(), need, look, search, textOf, best, RULES, get, plain };
