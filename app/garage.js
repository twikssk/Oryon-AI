// Le garage : cherche une voiture 3D par son nom sur Sketchfab et la range dans « Mes objets 3D » (processus principal).
// La recherche est publique. Le téléchargement demande la clé Sketchfab de l'utilisateur, chiffrée sur cette machine et envoyée à Sketchfab seulement.
const { app, shell, safeStorage } = require('electron'), fs = require('fs'), path = require('path'), objects = require('./objects.js');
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
async function search({ q, more }) {
  const text = line(q, 80); let u = `${API}/v3/search?${new URLSearchParams({ type: 'models', q: text, downloadable: 'true', categories: 'cars-vehicles', max_face_count: FACES })}`;
  if (more) { if (new URL(more).origin !== new URL(API).origin) throw new Error('Adresse refusée.'); u = more; }
  const d = await ask(u), all = (d.results || d.models || []).map(tidy).filter(usable).map((o) => ({ ...o, score: score(o, text) })).sort((a, b) => b.score - a.score);
  return { list: all.map(({ tags, free, ...o }) => o), more: typeof d.next === 'string' ? d.next : '' };
}
const pics = new Map(); async function thumb(u) { if (!u) return ''; if (pics.has(u)) return pics.get(u); try { const r = await fetch(web(u), { signal: AbortSignal.timeout(12000) }), type = r.headers.get('content-type') || ''; if (!r.ok || !/^image\/(?:jpeg|png|webp)/.test(type)) return ''; const b = Buffer.from(await r.arrayBuffer()); if (b.length > 2e6) return ''; const s = `data:${type.split(';')[0]};base64,${b.toString('base64')}`; if (pics.size > 200) pics.clear(); pics.set(u, s); return s; } catch { return ''; } }
// ---------- téléchargement ----------
let job = null;
async function get(v, tell) {
  if (!/^[a-f0-9]{32}$/i.test(v?.uid)) throw new Error('Modèle inconnu.'); const token = key(); if (!token) throw new Error('Il manque ta clé Sketchfab.');
  job?.abort(); const mine = job = new AbortController();
  try {
    const d = await ask(`${API}/v3/models/${v.uid}/download`, token), a = [d.glb, d.gltf].find((x) => x?.url && !(x.size > MAX)); if (!a) throw new Error('Ce modèle est trop lourd pour Oryon.'); if (mine.signal.aborted) throw new Error('Annulé.');
    const r = await fetch(web(a.url), { signal: mine.signal }); if (!r.ok) throw new Error('Le téléchargement n’a pas marché. Réessaie.'); // la clé ne part pas vers le serveur de fichiers
    const size = +r.headers.get('content-length') || a.size || 0, parts = []; let got = 0, last = 0;
    for await (const c of r.body) { got += c.length; if (got > MAX) { mine.abort(); throw new Error('Ce modèle est trop lourd pour Oryon.'); } parts.push(c); const now = Date.now(); if (now - last > 200) { last = now; tell({ uid: v.uid, got, size }); } }
    tell({ uid: v.uid, got, size: got, done: true });
    return await objects.handle('add', { name: v.name, bytes: Buffer.concat(parts), info: { title: v.name, author: v.author, license: v.license, source: `https://sketchfab.com/3d-models/${v.uid}`, ask: v.ask } });
  } catch (e) { return oops(e); } finally { if (job === mine) job = null; }
}
async function handle(action, v, tell) {
  if (action === 'state') return { ready: !!key() };
  if (action === 'search') return search(v); if (action === 'thumb') return thumb(String(v || '')); if (action === 'get') return get(v, tell); if (action === 'cancel') { job?.abort(); return null; }
  if (action === 'key') { const k = String(v || '').trim(); if (!/^[a-f0-9]{32}$/i.test(k)) return { error: 'La clé fait 32 lettres et chiffres. Copie-la de nouveau.' }; if (!safeStorage.isEncryptionAvailable()) return { error: 'Impossible de protéger la clé sur cette machine.' }; try { await ask(`${API}/v3/me`, k); } catch (e) { return { error: /refuse/.test(e.message) ? 'Sketchfab refuse cette clé. Copie-la de nouveau.' : e.message }; } fs.writeFileSync(box, safeStorage.encryptString(k), { mode: 0o600 }); return { ok: true }; }
  if (action === 'forget') { fs.rmSync(box, { force: true }); return { ok: true }; }
  if (action === 'site') { if (Object.hasOwn(SITES, v)) shell.openExternal(SITES[v]); return null; }
  throw new Error('action inconnue');
}
module.exports = { handle, score, tidy };
