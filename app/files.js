// Accès aux fichiers de l'espace Code. Tout reste dans le dossier que l'utilisateur a ouvert.
const { dialog, shell } = require('electron');
const fs = require('fs/promises'), path = require('path');

const HIDE = new Set(['.git', 'node_modules', '.DS_Store', 'Thumbs.db', 'desktop.ini']), MAX = 2e6;
let root = null;

async function setRoot(dir) {
  try { root = dir ? await fs.realpath(dir) : null; if (root && !(await fs.stat(root)).isDirectory()) root = null; } catch { root = null; }
  return info();
}
const info = () => (root ? { root, name: path.basename(root) || root } : null);
async function pick(win) {
  const r = await dialog.showOpenDialog(win, { title: 'Ouvrir un dossier', defaultPath: root || undefined, properties: ['openDirectory', 'createDirectory'] });
  return r.canceled ? info() : setRoot(r.filePaths[0]);
}
const inside = (p) => p === root || p.startsWith(root.endsWith(path.sep) ? root : root + path.sep);
// Vérifie le chemin réel : ni « .. », ni lien vers l'extérieur du dossier.
async function safe(rel) {
  if (!root) throw new Error('Ouvre d’abord un dossier.');
  const p = path.resolve(root, String(rel));
  if (!inside(p)) throw new Error('Chemin hors du dossier ouvert.');
  let probe = p;
  for (;;) {
    try { if (!inside(await fs.realpath(probe))) throw new Error('Chemin hors du dossier ouvert.'); return p; }
    catch (e) { if (e.code !== 'ENOENT') throw e; if ((await fs.lstat(probe).catch(() => null))?.isSymbolicLink()) throw new Error('Lien cassé.'); probe = path.dirname(probe); }
  }
}
async function list(rel = '') {
  const items = await fs.readdir(await safe(rel), { withFileTypes: true });
  return items.filter((d) => !HIDE.has(d.name) && (d.isDirectory() || d.isFile())).map((d) => ({ name: d.name, dir: d.isDirectory(), path: rel ? rel + '/' + d.name : d.name }))
    .sort((a, b) => b.dir - a.dir || a.name.localeCompare(b.name, 'fr', { numeric: true, sensitivity: 'base' }));
}
// On garde l'encodage et les fins de ligne d'origine pour ne pas abîmer les vieux scripts.
async function read(rel) {
  const p = await safe(rel), st = await fs.stat(p);
  if (st.size > MAX) throw new Error('Fichier trop gros pour l’éditeur (2 Mo maximum).');
  const buf = await fs.readFile(p);
  if (buf.includes(0)) throw new Error('Ce n’est pas un fichier texte.');
  let text, enc = 'utf8';
  try { text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(buf); } catch { text = buf.toString('latin1'); enc = 'latin1'; }
  const bom = text.startsWith('\ufeff'), crlf = text.includes('\r\n');
  return { text: text.slice(bom ? 1 : 0).replace(/\r\n?/g, '\n'), enc, bom, crlf, mtime: st.mtimeMs };
}
async function write({ path: rel, text, enc, bom, crlf, mtime, force }) {
  const p = await safe(rel), now = (await fs.stat(p).catch(() => null))?.mtimeMs;
  if (!force && mtime && now && now !== mtime) return { conflict: true };
  if (enc === 'latin1' && /[^\u0000-\u00ff]/.test(text)) enc = 'utf8'; // caractère impossible dans l'ancien encodage
  await fs.writeFile(p, (bom ? '\ufeff' : '') + (crlf ? text.replace(/\n/g, '\r\n') : text), enc || 'utf8'); await require('./troisd').lay(p, text).catch((e) => console.warn('three', e.message));
  return { mtime: (await fs.stat(p)).mtimeMs, enc };
}
async function create(rel, text = '') {
  const clean = String(rel).trim().replace(/\\/g, '/').replace(/^\/+/, '');
  if (!clean || clean.split('/').some((s) => !s || s === '..' || /[<>:"|?*\u0000-\u001f]/.test(s))) throw new Error('Nom de fichier invalide.');
  const p = await safe(clean);
  if (clean.endsWith('/')) throw new Error('Nom de fichier invalide.');
  await fs.mkdir(path.dirname(p), { recursive: true });
  try { await fs.writeFile(p, text, { flag: 'wx' }); } catch (e) { throw e.code === 'EEXIST' ? new Error('Ce fichier existe déjà.') : e; }
  return { path: clean };
}
async function rename(rel, name) {
  if (!name.trim() || /[\\/<>:"|?*]/.test(name) || name === '..') throw new Error('Nom invalide.');
  const from = await safe(rel), next = path.posix.join(path.posix.dirname(rel), name.trim()), to = await safe(next);
  if (from === root) throw new Error('Nom invalide.');
  if (from.toLowerCase() !== to.toLowerCase() && await fs.stat(to).catch(() => null)) throw new Error('Ce nom est déjà pris.');
  await fs.rename(from, to); return { path: next };
}
async function trash(rel) { const p = await safe(rel); if (p === root) throw new Error('Impossible.'); await shell.trashItem(p); return {}; }
async function reveal(rel) { shell.showItemInFolder(await safe(rel)); return {}; }

const actions = { list, read, write, create, rename, trash, reveal, info };
async function handle(action, ...args) {
  if (!Object.hasOwn(actions, action)) return { error: 'Action inconnue' };
  try { return { ok: await actions[action](...args) }; }
  catch (e) { return { error: { ENOENT: 'Fichier introuvable.', EACCES: 'Accès refusé par le système.', EPERM: 'Accès refusé par le système.', EBUSY: 'Fichier utilisé par un autre programme.', EROFS: 'Dossier en lecture seule.' }[e.code] || e.message }; }
}
// Les fichiers écrits par Oryon. Rien n'est jamais écrasé : si le nom est pris, on ajoute un numéro.
const BAD = /[<>:"|?*\u0000-\u001f]/, WIN = /^(?:con|prn|aux|nul|com\d|lpt\d)(?:\.|$)/i;
const within = (dir, rel) => { const p = path.resolve(dir, String(rel)); if (!p.startsWith(dir.endsWith(path.sep) ? dir : dir + path.sep)) throw new Error('Chemin hors du dossier.'); return p; };
const free = async (p) => !(await fs.lstat(p).catch(() => null));
async function make(home, items, group) {
  await fs.mkdir(home, { recursive: true }); const dir = await fs.realpath(home);
  const list = items.slice(0, 12).map(({ name, text }) => ({ text: String(text).slice(0, MAX), parts: String(name).replace(/\\/g, '/').split('/').filter(Boolean) })); if (!list.length || list.some((x) => !x.parts.length || x.parts.some((s) => s === '..' || s === '.' || BAD.test(s) || WIN.test(s) || /[. ]$/.test(s)))) throw new Error('Nom de fichier invalide.');
  let sub = ''; if (list.length > 1) { const g = String(group || 'projet').replace(/[^\w-]/g, '') || 'projet'; for (let i = 1; ; i++) { sub = i > 1 ? `${g}-${i}` : g; if (await free(within(dir, sub))) break; } }
  const out = [];
  for (const { parts, text } of list) {
    let rel = [...(sub ? [sub] : []), ...parts].join('/'); const ext = path.extname(rel), stem = rel.slice(0, rel.length - ext.length); await fs.mkdir(path.dirname(within(dir, rel)), { recursive: true });
    const up = await fs.realpath(path.dirname(within(dir, rel))); if (up !== dir && !up.startsWith(dir + path.sep)) throw new Error('Chemin hors du dossier.');
    for (let i = 1; ; i++) { if (i > 1) rel = `${stem}-${i}${ext}`; try { await fs.writeFile(within(dir, rel), text, { flag: 'wx' }); await require('./troisd').lay(within(dir, rel), text); break; } catch (e) { if (e.code !== 'EEXIST' || i > 500) throw e; } }
    out.push(rel);
  }
  return { root: dir, dir: path.basename(dir), files: out };
}
async function openMade(dir, rel, launch) { const p = await fs.realpath(within(dir, rel)); within(await fs.realpath(dir), path.relative(await fs.realpath(dir), p)); if (!launch) { shell.showItemInFolder(p); return {}; } if (!/\.html?$/i.test(p)) throw new Error('Seules les pages web s’ouvrent d’ici.'); await require('./troisd').lay(p).catch((x) => console.warn('three', x.message)); const e = await shell.openPath(p); if (e) throw new Error('Impossible d’ouvrir la page.'); return {}; }
// Un jeu à envoyer : la page avec tout ce qu'elle utilise dedans, dans un seul fichier « …-a-envoyer.html »
async function seul(dir, rel) {
  const p = await fs.realpath(within(dir, rel)), base = path.dirname(p); within(await fs.realpath(dir), path.relative(await fs.realpath(dir), p)); if (!/\.html?$/i.test(p)) throw new Error('Seules les pages web se partagent d’ici.'); let t = await fs.readFile(p, 'utf8'), total = 0; await require('./troisd').lay(p, t).catch(() => {}); const manque = [];
  const lis = async (u) => { const n = decodeURIComponent(u.split(/[?#]/)[0]).replace(/^\.\//, ''); if (!n || /^(?:[a-z]+:|\/|\\)/i.test(n)) return null; try { const f = await fs.realpath(within(base, n)); if (path.relative(base, f).startsWith('..')) return null; const b = await fs.readFile(f); if ((total += b.length) > 120e6) throw new Error('Ce jeu est trop lourd pour tenir dans un seul fichier.'); return b; } catch (e) { if (/trop lourd/.test(e.message)) throw e; manque.push(n); return null; } };
  const swap = async (r, f) => { const l = [...t.matchAll(r)]; let out = '', at = 0; for (const m of l) { const n = await f(m); out += t.slice(at, m.index) + (n ?? m[0]); at = m.index + m[0].length; } t = out + t.slice(at); };
  await swap(/<script\b([^>]*?)\s+src\s*=\s*["']([^"']+)["']([^>]*)>\s*<\/script\s*>/gi, async (m) => { const b = await lis(m[2]); return b && `<script${m[1]}${m[3]}>${b.toString('utf8').replace(/<\/script/gi, '<\\/script')}</script>`; });
  await swap(/<link\b[^>]*rel\s*=\s*["']stylesheet["'][^>]*>/gi, async (m) => { const h = m[0].match(/href\s*=\s*["']([^"']+)["']/i), b = h && await lis(h[1]); return b && `<style>${b.toString('utf8')}</style>`; });
  await swap(/(<(?:img|source|audio|video)\b[^>]*\ssrc\s*=\s*["'])([^"']+)(["'])/gi, async (m) => { const b = await lis(m[2]), k = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', svg: 'image/svg+xml', mp3: 'audio/mpeg', ogg: 'audio/ogg', wav: 'audio/wav', mp4: 'video/mp4' }[m[2].split('.').pop().toLowerCase()]; return b && k && `${m[1]}data:${k};base64,${b.toString('base64')}${m[3]}`; });
  const to = path.join(base, path.basename(p).replace(/(?:-a-envoyer)?\.html?$/i, '') + '-a-envoyer.html'); await fs.writeFile(to, t); shell.showItemInFolder(to); return { nom: path.basename(to), mo: Math.max(0.1, Math.round(Buffer.byteLength(t) / 1e5) / 10), manque: manque.slice(0, 5), modeles: /O3D_MODELES \|\|=/.test(t) && /\/\* .*licence/.test(t) };
}
module.exports = { seul, setRoot, pick, handle, make, openMade };
