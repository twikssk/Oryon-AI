// Processus principal : fenêtre, moteur OpenJarvis/Ollama, stockage local.
const { app, BrowserWindow, Tray, Menu, globalShortcut, ipcMain, shell, session, nativeImage, utilityProcess, systemPreferences, dialog } = require('electron');
const { spawn, spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');

const WIN = process.platform === 'win32', MAC = process.platform === 'darwin';
const OLLAMA = 'http://127.0.0.1:11434';
const EDITION = require('./edition.js'), LOCAL = 'qwen3.5:9b';
const DEFAULTS = { name: 'Oryon AI', accent: '#4db8ff', shortcut: 'Control+Shift+Space', model: EDITION.public ? 'auto' : LOCAL, autostart: false, voice: 6, voiceFr: 'miro-high', mini: MAC ? 'Control+Alt+O' : 'Alt+O', miniEar: true, aide: 'Control+Shift+O', aideLang: 'anglais', miniCoin: 'bas-droite', user: '', gpu: 'auto', lang: 'fr', readAloud: false, clock: true, warm: '#ffb02e', titles: true, barge: true, wake: true, mic: '', web: true, think: true, memory: true, online: [], codeRoot: '' };

// Le journal : les dernières erreurs du processus principal, gardées sur la machine pour « Signaler un problème ». Ce qui est privé est effacé avant d'être écrit.
const signale = require('./signale.js'), JOURNAL = path.join(app.getPath('userData'), 'journal.json'); let journal = (() => { try { const l = JSON.parse(fs.readFileSync(JOURNAL, 'utf8')); return Array.isArray(l) ? l.slice(-60) : []; } catch { return []; } })(), ecrit = null;
function noter(t) { const s = signale.propre(t); if (!s) return; const d = journal.at(-1); if (d?.t === s) { d.n++; d.at = Date.now(); } else journal.push({ at: Date.now(), o: 'moteur', t: s, n: 1 }); journal = journal.slice(-60); ecrit ||= setTimeout(() => { ecrit = null; fs.promises.writeFile(JOURNAL, JSON.stringify(journal)).catch(() => {}); }, 1500); }
{ const vrai = console.error.bind(console); console.error = (...a) => { try { noter(signale.dire(a)); } catch { /* le journal ne doit jamais gêner */ } vrai(...a); }; }
const update = require('./update.js'), models = require('./models.js'), files = require('./files.js'), objects = require('./objects.js'), images = require('./images.js'), videos = require('./videos.js'), chanson = require('./chanson.js'), montage = require('./montage.js'), prods = require('./prods.js'), music = require('./music.js');
const pics = require('./pics.js'), connect = require('./connect.js'), web = require('./web.js'), strong = require('./strong.js'), pc = require('./pc.js'), eco = require('./economie.js'), mini = require('./mini.js'), aide = require('./aide.js');
// Les vidéos lues dans Oryon ne doivent pas passer pour la musique de l’ordinateur
app.commandLine.appendSwitch('disable-features', 'HardwareMediaKeyHandling,MediaSessionService');
let camera = false;
let win, tray, settings, quitting = false, cleaned = false, booting = null;
let status = { state: 'starting', text: 'Démarrage…' };
const children = {};
const requests = new Map();

// ---------- stockage ----------
const file = (n) => path.join(app.getPath('userData'), n);
function readJson(n, fallback) {
  try { return JSON.parse(fs.readFileSync(file(n), 'utf8')); } catch { return fallback; }
}
function writeJson(n, data) {
  fs.mkdirSync(app.getPath('userData'), { recursive: true });
  const tmp = file(n + '.tmp');
  fs.writeFileSync(tmp, JSON.stringify(data));
  fs.renameSync(tmp, file(n));
}

const memory = require('./memory.js')({ read: readJson, write: writeJson, model: () => (settings.model === 'auto' ? baseName() : settings.model), active: () => requests.size > 0 || quitting, enabled: () => settings.memory });

// ---------- moteur ----------
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function up(url) {
  try { return (await fetch(url, { signal: AbortSignal.timeout(2500) })).ok; } catch { return false; }
}
function setStatus(state, text, absent) {
  status = { state, text, absent };
  if (win && !win.isDestroyed()) win.webContents.send('status', status);
}
function run(key, exe, args, cwd) {
  const log = fs.openSync(file(key + '.log'), 'w');
  const child = spawn(exe, args, { cwd, windowsHide: true, stdio: ['ignore', log, log], env: { ...process.env, PYTHONUTF8: '1' } });
  fs.closeSync(log);
  child.on('error', () => { child.failed = true; });
  child.on('exit', () => {
    child.failed = true;
    if (children[key] !== child) return;
    delete children[key];
    if (!quitting && status.state === 'ready') setStatus('error', 'Le moteur s’est arrêté.');
  });
  children[key] = child;
  return child;
}
async function waitFor(url, child, seconds) {
  for (const end = Date.now() + seconds * 1000; Date.now() < end;) {
    if (await up(url)) return true;
    if (child.failed || quitting) return false;
    await sleep(200);
  }
  return false;
}
function enginePaths() {
  if (MAC) {
    const src = path.join(process.env.OPENJARVIS_HOME || path.join(os.homedir(), '.openjarvis'), 'src');
    const apps = ['/Applications', path.join(os.homedir(), 'Applications')].map((d) => d + '/Ollama.app/Contents/Resources/ollama');
    return { src, jarvis: path.join(src, '.venv/bin/jarvis'), ollama: [...apps, '/opt/homebrew/bin/ollama', '/usr/local/bin/ollama'].find((p) => fs.existsSync(p)) || 'ollama' };
  }
  const local = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
  const src = path.join(process.env.OPENJARVIS_HOME || path.join(local, 'OpenJarvis'), 'src');
  return {
    src,
    jarvis: process.env.TWIKS_JARVIS || path.join(src, '.venv', 'Scripts', 'jarvis.exe'),
    ollama: path.join(local, 'Programs', 'Ollama', 'ollama.exe'),
  };
}
async function boot() {
  const p = enginePaths();
  if (!(await up(OLLAMA + '/api/tags'))) {
    if (!fs.existsSync(p.ollama) && spawnSync(WIN ? 'where' : 'which', ['ollama'], { windowsHide: true }).status !== 0) return setStatus('error', 'Ollama n’est pas installé sur cet ordinateur.', true);
    setStatus('starting', 'Démarrage d’Ollama…');
    const c = run('ollama', fs.existsSync(p.ollama) ? p.ollama : 'ollama', ['serve']);
    if (!(await waitFor(OLLAMA + '/api/tags', c, 40)) && !(await waitFor(OLLAMA + '/api/tags', {}, 8))) return setStatus('error', `Ollama ne démarre pas. Ouvre-le depuis ${MAC ? 'le dossier Applications' : 'le menu Démarrer'}, puis réessaie.`);
  }
  setStatus('ready', 'Prêt'); // on peut déjà discuter : le reste se charge derrière
}
const start = () => (booting ||= boot().catch((e) => setStatus('error', e.message)).finally(() => { booting = null; }));

function kill(child) {
  if (!child.pid || child.exitCode !== null) return;
  if (WIN) spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { windowsHide: true });
  else child.kill();
}
// Décharge les modèles de la carte graphique.
async function freeGpu() {
  voice?.kill();
  return unload();
}
async function unload() { // seulement les modèles de discussion
  memory.pause();
  try {
    const { models = [] } = await (await fetch(OLLAMA + '/api/ps', { signal: AbortSignal.timeout(2500) })).json();
    await Promise.all(models.map((m) => fetch(OLLAMA + '/api/generate', {
      method: 'POST', body: JSON.stringify({ model: m.name, keep_alive: 0 }), signal: AbortSignal.timeout(5000),
    })));
    return true;
  } catch { return false; }
}

// ---------- voix ----------
// Un seul processus télécharge, pour toute l'appli : jamais deux fois le même fichier en même temps.
let loader = null, voices = { state: 'idle' }, voicesTimer = null;
const voiceDir = () => process.env.TWIKS_VOICE_DIR || file('voix');
function setVoices(s) { voices = s; if (win && !win.isDestroyed()) win.webContents.send('voices', s); }
function startLoader() {
  if (loader) return loader;
  const needed = new Set(), l = utilityProcess.fork(path.join(__dirname, 'download.js'), [], { env: { ...process.env, TWIKS_VOICE_DIR: voiceDir() }, serviceName: 'Oryon AI installation des voix' });
  l.need = (m) => { needed.add(m.name); l.postMessage(m); };
  l.on('message', (m) => {
    if (m.type === 'progress') {
      setVoices({ state: 'loading', percent: m.overall });
      if (needed.has(m.name) && win && !win.isDestroyed()) win.webContents.send('voice', m);
    } else if (m.type === 'got') { needed.delete(m.name); voice?.postMessage(m); }
    else if (m.type === 'failed') { setVoices({ state: 'failed', error: m.error }); retryVoices(); }
    else if (m.type === 'complete') setVoices({ state: 'done' });
  });
  l.on('exit', () => {
    if (loader === l) loader = null;
    for (const name of needed) voice?.postMessage({ type: 'got', name, error: 'Le téléchargement s’est arrêté' });
    if (!quitting && voices.state === 'loading') { setVoices({ state: 'failed', error: 'Le téléchargement s’est arrêté' }); retryVoices(); }
  });
  return (loader = l);
}
const installVoices = () => { clearTimeout(voicesTimer); if (!quitting) startLoader().postMessage({ type: 'all', fr: settings.voiceFr }); };
function retryVoices() { clearTimeout(voicesTimer); voicesTimer = setTimeout(installVoices, 10 * 60e3); }
ipcMain.handle('installVoices', () => installVoices());

let voice = null;
function startVoice() {
  if (voice) return voice;
  const v = utilityProcess.fork(path.join(__dirname, 'voice.js'), [], { env: { ...process.env, TWIKS_VOICE_DIR: voiceDir() }, serviceName: 'Oryon AI voix', stdio: ['ignore', 'pipe', 'pipe'] });
  const log = fs.createWriteStream(file('voix.log'));
  for (const s of [v.stdout, v.stderr]) s.on('data', (d) => log.write(d));
  const send = (m) => { if (win && !win.isDestroyed()) win.webContents.send('voice', m); };
  v.postMessage({ type: 'main', lang: settings.lang });
  v.on('message', (m) => (m.type === 'need' ? startLoader().need(m) : send(m)));
  v.on('exit', (code) => { log.end(`\nArrêt du moteur vocal, code ${code}\n`); if (voice === v) voice = null; send({ type: 'exit' }); });
  return (voice = v);
}
ipcMain.on('voice', async (_e, m) => {
  if (MAC && m.type === 'load') await systemPreferences.askForMediaAccess('microphone');
  if (!quitting && (voice || m.type === 'load' || m.type === 'speak' || m.type === 'caption')) startVoice().postMessage(m); });

