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
  await fs.writeFile(p, (bom ? '\ufeff' : '') + (crlf ? text.replace(/\n/g, '\r\n') : text), enc || 'utf8');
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
module.exports = { setRoot, pick, handle };
