// Le garage : cherche une voiture 3D par son nom sur Sketchfab et la range dans « Mes objets 3D » (processus principal).
// La recherche est publique. Sans clé, le fichier vient d'Objaverse : l'archive libre de l'institut Ai2, 800 000 modèles Sketchfab sous licence Creative Commons, copiés fin 2022 avec le même numéro.
// Les plus récents demandent la clé Sketchfab de l'utilisateur, chiffrée sur cette machine et envoyée à Sketchfab seulement.
const { app, shell, safeStorage } = require('electron'), crypto = require('crypto'), zlib = require('zlib'), fs = require('fs'), path = require('path'), objects = require('./objects.js');
const T = process.env.TWIKS_GARAGE_TEST, API = T || 'https://api.sketchfab.com', MAX = 150 * 1024 * 1024, FACES = 1.2e6, box = path.join(app.getPath('userData'), 'garage.bin');
const SITES = { compte: 'https://sketchfab.com/signup', cle: 'https://sketchfab.com/settings/password' };
const flat = (t) => String(t || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(), line = (s, n) => String(s ?? '').replace(/[\x00-\x1f<>]+/g, ' ').trim().slice(0, n);
const key = () => { try { return safeStorage.decryptString(fs.readFileSync(box)); } catch { return ''; } };
const web = (u) => { const x = new URL(u); if (x.protocol !== 'https:' && !(T && x.hostname === '127.0.0.1')) throw new Error('Adresse refusée.'); return x.href; };
const oops = (e) => { throw e?.name === 'AbortError' ? new Error('Annulé.') : e?.name === 'TimeoutError' || e?.message === 'fetch failed' ? new Error('Je n’arrive pas à joindre Sketchfab. Vérifie ta connexion Internet.') : e; };
async function ask(u, token) {
  const r = await fetch(web(u), { headers: { Accept: 'application/json', ...(token && { Authorization: 'Token ' + token }) }, signal: AbortSignal.timeout(20000) }).catch(oops);
  if (r.status === 401) throw new Error('Sketchfab refuse ta clé. Remets-la dans le garage.'); if (r.status === 429) throw new Error('Sketchfab demande d’attendre un peu. Réessaie dans quelques minutes.'); if (r.status === 400 || r.status === 403 || r.status === 404) throw new Error('Ce modèle n’est plus disponible au téléchargement.'); if (!r.ok) throw new Error(`Sketchfab a répondu ${r.status}.`); return r.json();
}
// ---------- l'archive libre ----------
// Sa table (numéro du modèle -> dossier) pèse 20 Mo : téléchargée une fois, vérifiée, puis rangée en petit pour chercher tout de suite.
const LIB = T ? T + '/lib' : 'https://huggingface.co/datasets/allenai/objaverse/resolve/main', SUM = 'db88ff78942613f10566ec4723fb8b8f558c37ffe8e78a8fc5428a20b93886a0', table = path.join(app.getPath('userData'), 'objaverse.idx'), HEAD = 65537 * 4, ROW = 18;
let idx = null, making = null;
function pack(text) { // rangé par les deux premiers octets du numéro
  const rows = [], re = /"([a-f0-9]{32})"\s*:\s*"glbs\/000-(\d{3})\//g; let m; while ((m = re.exec(text))) rows.push(m[1], +m[2]); const n = rows.length / 2; if (!n) throw new Error('table vide');
  const at = new Uint32Array(65537); for (let i = 0; i < n; i++) at[parseInt(rows[i * 2].slice(0, 4), 16) + 1]++; for (let i = 0; i < 65536; i++) at[i + 1] += at[i]; const next = at.slice(), b = Buffer.alloc(HEAD + n * ROW); for (let i = 0; i < 65537; i++) b.writeUInt32LE(at[i], i * 4);
  for (let i = 0; i < n; i++) { const p = HEAD + next[parseInt(rows[i * 2].slice(0, 4), 16)]++ * ROW; b.write(rows[i * 2], p, 'hex'); b.writeUInt16LE(rows[i * 2 + 1], p + 16); } return b;
}
const sound = (b) => b.length > HEAD && b.length === HEAD + b.readUInt32LE(65536 * 4) * ROW;
function shard(uid) { if (!idx || !/^[a-f0-9]{32}$/i.test(uid)) return -1; const k = parseInt(uid.slice(0, 4), 16), u = Buffer.from(uid, 'hex'); for (let i = idx.readUInt32LE(k * 4), e = idx.readUInt32LE(k * 4 + 4); i < e; i++) { const p = HEAD + i * ROW; if (idx.compare(u, 0, 16, p, p + 16) === 0) return idx.readUInt16LE(p + 16); } return -1; }
async function drink(r, max, tell) { const size = +r.headers.get('content-length') || 0, parts = []; let got = 0, last = 0; for await (const c of r.body) { got += c.length; if (got > max) throw new Error('Ce fichier est trop lourd.'); parts.push(c); const now = Date.now(); if (now - last > 200) { last = now; tell?.({ got, size }); } } return Buffer.concat(parts); }
function library(tell) {
  if (idx) return Promise.resolve(true); try { const b = fs.readFileSync(table); if (sound(b)) { idx = b; return Promise.resolve(true); } } catch { /* pas encore téléchargée */ }
  return making ||= (async () => {
    const r = await fetch(web(`${LIB}/object-paths.json.gz`), { signal: AbortSignal.timeout(300000) }); if (!r.ok) throw new Error(`archive ${r.status}`); const z = await drink(r, 60e6, (p) => tell?.({ table: true, ...p })); if (!T && crypto.createHash('sha256').update(z).digest('hex') !== SUM) throw new Error('table abîmée');
    const text = await new Promise((ok, ko) => zlib.gunzip(z, { maxOutputLength: 300e6 }, (e, b) => (e ? ko(e) : ok(b.toString('latin1'))))); const b = pack(text); fs.writeFileSync(table + '.tmp', b); fs.renameSync(table + '.tmp', table); idx = b; return true;
  })().catch((e) => { console.error('archive', e.message); return false; }).finally(() => { making = null; });
}
// ---------- recherche ----------
const PART = /\b(?:wheels?|rims?|jantes?|engine|moteur|interior only|seat|steering|volant|logo|badge|emblem|key|keychain|bumper|spoiler|headlights?|tires?|tyres?|exhaust|brakes?|calipers?|chassis|frame|gearbox|kit|diorama|garage|wreck|wrecked|crashed|broken|destroyed|abandoned|burnt|toy|lego|hot wheels|low ?poly|lowpoly|cartoon|pixel|voxel|papercraft|wip|test|scan|photogrammetry|driver|pack|collection)\b/;
const lic = (l) => line(typeof l === 'string' ? l : l?.label, 60);
function tidy(m) {
  const g = m.archives?.gltf || {}, b = m.archives?.glb || {}, a = b.size ? b : g, img = [...(m.thumbnails?.images || [])].filter((i) => i.width >= 200).sort((x, y) => x.width - y.width)[0] || m.thumbnails?.images?.[0];
  return { uid: String(m.uid || ''), name: line(m.name, 60), author: line(m.user?.displayName || m.user?.username, 60), license: lic(m.license), size: +a.size || 0, faces: +(m.faceCount || a.faceCount || g.faceCount) || 0, likes: +m.likeCount || 0, tags: (m.tags || []).map((t) => flat(t.name || t.slug || t)).join(' '), thumb: img?.url || '', free: m.isDownloadable !== false && !m.isAgeRestricted && !/standard|editorial/i.test(lic(m.license)) };
}
const usable = (o) => /^[a-f0-9]{32}$/i.test(o.uid) && o.free && o.size <= MAX && o.faces <= FACES;
function score(o, q) { // le bon nom d'abord, puis un modèle assez détaillé et apprécié
  const words = flat(q).split(' '), n = flat(o.name), tight = n.replace(/ /g, ''), tags = ` ${o.tags} `, hit = words.filter((w) => (w.length < 3 ? ` ${n} `.includes(` ${w} `) || (/\d/.test(w) && tight.includes(w)) : tight.includes(w))).length, tag = words.filter((w) => tags.includes(w)).length;
  const part = PART.test(n) && !PART.test(flat(q)); return (hit / words.length) * 100 + (tag / words.length) * 15 - (part ? 70 : 0) + Math.min(24, Math.log2(1 + o.likes) * 2.6) + (o.faces > 6e4 ? 14 : o.faces > 2e4 ? 6 : -12) - (o.faces > 7e5 ? 6 : 0) - (o.size > 7e7 ? 8 : 0) - (hit < words.length && !(hit + tag >= words.length) ? 40 : 0);
}
async function search({ q, more }, tell) {
  const lib = await library(tell), token = !!key(); if (!lib && !token) throw new Error('Je n’arrive pas à joindre l’archive des voitures. Vérifie ta connexion Internet, ou branche une clé Sketchfab juste en dessous.');
  const text = line(q, 80); let u = `${API}/v3/search?${new URLSearchParams({ type: 'models', q: text, downloadable: 'true', categories: 'cars-vehicles', max_face_count: FACES })}`;
  if (more) { if (new URL(more).origin !== new URL(API).origin) throw new Error('Adresse refusée.'); u = more; }
  const found = new Map(); let left = 0, good = 0, next = u; // sans clé, on feuillette jusqu'à trouver assez de modèles présents dans l'archive
  for (let page = 0; next && page < (token ? 1 : 6) && good < 10; page++) {
    let d; try { d = await ask(next); } catch (e) { if (!page) throw e; break; } next = typeof d.next === 'string' && new URL(d.next).origin === new URL(API).origin ? d.next : '';
    for (const o of (d.results || d.models || []).map(tidy).filter(usable)) { const free = shard(o.uid) >= 0; if (!free && !token) { left++; continue; } if (found.has(o.uid)) continue; const s = score(o, text); found.set(o.uid, { ...o, lib: free, score: s }); if (s > 45) good++; }
  }
  const all = [...found.values()].sort((a, b) => b.score - a.score); return { list: all.map(({ tags, free, ...o }) => o), more: next, left };
}
// N'importe quel objet, pas seulement des voitures : apparition.js donne sa façon de noter
async function things(q, rate, tell) {
  const lib = await library(tell), token = !!key(); if (!lib && !token) throw new Error('archive'); const found = new Map(); let left = 0, good = 0, next = `${API}/v3/search?${new URLSearchParams({ type: 'models', q: line(q, 80), downloadable: 'true', max_face_count: FACES })}`;
  for (let page = 0; next && page < (token ? 2 : 5) && good < 6; page++) { let d; try { d = await ask(next); } catch (e) { if (!page) throw e; break; } next = typeof d.next === 'string' && new URL(d.next).origin === new URL(API).origin ? d.next : ''; for (const o of (d.results || []).map(tidy).filter(usable)) { const free = shard(o.uid) >= 0; if (!free && !token) { left++; continue; } if (found.has(o.uid)) continue; const s = rate(o, q); found.set(o.uid, { uid: o.uid, name: o.name, author: o.author, license: o.license, size: o.size, score: s }); if (s > 75) good++; } }
  return { list: [...found.values()].sort((a, b) => b.score - a.score), left };
}
const pics = new Map(); async function thumb(u) { if (!u) return ''; if (pics.has(u)) return pics.get(u); try { const r = await fetch(web(u), { signal: AbortSignal.timeout(12000) }), type = r.headers.get('content-type') || ''; if (!r.ok || !/^image\/(?:jpeg|png|webp)/.test(type)) return ''; const b = Buffer.from(await r.arrayBuffer()); if (b.length > 2e6) return ''; const s = `data:${type.split(';')[0]};base64,${b.toString('base64')}`; if (pics.size > 200) pics.clear(); pics.set(u, s); return s; } catch { return ''; } }
// ---------- téléchargement ----------
let job = null;
async function get(v, tell) {
  if (!/^[a-f0-9]{32}$/i.test(v?.uid)) throw new Error('Modèle inconnu.'); await library(); const dir = shard(v.uid), token = key(); if (dir < 0 && !token) throw new Error('Ce modèle demande une clé Sketchfab.');
  job?.abort(); const mine = job = new AbortController();
  try {
    const d = dir >= 0 ? { glb: { url: `${LIB}/glbs/000-${String(dir).padStart(3, '0')}/${v.uid}.glb` } } : await ask(`${API}/v3/models/${v.uid}/download`, token), a = [d.glb, d.gltf].find((x) => x?.url && !(x.size > MAX)); if (!a) throw new Error('Ce modèle est trop lourd pour Oryon.'); if (mine.signal.aborted) throw new Error('Annulé.');
    const r = await fetch(web(a.url), { signal: mine.signal }); if (!r.ok) throw new Error('Le téléchargement n’a pas marché. Réessaie.'); // la clé ne part pas vers le serveur de fichiers
    const size = +r.headers.get('content-length') || a.size || 0, parts = []; let got = 0, last = 0;
    for await (const c of r.body) { got += c.length; if (got > MAX) { mine.abort(); throw new Error('Ce modèle est trop lourd pour Oryon.'); } parts.push(c); const now = Date.now(); if (now - last > 200) { last = now; tell({ uid: v.uid, got, size }); } }
    tell({ uid: v.uid, got, size: got, done: true });
    return await objects.handle('add', { name: v.name, bytes: Buffer.concat(parts), info: { title: v.name, author: v.author, license: v.license, source: `https://sketchfab.com/3d-models/${v.uid}`, ask: v.ask, any: !!v.any } });
  } catch (e) { return oops(e); } finally { if (job === mine) job = null; }
}
async function handle(action, v, tell) {
  if (action === 'state') return { ready: !!key() };
  if (action === 'search') return search(v, tell); if (action === 'thumb') return thumb(String(v || '')); if (action === 'get') return get(v, tell); if (action === 'cancel') { job?.abort(); return null; }
  if (action === 'key') { const k = String(v || '').trim(); if (!/^[a-f0-9]{32}$/i.test(k)) return { error: 'La clé fait 32 lettres et chiffres. Copie-la de nouveau.' }; if (!safeStorage.isEncryptionAvailable()) return { error: 'Impossible de protéger la clé sur cette machine.' }; try { await ask(`${API}/v3/me`, k); } catch (e) { return { error: /refuse/.test(e.message) ? 'Sketchfab refuse cette clé. Copie-la de nouveau.' : e.message }; } fs.writeFileSync(box, safeStorage.encryptString(k), { mode: 0o600 }); return { ok: true }; }
  if (action === 'forget') { fs.rmSync(box, { force: true }); return { ok: true }; }
  if (action === 'site') { if (Object.hasOwn(SITES, v)) shell.openExternal(SITES[v]); return null; }
  throw new Error('action inconnue');
}
module.exports = { handle, score, tidy, things };