// Garde le fichier de personnalité à jour : langue de l'utilisateur et nom choisi dans les réglages.
const TU = 'Tutoie toujours la personne, comme un pote : dis « tu », « ton », « tes », jamais « vous ». Dans les autres langues, utilise aussi la forme familière. Exception : dans un mail, une lettre ou un texte destiné à quelqu’un d’autre, garde le ton adapté à cette personne.';
function tidyPersona(oldName = 'TWIKS AI') {
  const p = path.join(process.env.OPENJARVIS_HOME || path.join(os.homedir(), '.openjarvis'), 'SOUL.md');
  try {
    const s = fs.readFileSync(p, 'utf8');
    const n = s.replace('Réponds toujours en français, de façon concise et directe, sauf si on te demande une autre langue.', 'Réponds dans la langue de la personne qui te parle (français par défaut), de façon concise et directe.')
      .replace(/, de façon concise et directe(?=[.,])/g, ', simplement et en peu de mots')
      .replace(/^Tu es ([^,\n]+),/m, (all, n) => (['Jarvis', 'TWIKS AI', oldName].includes(n) ? `Tu es ${settings.name},` : all));
    const t = /tuto[iy]|vouvo/i.test(n) ? n : `${n.trimEnd()}\n\n${TU}\n`; // un choix déjà écrit dans le fichier reste
    if (t !== s) fs.writeFileSync(p, t);
  } catch { /* pas de fichier : rien à changer */ }
}

// Le programme installé garde son nom d'origine (ses données y sont rattachées) ; sous Windows on met au moins les raccourcis à jour (nom et logo).
function renameShortcuts() {
  if (!WIN || !app.isPackaged) return;
  // Copie à un endroit fixe : le dossier de chaque version finit par être supprimé.
  const logo = file('oryon.ico'); try { fs.copyFileSync(path.join(__dirname, 'icon.ico'), logo); } catch { return; }
  for (const d of [app.getPath('desktop'), path.join(app.getPath('appData'), 'Microsoft', 'Windows', 'Start Menu', 'Programs')]) {
    const from = path.join(d, 'TWIKS AI.lnk'), to = path.join(d, 'Oryon AI.lnk');
    try { if (fs.existsSync(from) && !fs.existsSync(to)) fs.renameSync(from, to);
      const l = fs.existsSync(to) && shell.readShortcutLink(to);
      if (l && l.icon !== logo) shell.writeShortcutLink(to, 'update', { ...l, icon: logo, iconIndex: 0 });
    } catch { /* raccourci protégé : il garde l'ancien nom */ }
  }
  // Dans le menu Démarrer, pour trouver l'appli en tapant « oryon ». Refait s'il manque ou si le dossier de l'appli a bougé.
  const exe = process.execPath, dir = path.join(app.getPath('appData'), 'Microsoft', 'Windows', 'Start Menu', 'Programs'), to = path.join(dir, 'Oryon AI.lnk');
  if (exe.toLowerCase().startsWith(app.getPath('temp').toLowerCase())) return; // lancée depuis le zip : cet emplacement va disparaître
  let l = null; try { l = shell.readShortcutLink(to); } catch { /* pas encore de raccourci */ }
  if (l?.target.toLowerCase() === exe.toLowerCase()) return;
  try { fs.mkdirSync(dir, { recursive: true }); shell.writeShortcutLink(to, l ? 'replace' : 'create', { target: exe, cwd: path.dirname(exe), description: 'Oryon AI', icon: logo, iconIndex: 0 }); } catch (e) { console.error('raccourci', e); }
}

