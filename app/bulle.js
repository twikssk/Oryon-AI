// La bulle : lance du code écrit par l'IA dans une fenêtre cachée et isolée, sans accès aux fichiers, à Internet ni à l'appli.
// Python tourne avec Pyodide (compilé pour le navigateur), JavaScript dans un worker.
const { BrowserWindow, session } = require('electron'), fs = require('fs'), path = require('path');
const HOST = 'bulle.invalid', PAGE = 'page.invalid', PAGECSP = "default-src 'none'; script-src 'self' 'unsafe-inline' 'unsafe-eval' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' data: blob:; font-src data:; worker-src blob:; form-action 'none'", DIR = path.join(__dirname, 'bulle'), PY = path.join(__dirname, 'vendor', 'pyodide');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.json': 'application/json', '.zip': 'application/zip', '.whl': 'application/zip' };
const CSP = "default-src 'none'; script-src 'self' 'unsafe-eval' 'wasm-unsafe-eval'; worker-src 'self'; connect-src 'self'";
let ses, win, idle, shop = null, queue = Promise.resolve();

function room() {
  if (ses) return ses; ses = session.fromPartition('bulle', { cache: false });
  const no = () => new Response('', { status: 403 });
  ses.protocol.handle('http', no);
  ses.protocol.handle('https', (req) => { // seule porte ouverte : les fichiers de la bulle elle-même
    const u = new URL(req.url), name = u.pathname.slice(1); if (u.host === PAGE) { const f = shop?.get(decodeURIComponent(name)); return f == null ? no() : new Response(f, { headers: { 'content-type': TYPES[path.extname(name)] || (/\.css$/i.test(name) ? 'text/css' : 'text/plain; charset=utf-8'), 'content-security-policy': PAGECSP } }); }
    if (u.host !== HOST || !/^[\w.-]+$/.test(name)) return no();
    const file = [path.join(DIR, name), path.join(PY, name)].find((f) => fs.existsSync(f)); if (!file) return no();
    return new Response(fs.readFileSync(file), { headers: { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'content-security-policy': CSP } });
  });
  ses.webRequest.onBeforeRequest((d, done) => done({ cancel: !d.url.startsWith(`https://${HOST}/`) && !d.url.startsWith(`https://${PAGE}/`) && !/^(?:data|blob):/.test(d.url) }));
  ses.setPermissionRequestHandler((_w, _p, done) => done(false)); ses.setPermissionCheckHandler(() => false);
  ses.on('will-download', (e) => e.preventDefault());
  return ses;
}
async function open() {
  clearTimeout(idle); if (win && !win.isDestroyed()) return win;
  win = new BrowserWindow({ show: false, skipTaskbar: true, webPreferences: { session: room(), sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false, webSecurity: true } });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); win.webContents.on('will-navigate', (e) => e.preventDefault());
  await win.loadURL(`https://${HOST}/index.html`); return win;
}
function close() { clearTimeout(idle); if (win && !win.isDestroyed()) win.destroy(); win = null; }
// { ok, out, skip } : skip dit pourquoi ce code ne peut pas être lancé ici (fenêtre, réseau, module absent…).
async function one(lang, code, ms) {
  try {
    const w = await open(), late = new Promise((r) => setTimeout(r, ms + 75000, null));
    const r = await Promise.race([w.webContents.executeJavaScript(`run(${JSON.stringify(lang)}, ${JSON.stringify(String(code))}, ${+ms})`), late]);
    if (!r) { close(); return { ok: false, out: 'Le code ne se termine pas.' }; }
    return { ok: !!r.ok, out: String(r.out || '').slice(lang === 'pyverif' ? -60000 : 0, lang === 'pyverif' ? undefined : 20000), ...(r.skip && { skip: String(r.skip).slice(0, 200) }) };
  } catch (e) { close(); return { ok: false, out: '', skip: `la bulle n’a pas démarré (${e.message})` }; }
  finally { clearTimeout(idle); idle = setTimeout(close, 120000); }
}
// Une page web ouverte pour de vrai dans la bulle, sans Internet : on clique, on appuie sur les touches, et on note les erreurs.
async function visit(name, files) {
  let w; try {
    const probe = fs.readFileSync(path.join(DIR, 'essaipage.js'), 'utf8').replace(/<\/script/gi, '<\\/script'), text = files.find((f) => f.name === name).text, m = text.match(/<head\b[^>]*>|<html\b[^>]*>|<!doctype[^>]*>/i), cut = m ? m.index + m[0].length : 0;
    shop = new Map(files.map((f) => [f.name.replace(/^\.\//, ''), f.text])); if (require('./troisd').local(text)) { const k = [...name.split('/').slice(0, -1), 'three.js'].join('/'); if (!shop.has(k)) shop.set(k, require('./troisd').lib()); } for (const n of require('./troisd').cites(text)) { const k = [...name.split('/').slice(0, -1), n].join('/'), t = !shop.has(k) && await require('./troisd').enveloppe(n); if (t) shop.set(k, t); } shop.set('__sonde.js', probe); shop.set(name, text.slice(0, cut) + '<script src="/__sonde.js"></script>' + text.slice(cut)); // sur la même ligne : les numéros de ligne restent justes
    w = new BrowserWindow({ show: false, skipTaskbar: true, width: 1000, height: 720, webPreferences: { session: room(), sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false, disableDialogs: true, offscreen: false } }); w.webContents.setAudioMuted(true); w.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); w.webContents.on('will-navigate', (e) => e.preventDefault()); w.webContents.on('will-prevent-unload', (e) => e.preventDefault());
    const late = (n) => new Promise((r) => setTimeout(r, n, 'tard')), a = await Promise.race([w.loadURL(`https://${PAGE}/${name.split('/').map(encodeURIComponent).join('/')}`).then(() => 'ok', () => 'ok'), late(12000)]); if (a === 'tard') return { errors: [{ msg: 'la page se bloque au chargement : il y a sûrement une boucle sans fin' }] };
    const r = await Promise.race([w.webContents.executeJavaScript('globalThis.__essai ? __essai() : null').catch(() => null), late(24000)]); if (r === 'tard') return { errors: [{ msg: 'la page se bloque quand on s’en sert : il y a sûrement une boucle sans fin' }] }; if (!r) return { skip: 'la page n’a pas pu être essayée' }; if (r.skip) return { skip: r.skip };
    const game = r.game; return { game, errors: r.list.map((e) => { const f = e.file ? decodeURIComponent(e.file.split(`${PAGE}/`)[1] || '') : '', src = files.find((x) => x.name === f)?.text; return { ...(f && { file: f }), line: e.line || 0, code: src && e.line ? (src.split('\n')[e.line - 1] || '').trim().slice(0, 160) : '', msg: /^(?:le jeu|la page|la scène|les touches|quand on|une position|après «|\w+\(\) reçoit)/.test(e.msg) ? e.msg : `erreur quand on s’en sert : ${e.msg}` }; }) };
  } catch (e) { return { skip: e.message }; } finally { shop = null; if (w && !w.isDestroyed()) w.destroy(); }
}
const page = (name, files) => (queue = queue.then(() => visit(name, files), () => visit(name, files)));
const run = (lang, code, ms = 20000) => (queue = queue.then(() => one(lang, code, ms), () => one(lang, code, ms)));
module.exports = { run, page, close };
