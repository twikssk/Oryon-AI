// Les objets 3D ajoutés par l'utilisateur (processus principal). Rangés dans son dossier de données, jamais envoyés ailleurs.
// Un GLB est gardé tel quel ; un zip glTF est réuni en un seul GLB.
const fs = require('fs'), path = require('path'), zlib = require('zlib'), crypto = require('crypto');
const MAX = 200 * 1024 * 1024, clean = (s, n = 200) => String(s ?? '').replace(/[\x00-\x1f]+/g, ' ').trim().slice(0, n);
let dir = '';
const at = (id) => { if (!/^[a-f0-9]{12}$/.test(id)) throw new Error('Objet inconnu.'); return path.join(dir, id + '.glb'); };
const list = () => { try { return JSON.parse(fs.readFileSync(path.join(dir, 'liste.json'), 'utf8')); } catch { return []; } };
const save = (l) => { const f = path.join(dir, 'liste.json'); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(f + '.tmp', JSON.stringify(l)); fs.renameSync(f + '.tmp', f); return l; };

function unzip(b) { // rien n'est écrit sur le disque : les fichiers restent en mémoire
  let e = b.length - 22; while (e >= 0 && e > b.length - 66000 && b.readUInt32LE(e) !== 0x06054b50) e--;
  if (e < 0 || b.readUInt32LE(e) !== 0x06054b50) throw new Error('Ce zip est abîmé.');
  const out = new Map(); let p = b.readUInt32LE(e + 16), total = 0;
  for (let i = b.readUInt16LE(e + 10); i--;) {
    if (b.readUInt32LE(p) !== 0x02014b50) throw new Error('Ce zip est abîmé.');
    const how = b.readUInt16LE(p + 10), size = b.readUInt32LE(p + 20), n = b.readUInt16LE(p + 28), from = b.readUInt32LE(p + 42), name = b.toString('utf8', p + 46, p + 46 + n), start = from + 30 + b.readUInt16LE(from + 26) + b.readUInt16LE(from + 28), raw = b.subarray(start, start + size);
    if (!name.endsWith('/') && (how === 0 || how === 8)) { const d = how ? zlib.inflateRawSync(raw, { maxOutputLength: MAX }) : raw; if ((total += d.length) > MAX) throw new Error('Ce fichier est trop lourd (200 Mo au maximum).'); out.set(name, d); }
    p += 46 + n + b.readUInt16LE(p + 30) + b.readUInt16LE(p + 32);
  }
  return out;
}
function pack(json, bin) { // JSON + données -> GLB
  const t = Buffer.from(JSON.stringify(json)), j = Buffer.concat([t, Buffer.alloc(-t.length & 3, 32)]), d = Buffer.concat([bin, Buffer.alloc(-bin.length & 3)]), h = Buffer.alloc(20), k = Buffer.alloc(8);
  h.write('glTF'); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + j.length + d.length, 8); h.writeUInt32LE(j.length, 12); h.write('JSON', 16); k.writeUInt32LE(d.length, 0); k.write('BIN\0', 4); return Buffer.concat([h, j, k, d]);
}
function fromZip(b) {
  const all = unzip(b), names = [...all.keys()], glb = names.find((n) => /\.glb$/i.test(n)); if (glb) return all.get(glb);
  const main = names.find((n) => /\.gltf$/i.test(n)); if (!main) throw new Error('Il n’y a pas de modèle GLB ou glTF dans ce zip.');
  const json = JSON.parse(all.get(main).toString('utf8')), base = path.posix.dirname(main), parts = []; let size = 0;
  const get = (uri) => { const m = /^data:[^,]*;base64,/.exec(uri); if (m) return Buffer.from(uri.slice(m[0].length), 'base64'); const d = all.get(path.posix.join(base, decodeURIComponent(uri))); if (!d) throw new Error('Il manque un fichier dans ce zip : ' + clean(uri, 60)); return d; };
  const put = (d) => { const o = size; parts.push(d, Buffer.alloc(-d.length & 3)); size += d.length + (-d.length & 3); return o; };
  json.bufferViews ||= []; const starts = (json.buffers || []).map((k) => put(get(k.uri))); for (const v of json.bufferViews) { v.byteOffset = (v.byteOffset || 0) + starts[v.buffer]; v.buffer = 0; }
  for (const im of json.images || []) if (im.uri) { const d = get(im.uri); im.mimeType = d[0] === 0xff ? 'image/jpeg' : d[0] === 0x52 ? 'image/webp' : 'image/png'; im.bufferView = json.bufferViews.push({ buffer: 0, byteOffset: put(d), byteLength: d.length }) - 1; delete im.uri; }
  json.buffers = [{ byteLength: size }]; return pack(json, Buffer.concat(parts));
}
function add({ name, bytes, info: seen }) { // seen : ce que le garage sait déjà du modèle
  let b = Buffer.from(bytes); if (b.length > MAX) throw new Error('Ce fichier est trop lourd (200 Mo au maximum).');
  if (b.readUInt32LE(0) === 0x04034b50) b = fromZip(b);
  if (b.toString('latin1', 0, 4) !== 'glTF' || b.readUInt32LE(4) !== 2) throw new Error('Ce n’est pas un fichier GLB. Télécharge le modèle au format GLB.');
  const info = JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12))).asset || {}, x = info.extras || {}, link = (s) => (/https?:\/\/[^\s)]+/.exec(s || '') || [''])[0], bare = (s) => clean(String(s || '').replace(/\s*\(https?:[^)]*\)/, ''), 80);
  const id = crypto.createHash('sha256').update(b).digest('hex').slice(0, 12), l = list(), old = l.find((o) => o.id === id); if (old) return old;
  const o = { id, name: clean(seen?.title || x.title || path.parse(name || '').name.replace(/[_-]+/g, ' '), 60) || 'Mon objet', author: bare(seen?.author || x.author), license: bare(seen?.license || x.license || info.copyright), source: link(seen?.source || x.source), size: b.length, tilt: 0, ...(seen?.ask && { ask: clean(seen.ask, 80) }), ...(seen?.any && { any: true, temp: true }) };
  fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(at(id), b); const past = [...l, o].filter((q) => q.temp), drop = new Set(past.slice(0, Math.max(0, past.length - 25)).map((q) => q.id)); for (const q of drop) fs.rmSync(at(q), { force: true }); // ce que la sphère a fait apparaître : les 25 derniers restent
  save([...l, o].filter((q) => !drop.has(q.id))); return o;
}
async function handle(action, v) {
  if (action === 'list') return list();
  if (action === 'add') return add(v);
  if (action === 'read') return fs.promises.readFile(at(v));
  if (action === 'change') { const l = list(), o = l.find((q) => q.id === v.id); if (o) { if (v.name) { o.name = clean(v.name, 60) || o.name; delete o.temp; } if (v.tilt != null) o.tilt = v.tilt & 3; } return save(l); }
  if (action === 'remove') { fs.rmSync(at(v), { force: true }); return save(list().filter((o) => o.id !== v)); }
  throw new Error('action inconnue');
}
module.exports = { unzip, handle, list, init: (d) => { dir = d; }, pack };
