// La bulle : lance du code écrit par l'IA dans une fenêtre cachée et isolée, sans accès aux fichiers, à Internet ni à l'appli.
// Python tourne avec Pyodide (compilé pour le navigateur), JavaScript dans un worker.
const { BrowserWindow, session } = require('electron'), fs = require('fs'), path = require('path');
const HOST = 'bulle.invalid', DIR = path.join(__dirname, 'bulle'), PY = path.join(__dirname, 'vendor', 'pyodide');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.json': 'application/json', '.zip': 'application/zip', '.whl': 'application/zip' };
const CSP = "default-src 'none'; script-src 'self' 'unsafe-eval' 'wasm-unsafe-eval'; worker-src 'self'; connect-src 'self'";
let ses, win, idle, queue = Promise.resolve();

function room() {
  if (ses) return ses; ses = session.fromPartition('bulle', { cache: false });
  const no = () => new Response('', { status: 403 });
  ses.protocol.handle('http', no);
  ses.protocol.handle('https', (req) => { // seule porte ouverte : les fichiers de la bulle elle-même
    const u = new URL(req.url), name = u.pathname.slice(1); if (u.host !== HOST || !/^[\w.-]+$/.test(name)) return no();
    const file = [path.join(DIR, name), path.join(PY, name)].find((f) => fs.existsSync(f)); if (!file) return no();
    return new Response(fs.readFileSync(file), { headers: { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'content-security-policy': CSP } });
  });
  ses.webRequest.onBeforeRequest((d, done) => done({ cancel: !d.url.startsWith(`https://${HOST}/`) }));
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
    return { ok: !!r.ok, out: String(r.out || '').slice(0, 20000), ...(r.skip && { skip: String(r.skip).slice(0, 200) }) };
  } catch (e) { close(); return { ok: false, out: '', skip: `la bulle n’a pas démarré (${e.message})` }; }
  finally { clearTimeout(idle); idle = setTimeout(close, 120000); }
}
const run = (lang, code, ms = 20000) => (queue = queue.then(() => one(lang, code, ms), () => one(lang, code, ms)));
module.exports = { run, close };