// Sur Mac, l'appli installée s'appelait « TWIKS AI ». On ne peut la renommer que fermée : un petit script attend qu'elle se ferme, la renomme, et la rouvre si on redémarrait.
// Seul le nom du dossier change : la signature, les autorisations et les données restent les mêmes. Si le Mac refuse, l'appli garde son nom et se rouvre quand même.
const RENOMME = 'n=0; while kill -0 "$1" 2>/dev/null; do n=$((n+1)); [ $n -gt 150 ] && exit 1; sleep 0.2; done; a="$2"; if [ ! -e "$3" ] && mv "$2" "$3"; then a="$3"; fi; if [ "$4" = 1 ]; then open "$a"; fi';
function renameMac(reopen) {
  if (!MAC || !app.isPackaged) return false; const from = path.resolve(process.execPath, '../../..'), to = path.join(path.dirname(from), 'Oryon AI.app'); if (path.basename(from) !== 'TWIKS AI.app' || /\/AppTranslocation\/|^\/Volumes\//.test(from) || fs.existsSync(to)) return false;
  try { fs.accessSync(path.dirname(from), fs.constants.W_OK); const c = spawn('/bin/sh', ['-c', RENOMME, 'oryon', String(process.pid), from, to, reopen ? '1' : '0'], { detached: true, stdio: 'ignore', cwd: '/' }); c.on('error', () => {}); c.unref(); return !!c.pid; } catch (e) { console.error('nom', e.message); return false; }
}

// ---------- discussion ----------
// Son caractère : celui d'OpenJarvis s'il existe déjà, sinon un fichier à lui
const soul = () => { const old = path.join(process.env.OPENJARVIS_HOME || path.join(os.homedir(), '.openjarvis'), 'SOUL.md'); return fs.existsSync(old) ? old : file('personnalite.md'); };
const nature = () => `Tu es ${settings.name}, un assistant personnel. Réponds dans la langue de la personne qui te parle (français par défaut), simplement et en peu de mots.\n`;
function persona() { try { return fs.readFileSync(soul(), 'utf8').slice(0, 4000); } catch { return nature(); } }
const CODE = `Tu es un assistant de programmation dans un éditeur de code. Tu es à l'aise dans tous les langages courants.
Quand on te demande de modifier le code : réponds par une ou deux phrases, puis donne le résultat dans UN SEUL bloc de code. Le bloc contient tout le fichier (ou toute la sélection fournie), en entier, sans jamais abréger avec des « ... » ni « reste du code inchangé ». Ne change que ce qui est demandé et garde le style et les commentaires existants.
Quand on te pose une question : explique simplement, avec de courts extraits si besoin.
Pour un nouveau programme : donne-le en entier, prêt à lancer, et écris son nom de fichier seul sur la ligne juste avant le bloc, par exemple snake.html. Une page ou un jeu web tient dans un seul fichier HTML, sauf si on demande plusieurs fichiers.
Pour un jeu : une seule boucle requestAnimationFrame, arrêtée avant d'en relancer une ; une fonction qui remet TOUTES les variables à zéro pour Rejouer ; les touches lues avec e.key.toLowerCase(), flèches et ZQSD ; les listes parcourues à l'envers quand on y supprime ; le joueur gardé dans l'écran.
Quand tu ajoutes quelque chose à un programme : garde toutes les fonctions qui existent déjà. L'appli crée le fichier elle-même : ne demande pas à la personne de copier le code.
Pour un bot Discord : discord.js version 14 en JavaScript sauf demande contraire, tout dans index.js, avec le jeton lu dans process.env.DISCORD_TOKEN, jamais écrit dans le code. L'appli ajoute elle-même package.json, .env et lancer.bat.
Si tu n'es pas sûr qu'une fonction ou une commande existe, dis-le. Réponds dans la langue de la personne et tutoie-la.`;
// ---------- espace Code ----------
let unsaved = 0, rootReady = null;
ipcMain.handle('code', async (_e, action, ...args) => {
  const keep = (r) => { const had = [settings.codeRoot, ...(settings.codeRoots || [])]; settings.codeRoot = r?.root || ''; settings.codeRoots = [...new Set([settings.codeRoot, ...had])].filter(Boolean).slice(0, 60); writeJson('settings.json', settings); return r; };
  if (action === 'pick') return keep(await files.pick(win));
  if (action === 'goto') { // reprendre une session : seulement un dossier déjà choisi dans la fenêtre de Windows
    await rootReady; const to = String(args[0] || ''); if (![settings.codeRoot, ...(settings.codeRoots || [])].includes(to)) return { error: 'Ouvre d’abord ce dossier avec « Changer de dossier ».' };
    const old = (await files.handle('info')).ok?.root, r = await files.setRoot(to); if (r) return { ok: keep(r) }; await files.setRoot(old); return { error: 'Le dossier de cette session n’existe plus ou a été déplacé.' };
  }
  if (['make', 'show', 'launch', 'seul'].includes(action)) { // les fichiers qu'Oryon écrit : dans un dossier déjà choisi, sinon dans Documents/Oryon
    const v = args[0] || {}, home = path.join(app.getPath('documents'), 'Oryon'), real = (p) => { try { return fs.realpathSync(p); } catch { return p; } }, may = [settings.codeRoot, ...(settings.codeRoots || []), home].filter(Boolean).map(real), root = v.root ? real(String(v.root)) : home;
    if (v.root && !may.includes(root)) return { error: 'Ouvre d’abord ce dossier avec « Changer de dossier ».' };
    try { if (action === 'seul') return { ok: await files.seul(root, String(v.path)) }; if (action !== 'make') return { ok: await files.openMade(root, v.path, action === 'launch') }; if (!Array.isArray(v.files)) return { error: 'Rien à créer.' }; const r = await files.make(root, v.files, v.group); settings.codeRoots = [...new Set([...(settings.codeRoots || []), r.root])].slice(0, 60); writeJson('settings.json', settings); return { ok: r }; } catch (e) { console.error('créer', e.message); return { error: { ENOENT: 'Fichier introuvable : il a été déplacé ou supprimé.', EACCES: 'Windows refuse l’accès à ce dossier.', EPERM: 'Windows refuse l’accès à ce dossier.', ENOSPC: 'Le disque est plein.' }[e.code] || e.message }; }
  }
  if (action === 'sessions') { // une copie de secours à chaque ouverture : un fichier abîmé ne doit pas effacer les sessions
    const l = readJson('sessions-code.json', null); if (Array.isArray(l)) { if (l.length) writeJson('sessions-code.secours.json', l); return l; } const old = readJson('sessions-code.secours.json', []); return Array.isArray(old) ? old : [];
  }
  if (action === 'keepSessions') { if (Array.isArray(args[0])) { writeJson('sessions-code.json', args[0]); pics.savedCode(args[0]); } return null; }
  if (action === 'unsaved') { unsaved = +args[0] || 0; return null; }
  await rootReady;
  return files.handle(action, ...args);
});
function mayLeave() {
  if (!unsaved || !win || win.isDestroyed()) return true;
  win.show();
  const stay = dialog.showMessageBoxSync(win, { type: 'warning', buttons: ['Annuler', 'Quitter sans enregistrer'], defaultId: 0, cancelId: 0, message: unsaved > 1 ? `${unsaved} fichiers ne sont pas enregistrés.` : 'Un fichier n’est pas enregistré.', detail: 'Tes changements seront perdus si tu quittes maintenant.' }) === 0;
  if (!stay) unsaved = 0;
  return !stay;
}

ipcMain.on('warm', (_e, model) => { if (model === 'auto') model = baseName(); if (!models.online(model)) models.warm(model); });
// Le texte complet accompagne la fin : les derniers morceaux envoyés au fil de l'eau peuvent arriver après elle.
ipcMain.handle('chat', async (_e, q) => { nuit.yield(); q = skills.open(q); const got = { text: '' }; const r = await whole(q, got, await answer(q, got)); try { if (r.ok && !r.stopped) lecons.heard(q.said || q.typed || q.spoken || q.messages.at(-1).content, q.messages.filter((m) => m.role === 'assistant').at(-1)?.content, got.text, models.online(r.used || r.by || q.model)); } catch (e) { console.error('leçons', e); } const mine = r.used || r.by || q.model; if (r.ok && !r.stopped && mine !== 'auto' && !models.online(mine)) setTimeout(() => parts.learn(mine), 1500).unref?.(); return { ...r, text: got.text }; });
// Une longue réponse de code coupée en route : le modèle reprend où il s'est arrêté, et on recolle les deux morceaux.
const OPEN = (t) => (t.match(/^[ \t]*```/gm) || []).length % 2 === 1;
function glue(a, b) { b = b.replace(/^\s*(?:(?:voici|voilà|suite|je (?:continue|reprends))[^\n]*\n+)?/i, ''); if (OPEN(a)) b = b.replace(/^[ \t]*```[^\n]*\n/, ''); for (let n = Math.min(400, a.length, b.length); n > 7; n--) if (a.endsWith(b.slice(0, n))) return b.slice(n); return b; }
async function whole(q, got, r) {
  for (let n = 0; n < 2 && r.ok && r.cut && !r.stopped && (q.code || got.text.includes('```')) && got.text; n++) {
    const ctrl = new AbortController(); requests.set(q.id, ctrl); const send = (type, data) => { if (!win.isDestroyed()) win.webContents.send('chat', { id: q.id, type, data }); }; send('step', 'La réponse est longue, je continue…');
    try {
      const model = r.used || r.by || (q.model === 'auto' ? (await route({ words: q.typed || '', code: true, secret: !!q.priv }))[0] : q.model); if (!model) break; const last = q.messages.at(-1).content, t = await tell(model, [{ role: 'user', content: last.slice(0, 12000) }, { role: 'assistant', content: got.text.slice(-9000) }, { role: 'user', content: 'Ta réponse a été coupée. Continue exactement à partir du dernier caractère, sans rien répéter, sans phrase d’introduction, et finis tout le code.' }], 'Tu continues un code coupé. Tu écris seulement la suite, à partir du caractère exact où il s’arrête.', ctrl.signal, false);
      const add = glue(got.text, t); if (!add.trim()) break; got.text += add; send('text', add); r = { ...r, cut: OPEN(got.text) }; } catch (e) { if (ctrl.signal.aborted) r = { ...r, stopped: true }; else console.error('suite', e.message); break; } finally { requests.delete(q.id); }
  } return r;
}
// ---------- tester le code d'une réponse, dans la bulle isolée ----------
const lecons = require('./lecons')({ read: readJson, write: writeJson }); ipcMain.handle('lecons', (_e, action, v) => { if (['set', 'add', 'remove', 'clear'].includes(action)) lecons[action](v); return lecons.list(); }); // ce qu'il apprend de ses erreurs de code
const cours = require('./cours'), agir = require('./agir'), navi = require('./navigateur'), bulle = require('./bulle'), essai = require('./essai'), troisd = require('./troisd');
const GOOD = 'Tu es un bon programmeur. Réponds en français et tutoie la personne. Donne toujours le code en entier, dans un seul bloc.';
async function tell(model, messages, system, signal, think) { let t = ''; const p = { model, messages, name: settings.name, code: system || GOOD, signal, onText: (x) => { t += x; } }; await (models.online(model) ? models.chat(p) : models.quick({ ...p, think })); return t.replace(/<think>[\s\S]*?<\/think>/g, '').trim(); }
// Vérifie le code avant de l'enregistrer, et le fait corriger s'il y a des erreurs
ipcMain.handle('soin', async (_e, { id, model, question, files, exist, priv, old, only }) => { nuit.yield();
  const ctrl = new AbortController(); requests.set(id, ctrl); memory.pause(); const step = (t) => { if (!win.isDestroyed()) win.webContents.send('chat', { id, type: 'step', data: t }); };
  try {
    const l = (Array.isArray(files) ? files : []).filter((f) => f && typeof f.name === 'string' && typeof f.text === 'string' && f.text.length < 600000).slice(0, 12); if (!l.length) return { state: 'non' }; if (only) { step('Je lance ton fichier pour voir…'); const r = await require('./verif').check(l, { exist: (Array.isArray(exist) ? exist : []).map(String).slice(0, 3000), bulle }); return { state: 'vu', tried: r.tried, errors: r.errors.slice(0, 6), text: r.errors.slice(0, 6).map(require('./verif').say).join('\n') }; } let list = null, used = '';
    const say = async (messages, other) => { list ||= model === 'auto' ? await route({ words: String(question), code: true, secret: !!priv }) : [model]; if (other && list.length > 1) list.push(list.shift()); // bloqué deux fois : un autre modèle essaie
      let e = new Error('aucun modèle'); for (const m of [...list]) { try { used = m; return await tell(m, messages, GOOD + lecons.tips(messages[0].content, { net: models.online(m), room: 700 }) + troisd.guide(messages), ctrl.signal, settings.think !== false); } catch (x) { if (ctrl.signal.aborted) throw x; e = x; list.length > 1 && list.splice(list.indexOf(m), 1); } } throw e; };
    const { solved, ...r } = await require('./soin').heal({ files: l, question: String(question || ''), exist: (Array.isArray(exist) ? exist : []).map(String).slice(0, 3000), old: typeof old === 'string' && old.trim() ? old : null }, { say, step, bulle, signal: ctrl.signal }); const learned = solved?.length ? lecons.healed(solved, question, models.online(used) && !old && !priv) : 0; return { ...r, ...(learned && { learned }) };
  } catch (e) { console.error('soin', e); return { state: 'non' }; } finally { requests.delete(id); }
});
ipcMain.handle('essai', async (_e, { id, model, question, answer, before, priv }) => { nuit.yield();
  const ctrl = new AbortController(); requests.set(id, ctrl); memory.pause();
  const step = (t) => { if (!win.isDestroyed()) win.webContents.send('chat', { id, type: 'step', data: t }); };
  try {
    const list = model === 'auto' ? await route({ words: question, code: true, secret: !!priv }) : [model]; if (!list.length) return { state: 'non', why: 'aucun modèle n’est disponible' };
    const say = async (messages, system) => { let e; for (const m of [...list]) { try { return await tell(m, messages, system, ctrl.signal, settings.think !== false); } catch (x) { if (ctrl.signal.aborted) throw x; e = x; list.length > 1 && list.splice(list.indexOf(m), 1); } } throw e; };
    const { cause, lang, code, ...r } = await essai.check({ question: String(question), answer: String(answer), before: Array.isArray(before) ? before.slice(-4) : [] }, { say, run: (l, c) => bulle.run(l, c), step }); const learned = r.state === 'ok' && r.fixes ? lecons.tested(cause, lang, code, question, !priv && list.length > 0 && models.online(list[0])) : 0; return { ...r, ...(learned && { learned }) };
  } catch (e) { return ctrl.signal.aborted ? { state: 'stop' } : { state: 'non', why: e.message === 'fetch failed' ? 'le modèle ne répond pas' : e.message }; }
  finally { requests.delete(id); }
});
// L'examen de code : un seul à la fois, notes gardées dans examen.json
let exam = null;
ipcMain.handle('examen', async (_e, action, v) => {
  const read = () => readJson('examen.json', {}), send = (p) => { if (!win.isDestroyed()) win.webContents.send('examen', p); };
  if (action === 'state') return { notes: read(), models: (await models.local()).map((m) => m.name), now: exam && exam.at };
  if (action === 'stop') { exam?.ctrl.abort(); return null; }
  if (action !== 'start' || exam) return { error: 'Un examen est déjà en cours.' };
  const model = String(v.model), think = !!v.think, ctrl = new AbortController(), hard = !!v.hard, key = `${hard ? 'dur|' : ''}${model}|${think ? 1 : 0}`; if (nuit.on()) return { error: 'Arrête d’abord l’entraînement de nuit.' }; exam = { ctrl, at: { model, think, hard, done: 0, total: 50, good: 0 } };
  (async () => {
    let error = '';
    try {
      const r = await require('./examen').pass({ say: (m, sys) => tell(model, m, sys, ctrl.signal, think), run: (l, c) => bulle.run(l, c, 20000), main: essai.main, signal: ctrl.signal, only: hard ? require('./examen').dur : null, on: (p) => { Object.assign(exam.at, p); send(exam.at); } });
      if (r) writeJson('examen.json', { ...read(), [key]: { ...r, model, think, at: Date.now() } });
    } catch (e) { if (!ctrl.signal.aborted) error = e.message === 'fetch failed' ? 'Ollama ne répond plus.' : e.message; }
    exam = null; send({ end: true, error });
  })();
  return exam.at;
});
// L'entraînement de nuit : le modèle s'exerce sur des problèmes difficiles, on garde les raisonnements qui marchent
const nuit = require('./nuit')({ dir: () => path.join(app.getPath('userData'), 'nuit'), run: (l, c) => bulle.run(l, c, 20000), busy: () => requests.size > 0 || !!exam, send: (p) => { if (win && !win.isDestroyed()) win.webContents.send('nuit', p); },
  ask: async (model, messages, system, signal) => { let text = '', pense = ''; await models.quick({ model, messages, name: settings.name, code: system, think: 'seul', signal, onText: (x) => { text += x; }, onThink: (x) => { pense += x; } }); return { text: text.trim(), pense: pense.trim() }; } });
ipcMain.handle('nuit', async (_e, action, v) => {
  if (action === 'state') return { ...nuit.state(), models: (await models.local()).map((m) => m.name) };
  if (action === 'start') { if (exam) return { error: 'Attends la fin de l’examen.' }; const l = (await models.local()).map((m) => m.name); return l.includes(v) ? nuit.start(v) : { error: 'Ce modèle n’est pas installé.' }; }
  if (action === 'stop') { nuit.stop(); return nuit.state(); }
  if (action === 'export') { const r = await dialog.showSaveDialog(win, { title: 'Enregistrer les raisonnements', defaultPath: path.join(app.getPath('documents'), 'oryon2-raisonnements.jsonl'), filters: [{ name: 'Exemples', extensions: ['jsonl'] }] }); if (r.canceled || !r.filePath) return {}; try { return { path: r.filePath, n: nuit.save(r.filePath) }; } catch (e) { return { error: e.message }; } }
});
// ---------- choix automatique du modèle ----------
// Ce qui est privé (fichiers, applis connectées, projets, images) reste sur la machine dès qu'un modèle y est installé.
let lastBase = ''; const baseName = () => lastBase || settings.base || LOCAL, MINE = /\b(?:tu te souviens|souviens toi|rappelle toi|(?:sur|de) moi|je m appelle comment|comment je m appelle|qui je suis|mot de passe|carte bancaire|iban)\b/;
async function localBase() { const l = (await models.local()).map((m) => m.name); return lastBase = [settings.base, LOCAL].find((n) => l.includes(n)) || l[0] || ''; }
async function route({ words, before, code, pictured, secret, spoken, last }) { // les modèles à essayer, dans l'ordre ; celui de la machine en dernier recours
  const base = await localBase(), end = base ? [base] : []; if (!models.hasKey() || (base && (secret || MINE.test(web.flat(words))))) return end; if (pictured && base && (await models.sees(base)).ok !== false) return end;
  const k = pictured ? 'image' : strong.kind(words, { code, before, spoken, last }); if (k === 'simple' && base) return end; return [...strong.line(k, await models.usable()).slice(0, 3).map(strong.full), ...end];
}
async function answer(q, got) {
  const { model, messages, spoken, typed, code, chat, project, priv } = q; if (model !== 'auto') return reply(q, got);
  const said = typed || spoken || messages.at(-1).content, pictured = !!messages.at(-1).images?.length, own = !code && !pictured && (!!pc.need(said, chat, !!project) || connect.pick(said, chat, messages.filter((m) => m.role === 'user').at(-2)?.content).on.length > 0 || await pc.wants(said)), secret = own || !!project || !!priv || messages.some((m) => m.images?.length);
  const list = await route({ words: said, before: messages.filter((m) => m.role === 'user').at(-2)?.content, last: messages.filter((m) => m.role === 'assistant').at(-1)?.content, code: code || q.skill === 'questions', pictured, secret, spoken: !!spoken }); if (!list.length) return { ok: false, error: models.hasKey() ? 'Tous les modèles gratuits se reposent. Réessaie dans une minute.' : 'Installe un modèle ou ajoute une clé dans la fenêtre Modèles.' };
  let r, relay = ''; for (const m of list) { r = await reply({ ...q, model: m, auto: true }, got); if (r.ok || got.text) return { ...r, used: r.used || m, ...(relay && { relay }) }; relay ||= `${strong.LIST.find((x) => strong.full(x.id) === m)?.name || m} : ${r.error}`; } return r;
}
async function reply({ id, model, messages, spoken, typed, code, chat, project, auto, screen, chart, skill, said }, got) {
  memory.pause();
  const ctrl = new AbortController();
  requests.set(id, ctrl);
  const send = (type, data) => { if (type === 'text') got.text += data; if (!win.isDestroyed()) win.webContents.send('chat', { id, type, data }); };
  const online = models.online(model);
  // Un modèle en ligne reçoit ce qu'il sait de la personne, mais jamais d'extraits d'autres discussions.
  const mem = code ? { facts: '', before: '', after: '', wish: '' } : memory.context(typed || messages.at(-1).content, chat, !online);
  if (auto && online) mem.facts = ''; // en automatique, ses souvenirs ne partent pas en ligne ; ses consignes et le nom qu'il veut entendre, si
  if (project && !code) mem.facts = [mem.facts, String(project).slice(0, 80000)].filter(Boolean).join('\n\n');
  const asked = typed ? [...messages.slice(0, -1), { role: 'user', content: typed }] : messages; // sans les consignes ni les souvenirs ajoutés
  if (mem.before || mem.after || mem.wish) messages = [...messages.slice(0, -1), { ...messages.at(-1), content: mem.before + messages.at(-1).content + mem.after + mem.wish }];
  const pictured = !!messages.at(-1).images?.length, seeing = messages.some((m) => m.images?.length) ? await models.sees(model) : null;
  let lent = false; if (pictured && seeing.ok === false && seeing.other) { model = seeing.other; seeing.ok = lent = true; } // un modèle installé qui voit les images prend ce message
  if (pictured && seeing.ok === false) { requests.delete(id); return { ok: false, blind: true, error: seeing.text }; }
  if (seeing?.by && pictured) model = seeing.by; // ce modèle gratuit ne voit pas les images : celui qui les voit prend ce message
  messages = pics.attach(messages, seeing && seeing.ok !== false && !(seeing.by && !pictured));
  const lastSaid = messages.filter((m) => m.role === 'assistant').at(-1)?.content, coding = !spoken && (code || !pictured) && strong.kind(typed || messages.at(-1).content, { code: code || skill === 'questions', last: lastSaid, before: messages.filter((m) => m.role === 'user').at(-2)?.content }) === 'code', info = {}, sk = skills.pick({ id: skill, said: said || typed || spoken || messages.at(-1).content, code: !!(code || coding), net: online }), tips = coding || code ? lecons.tips(messages.slice(-5).map((m) => m.content).join('\n'), { net: online }) + sk.text + troisd.guide(messages) : '', facts = coding || code ? mem.facts : (mem.facts + sk.text).trim(), named = sk.names.length && { skills: sk.names };
  const direct = async (rules) => {
    const think = coding && !rules && settings.think !== false; // pour du code, il réfléchit d'abord
    if (think) send('tool', 'think');
    const cut = await models.quick({ model, messages, asked, think, coding: coding && !code && !rules && { tips }, info, name: settings.name, persona: [persona(), rules ? mem.facts : facts].filter(Boolean).join('\n\n'), signal: ctrl.signal, short: !!spoken, code: code && CODE + tips, web: rules, onText: (t) => send('text', t) });
    return { ok: true, cut: !!cut, ...(!rules && named), ...((coding || lent) && { by: model, ...(coding && { thought: info.deep ? info.secs || 1 : 0 }) }) };
  };
  try {
    const words0 = typed || spoken || messages.at(-1).content, disk = !code && !pictured ? pc.need(words0, chat, !!project) : '';
    const straight = () => (online ? models.chat({ model, messages, asked, name: settings.name, memory: facts, code: code && CODE + tips, coding: coding && !code && { tips }, fast: !!spoken, signal: ctrl.signal, onText: (t) => send('text', t) }).then((r) => ({ ok: true, ...named, ...(r.used ? r : { cost: r.cost, cut: r.cut }) })) : direct());
    if (sk.held && !pictured) return await straight(); // une fiche d'origine appelée par son nom : on discute, on ne touche ni au PC ni à Internet
    if (disk === 'oui') { // les fichiers de la machine, dans les dossiers choisis
      if (online && !(await pc.consent('fichiers'))) { send('text', 'D’accord, je ne touche pas à tes fichiers. Avec un modèle installé sur ton PC, rien ne sort de ta machine.'); return { ok: true }; }
      send('tool', '@tes fichiers'); const r = await models.withTools({ model, messages, asked, name: settings.name, persona: persona(), memory: mem.facts, rules: pc.RULES, box: pc.toolbox(chat, !online, ctrl.signal), short: !!spoken, signal: ctrl.signal, onText: (t) => send('text', t), onTool: (n) => send('tool', `@${n}`) }); return { ok: true, priv: true, ...r };
    }
    const own = sk.own, onPc = !disk && !own && !code && !pictured && await pc.wants(words0), onApp = !disk && !own && !code && !pictured && !coding && (agir.wants(words0, screen) || agir.follows(words0, lastSaid));
    const market = !disk && !own && !code && !pictured && !onPc && !coding && cours.ask(words0, chart); let quotes = '';
    if (market) { // le prix, la tendance, les bougies : on les lit d'abord, il répond ensuite avec les vrais chiffres
      send('tool', '@les cours en direct'); const r = await cours.read(market, cours.room(online ? 40960 : require('./taille')(model), spoken)); messages = messages.slice(-6); if (ctrl.signal.aborted) return { ok: true }; quotes = cours.RULES(r.text, spoken || settings.readAloud);
      if (!r.ok) { send('text', 'Je n’arrive pas à lire les cours en ce moment. Vérifie ta connexion et redemande.'); return { ok: true }; }
      if (!/\b(?:ouvre|affiche|montre|mets|met|lance|passe|change|tp|sl|stop loss|take profit|mon trade|mes trades|ma position|mes positions|mon stop)\b/i.test(words0)) return await direct(quotes);
    }
    if (onApp && agir.follows(words0, lastSaid) && /\b(?:graphiques?|charts?)\b/i.test(String(lastSaid).slice(-400))) { // « oui » ou « le bitcoin » à sa proposition d'ouvrir un graphique : on l'ouvre, sans repasser par le modèle
      const v = cours.ask(`prix ${words0}`, null)?.syms[0] || cours.ask(`prix de l’${words0}`, null)?.syms[0]; send('tool', '@l’appli');
      try { send('text', String(await win.webContents.executeJavaScript(`agent.play('oryon_graphique', ${JSON.stringify({ action: 'ouvrir', ...(v && { valeur: v }) })})`))); return { ok: true }; } catch (e) { console.error('graphique', e.message); }
    }
    if (!disk && !own && !code && !pictured && !coding && !onApp && navi.wants(words0)) { // le navigateur : lire la page, cliquer, lancer une vidéo
      send('tool', '@ton navigateur'); const box = navi.box(words0, onPc ? pc.doer() : null, !online, async () => !online || pc.consent('navigateur')); let held = ''; const r = await models.withTools({ model, messages: messages.slice(-5), asked, name: settings.name, persona: persona(), memory: '', rules: `${navi.RULES}${onPc ? ' ' + pc.ACTS : ''}`, box, short: !!spoken, signal: ctrl.signal, onText: (t) => (box.used ? send('text', t) : (held += t)), onTool: (n) => send('tool', `@${n}`) }); if (!box.used && held.trim()) send('text', pc.claims(held) || navi.gaveUp(held) ? navi.DIDNT : held); return { ok: true, priv: true, ...r };
    }
    if (onPc || onApp) { // une action sur la machine ou dans l'appli, dite avec d'autres mots
      send('tool', onApp ? '@l’appli' : '@ton PC'); const box = onApp ? agir.box((n, a) => win.webContents.executeJavaScript(`agent.play(${JSON.stringify(n)}, ${JSON.stringify(a)})`), onPc ? pc.doer() : null, async ({ valeur, unite }) => { const m = cours.ask(`prix ${valeur === 'or' ? 'de l’or' : valeur === 'nvidia' ? 'nvda' : valeur} ${unite || ''}`, chart); return m ? (await cours.read({ ...m, n: 60 })).text : 'Marché inconnu.'; }, words0) : pc.doer(); let held = ''; const r = await models.withTools({ model, messages: messages.slice(-5), asked, name: settings.name, persona: persona(), memory: '', rules: onApp ? `${onPc ? pc.ACTS + ' ' : ''}${agir.RULES(String(screen || '').slice(0, 900))}${quotes ? '\n\n' + quotes : ''} Ne dis jamais que c’est fait sans avoir appelé l’outil. Si la personne discute sans rien demander, réponds normalement.` : pc.ACTS, box, short: !!spoken, signal: ctrl.signal, onText: (t) => (box.used ? send('text', t) : (held += t)), onTool: (n) => send('tool', `@${n}`) }); if (!box.used && held.trim()) send('text', pc.claims(held) ? (onApp ? agir.DIDNT : pc.DIDNT) : held); return { ok: true, ...r };
    }
    if (disk === 'dossiers' && !connect.pick(words0, chat).on.length) messages = [...messages.slice(0, -1), { ...messages.at(-1), content: `${messages.at(-1).content}\n\n[Tu peux chercher dans les fichiers de l'ordinateur, mais aucun dossier n'est encore choisi. Dis en une phrase d'en ajouter un dans Réglages > Mes appareils > Cet ordinateur, puis de redemander. N'invente aucun fichier.]` }];
    else if (!code && !pictured) { // la demande parle d'une appli connectée : le modèle peut aller y lire
      const said1 = typed || spoken || messages.at(-1).content, p = connect.pick(said1, chat, messages.filter((m) => m.role === 'user').at(-2)?.content);
      if (p.missing.length && connect.wants(p.asked || said1)) { // rien n'est connecté : on le dit tout de suite, sans laisser le modèle promettre de regarder
        const c = p.missing[0]; send('text', `Je ne peux pas encore regarder : ${c.name} n’est pas connecté à Oryon. ${spoken ? 'Va dans Réglages, Connexions, pour le connecter' : 'Clique sur le bouton en dessous pour le connecter'}, puis redemande-moi.`); return { ok: true, link: { id: c.id, name: c.name } }; }
      if (p.on.length) {
        send('tool', `@${p.on[0].name}`); const got1 = await connect.first(p.on, p.asked || said1); if (ctrl.signal.aborted) return { ok: true, stopped: true };
        if (got1?.error) { send('text', `Je n’arrive pas à regarder. ${got1.error}`); return { ok: true, link: { id: p.on[0].id, name: p.on[0].name } }; }
        if (got1) { // déjà lu : le modèle n'a plus qu'à répondre
          connect.used(chat, p.on.map((c) => c.id)); const last = messages.at(-1), seen1 = `Contenu de ${got1.name}, lu à l’instant :\n<<<\n${got1.text.slice(0, online ? 16000 : 9000)}\n>>>\n\nQuestion : ${p.asked ? `${p.asked}\n(${last.content})` : last.content}`, rules1 = connect.SEEN(got1.name) + (spoken ? ' Ta réponse sera lue à voix haute : trois phrases au maximum, sans tableau.' : ''); messages = [...messages.slice(-7, -1), { ...last, content: seen1 }];
          if (online) return { ok: true, priv: true, ...(await models.chat({ model, messages, asked, name: settings.name, memory: mem.facts, web: rules1, fast: !!spoken, signal: ctrl.signal, onText: (t) => send('text', t) }).then((r) => (r.used ? r : { cost: r.cost, cut: r.cut }))) }; return { ...(await direct(rules1)), priv: true };
        }
        const box = await connect.toolbox(p.on, !online); if (!box.tools.length) return { ok: false, error: box.errors[0] || `${p.on[0].name} ne répond pas.` };
        connect.used(chat, p.on.map((c) => c.id)); if (box.errors.length) messages = [...messages.slice(0, -1), { ...messages.at(-1), content: `${messages.at(-1).content}\n\n[Ces applis ne répondent pas, dis-le : ${box.errors.join(' ')}]` }];
        const r = await models.withTools({ model, messages, asked, name: settings.name, persona: persona(), memory: mem.facts, rules: connect.RULES(p.on), box, short: !!spoken, signal: ctrl.signal, onText: (t) => send('text', t), onTool: (n) => send('tool', `@${n}`) }); return { ok: true, priv: true, ...r };
      }
      if (p.missing.length) messages = [...messages.slice(0, -1), { ...messages.at(-1), content: `${messages.at(-1).content}\n\n[Tu n'as pas accès à ${p.missing.slice(0, 2).map((c) => c.name).join(' ni à ')}. Si on te demande d'y regarder, dis en une phrase de le connecter dans Réglages > Connexions. N'invente jamais ce qu'il contient.]` }];
    }
    // Une question qui demande des informations à jour : on cherche d'abord, on répond ensuite
    let found = null; const said0 = typed || spoken || messages.at(-1).content, want = !code && !pictured && settings.web !== false ? web.need(said0, !!spoken) : '';
    if (want) {
      let q = ''; try { q = await models.query({ model: (auto && online && status.state === 'ready' && lastBase) || model, messages: asked, sure: want === 'sure', signal: ctrl.signal }); } catch (e) { if (ctrl.signal.aborted) throw e; console.error('requête', e.message); } if (!q && want === 'sure') q = said0.slice(0, 120);
      if (q) { send('tool', 'web_search'); try { found = await web.look(q, { signal: ctrl.signal, room: online ? 16000 : 9000, onRead: () => send('tool', 'web_read') }); } catch (e) { if (ctrl.signal.aborted) throw e; console.error('recherche', q, e.message); }
        const last = messages.at(-1); messages = [...messages.slice(0, -1), { ...last, content: found ? `Résultats de recherche pour « ${q} » :\n\n${found.text}\n\n---\nQuestion : ${last.content}` : `${last.content}\n\n[La recherche sur Internet ne répond pas. Réponds avec ce que tu sais, et dis clairement que ça peut avoir changé.]` }]; }
    }
    const rules = found && web.RULES + (spoken ? ' Ta réponse sera lue à voix haute : trois phrases au maximum, sans tableau.' : ''), sources = found?.sources;
    if (online) return { ok: true, sources, ...(!rules && named), ...(seeing?.by && pictured && { used: model }), ...(await models.chat({ model, messages, asked, name: settings.name, memory: rules ? mem.facts : facts, code: code && CODE + tips, coding: coding && !code && !rules && { tips }, web: rules, fast: !!spoken, signal: ctrl.signal, onText: (t) => send('text', t) }).then((r) => (r.used ? r : { cost: r.cost, cut: r.cut }))) };
    return { ...(await direct(rules)), sources, ...(pictured && { priv: true }) };
  } catch (e) {
    if (ctrl.signal.aborted) return { ok: true, stopped: true };
    if (!online && !(await up(OLLAMA + '/api/tags'))) setStatus('error', 'Ollama ne répond plus.');
    return { ok: false, error: e.message === 'fetch failed' && online ? 'OpenRouter est injoignable.' : e.message };
  } finally { requests.delete(id); if (!code) memory.later(); }
}
ipcMain.on('stop', (_e, id) => requests.get(id)?.abort());
// Une demande à part, sans outils, sans mémoire et sans discussion : l'aide partout, et le bot Discord
const aside = async (model, system, text, signal, think, onText) => { nuit.yield(); memory.pause(); const id = crypto.randomUUID(), stop = new AbortController(); requests.set(id, stop); const p = { model, name: settings.name, code: system, messages: [{ role: 'user', content: text }], signal: AbortSignal.any([signal, stop.signal]), onText }; try { return models.online(model) ? (await models.chat(p)).cut : await models.quick({ ...p, think: think && settings.think !== false }); } finally { requests.delete(id); } };

// ---------- tout installer ----------
const installer = require('./installeur.js')({ read: readJson, write: writeJson, up: () => up(OLLAMA + '/api/tags'), start, pull: models.pull, stopPull: models.stopPull, exe: () => enginePaths().ollama,
  send: (s) => { if (win && !win.isDestroyed()) win.webContents.send('install', s); },
  done: () => { if (win && !win.isDestroyed() && win.isVisible() && win.isFocused()) return; try { const { Notification } = require('electron'); if (Notification.isSupported()) { const n = new Notification({ title: settings.name || 'Oryon', body: 'C’est installé. Pose-moi ta première question !' }); n.on('click', () => { win.show(); win.focus(); }); n.show(); } } catch (e) { console.error('notification', e.message); } } });
ipcMain.handle('install', (_e, action, v) => installer.handle(action, v));

ipcMain.handle('models', async (_e, action, value) => {
  const f = {
    local: models.local, account: models.account, keys: () => models.keys(), removeKey: () => models.removeKey(value ? String(value) : undefined), stop: models.stopPull,
    key: () => models.setKey(String(value)), remove: () => models.remove(String(value)),
    sees: async () => { if (value !== 'auto') return models.sees(String(value)); const b = await localBase(), s = b ? await models.sees(b) : { ok: false, text: 'Aucun modèle sur ta machine ne voit les images.' }; return s.ok !== false ? s : (await strong.line('image', await models.usable())).length ? { ok: true, online: true } : s; },
    pull: () => models.pull(String(value), (p) => { if (!win.isDestroyed()) win.webContents.send('pull', p); }),
    catalog: () => models.catalog().catch(() => null),
  }[action];
  return f ? f() : null;
});

// ---------- réglages ----------
// Trois raccourcis : la fenêtre, la mini-sphère et l'aide partout. Renvoie ce qui a été accepté.
function applyShortcut() {
  globalShortcut.unregisterAll(); const set = (k, f) => { if (!k) return true; try { return globalShortcut.register(k, f); } catch { return false; } };
  const { shortcut: a, mini: b, aide: c } = settings; return { shortcut: set(a, toggle), mini: b && b === a ? false : set(b, mini.press), aide: c && (c === a || c === b) ? false : set(c, aide.press) };
}
function loadChats() { const all = readJson('chats.json', []); if (memory.load(all)) writeJson('chats.json', all); const had = readJson('sessions-code.json', null) || readJson('sessions-code.secours.json', null) || (fs.existsSync(file('sessions-code.json')) ? null : []); pics.start(all, Array.isArray(had) ? had : null); return all; }
ipcMain.handle('memory', (_e, action, value) => {
  if (action === 'add') memory.add(String(value)); else if (action === 'follow') memory.follow(String(value?.id), !!value?.on); else if (action === 'remove') memory.remove(value); else if (action === 'clear') memory.clear();
  return memory.list();
});
ipcMain.handle('init', () => (global.twiks?.confirm(), { settings, chats: loadChats(), status, voices, mac: MAC }));
ipcMain.handle('saveChats', (_e, chats) => { writeJson('chats.json', chats); memory.setChats(chats); pics.saved(chats); });
// ---------- raccourcis ----------
ipcMain.handle('plugin', async (_e, action, v) => {
  if (action === 'pick') { const r = await dialog.showOpenDialog(win, { title: 'Choisis une appli ou un fichier', properties: ['openFile'], ...(WIN && { defaultPath: path.join(app.getPath('appData'), 'Microsoft', 'Windows', 'Start Menu', 'Programs') }) }); return r.canceled ? '' : r.filePaths[0]; }
  if (action === 'open') { // seulement un raccourci déjà enregistré dans les réglages
    const s = (settings.shortcuts || []).find((x) => x.id === v); if (!s) return 'Je ne trouve plus ce raccourci.';
    if (s.kind === 'site') { let u; try { u = new URL(s.target); } catch { return 'Cette adresse n’est pas bonne.'; } if (!/^https?:$/.test(u.protocol)) return 'Cette adresse n’est pas bonne.'; await shell.openExternal(u.href); return ''; }
    if (!path.isAbsolute(s.target) || !fs.existsSync(s.target)) return `Je ne trouve plus ${s.name}. Choisis-la de nouveau dans Réglages > Connexions.`; return (await shell.openPath(s.target)) ? `Je n’arrive pas à ouvrir ${s.name}.` : '';
  }
  return null;
});
ipcMain.handle('projects', (_e, action, v) => (action === 'load' ? readJson('projets.json', []) : action === 'save' && Array.isArray(v) ? (writeJson('projets.json', v), true) : action === 'pdf' ? require('./pdf.js')(v) : null));
pc.init(() => win);
// ---------- TP et SL suivis ----------
const suivi = require('./suivi')({ read: () => JSON.parse(fs.readFileSync(file('positions.json'), 'utf8')), write: (l) => { try { fs.writeFileSync(file('positions.json'), JSON.stringify(l)); } catch (e) { console.error('positions', e.message); } }, send: (m) => {
  if (!win || win.isDestroyed()) return; win.webContents.send('trade', m); if (!m.alert) return; if (!win.isVisible()) win.showInactive(); win.flashFrame(true);
  try { const { Notification } = require('electron'); if (Notification.isSupported()) { const n = new Notification({ title: settings.name || 'Oryon', body: m.alert }); n.on('click', () => { win.show(); win.focus(); }); n.show(); } } catch (e) { console.error('notification', e.message); }
} });
ipcMain.handle('trade', (_e, action, v) => (action === 'do' ? suivi.act(v || {}) : suivi.state()));
// Une photo se lit d'abord sur la machine, comme dans Discuter ; en ligne seulement si c'est le modèle choisi, ou si aucun modèle d'ici ne voit les images
async function eyes() {
  const s = settings.model && settings.model !== 'auto' ? settings.model : '', base = await localBase().catch(() => ''), first = s || base; if (first) { const e = await models.sees(first); if (e.ok !== false) return [e.by || first]; if (e.other) return [e.other]; } return models.hasKey() ? strong.line('image', await models.usable()).slice(0, 2).map(strong.full) : [];
}
ipcMain.handle('plan', async (_e, prompt, image) => {
  if (image) { const line = await eyes(); if (image === 'who') return line.length ? { by: line[0], online: models.online(line[0]) } : null; if (!line.length) throw new Error('aucun œil'); const b = Buffer.from(image); if (b.length < 100 || b.length > 12e6) throw new Error('photo illisible'); let last; for (const model of line) { try { const t = await models.draft({ model, prompt: String(prompt || '').slice(0, 20000), image: b.toString('base64') }); if (t) return t; } catch (e) { last = e; console.error('photo 3D', model, e.message); } } throw last || new Error('réponse vide'); }
  // le plan 3D d'un objet : le modèle choisi, ou le meilleur disponible en Automatique
  const p = String(prompt || '').slice(0, 20000), base = await localBase().catch(() => ''), line = settings.model && settings.model !== 'auto' ? [settings.model] : [...(models.hasKey() ? strong.line('code', await models.usable()).slice(0, 2).map(strong.full) : []), base].filter(Boolean); if (!line.length) throw new Error('aucun modèle');
  let last; for (const model of line) { try { const t = await models.draft({ model, prompt: p }); if (t) return t; } catch (e) { last = e; console.error('plan', model, e.message); } } throw last || new Error('réponse vide');
});
ipcMain.handle('camera', async (_e, on) => { camera = !!on && (!MAC || await systemPreferences.askForMediaAccess('camera').catch(() => false)); return camera; });
ipcMain.handle('apparition', (e, action, v) => { objects.init(file('objets')); return require('./apparition.js').handle(action, v, (p) => { if (!e.sender.isDestroyed()) e.sender.send('garage', p); }, async (name) => { // le nom en anglais, quand Wikipédia ne l'a pas
  const base = await localBase().catch(() => ''), model = settings.model && settings.model !== 'auto' ? settings.model : base; if (!model) return ''; const t = await Promise.race([models.draft({ model, prompt: `Traduis en anglais ce nom d’objet, en 1 à 4 mots. Réponds seulement par la traduction, sans phrase : ${String(name).slice(0, 80)}` }), new Promise((ok) => setTimeout(() => ok(''), 15000))]); const s = String(t || '').replace(/<think>[\s\S]*?<\/think>/g, '').trim().split('\n')[0].replace(/[^\p{L}\p{N} '-]/gu, '').trim(); return s.split(' ').length <= 5 ? s : ''; }); });
ipcMain.handle('comprendre', async (_e, q) => { // un seul mot du modèle pour savoir ce que la phrase veut dire
  const t = String(q?.text || '').slice(0, 220); if (!t || requests.size || !settings.model) return ''; try { let model = settings.model; if (model === 'auto') { if (!q.outils && !q.trajet) return ''; const l = models.hasKey() ? strong.line('simple', await models.usable()) : []; model = l.length ? strong.full(l[0]) : await localBase(); if (!model) return ''; }
    return await models.command({ model, text: t, trajet: !!q.trajet, outils: !!q.outils, screen: String(q.screen || '').slice(0, 300) }); } catch (e) { console.error('comprendre', e.message); return ''; } });
ipcMain.handle('cours', (_e, action, v) => (action === 'candles' && Object.hasOwn(cours.M, v?.sym) && Object.hasOwn(cours.SPAN, v.span) ? cours.candles(v.sym, v.span) : action === 'price' && Object.hasOwn(cours.M, v) ? cours.price(v) : Promise.reject(new Error('inconnu'))));
ipcMain.handle('pc', (_e, action, v) => pc.handle(action, v));
// Oryon 1 : tes questions choisies, dans un fichier à envoyer sur la machine qui entraîne le modèle.
ipcMain.handle('oryon1', async (_e, action, items) => {
  if (action !== 'export' || !Array.isArray(items) || !items.length) return { error: 'Rien à exporter.' };
  const r = await dialog.showSaveDialog(win, { title: 'Exporter pour Oryon 1', defaultPath: path.join(app.getPath('documents'), 'discussions.jsonl'), filters: [{ name: 'Discussions', extensions: ['jsonl'] }] });
  if (r.canceled || !r.filePath) return {};
  const lines = items.map((c) => JSON.stringify({ titre: String(c.titre || '').slice(0, 200), questions: (c.questions || []).filter((q) => typeof q === 'string').map((q) => q.slice(0, 6000)).slice(0, 40) }));
  try { fs.writeFileSync(r.filePath, lines.join('\n') + '\n', 'utf8'); return { path: r.filePath }; } catch (e) { return { error: `Impossible d’enregistrer : ${e.message}` }; }
});
ipcMain.handle('annonces', (_e, action, v) => require('./annonces.js').handle(action, v));
ipcMain.handle('discord', (e, action, v) => require('./discord.js').handle(action, v, (p) => { if (!e.sender.isDestroyed()) e.sender.send('discord', p); }));
ipcMain.handle('connect', (_e, action, v) => connect.handle(action, v));
ipcMain.handle('pics', (_e, action, v) => pics.handle(action, v));
ipcMain.handle('saveSettings', (_e, next) => {
  const prev = settings;
  settings = { ...settings, ...next };
  let warning = '';
  const keys = ['shortcut', 'mini', 'aide'].filter((k) => settings[k] !== prev[k]); if (keys.length) {
    const ok = applyShortcut(), bad = keys.filter((k) => !ok[k]); if (bad.length) { warning = 'Ce raccourci est invalide ou déjà pris, l’ancien est gardé.'; for (const k of bad) settings[k] = prev[k]; applyShortcut(); }
  }
  if (next.lang != null) voice?.postMessage({ type: 'main', lang: settings.lang });
  if ((WIN || MAC) && app.isPackaged) app.setLoginItemSettings({ openAtLogin: settings.autostart });
  if (settings.gpu !== prev.gpu) eco.look(true).then(() => { if (!requests.size) unload(); });
  if (settings.memory && !prev.memory) memory.skip();
  if (!settings.memory) memory.pause();
  if (settings.name !== prev.name) tidyPersona(prev.name);
  win.setTitle(settings.name);
  tray?.setToolTip(settings.name);
  writeJson('settings.json', settings);
  return { settings, warning };
});
ipcMain.handle('update', async (_e, action, value) => {
  if (action === 'key') { await update.setKey(String(value)); return update.status(); }
  if (action === 'check') return update.check();
  if (action === 'restart') { if (!mayLeave()) return update.status(); const go = () => { if (go.fait) return; go.fait = true; try { if (!renameMac(true)) app.relaunch(); } catch (e) { console.error('relance', e.message); app.relaunch(); } app.exit(0); }; const garde = setTimeout(go, 6000); try { await cleanup(); } catch (e) { console.error('fermeture', e); } clearTimeout(garde); go(); }
  return update.status();
});
ipcMain.handle('journal', async () => { const m = update.status(); let o = 'absent'; try { const r = await fetch(OLLAMA + '/api/version', { signal: AbortSignal.timeout(1500) }); if (r.ok) o = String((await r.json()).version || 'présent').slice(0, 20); } catch { /* éteint */ } return { version: m.version, maj: m.text, appareil: `${process.platform} ${process.arch}, système ${os.release()}, ${os.cpus()[0]?.model || ''} (${os.cpus().length} cœurs)`, memoire: `${(os.totalmem() / 1e9).toFixed(0)} Go, ${(os.freemem() / 1e9).toFixed(1)} Go libres`, modele: String(settings?.model || ''), ollama: o, journal }; });
ipcMain.handle('texture', (_e, name) => { if (!/^[a-z]{3,10}$/.test(name)) throw new Error('image inconnue'); return fs.promises.readFile(path.join(__dirname, 'astres', name + '.jpg')); });
// Randonnées : sentiers, altitudes, météo et carte viennent de services ouverts, sans clé. Les morceaux de carte déjà vus restent un mois sur la machine.
const sentier = require('./sentier.js'), MAPS = path.join(app.getPath('userData'), 'cartes'); let swept = false;
async function carte(k, z, x, y) {
  let u = sentier.tile(k, z, x, y); if (!u) return null; const f = path.join(MAPS, `${k}-${z}-${x}-${y}`), old = await fs.promises.stat(f).catch(() => null); if (old && Date.now() - old.mtimeMs < 30 * 864e5) return fs.promises.readFile(f);
  if (!swept) { swept = true; fs.promises.readdir(MAPS).then(async (l) => { if (l.length < 6000) return; const s = (await Promise.all(l.map(async (n) => [n, (await fs.promises.stat(path.join(MAPS, n)).catch(() => ({ mtimeMs: 0 }))).mtimeMs]))).sort((a, b) => a[1] - b[1]); for (const [n] of s.slice(0, 3000)) await fs.promises.rm(path.join(MAPS, n), { force: true }); }).catch(() => {}); }
  if (process.env.TWIKS_RANDO_TEST) u = `${process.env.TWIKS_RANDO_TEST}/tuile/${k}/${z}/${x}/${y}`; const r = await fetch(u, { signal: AbortSignal.timeout(15000), headers: { 'User-Agent': `OryonAI/${app.getVersion()} (https://github.com/twikssk/oryon-ai)` } }).catch(() => null); if (!r?.ok || !/^image\//.test(r.headers.get('content-type') || '')) return old ? fs.promises.readFile(f) : null; const b = Buffer.from(await r.arrayBuffer()); if (b.length > 2e6) return null; await fs.promises.mkdir(MAPS, { recursive: true }); fs.promises.writeFile(f, b).catch(() => {}); return b;
}
ipcMain.handle('rando', async (_e, action, ...a) => {
  if (action === 'tuile') return carte(...a); if (['area', 'search', 'route', 'alt', 'meteo', 'autour', 'trajet', 'poi', 'lac', 'previsions'].includes(action)) return sentier[action](...a);
  if (action === 'lien') { const u = new URL(String(a[0])); if (!/^https?:$/.test(u.protocol)) throw new Error('adresse refusée'); await shell.openExternal(u.href); return true; }
  if (action === 'gpx') { const t = String(a[0]); if (!t.startsWith('<?xml') || t.length > 2e7) throw new Error('tracé illisible'); const r = await dialog.showSaveDialog(win, { title: 'Enregistrer l’itinéraire', defaultPath: path.join(app.getPath('downloads'), `${String(a[1] || 'Randonnée').replace(/[<>:"/\\|?*\x00-\x1f]+/g, ' ').trim().slice(0, 80) || 'Randonnée'}.gpx`), filters: [{ name: 'Itinéraire GPX', extensions: ['gpx'] }] }); if (r.canceled) return ''; await fs.promises.writeFile(r.filePath, t); return r.filePath; }
  throw new Error('action inconnue');
});
ipcMain.handle('appareils', (_e, action, ...a) => require('./appareils.js').handle(action, ...a));
ipcMain.handle('lieu', (_e, name, from, ask) => require('./lieu.js').find(name, from, ask));
ipcMain.handle('photo', (_e, k, z, x, y) => require('./lieu.js').photo(k, z, x, y).catch(() => null));
ipcMain.handle('places', async () => JSON.parse(await fs.promises.readFile(path.join(__dirname, 'astres', 'lieux.json'), 'utf8')));
troisd.init({ list: () => { objects.init(file('objets')); return objects.list(); }, read: (id) => { objects.init(file('objets')); return objects.handle('read', id); } });
ipcMain.handle('objects', (_e, action, value) => { objects.init(file('objets')); return objects.handle(action, value); });
images.init((s) => { if (win && !win.isDestroyed()) win.webContents.send('images', s); }, () => unload());
music.init((s) => { if (win && !win.isDestroyed()) win.webContents.send('music', s); });
ipcMain.handle('garage', (e, action, value) => { objects.init(file('objets')); return require('./garage.js').handle(action, value, (p) => { if (!e.sender.isDestroyed()) e.sender.send('garage', p); }); });
ipcMain.handle('music', (_e, action, value) => music.handle(action, value));
videos.init((s) => { if (win && !win.isDestroyed()) win.webContents.send('videos', s); }, () => unload()); images.watch(() => videos.busy() || chanson.busy()); chanson.init((s) => { if (win && !win.isDestroyed()) win.webContents.send('chanson', s); }, () => unload());
let hearing = 0; // le son du PC : ouvert quelques secondes, seulement quand la personne clique sur « J'écoute » dans Prod
ipcMain.handle('prods', async (_e, action, v) => {
  if (action === 'sons') return JSON.parse(await fs.promises.readFile(path.join(__dirname, 'sons', 'sons.json'), 'utf8'));
  if (action === 'son') { if (!/^[a-z]{3,14}$/.test(String(v))) throw new Error('son inconnu'); return fs.promises.readFile(path.join(__dirname, 'sons', v + '.ogg')); }
  if (action === 'entendre') { hearing = v ? Date.now() + 10000 : 0; return process.platform; }
  if (action === 'artiste') { // des titres de pages et de vidéos qui parlent de lui : seul le nom part sur internet
    if (settings.web === false) return { off: true }; const n = String(v || '').replace(/[\n"]+/g, ' ').trim().slice(0, 40); if (!n) return { l: [] }; const r = await Promise.allSettled([`${n} type beat`, `${n} song bpm`, `${n} rappeur style musique`].map((q) => web.search(q))); if (r.every((x) => x.status === 'rejected')) throw new Error('recherche impossible'); return { l: r.flatMap((x) => x.value || []).map((x) => ({ title: String(x.title).slice(0, 200), note: String(x.note || '').slice(0, 400) })) }; }
  if (action === 'lien') { const id = String(v || ''); if (!/^[\w-]{11}$/.test(id)) throw new Error('lien illisible'); const page = `https://www.youtube.com/watch?v=${id}`; let j = null; try { const r = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(page)}`, { signal: AbortSignal.timeout(7000) }); if (r.ok) j = await r.json(); else if ([400, 404].includes(r.status)) return { missing: true }; } catch (e) { console.error('titre', e.message); } return { title: String(j?.title || '').slice(0, 200), author: String(j?.author_name || '').slice(0, 100) }; }
  if (action === 'ouvrir') { if (!/^[\w-]{11}$/.test(String(v))) throw new Error('lien illisible'); await shell.openExternal(`https://www.youtube.com/watch?v=${v}`); return true; }
  if (action !== 'ia') return prods.handle(action, v, win); const base = await localBase().catch(() => ''), line = settings.model && settings.model !== 'auto' ? [settings.model] : [...(models.hasKey() ? strong.line('dur', await models.usable()).slice(0, 2).map(strong.full) : []), base].filter(Boolean); if (!line.length) throw new Error('aucun modèle');
  let last; for (const model of line) { try { const t = await models.draft({ model, prompt: String(v || '').slice(0, 24000) }); if (t) return t; } catch (e) { last = e; console.error('prod', model, e.message); } } throw last || new Error('réponse vide');
});
ipcMain.handle('montage', (_e, action, v) => montage.handle(action, v, win, (kind, id) => (kind === 'video' ? videos.pathOf(String(id)) : images.kit.path(images.kit.find(String(id))))));
ipcMain.handle('videos', (_e, action, value) => (action === 'create' && chanson.busy() ? { error: 'Un morceau est en cours. Attends qu’il soit fini.' } : videos.handle(action, value, win)));
ipcMain.handle('chanson', (_e, action, value) => chanson.handle(action, value, win));
ipcMain.handle('images', (_e, action, value) => images.handle(action, value, win));
ipcMain.handle('retry', () => start());
const skills = require('./skills')({ read: readJson, write: writeJson });
let writing = null; // une fiche écrite par le modèle : à relire avant de l'enregistrer
ipcMain.handle('skills', async (_e, action, v) => {
  if (action === 'stop') { writing?.abort(); return null; }
  if (action === 'fichier') { const r = await dialog.showOpenDialog(win, { title: 'Choisis un fichier SKILL.md', properties: ['openFile'], filters: [{ name: 'Skill', extensions: ['md', 'txt'] }] }); if (r.canceled || !r.filePaths[0]) return {}; try { if (fs.statSync(r.filePaths[0]).size > 2e6) return { error: 'Ce fichier est trop gros.' }; const name = path.basename(r.filePaths[0]).replace(/\.\w+$/, ''); return { one: skills.parse(fs.readFileSync(r.filePaths[0], 'utf8'), /^skill$/i.test(name) ? path.basename(path.dirname(r.filePaths[0])) : name) }; } catch { return { error: 'Je n’arrive pas à lire ce fichier.' }; } }
  if (action !== 'ecrire') return skills.handle(String(action), v);
  writing?.abort(); const stop = (writing = new AbortController()), list = settings.model === 'auto' ? await route({ words: 'écris une fiche', code: true }) : [settings.model]; if (!list.length) return { error: 'Aucun modèle n’est prêt. Tu peux l’écrire toi-même.' };
  for (const m of list.slice(0, 3)) { let t = ''; try { await aside(m, 'Tu écris des consignes claires et courtes, en français. Tu réponds seulement avec la forme demandée.', skills.ask(v || {}), AbortSignal.any([stop.signal, AbortSignal.timeout(180000)]), false, (x) => { t += x; }); const one = skills.read(t); if (one) return { one }; } catch (e) { if (stop.signal.aborted) return {}; console.error('skill', m, e.message); } }
  return { error: 'Le modèle n’a pas réussi à l’écrire. Réessaie, ou écris-le toi-même.' };
});
let retouching = null; // « change ça dans l'appli » : le modèle propose, retouche.js trie et la personne décide
ipcMain.handle('retouche', async (_e, action, v) => {
  if (action === 'stop') { retouching?.abort(); return; } if (action !== 'ask') throw new Error('action inconnue'); retouching?.abort(); const stop = (retouching = new AbortController()), list = settings.model === 'auto' ? await route({ words: String(v?.words || ''), code: true }) : [settings.model]; if (!list.length) return { error: 'Aucun modèle n’est prêt. Installe-en un, ou montre-moi du doigt : les boutons marchent sans modèle.' };
  for (const m of list.slice(0, 4)) { let t = ''; try { await aside(m, String(v.system).slice(0, 6000), String(v.text).slice(0, 24000), AbortSignal.any([stop.signal, AbortSignal.timeout(150000)]), false, (x) => { t += x; }); if (t.trim()) return { text: t }; } catch (e) { if (stop.signal.aborted) return { text: '' }; console.error('retouche', m, e.message); } }
  return { error: 'Le modèle n’a pas répondu. Réessaie, ou montre-moi du doigt : les boutons marchent sans modèle.' };
});
ipcMain.handle('freeGpu', () => freeGpu());
const parts = require('./repartition')({ read: readJson, write: writeJson, vram: require('./installeur.js').vram, base: require('./taille').base, cpu: () => eco.cpu, mode: () => settings.gpu || 'auto', busy: () => requests.size > 0 }); require('./taille').learn(parts.ctx);
ipcMain.handle('partage', async (_e, action, v) => { if (action === 'refaire') { parts.reset(); await unload(); return true; } return { ...(await parts.places(v)), old: await parts.old() }; });
eco.init({ split: parts, want: () => settings.gpu, busy: () => requests.size > 0, free: unload, change: (s) => { if (win && !win.isDestroyed()) win.webContents.send('eco', s); } });
ipcMain.handle('eco', async () => { // ce que les modèles occupent en ce moment
  await eco.look(true); let l = []; try { l = (await (await fetch(OLLAMA + '/api/ps', { signal: AbortSignal.timeout(2500) })).json()).models || []; } catch { /* Ollama éteint */ }
  return { cpu: eco.cpu, game: eco.game, loaded: l.map((m) => ({ name: m.name, size: m.size, vram: m.size_vram || 0, less: !!parts.of(m.name)?.less || !!parts.of(m.name)?.cut })), old: await parts.old() };
});
ipcMain.handle('openLog', (_e, which) => { const f = [which && which + '.log', 'jarvis.log', 'ollama.log'].find((n) => n && /^[a-z]+\.log$/.test(n) && fs.existsSync(file(n))); return f && shell.openPath(file(f)); });
ipcMain.handle('openPersona', () => {
  const p = soul(); if (!fs.existsSync(p)) fs.writeFileSync(p, nature());
  const [exe, args] = WIN ? ['notepad.exe', [p]] : MAC ? ['/usr/bin/open', ['-t', p]] : ['xdg-open', [p]];
  spawn(exe, args, { detached: true, stdio: 'ignore' }).unref();
});

async function cleanup() {
  quitting = true; const calme = (n, f) => { try { return f(); } catch (e) { console.error('fermeture', n, e.message); } }; // rien ne doit empêcher l'appli de se fermer
  for (const [n, m] of Object.entries({ images, videos, chanson, montage, music })) calme(n, () => m.stop()); calme('aide', () => aide.quit()); calme('bulle', () => bulle.close());
  calme('raccourcis', () => globalShortcut.unregisterAll());
  for (const c of requests.values()) calme('demande', () => c.abort());
  await Promise.race([Promise.resolve(calme('modèles', () => freeGpu())).catch(() => {}), new Promise((r) => setTimeout(r, 4000))]);
  calme('voix', () => loader?.kill()); for (const c of Object.values(children)) calme('programme', () => kill(c));
  cleaned = true;
}

// ---------- fenêtre ----------
function toggle() {
  if (win.isVisible() && win.isFocused()) return win.hide();
  if (win.isMinimized()) win.restore();
  win.show(); win.focus();
}
function createWindow() {
  const icon = path.join(__dirname, WIN ? 'icon.ico' : 'icon.png');
  if (MAC) app.dock?.setIcon(path.join(__dirname, 'icon-mac.png')); // le temps que l'appli tourne
  win = new BrowserWindow({
    width: 1200, height: 780, minWidth: 720, minHeight: 520, title: settings.name, icon,
    backgroundColor: '#050608', titleBarStyle: 'hidden',
    titleBarOverlay: { color: '#00000000', symbolColor: '#aeb6bf', height: 40 },
    webPreferences: { preload: path.join(__dirname, 'preload.js'), sandbox: true, contextIsolation: true },
  });
  win.on('page-title-updated', (e) => e.preventDefault());
  win.on('unresponsive', () => console.error('fenêtre bloquée : elle ne répond plus')); win.on('responsive', () => console.error('fenêtre débloquée'));
  let chute = 0; win.webContents.on('render-process-gone', (_, d) => { console.error('fenêtre arrêtée', d.reason, d.exitCode); try { fs.writeFileSync(JOURNAL, JSON.stringify(journal)); } catch { /* tant pis */ } if (quitting || cleaned || d.reason === 'clean-exit' || Date.now() - chute < 30000) return; chute = Date.now(); setTimeout(() => { if (!win.isDestroyed()) win.reload(); }, 300); }); // la page tombe : on la rouvre au lieu de laisser une fenêtre vide
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.loadFile(path.join(__dirname, 'index.html'));
  win.on('close', (e) => { if (!cleaned && !quitting && !mayLeave()) e.preventDefault(); });
  win.on('closed', () => app.quit());

  tray = new Tray(nativeImage.createFromPath(path.join(__dirname, 'icon-petit.png')).resize({ width: 16, height: 16 }));
  tray.setToolTip(settings.name);
  tray.on('click', toggle);
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Afficher', click: () => { win.show(); win.focus(); } },
    { label: 'Mini-sphère', click: () => mini.press() },
    { label: 'Libérer la carte graphique', click: freeGpu },
    { type: 'separator' },
    { label: 'Quitter', click: () => app.quit() },
  ]));
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { win.show(); win.focus(); } });
  app.whenReady().then(() => {
    settings = { ...DEFAULTS, ...readJson('settings.json', {}) };
    if (/^ky/.test(settings.voiceFr) || settings.natural || !settings.mots) { // les voix « naturelles » essayées en 2.88 sont retirées, leurs fichiers aussi ; les mots qui s'allument sont mis en route une fois
      if (/^ky/.test(settings.voiceFr)) settings.voiceFr = DEFAULTS.voiceFr; delete settings.natural; if (!settings.mots) { settings.mots = true; settings.titles = true; } writeJson('settings.json', settings);
      try { for (const n of fs.readdirSync(voiceDir())) if (/^kyutai-(?:pocket-fr|voix-[a-z_]+)(?:\.tmp|\.part)?$/.test(n)) fs.rmSync(path.join(voiceDir(), n), { recursive: true, force: true }); } catch { /* aucun dossier de voix */ }
    }
    if (/^jarvis$/i.test(settings.name.trim()) && !settings.oryon) settings.name = 'Oryon'; // demandé une fois ; s'il remet Jarvis lui-même plus tard, on n'y touche plus
    if (!settings.oryon) { settings.oryon = true; writeJson('settings.json', settings); }
    if (settings.name === 'TWIKS AI') { settings.name = DEFAULTS.name; writeJson('settings.json', settings); } // ancien nom de l'appli
    renameShortcuts();
    fs.mkdirSync(app.getPath('userData'), { recursive: true });
    const mic = (wc, perm) => (perm === 'media' || perm === 'midi' || (perm === 'display-capture' && Date.now() < hearing) || perm === 'clipboard-sanitized-write') && wc === win?.webContents; // le micro, et écrire dans le presse-papiers (pas le lire)
    session.defaultSession.setPermissionRequestHandler((wc, perm, cb, d) => cb(mic(wc, perm) && (perm === 'display-capture' || camera || !(d?.mediaTypes || []).includes('video')))); // la caméra : seulement pendant qu'on prend une photo dans Plan 3D
    session.defaultSession.setPermissionCheckHandler(mic);
    session.defaultSession.setDisplayMediaRequestHandler((req, cb) => { const ok = Date.now() < hearing && req.frame === win?.webContents.mainFrame; hearing = 0; if (!ok) return cb({}); require('electron').desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 0, height: 0 } }).then((l) => cb(l[0] ? { video: l[0], audio: 'loopback' } : {})).catch((e) => { console.error('son du PC', e.message); cb({}); }); }, { useSystemPicker: false }); // l'image n'est jamais lue, la fenêtre la coupe tout de suite
    // Sur Mac, copier et coller au clavier passent par le menu Édition.
    Menu.setApplicationMenu(MAC ? Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }, { role: 'windowMenu' }]) : null);
    rootReady = files.setRoot(settings.codeRoot);
    createWindow();
    mini.init({ main: () => win, conf: () => settings, raise: () => { if (win.isMinimized()) win.restore(); win.show(); win.focus(); } });
    aide.init({ conf: () => settings, game: eco.isGame, online: models.online, label: (m) => strong.VIA[strong.via(m.replace(/^openrouter\//, ''))]?.name || 'un service en ligne', lang: (l) => { if (l !== settings.aideLang) { settings.aideLang = l; writeJson('settings.json', settings); } },
      warm: async () => { const m = settings.model === 'auto' ? await localBase() : settings.model; if (m && !models.online(m) && status.state === 'ready') models.warm(m); }, route: () => (settings.model === 'auto' ? route({ words: '', secret: true }) : [settings.model]), // un texte sélectionné peut être privé : sur la machine d'abord
      say: aside });
    const taken = applyShortcut(); for (const k of ['mini', 'aide']) if (!taken[k]) console.error('raccourci déjà pris :', settings[k]); if (settings.aide && WIN) setTimeout(aide.start, 12000); // prêt avant le premier appui
    tidyPersona();
    start(); setTimeout(installer.resume, 1500);
    require('./annonces.js').init({ read: readJson, write: writeJson, notify: () => { if (win && !win.isDestroyed()) win.webContents.send('annonces'); }, name: () => settings.name, say: aside, route: async (q) => (settings.model === 'auto' ? route({ words: q }) : [settings.model]) }); // le bot Discord qui annonce les mises à jour
    setTimeout(() => suivi.start(), 6000); // les positions suivies avant la fermeture
    setTimeout(installVoices, 3000); // laisse d'abord l'appli s'afficher
    update.start((s) => { if (win && !win.isDestroyed()) win.webContents.send('update', s); });
  });
  app.on('activate', () => { if (win && !win.isDestroyed()) win.show(); });
  app.on('before-quit', async (e) => {
    if (cleaned) return;
    e.preventDefault();
    if (quitting || !mayLeave()) return;
    require('./presence.js').stop(); // le bot passe hors ligne tout de suite
    const garde = setTimeout(() => app.exit(0), 7000); await cleanup(); clearTimeout(garde); renameMac(false);
    app.quit();
  });
}
