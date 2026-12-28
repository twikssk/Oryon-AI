// Monte un serveur Discord à partir d'un plan (processus principal). Discord ne laisse plus une appli créer un serveur : la personne crée un serveur vide et y invite SON bot, Oryon fait le reste.
// Rien d'existant n'est renommé ni supprimé, sauf les 4 salons d'un serveur tout neuf si la personne le demande. Le jeton est chiffré sur le PC et ne sort que vers Discord.
const { app, safeStorage, shell, nativeImage } = require('electron'), fs = require('fs'), path = require('path'), presence = require('./presence.js');
const API = process.env.TWIKS_DISCORD_TEST || 'https://discord.com/api/v10', box = path.join(app.getPath('userData'), 'discord.bin');
const bit = (...n) => n.reduce((a, b) => a | (1n << BigInt(b)), 0n), has = (all, b) => (all & b) === b;
const VIEW = bit(10), SEND = bit(11), SPEAK = bit(21), CONNECT = bit(20), REACT = bit(6), HIST = bit(16), THREADS = bit(35, 36, 38);
const TALK = VIEW | SEND | HIST | REACT | CONNECT | SPEAK | bit(0, 9, 14, 15, 18, 25, 26, 31, 37) | THREADS;
const MOD = TALK | bit(1, 2, 7, 13, 22, 23, 24, 27, 34, 40), CHIEF = MOD | bit(4, 5, 17, 28, 29, 30, 33);
const RANK = { chef: CHIEF, modo: MOD, membre: TALK, aucun: 0n };
const NEED = CHIEF | bit(51); // tout ce que le bot doit pouvoir faire ou donner. Jamais « Administrateur »
const TYPE = { texte: 0, vocal: 2, annonces: 0, forum: 15, scene: 13 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const token = () => { try { return safeStorage.decryptString(fs.readFileSync(box)); } catch { return ''; } };
const WHY = { 10003: 'ce salon n’existe plus', 10004: 'le bot n’est pas dans ce serveur', 30013: 'le serveur a déjà 500 salons', 30005: 'le serveur a déjà 250 rôles', 50001: 'le bot n’a pas accès à ce serveur', 50013: 'il manque une permission au bot', 50035: 'Discord a refusé une valeur', 40333: 'Discord bloque la connexion' };
async function call(method, url, body, o = {}) {
  for (let n = 0; ; n++) {
    if (o.job?.stopped) throw Object.assign(new Error('arrêté'), { stopped: true }); let r;
    try { r = await fetch(API + url, { method, signal: AbortSignal.timeout(20000), headers: { Authorization: 'Bot ' + (o.token || token()), 'User-Agent': 'DiscordBot (https://github.com/twikssk/oryon-ai, 1.0)', ...(body && !(body instanceof FormData) && { 'Content-Type': 'application/json' }), ...(o.why && { 'X-Audit-Log-Reason': encodeURIComponent('Oryon') }) }, body: body instanceof FormData ? body : body && JSON.stringify(body) }); }
    catch (e) { if (method === 'GET' && n < 2) { await wait(800); continue; } throw new Error(e.name === 'TimeoutError' ? 'Discord ne répond pas.' : 'Pas de connexion à Discord.'); } // une création ne se relance pas à l'aveugle : elle a peut-être réussi
    if (r.status === 429 && n < 8) { const j = await r.json().catch(() => ({})), s = Math.max(0.3, +j.retry_after || +r.headers.get('retry-after') || 1); if (s > 90) throw new Error(`Discord demande d’attendre ${Math.ceil(s / 60)} minutes. Relance après : ce qui est fait ne sera pas refait.`); await wait(s * 1000 + 150); continue; }
    if (r.status >= 500 && method === 'GET' && n < 3) { await wait(1000); continue; } if (r.status === 204) return null; const j = await r.json().catch(() => null);
    if (r.ok) { if (r.headers.get('x-ratelimit-remaining') === '0') await wait(Math.min(10, +r.headers.get('x-ratelimit-reset-after') || 0) * 1000); return j; }
    if (r.status === 401) throw Object.assign(new Error('Discord refuse ce jeton. Refais « Réinitialiser le jeton » et colle le nouveau.'), { auth: true }); console.error('discord', method, url.replace(/\/(interactions|webhooks)\/.*/, '/$1/…').replace(/\d{15,}/g, '#'), r.status, j?.code, JSON.stringify(j?.errors || '').slice(0, 300));
    throw Object.assign(new Error(WHY[j?.code] || `Discord a répondu « ${String(j?.message || r.status).slice(0, 90)} »`), { code: j?.code, status: r.status });
  }
}
let me = null; const about = async (t) => { const u = await call('GET', '/users/@me', null, { token: t }), a = await call('GET', '/applications/@me', null, { token: t }).catch(() => null); return { id: u.id, app: a?.id || u.id, name: u.username }; };
const SITE = { appli: () => 'https://discord.com/developers/applications?new_application=true', applis: () => 'https://discord.com/developers/applications', discord: () => 'https://discord.com/channels/@me', inviter: () => `https://discord.com/oauth2/authorize?client_id=${me.app}&scope=bot%20applications.commands&permissions=${NEED}` };
const BASE = /^(?:général|general|salons textuels|salons vocaux|text channels|voice channels)$/i, born = (id) => Number((BigInt(id) >> 22n) + 1420070400000n);
const isNew = (g, ch) => ch.length <= 4 && ch.every((c) => BASE.test(c.name) && (!c.last_message_id || c.type === 0)) && Date.now() - born(g.id) < 3 * 864e5 && (g.approximate_member_count || 1) <= 4;
async function servers() { const l = await call('GET', '/users/@me/guilds?with_counts=true&limit=100'); return l.map((g) => ({ id: g.id, name: g.name, members: g.approximate_member_count || 0, ok: has(BigInt(g.permissions), bit(3)) || has(BigInt(g.permissions), bit(4, 5, 28)) })); }
async function look(id) { const [g, ch] = await Promise.all([call('GET', `/guilds/${id}?with_counts=true`), call('GET', `/guilds/${id}/channels`)]); return { id, name: g.name, fresh: isNew(g, ch), cats: ch.filter((c) => c.type === 4).sort((a, b) => a.position - b.position).map((c) => c.name).slice(0, 40), channels: ch.length }; }
// Le nom qu'aura un salon écrit, pour retrouver ce qui existe déjà
const slug = (t) => String(t).toLowerCase().trim().replace(/\s+/g, '-'), same = (a, b) => slug(a).replace(/[^\p{L}\p{N}]+/gu, '') === slug(b).replace(/[^\p{L}\p{N}]+/gu, '') && !!slug(a).replace(/[^\p{L}\p{N}]+/gu, '');
let job = null; const starts = {}; // les salons de départ d'un serveur neuf, retenus pour finir après une coupure
async function build({ guild, plan, icon, clean }, tell) {
  if (job) return { error: 'Un serveur est déjà en cours.' }; if (!/^\d{15,22}$/.test(guild || '')) return { error: 'Choisis un serveur.' }; const mine = (job = { stopped: false }), o = { job: mine, why: true }, bad = [], did = { roles: 0, salons: 0, messages: 0, repris: 0 };
  const total = 2 + plan.roles.length + plan.categories.reduce((n, c) => n + 1 + c.salons.length + c.salons.filter((s) => s.message).length, 0); let step = 0; const say = (t) => { step++; tell({ step: t, percent: Math.min(99, Math.round((step / total) * 100)) }); }, soft = (what, e) => { if (e.stopped || e.auth || [10004, 30013, 30005].includes(e.code) || (!e.code && !e.status)) throw e; bad.push(`${what} : ${e.message}`); };
  try {
    const bot = me || (me = await about()), g = await call('GET', `/guilds/${guild}?with_counts=true`), had = await call('GET', `/guilds/${guild}/channels`), roles0 = await call('GET', `/guilds/${guild}/roles`), self = await call('GET', `/guilds/${guild}/members/${bot.id}`), all = roles0.find((r) => r.id === guild);
    const mineRoles = roles0.filter((r) => self.roles.includes(r.id)), mineBits = [all, ...mineRoles].reduce((a, r) => a | BigInt(r?.permissions || 0), 0n), can = has(mineBits, bit(3)) ? ~0n : mineBits; if (!has(can, bit(4, 5, 28))) return { error: 'Il manque des permissions au bot sur ce serveur. Clique sur « Inviter le bot » et accepte tout.' };
    if (clean && isNew(g, had)) starts[guild] = had.map((c) => c.id); const fresh = clean ? had.filter((c) => starts[guild]?.includes(c.id) && BASE.test(c.name)) : [];
    // le nom et la photo du serveur
    say('Nom et photo du serveur'); const face = {}; if (plan.nom && plan.nom !== g.name) face.name = plan.nom; if (icon) { const i = nativeImage.createFromBuffer(Buffer.from(icon)); if (!i.isEmpty()) face.icon = 'data:image/png;base64,' + i.resize({ width: 512, height: 512, quality: 'best' }).toPNG().toString('base64'); } if (Object.keys(face).length) await call('PATCH', `/guilds/${guild}`, face, o).catch((e) => soft('Nom et photo', e));
    // les rôles, du plus haut au plus bas : Discord place chaque nouveau rôle tout en bas
    const ids = {}; const rank = {}; for (const r of plan.roles) {
      say(`Rôle ${r.nom}`); rank[r.nom] = r.niveau; const old = roles0.find((x) => !x.managed && x.id !== guild && same(x.name, r.nom)); if (old) { ids[r.nom] = old.id; did.repris++; continue; }
      const c = parseInt(r.couleur.slice(1), 16); await call('POST', `/guilds/${guild}/roles`, { name: r.nom, color: c, hoist: r.visible, mentionable: false, permissions: String(RANK[r.niveau] & can) }, o).then((x) => { ids[r.nom] = x.id; did.roles++; }).catch((e) => soft(`Rôle ${r.nom}`, e));
    }
    const mineTop = Math.max(0, ...mineRoles.map((r) => r.position)), order = plan.roles.map((r) => ids[r.nom]).filter((id) => id && !roles0.some((x) => x.id === id)); if (order.length > 1) { const now = (await call('GET', `/guilds/${guild}/roles`)).filter((r) => order.includes(r.id)), seats = now.map((r) => r.position).sort((a, b) => b - a), low = new Set(seats).size === order.length ? seats : order.map((_, i) => order.length - i); if (!mineTop || low[0] < mineTop + order.length + 1) await call('PATCH', `/guilds/${guild}/roles`, order.map((id, i) => ({ id, position: low[i] })), o).catch((e) => console.error('discord ordre', e.message)); }
    const boss = plan.roles.find((r) => r.niveau === 'chef'); if (boss && order.includes(ids[boss.nom])) await call('PUT', `/guilds/${guild}/members/${g.owner_id}/roles/${ids[boss.nom]}`, null, o).catch((e) => console.error('discord fondateur', e.message)); // le propriétaire porte le premier rôle
    const staff = plan.roles.filter((r) => /chef|modo/.test(r.niveau)).map((r) => ids[r.nom]).filter(Boolean);
    const rules = (a, need) => { // qui voit et qui écrit
      const l = []; if (a === 'tous') return l; const open = (id, bits) => l.push({ id, type: 0, allow: String(bits & can), deny: '0' }), bot1 = { id: bot.id, type: 1, allow: String((VIEW | SEND | CONNECT | bit(4)) & can), deny: '0' };
      if (a === 'lecture') { l.push({ id: guild, type: 0, allow: '0', deny: String((SEND | THREADS | SPEAK) & can) }); for (const id of staff) open(id, SEND | SPEAK); } else { l.push({ id: guild, type: 0, allow: '0', deny: String((VIEW | CONNECT) & can) }); for (const id of new Set([...staff, ...need.map((n) => ids[n]).filter(Boolean)])) open(id, VIEW | CONNECT); } l.push(bot1); return l;
    };
    const post = async (s, ch) => { say(`Message dans ${s.nom}`); if (ch.type === 0) await call('POST', `/channels/${ch.id}/messages`, { embeds: [{ title: s.titre || undefined, description: s.message, color: parseInt(plan.couleur.slice(1), 16) }], allowed_mentions: { parse: [] } }, o).then(() => { did.messages++; }).catch((e) => soft(`Message de ${s.nom}`, e)); };
    let first = null, afk = null;
    for (const c of plan.categories) {
      say(`Catégorie ${c.nom}`); let cat = had.find((x) => x.type === 4 && !fresh.includes(x) && same(x.name, c.nom)); if (cat) did.repris++; else { try { cat = await call('POST', `/guilds/${guild}/channels`, { name: c.nom, type: 4, permission_overwrites: rules(c.acces, c.roles) }, o); } catch (e) { soft(`Catégorie ${c.nom}`, e); step += c.salons.length; continue; } }
      for (const s of c.salons) {
        const kind = TYPE[s.type], voice = kind === 2 || kind === 13; say(`Salon ${s.nom}`); const old = had.find((x) => x.parent_id === cat.id && !fresh.includes(x) && (x.type === 2 || x.type === 13) === voice && x.type !== 4 && same(x.name, s.nom)); if (old) { did.repris++; if (s.message) { if (old.type === 0 && !old.last_message_id) await post(s, old); else step++; } continue; }
        const own = s.acces !== 'tous' || s.type === 'annonces', a = s.type === 'annonces' && s.acces === 'tous' ? 'lecture' : s.acces, cat1 = c.acces !== 'tous' ? rules(c.acces, c.roles) : [], over = own ? (a === 'lecture' && c.acces !== 'tous' && c.acces !== 'lecture' ? cat1 : rules(a, s.roles.length ? s.roles : c.roles)) : cat1;
        const b = { name: s.nom, type: kind, parent_id: cat.id, permission_overwrites: over, ...(!voice && { topic: s.sujet || undefined, rate_limit_per_user: s.lent || undefined }), ...(voice && s.places && { user_limit: s.places }) }; let ch;
        try { ch = await call('POST', `/guilds/${guild}/channels`, b, o); } catch (e) { if (kind !== 13 && kind !== 15) { soft(`Salon ${s.nom}`, e); if (s.message) step++; continue; } try { ch = await call('POST', `/guilds/${guild}/channels`, { ...b, type: kind === 13 ? 2 : 0 }, o); bad.push(`${s.nom} : créé en salon ${kind === 13 ? 'vocal' : 'textuel'}, ${kind === 13 ? 'les scènes' : 'les forums'} demandent le mode Communauté`); } catch (e2) { soft(`Salon ${s.nom}`, e2); if (s.message) step++; continue; } }
        did.salons++; if (ch.type === 0 && !first && over.length === 0) first = ch; if (voice && /\bafk\b/i.test(s.nom)) afk = ch;
        if (s.message) await post(s, ch);
      }
    }
    // les salons d'origine d'un serveur tout neuf, une fois les nouveaux en place
    say('Derniers réglages'); if (fresh.length && did.salons + did.repris > 0) { await call('PATCH', `/guilds/${guild}`, { system_channel_id: first?.id || null }, o).catch(() => {}); for (const c of [...fresh].sort((a, b) => (a.type === 4) - (b.type === 4))) await call('DELETE', `/channels/${c.id}`, null, o).catch((e) => soft(`Ancien salon ${c.name}`, e)); }
    const set = { ...(fresh.length && { default_message_notifications: 1, ...(g.verification_level < 1 && { verification_level: 1 }), explicit_content_filter: 2 }), ...(afk && !g.afk_channel_id && { afk_channel_id: afk.id, afk_timeout: 900 }) }; if (Object.keys(set).length) await call('PATCH', `/guilds/${guild}`, set, o).catch((e) => soft('Réglages', e));
    delete starts[guild]; return { ok: true, did, bad, open: guild };
  } catch (e) { return { error: e.stopped ? '' : e.message, stopped: !!e.stopped, did, bad }; } finally { job = null; tell({ step: '', percent: 0 }); }
}
// Le jeton dans ce qui a été collé, ou ce que c'est à la place : la page de Discord montre quatre codes différents
const BOTPAGE = 'Le bon code est dans « Bot », à gauche, bouton « Réinitialiser le jeton ». Il est long, avec deux points dedans.';
function sift(v) {
  const s = String(v || '').replace(/[\s\u200b-\u200f\ufeff"'`«»<>]+/g, ''), m = s.replace(/^(?:.*[=:])?(?:Bot(?=[A-Z0-9][\w-]{19,}\.))?/i, '').match(/[\w-]{18,}\.[\w-]{4,}\.[\w-]{20,}/); if (m) return { token: m[0] };
  if (!s) return { error: 'La case est vide. Copie le jeton sur Discord, puis colle-le ici avec Ctrl + V.' }; if (/^\d{16,21}$/.test(s)) return { error: `Ça, c’est l’identifiant de l’appli. J’ouvre la bonne page. ${BOTPAGE}`, app: s }; if (/^[0-9a-f]{64}$/i.test(s)) return { error: `Ça, c’est la clé publique. ${BOTPAGE}` };
  if (/^https?:/i.test(s)) return { error: `Ça, c’est un lien. ${BOTPAGE}` }; if (/[•*●]{4,}/.test(s)) return { error: 'Le jeton était caché quand tu l’as copié. Utilise le bouton « Copier » de Discord.' }; if (/^[\w-]{32}$/.test(s)) return { error: `Ça ressemble au « Client Secret ». ${BOTPAGE}` };
  return { error: `Ce n’est pas le jeton du bot${s.includes('.') ? ', ou il en manque un bout' : ''} (${s.length} caractères collés). ${BOTPAGE}` };
}
// Ouvre dans l'appli Discord si elle est sur le PC, sinon dans le navigateur. Les pages pour développeurs et l'autorisation d'un bot ne marchent que sur le site.
let last = '';
async function enter(url) {
  last = url; const inside = !/\/(?:developers|oauth2)\//.test(url) && !!app.getApplicationNameForProtocol('discord://'); if (inside) try { await shell.openExternal(url.replace('https://discord.com/', 'discord://-/')); return { app: true }; } catch (e) { console.error('discord appli', e.message); }
  await shell.openExternal(url); return { app: false };
}
async function handle(action, v, tell = () => {}) {
  try {
    if (action === 'state') { if (!token()) return { on: false }; try { me ||= await about(); return { on: true, name: me.name }; } catch (e) { return { on: !e.auth, error: e.message }; } }
    if (action === 'key') { const k = sift(v), t = k.token; if (!t) { if (k.app) shell.openExternal(`https://discord.com/developers/applications/${k.app}/bot`); return { error: k.error }; } if (!safeStorage.isEncryptionAvailable()) return { error: 'Impossible de protéger le jeton sur cette machine.' }; me = await about(t); fs.writeFileSync(box, safeStorage.encryptString(t), { mode: 0o600 }); presence.refresh(); return { ok: true, name: me.name }; }
    if (action === 'forget') { fs.rmSync(box, { force: true }); me = null; presence.stop(); return { ok: true }; }
    if (action === 'site') { if (v === 'inviter') me ||= await about(); return Object.hasOwn(SITE, v) ? await enter(SITE[v]()) : null; }
    if (action === 'web') { if (last) await shell.openExternal(last); return null; }
    if (action === 'go') { if (/^\d{15,22}$/.test(v || '')) return await enter(`https://discord.com/channels/${v}`); return null; }
    if (action === 'servers') return { list: await servers() }; if (action === 'look') return await look(/^\d{15,22}$/.test(v) ? v : '0'); if (action === 'stop') { if (job) job.stopped = true; return null; }
    if (action === 'build') return await build(v || {}, tell);
  } catch (e) { return { error: e.message, auth: !!e.auth }; } throw new Error('action inconnue');
}
// Pour les annonces : où le bot peut écrire, et envoyer un message
const WRITE = { 'Voir les salons': VIEW, 'Envoyer des messages': SEND, 'Intégrer des liens': bit(14) }, WALL = VIEW | SEND | bit(14);
function rights(gid, self, roles, ch) { // ce que le bot peut faire dans un salon, calculé comme Discord : rôles, puis réglages du salon
  let p = roles.filter((r) => r.id === gid || self.roles.includes(r.id)).reduce((a, r) => a | BigInt(r.permissions), 0n); if (has(p, bit(3))) return ~0n; if (!ch) return p; const l = ch.permission_overwrites || [], put = (o) => { p = (p & ~o.reduce((a, x) => a | BigInt(x.deny), 0n)) | o.reduce((a, x) => a | BigInt(x.allow), 0n); };
  put(l.filter((x) => x.id === gid)); put(l.filter((x) => x.id !== gid && self.roles.includes(x.id))); put(l.filter((x) => x.id === self.user?.id || (x.type === 1 && x.id === me?.id))); return p;
}
const who = async (gid) => { me ||= await about(); const [self, roles] = await Promise.all([call('GET', `/guilds/${gid}/members/${me.id}`), call('GET', `/guilds/${gid}/roles`)]); return { self, roles }; };
async function send(id, body, file) {
  if (file) { const f = new FormData(); f.append('payload_json', JSON.stringify({ ...body, attachments: [{ id: 0, filename: file.name }] })); f.append('files[0]', new Blob([file.data], { type: 'image/jpeg' }), file.name); body = f; } // avec une image jointe
  if (!token()) throw new Error('Le bot n’est pas connecté.'); const go = () => call('POST', `/channels/${id}/messages`, body); try { return await go(); } catch (e) {
    if (![50001, 50013].includes(e.code)) throw e; me ||= await about(); // le salon est fermé au bot : il s'ouvre la porte s'il en a le droit, puis réessaie
    try { await call('PUT', `/channels/${id}/permissions/${me.id}`, { type: 1, allow: String(WALL | HIST), deny: '0' }, { why: true }); return await go(); } catch (e2) { console.error('discord réparation', e2.code, e2.message); }
    const ch = await call('GET', `/channels/${id}`).catch(() => null), w = ch && (await who(ch.guild_id).catch(() => null)), lost = w ? Object.entries(WRITE).filter(([, b]) => !has(rights(ch.guild_id, w.self, w.roles, ch), b)).map(([n]) => `« ${n} »`) : [];
    throw Object.assign(new Error(lost.length ? `Dans ce salon, il manque au bot : ${lost.join(', ')}.` : 'Le bot n’a pas le droit d’écrire dans ce salon.'), { code: e.code, closed: true });
  }
}
// Un salon à lui : tout le monde lit, le bot écrit
async function room(gid) {
  const { self, roles } = await who(gid), can = rights(gid, self, roles); if (!has(can, bit(4) | WALL)) throw Object.assign(new Error('Il manque des permissions au bot sur tout le serveur. Clique sur « Redonner les permissions ».'), { closed: true });
  const base = { name: '🆕・mises-à-jour', type: 0, topic: 'Les nouvelles versions, annoncées toutes seules.' }, over = [{ id: gid, type: 0, allow: '0', deny: String(SEND & can) }, { id: me.id, type: 1, allow: String((WALL | HIST) & can), deny: '0' }];
  const c = await call('POST', `/guilds/${gid}/channels`, { ...base, permission_overwrites: over }, { why: true }).catch((e) => { if (e.code !== 50013) throw e; return call('POST', `/guilds/${gid}/channels`, base, { why: true }); }); return c.id;
}
async function rooms(id) {
  if (!/^\d{15,22}$/.test(id || '')) return { error: 'Choisis un serveur.' }; const [ch, { self, roles }] = await Promise.all([call('GET', `/guilds/${id}/channels`), who(id)]), cat = Object.fromEntries(ch.filter((c) => c.type === 4).map((c) => [c.id, c]));
  return { rooms: ch.filter((c) => c.type === 0 || c.type === 5).sort((a, b) => (cat[a.parent_id]?.position ?? -1) - (cat[b.parent_id]?.position ?? -1) || a.position - b.position).map((c) => ({ id: c.id, name: c.name, ok: has(rights(id, self, roles, c), WALL) })), roles: roles.filter((r) => r.id !== id && !r.managed).sort((a, b) => b.position - a.position).map((r) => ({ id: r.id, name: r.name })) };
}
module.exports = { handle, sift, send, app: async () => (me ||= await about()).app, raw: (method, url, body, why) => call(method, url, body, { why }), say: (id, body) => call('POST', `/channels/${id}/messages`, body), typing: (id) => call('POST', `/channels/${id}/typing`), rooms, room, rights, token, gateway: () => call('GET', '/gateway/bot') };
