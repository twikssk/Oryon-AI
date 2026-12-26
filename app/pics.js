// Images collées dans une discussion : un fichier par image à côté des discussions, effacé avec elles.
const { app } = require('electron');
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const dir = path.join(app.getPath('userData'), 'pieces'), ID = /^[\da-f-]{36}$/, at = (id) => { if (!ID.test(id)) throw new Error('Image inconnue.'); return path.join(dir, id + '.jpg'); };
const ids = (chats) => new Set(chats.flatMap((c) => c.messages || []).flatMap((m) => m.images || []).map((i) => i.id));
let used = new Set(), coded = new Set(); // celles de Discuter, et celles des sessions de Coder
const base64 = (id) => { try { return fs.readFileSync(at(id)).toString('base64'); } catch { return ''; } };
function remove(id) { try { fs.rmSync(at(id), { force: true }); } catch { /* déjà partie */ } }
function handle(action, v) {
  if (action === 'add') {
    const b = Buffer.from(v); if (b.length > 12e6 || b[0] !== 0xff || b[1] !== 0xd8) throw new Error('Cette image ne peut pas être ajoutée.');
    fs.mkdirSync(dir, { recursive: true }); const id = crypto.randomUUID(); fs.writeFileSync(at(id), b); return id;
  }
  if (action === 'read') { const b = base64(String(v)); return b && 'data:image/jpeg;base64,' + b; }
  if (action === 'remove' && !used.has(String(v)) && !coded.has(String(v))) remove(String(v));
  return null;
}
// Au démarrage : les images jamais envoyées s'effacent. Prudence si la liste des discussions n'a pas pu être lue.
function start(chats, sessions) {
  used = ids(chats); if (!sessions) return; coded = ids(sessions); if (!chats.length) return;
  try { for (const f of fs.readdirSync(dir)) { const id = f.slice(0, -4); if (!used.has(id) && !coded.has(id) && Date.now() - fs.statSync(path.join(dir, f)).mtimeMs > 2 * 864e5) fs.rmSync(path.join(dir, f), { force: true }); } } catch { /* aucune image */ }
}
function saved(chats) { const now = ids(chats); for (const id of used) if (!now.has(id) && !coded.has(id)) remove(id); used = now; }
function savedCode(sessions) { const now = ids(sessions); for (const id of coded) if (!now.has(id) && !used.has(id)) remove(id); coded = now; }
// Pour le modèle : les 4 images les plus récentes, les plus anciennes sont seulement signalées.
function attach(messages, see) {
  let left = see ? 4 : 0; const out = [];
  for (const m of [...messages].reverse()) {
    const { images, ...rest } = m, got = []; for (const i of [...(images || [])].reverse()) { const b = left > 0 && base64(i.id); if (b) { got.unshift(b); left--; } }
    const lost = (images?.length || 0) - got.length; if (lost) rest.content += '\n\n[Une image envoyée ici n’est plus jointe.]'; if (got.length) rest.images = got; out.unshift(rest);
  }
  return out;
}
module.exports = { handle, start, saved, savedCode, attach };
