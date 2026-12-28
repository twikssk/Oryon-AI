// Mises à jour depuis le dépôt GitHub privé. La clé (lecture seule) est chiffrée par le système et ne va qu'à api.github.com.
const { app, safeStorage } = require('electron');
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const { Readable } = require('stream'), { pipeline } = require('stream/promises');
module.paths.push(process.env.TWIKS_MODULES || '');
const tar = require('tar-stream');

const EDITION = require('./edition.js'), OPEN = EDITION.public, API = process.env.TWIKS_MAJ_API || `https://api.github.com/repos/${EDITION.repo}`; // l'édition publique se met à jour sans clé
const livre = (() => { try { return fs.readFileSync(path.join(__dirname, 'commit'), 'utf8').trim(); } catch { return ''; } })(); // commit livré avec l'appli
const boot = global.twiks, keyFile = path.join(app.getPath('userData'), 'cle-maj.bin');
let busy = null, listener = () => {};
let info = { state: 'idle', text: '' };
const set = (state, text) => { info = { state, text }; listener(status()); return info; };

function getKey() { try { return safeStorage.decryptString(fs.readFileSync(keyFile)); } catch { return ''; } }
function setKey(k) {
  k = k.trim();
  if (!k) { fs.rmSync(keyFile, { force: true }); return set('idle', 'Clé supprimée.'); }
  if (!/^[\w-]{20,255}$/.test(k)) return set('error', 'Ça ne ressemble pas à une clé GitHub.');
  if (!safeStorage.isEncryptionAvailable()) return set('error', 'Impossible de protéger la clé sur cette machine.');
  fs.writeFileSync(keyFile, safeStorage.encryptString(k), { mode: 0o600 });
  return check();
}
const status = () => ({ ...info, version: boot?.version || '?', hasKey: OPEN || fs.existsSync(keyFile) });

async function call(url) {
  const res = await fetch(API + url, { headers: { ...(!OPEN && { Authorization: `Bearer ${getKey()}` }), Accept: 'application/vnd.github+json', 'User-Agent': 'TWIKS-AI' }, signal: AbortSignal.timeout(60000) });
  if (res.status === 401) throw new Error('Clé refusée ou expirée. Crée-en une nouvelle sur GitHub.');
  if (OPEN && [403, 429].includes(res.status)) throw new Error('GitHub demande d’attendre un peu. Réessaie plus tard.'); if (OPEN && res.status === 404) throw new Error('Pas de mise à jour disponible pour l’instant.');
  if (res.status === 403 || res.status === 404) throw new Error('La clé n’a pas accès au dépôt twiks-ai.');
  if (!res.ok) throw new Error(`GitHub a répondu ${res.status}`);
  return res;
}
async function run() {
  if (!boot) return set('idle', '');
  if (!OPEN && !getKey()) return set('nokey', 'Ajoute ta clé GitHub pour recevoir les mises à jour.');
  set('checking', 'Recherche…');
  const { sha } = await (await call('/commits/main')).json();
  if (!/^[0-9a-f]{40}$/.test(sha)) throw new Error('Réponse inattendue de GitHub.');
  const st = boot.state();
  if (st.current === sha && boot.id !== sha) return set('ready', 'Une mise à jour est prête.');
  if (boot.id === sha || (!boot.id && livre === sha)) return set('ok', 'Tu as la dernière version.');
  if ((st.bad || []).includes(sha)) return set('ok', 'La dernière version ne démarrait pas, elle a été ignorée.');

  const out = path.join(boot.root, sha), tmp = out + '.tmp';
  if (!fs.existsSync(out)) {
    set('checking', 'Téléchargement…');
    fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true });
    const ex = tar.extract(); let size = 0;
    ex.on('entry', (h, stream, next) => {
      const [top, dir, ...rel] = h.name.split('/');
      size += h.size || 0;
      if (size > 200e6) return next(new Error('Mise à jour trop grosse.'));
      if (h.type !== 'file' || dir !== 'app' || !rel.length || !rel.at(-1) || rel.includes('..') || /[\\:]/.test(h.name)) { stream.on('end', next); return stream.resume(); }
      const f = path.join(tmp, ...rel); fs.mkdirSync(path.dirname(f), { recursive: true });
      pipeline(stream, fs.createWriteStream(f)).then(() => next(), next);
    });
    await pipeline(Readable.fromWeb((await call('/tarball/' + sha)).body), zlib.createGunzip(), ex);
    if (!['main.js', 'index.html', 'preload.js', 'version.json'].every((f) => fs.existsSync(path.join(tmp, f)))) throw new Error('Mise à jour incomplète.');
    fs.renameSync(tmp, out);
  }
  const v = JSON.parse(fs.readFileSync(path.join(out, 'version.json'), 'utf8'));
  if (v.socle > boot.socle) return set('big', `La version ${v.version} demande de réinstaller l’appli. ${OPEN ? `Télécharge-la sur github.com/${EDITION.repo}/releases.` : 'Demande le nouveau fichier à Claude.'}`);
  boot.install(sha);
  // On ne garde que la version active, la précédente et la nouvelle.
  const keep = new Set([sha, boot.id, boot.state().previous]);
  for (const d of fs.readdirSync(boot.root)) if (/^[0-9a-f]{40}/.test(d) && !keep.has(d)) fs.rmSync(path.join(boot.root, d), { recursive: true, force: true });
  return set('ready', `La version ${v.version} est prête.`);
}
const check = () => (busy ||= run().catch((e) => set('error', e.name === 'TypeError' || e.name === 'TimeoutError' ? 'GitHub est injoignable. Vérifie ta connexion.' : e.message)).then(status).finally(() => { busy = null; }));
function start(fn) { listener = fn; check(); setInterval(check, 3 * 3600e3).unref?.(); }
module.exports = { start, check, setKey, status };
