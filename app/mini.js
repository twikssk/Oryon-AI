// La mini-sphère (processus principal) : une petite fenêtre dans un coin, par-dessus tout. Elle ne réfléchit pas : elle montre ce que fait l'appli, et lui passe ce qu'on demande (coin.js).
const { BrowserWindow, screen, ipcMain } = require('electron'), path = require('path');
const W = 392, GAP = 14, MAC = process.platform === 'darwin'; // sur Mac, un « panneau » passe par-dessus une appli en plein écran sans faire disparaître Oryon du Dock
let main = () => null, conf = () => ({}), raise = () => {}, w = null, shown = false, high = 120, spot = null, last = null;
const tell = (type, data) => { const m = main(); if (m && !m.isDestroyed()) m.webContents.send('mini', { type, ...data }); }, alive = () => w && !w.isDestroyed();
function place() { // le coin choisi, sur l'écran où se trouve la souris ; la barre des tâches reste visible
  const a = spot.workArea, k = String(conf().miniCoin || 'bas-droite'), h = Math.min(high, a.height - GAP * 2), x = /gauche/.test(k) ? a.x + GAP : a.x + a.width - W - GAP, y = /haut/.test(k) ? a.y + GAP : a.y + a.height - h - GAP; w.setBounds({ x, y, width: W, height: h });
}
function make() {
  w = new BrowserWindow({ ...(MAC && { type: 'panel' }), width: W, height: high, show: false, frame: false, transparent: true, resizable: false, minimizable: false, maximizable: false, fullscreenable: false, skipTaskbar: true, alwaysOnTop: true, hasShadow: false, title: 'Oryon', webPreferences: { preload: path.join(__dirname, 'mini-preload.js'), sandbox: true, contextIsolation: true } });
  w.setAlwaysOnTop(true, 'screen-saver'); w.setVisibleOnAllWorkspaces?.(true, { visibleOnFullScreen: true, skipTransformProcessType: true }); w.webContents.on('will-navigate', (e) => e.preventDefault()); w.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); w.on('closed', () => { w = null; shown = false; });
  return w.loadFile(path.join(__dirname, 'mini.html'));
}
let making = null;
async function open({ ear, write } = {}) {
  if (!alive()) making = make().catch((e) => console.error('mini', e.message)); await making; if (!alive()) return; const m = main(); if (!m || m.isDestroyed()) return;
  if (!shown) { shown = true; high = 120; spot = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()); m.webContents.setBackgroundThrottling(false); last = null; w.webContents.send('state', { fresh: true, ear, key: conf().mini, name: conf().name, accent: conf().accent, warm: conf().warm }); tell('open', { ear, seen: m.isVisible() && !m.isMinimized() }); }
  place(); if (write) { w.show(); w.focus(); w.webContents.send('state', { focus: true }); } else w.showInactive(); // sans voler le clavier au jeu
  w.moveTop();
}
function close(keep) { if (!shown) return; shown = false; if (alive()) { w.blur(); w.hide(); } const m = main(); if (m && !m.isDestroyed()) m.webContents.setBackgroundThrottling(true); tell('close', { keep: !!keep }); }
// Le raccourci : elle apparaît et écoute ; encore une fois, on peut écrire ; encore une fois, elle s'en va
function press() { if (!shown) return open({ ear: conf().miniEar !== false, write: conf().miniEar === false }); if (alive() && !w.isFocused()) return open({ write: true }).then(() => tell('write')); close(); }
function init(o) {
  main = o.main; conf = o.conf; raise = o.raise; const mine = (e) => alive() && e.sender === w.webContents, boss = (e) => e.sender === main()?.webContents;
  ipcMain.on('mini:do', (e, action, v) => {
    if (!mine(e)) return; if (action === 'ask') tell('ask', { text: String(v || '').slice(0, 4000) }); else if (action === 'write') tell('write'); else if (action === 'mic') tell('mic'); else if (action === 'stop') tell('stop'); else if (action === 'hide') close(); else if (action === 'open') { close(true); raise(); } else if (action === 'size') { const h = Math.max(70, Math.min(620, Math.ceil(+v) || 0)); if (h !== high && shown) { high = h; place(); } }
  });
  ipcMain.on('mini:state', (e, s) => { if (boss(e) && shown && alive()) w.webContents.send('state', s); });
  ipcMain.on('mini:wake', (e) => { const m = main(); if (boss(e) && !shown && conf().mini && (!m.isVisible() || m.isMinimized())) open({ woke: true }); }); // « OK Oryon » alors que l'appli est cachée
}
module.exports = { init, press, close, get shown() { return shown; }, get window() { return w; } };
