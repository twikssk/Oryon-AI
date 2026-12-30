// Musique (processus principal) : ce qui joue sur la machine, les commandes, et l'ouverture d'un titre dans l'appli choisie.
const { app, shell, safeStorage } = require('electron');
const fs = require('fs'), path = require('path'), http = require('http'), crypto = require('crypto');
const { spawn, execFile } = require('child_process');

const WIN = process.platform === 'win32', MAC = process.platform === 'darwin' || !app.isPackaged && !!process.env.TWIKS_OSA, T = process.env.TWIKS_MUSIC_TEST; // adresse d'un faux serveur, pour les essais
const mac = require('./music-mac.js');
const DEEZER = T || 'https://api.deezer.com', ITUNES = T || 'https://itunes.apple.com', ACCOUNTS = T || 'https://accounts.spotify.com', SPOTIFY = T || 'https://api.spotify.com/v1', PORT = 8897, BACK = `http://127.0.0.1:${PORT}/callback`;
const file = (n) => path.join(app.getPath('userData'), n), enc = encodeURIComponent, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const SERVICES = {
  spotify: { name: 'Spotify', id: /spotify/i, scheme: 'spotify://', app: 'spotify:', web: 'https://open.spotify.com', find: (q, own) => (own ? 'spotify:search:' : 'https://open.spotify.com/search/') + enc(q) },
  deezer: { name: 'Deezer', id: /deezer/i, scheme: 'deezer://', app: 'deezer://www.deezer.com/', web: 'https://www.deezer.com', find: (q) => 'https://www.deezer.com/search/' + enc(q) },
  apple: { name: 'Apple Music', id: /apple|itunes|^Music$/i, web: 'https://music.apple.com/fr', find: (q) => 'https://music.apple.com/fr/search?term=' + enc(q) },
  ytmusic: { name: 'YouTube Music', id: /youtube.?music/i, web: 'https://music.youtube.com', find: (q) => 'https://music.youtube.com/search?q=' + enc(q) },
  youtube: { name: 'YouTube', id: /youtube/i, web: 'https://www.youtube.com', find: (q) => 'https://www.youtube.com/results?search_query=' + enc(q) },
  amazon: { name: 'Amazon Music', id: /amazon/i, web: 'https://music.amazon.fr', find: (q) => 'https://music.amazon.fr/search/' + enc(q) },
  soundcloud: { name: 'SoundCloud', id: /soundcloud/i, web: 'https://soundcloud.com', find: (q) => 'https://soundcloud.com/search?q=' + enc(q) },
  tidal: { name: 'Tidal', id: /tidal/i, web: 'https://listen.tidal.com', find: (q) => 'https://listen.tidal.com/search?q=' + enc(q) },
  qobuz: { name: 'Qobuz', id: /qobuz/i, web: 'https://play.qobuz.com', find: (q) => 'https://www.qobuz.com/fr-fr/search?q=' + enc(q) },
};
// Appli Apple Music de Windows (Microsoft Store) : son dossier de données dit si elle est là, et elle ouvre ses liens avec l'un de ces préfixes
const APPLE_ID = 'AppleInc.AppleMusicWin_nzyj5cx40ttqa', appleApp = () => (T ? !!process.env.TWIKS_MUSIC_APPLE : WIN && !!process.env.LOCALAPPDATA && fs.existsSync(path.join(process.env.LOCALAPPDATA, 'Packages', APPLE_ID)));
const appleLink = () => ['musics://', 'music://', 'itmss://', 'itms://'].find((s) => { try { return T || app.getApplicationNameForProtocol(s); } catch { return false; } });
const appleOpen = () => (T ? open('appli') : new Promise((ok) => { const c = spawn('explorer.exe', [`shell:AppsFolder\\${APPLE_ID}!App`], { detached: true, stdio: 'ignore' }); c.on('error', ok); c.unref(); setTimeout(ok, 300); }));
const has = (s) => { try { return !!SERVICES[s].scheme && !!app.getApplicationNameForProtocol(SERVICES[s].scheme); } catch { return false; } };
const opened = []; const open = (url) => { opened.push(url); return T ? Promise.resolve() : shell.openExternal(url); };
const read = () => { try { return JSON.parse(fs.readFileSync(file('musique.json'), 'utf8')); } catch { return {}; } }, write = (c) => fs.writeFileSync(file('musique.json'), JSON.stringify(c));

let notify = () => {}, now = null, helper = null, failed = '', closing = false, waiting = [], poll = null;
const label = (id) => Object.values(SERVICES).find((s) => s.id.test(id))?.name || (/chrome|edge|firefox|opera|brave|308046B0AF4A39CB/i.test(id) ? 'Navigateur' : id.replace(/\.exe$/i, '').split(/[!_.\\]/)[0]);
function seen(n) { if (now && Date.now() - jumped < 4000 && (!n || !n.title)) return; // juste après un saut, l'appli se tait un instant
  if (n && /apple|itunes/i.test(n.app) && !n.album && / \u2014 /.test(n.artist)) { const [a, ...b] = n.artist.split(' \u2014 '); n = { ...n, artist: a, album: b.join(' \u2014 ') }; } // Apple Music met l'album dans l'artiste
  if (n && (n.title !== now?.title || n.artist !== now?.artist)) clock = null; // la durée du titre précédent ne vaut plus rien
  now = n && { ...n, name: label(n.app), art: forced.get(coverKey(n)) || n.art || (now && now.title === n.title && now.artist === n.artist ? now.art : '') }; notify(now); if (now && !now.art) cover(now); else if (now?.title && !forced.has(coverKey(now)) && rejected()[coverKey(now)]) { const n = now, k = coverKey(n); fetchCover(n).then((art) => { if (!art) return; forced.set(k, art); if (now && coverKey(now) === k) { now = { ...now, art }; notify(now); } }).catch((e) => console.error('pochette', e.message)); } } // une pochette refusée un autre jour le reste
let clock = null, tempo = require('./tempo')(); function timed(t) { clock = { ...t, at: Date.now() }; notify({ time: t }); }
function measured(r) { const t = tempo.push(r); if (t) timed({ pos: t.pos + (t.playing ? Math.max(0, Date.now() - t.now) / 1000 : 0), end: t.end, playing: t.playing }); }
// Paroles : LRCLIB, une base ouverte tenue par ses utilisateurs. Demandées seulement quand on les affiche, et jamais enregistrées sur le disque.
const LYRICS = T || 'https://lrclib.net', words = new Map();
function lines(lrc) { const out = [], move = -(+(/^\s*\[offset:\s*([+-]?\d+)\s*\]/im.exec(String(lrc)) || [])[1] || 0) / 1000; // certains fichiers donnent leur propre décalage
  for (const l of String(lrc).split('\n')) { const at = [...l.matchAll(/\[(\d+):(\d+(?:[.:]\d+)?)\]/g)], text = l.replace(/\[[^\]]*\]/g, '').trim().slice(0, 300); for (const m of at) out.push({ t: Math.max(0, +m[1] * 60 + +m[2].replace(':', '.') + move), text }); } return out.sort((a, b) => a.t - b.t); }
async function lyrics() {
  const n = now; if (!known(n)) return { none: true }; for (let i = 0; i < 12 && !(clock?.end > 0); i++) { await sleep(250); if (now?.title !== n.title || now?.artist !== n.artist) return { none: true }; } // sans la durée, on pourrait prendre les paroles d'une autre version
  const long = clock?.end || 0, k = flat(n.title + ' ' + n.artist) + Math.round(long / 3); if (words.has(k)) return words.get(k);
  const get = async (u) => { const r = await fetch(LYRICS + u, { headers: { 'User-Agent': 'Oryon AI (application personnelle)' }, signal: AbortSignal.timeout(12000) }); if (r.status === 404) return null; if (!r.ok) throw new Error('Les paroles ne répondent pas. Réessaie dans un instant.'); return r.json(); };
  const short = n.title.replace(/\s*[([](?:feat|ft|with|avec|remaster|live|version|deluxe|explicit)[^)\]]*[)\]]/gi, '').replace(/\s+-\s+.*(?:remaster|version|edit|mix).*$/i, '').trim() || n.title, first = n.artist.split(/\s*(?:,|&| feat\.? | x )\s*/i)[0];
  const fits = (r) => r && (!long || !r.duration || Math.abs(r.duration - long) <= 4), who = (r) => { const a = flat(r.artistName || ''), b = flat(first); return a && b && (a.includes(b) || b.includes(a)); };
  let r = long ? await get('/api/get?' + new URLSearchParams({ track_name: n.title, artist_name: n.artist, ...(n.album ? { album_name: n.album } : {}), duration: String(Math.round(long)) })) : null;
  if (!r?.syncedLyrics && !r?.instrumental) { const l = (await get('/api/search?' + new URLSearchParams({ track_name: short, artist_name: first })) || []).filter((x) => fits(x) && who(x)); const album = flat(n.album || ''), gap = (x) => (long && x.duration ? Math.abs(x.duration - long) : 2) - (album && flat(x.albumName || '') === album ? 0.5 : 0); l.sort((a, b) => gap(a) - gap(b)); r = l.find((x) => x.syncedLyrics) || r || l.find((x) => x.plainLyrics || x.instrumental) || null; }
  const o = !r ? { none: true } : r.syncedLyrics ? { synced: true, lines: lines(r.syncedLyrics) } : r.instrumental ? { instrumental: true } : r.plainLyrics ? { lines: String(r.plainLyrics).split('\n').map((text) => ({ text: text.trim().slice(0, 300) })) } : { none: true };
  words.set(k, o); if (words.size > 30) words.delete(words.keys().next().value); return o;
}
// Pas de pochette fournie par l'appli : on la cherche dans le catalogue public d'Apple, puis de Deezer. Seulement pour les applis de musique, pas pour les vidéos du navigateur.
const covers = new Map(), known = (n) => !!n?.title && !!n.artist && Object.values(SERVICES).some((s) => s.name === n.name);
const plain = (t) => flat(String(t || '').replace(/\s*[([](?:feat|ft|with|avec|remaster|explicit|deluxe|bonus|from|extrait|prod)[^)\]]*[)\]]/gi, '').replace(/\s+-\s+(?:.*\b(?:remaster(?:ed)?|version|edit|single)\b.*)$/i, '').replace(/\s+(?:feat|ft)\.?\s.*$/i, ''));
const lists = new Map(), coverKey = (n) => plain(n.title) + '|' + flat((n.artist || '').split(/\s*(?:,|&|;| feat\.? | x )\s*/i)[0]), rejected = () => { const p = read().pochettes; return p && typeof p === 'object' ? p : {}; };
// Les pochettes possibles, de la plus sûre à la moins sûre. Le titre ET l'artiste doivent correspondre : plutôt rien que la pochette d'une autre chanson.
async function candidates(n) {
  const k = coverKey(n) + '|' + flat(n.album || ''); if (lists.has(k)) return lists.get(k); const first = n.artist.split(/\s*(?:,|&|;| feat\.? | x )\s*/i)[0], q = enc(`${n.title.replace(/\s*[([].*?[)\]]/g, '')} ${first}`), get = async (u) => (await fetch(u, { signal: AbortSignal.timeout(8000) })).json(), out = [], want = plain(n.title), album = plain(n.album), who = flat(first); let failed = false;
  const add = (title, artist, alb, small, big, i) => { const t = plain(title), a = flat(artist || ''), l = plain(alb); if (!small || !t || !a || !(` ${a} `.includes(` ${who} `) || ` ${who} `.includes(` ${a} `))) return; const same = t === want, near = !same && want.length > 3 && (` ${t} `.startsWith(` ${want} `) || ` ${want} `.startsWith(` ${t} `)) && t.length > 3; if (!same && !near) return;
    let s = (same ? 100 : 40) - i * 0.5; if (album && l === album) s += 60; else if (album && l && (l.includes(album) || album.includes(l))) s += 30; if (a === who) s += 10; if (/\b(?:karaoke|tribute|instrumental|cover|made famous)\b/.test(`${flat(title)} ${a} ${l}`)) s -= 80; if (/\b(?:hits|best of|compilation|playlist|annees|years|now that|party)\b/.test(l)) s -= 25; if (/\b(?:live|remix)\b/.test(`${flat(title)} ${l}`) && !/\b(?:live|remix)\b/.test(flat(n.title + ' ' + (n.album || '')))) s -= 20; out.push({ s, small, big, l }); };
  const disc = (alb, artist, small, big, i) => { const l = plain(alb), a = flat(artist || ''); if (small && album && (l === album || l.startsWith(album + ' ') || album.startsWith(l + ' ') && l.length > 3) && (` ${a} `.includes(` ${who} `) || ` ${who} `.includes(` ${a} `)) && a) out.push({ s: (l === album ? 150 : 95) - i * 0.5, small, big, l }); }, qa = enc(`${n.album || ''} ${first}`), byAlbum = album ? [async () => ((await get(`${ITUNES}/search?media=music&entity=album&country=FR&limit=8&term=${qa}`)).results || []).forEach((r, i) => disc(r.collectionName, r.artistName, r.artworkUrl100?.replace('100x100', '300x300'), r.artworkUrl100?.replace('100x100', '1000x1000'), i)), async () => ((await get(`${DEEZER}/search/album?limit=8&q=${qa}`)).data || []).forEach((r, i) => disc(r.title, r.artist?.name, r.cover_medium, r.cover_xl, i + 0.3))] : []; // le bon album suffit : sa pochette est celle du titre
  await Promise.all([...byAlbum, async () => ((await get(`${ITUNES}/search?media=music&entity=song&country=FR&limit=25&term=${q}`)).results || []).forEach((r, i) => add(r.trackName, r.artistName, r.collectionName, r.artworkUrl100?.replace('100x100', '300x300'), r.artworkUrl100?.replace('100x100', '1000x1000'), i)), async () => ((await get(`${DEEZER}/search?limit=25&q=${q}`)).data || []).forEach((r, i) => add(r.title, r.artist?.name, r.album?.title, r.album?.cover_medium, r.album?.cover_xl, i + 0.3))].map((f) => f().catch(() => { failed = true; })));
  const seenUrl = new Set(), l = out.filter((c) => c.s > 0).sort((a, b) => b.s - a.s).filter((c) => !seenUrl.has(c.small) && seenUrl.add(c.small)); if (l.length || !failed) { lists.set(k, l); if (lists.size > 60) lists.delete(lists.keys().next().value); } return l;
}
async function picture(u) { if (!u || !(T || /^https:\/\/[\w.-]+\.(?:mzstatic\.com|dzcdn\.net)\//.test(u))) return ''; if (covers.has(u)) return covers.get(u); const r = await fetch(u, { signal: AbortSignal.timeout(8000) }); if (!r.ok || !/^image\//.test(r.headers.get('content-type') || '')) return ''; const b = Buffer.from(await r.arrayBuffer()); if (b.length > 3e6) return ''; const a = b.toString('base64'); covers.set(u, a); if (covers.size > 40) covers.delete(covers.keys().next().value); return a; }
async function fetchCover(n, big) { // renvoie l'image en base64, ou '' ; big : pour l'affichage en grand
  const no = rejected()[coverKey(n)] || []; for (const c of (await candidates(song(n))).filter((x) => !no.includes(x.small)).slice(0, 4)) { try { const a = await picture(big ? c.big : c.small) || (big && await picture(c.small)); if (a) return a; } catch { /* la suivante */ } } return '';
}
const forced = new Map(); // titre → la pochette choisie à la place de celle de l'appli
const song = (n) => { const m = !SERVICES[Object.keys(SERVICES).find((s) => SERVICES[s].name === n.name)] || /youtube/i.test(n.name || '') || !n.artist ? /^(.{2,60}?)\s+[-–—]\s+(.{1,90})$/.exec(n.title || '') : null; return m ? { ...n, artist: m[1].trim(), title: m[2].replace(/\s*[([](?:official|clip|audio|lyrics?|video|visualizer|hd|4k)[^)\]]*[)\]]/gi, '').trim(), album: '' } : n; }; // une vidéo : « Artiste - Titre »
async function wrongCover() { // « c'est pas la bonne pochette » : on retient celle qui est refusée, et on prend la suivante
  const n = now; if (!n?.title) return { error: 'Je ne détecte pas de musique en ce moment.' }; const as = song(n); if (!as.artist) return { error: 'Ton appli ne me dit pas qui chante, donc je ne peux pas trouver la pochette.' }; const k = coverKey(n), all = rejected(), no = [...(all[k] || [])], l = await candidates(as), left = l.filter((c) => !no.includes(c.small)), old = n.art; let art = '';
  for (const c of left) { const a = await picture(c.small).catch(() => ''); if (a && a !== old) { art = a; break; } no.push(c.small); } // celle qu'on voit, ou une image qui ne vient pas
  const list = Object.entries({ ...all, [k]: no }).slice(-200); write({ ...read(), pochettes: Object.fromEntries(list) }); if (now?.title !== n.title || now?.artist !== n.artist) return { gone: true };
  if (!art) { delete all[k]; write({ ...read(), pochettes: all }); return { none: true, had: !!old }; } forced.set(k, art); now = { ...now, art }; notify(now); return { ok: true, left: left.length - 1 };
}
async function cover(n) {
  if (!known(n)) return; await sleep(T || MAC ? 300 : 2500); const missing = () => now && !now.art && now.title === n.title && now.artist === n.artist;
  if (!missing()) return; const art = await fetchCover(n); if (art && missing()) { now = { ...now, art }; notify(now); }
}

// ---------- lecteur de la machine ----------
function start() {
  if (MAC && !T) return macStart();
  if (helper || closing || !WIN && !T) return; if (failed && Date.now() - failed < 60000) return;
  const exe = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  const c = helper = T ? spawn(process.env.TWIKS_MUSIC_HELPER, [], { stdio: 'pipe' }) : spawn(exe, ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', path.join(__dirname, 'music.ps1')], { windowsHide: true, stdio: 'pipe' });
  let buf = ''; c.stdout.setEncoding('utf8'); c.stdout.on('data', (d) => { buf += d; const l = buf.split('\n'); buf = l.pop(); for (const x of l) { let m; try { m = JSON.parse(x); } catch { continue; } if ('now' in m) seen(m.now); if (m.time) timed(m.time); if (m.raw && !String(m.raw.song).startsWith('|')) measured(m.raw); if ('done' in m) { if (m.at) soughtAt = m.at; waiting.shift()?.(m.done); } if (m.error) console.error('musique :', m.error); } });
  c.stdin.on('error', () => {}); c.on('error', (e) => console.error('musique :', e.message)); c.on('close', () => { if (helper === c) { helper = null; failed = Date.now(); waiting.splice(0).forEach((f) => f(false)); if (now) seen(null); } });
}
const OSA = !app.isPackaged && process.env.TWIKS_OSA || '/usr/bin/osascript'; let refused = ''; // dernière erreur de macOS, montrée dans Réglages, Connexions, Musique
const osa = (s, ...o) => new Promise((ok) => execFile(OSA, [...o, '-e', s], { timeout: 6000, maxBuffer: 1e6 }, (e, out, err) => { if (e) { refused = (String(err || e.message).trim().split('\n').pop() || '').slice(0, 200); console.error('musique :', refused); } ok(e ? null : out.trim()); }));
const MACAPPS = ['Spotify', 'Music'];
async function macOld() { // secours : Spotify et Musique, interrogés directement (macOS demande l'autorisation)
  let best = null;
  for (const a of MACAPPS) { const r = await osa(`if application "${a}" is running then\ntell application "${a}" to if player state is not stopped then return (player state as text) & linefeed & (name of current track) & linefeed & (artist of current track) & linefeed & (album of current track) & linefeed & (player position as text) & linefeed & (duration of current track as text)\nend if`); if (!r) continue; const [st, title, artist, album, p, d] = r.split('\n'), num = (x) => +String(x || 0).replace(',', '.') || 0, t = Date.now(), playing = st === 'playing'; if (!title) continue; if (!best || playing) best = { title, artist, album, app: a, playing, raw: { pos: num(p), end: num(d) / (a === 'Spotify' ? 1000 : 1), upd: t, now: t, playing } }; if (playing) break; }
  return best;
}
let looking = null, oldOff = 0;
const macLook = () => (looking ||= (async () => {
  const out = await osa(mac.LOOK, '-l', 'JavaScript'); let best = mac.parse(out);
  if (best) refused = ''; else if (Date.now() > oldOff) { best = await macOld(); if (!best && /-1743/.test(refused)) oldOff = Date.now() + 60000; } if (closing) return;
  const key = (n) => n && [n.title, n.artist, n.playing, n.app].join('|'); if (key(best) !== key(now)) { const { raw, ...n } = best || {}; seen(best ? n : null); }
  if (best) measured({ ...best.raw, song: best.title + '|' + best.artist + '|' + best.app, app: best.app });
})().catch((e) => console.error('musique :', e.message)).finally(() => { looking = null; }));
function macStart() { if (poll || closing) return; const turn = async () => { await macLook(); if (!closing) poll = setTimeout(turn, now?.playing ? 1500 : 3000); }; poll = setTimeout(turn, 0); }
async function macCommand(c) {
  await looking; if (!now) await macLook(); if (!now || !(c in mac.ORDERS)) return false;
  const was = { title: now.title, playing: now.playing, app: now.app }, goal = c === 'toggle' ? (was.playing ? 'pause' : 'play') : c;
  const done = () => (goal === 'play' ? now?.playing : goal === 'pause' ? !now?.playing : now?.title !== was.title || goal === 'prev' && !(tempo.at(Date.now()) > 5)); if (/^pl|^pa/.test(goal) && done()) return true;
  await osa(mac.press(goal)); for (let i = 0; i < 4; i++) { await sleep(350); await looking; await macLook(); if (done()) return true; }
  if (!MACAPPS.includes(was.app)) return false; const ok = (await osa(`tell application "${was.app}" to ${{ play: 'play', pause: 'pause', next: 'next track', prev: 'previous track' }[goal]}`)) !== null; await sleep(300); await macLook(); return ok;
}
// Aller à un endroit du titre
let soughtAt = 0, jumped = 0;
let lastSeek = { to: -1, at: 0 };
async function seek(sec) {
  const n = now, raw = Math.max(0, Math.min(clock?.end > 1 ? clock.end - 0.5 : 36000, +sec)), to = WIN && /apple/i.test(n?.app || '') ? Math.floor(raw) : raw; // Apple Music ne prend que des secondes entières : juste avant, pour ne pas couper le premier mot
  if (n && Math.abs(to - lastSeek.to) < 0.5 && Date.now() - lastSeek.at < 900) return true; lastSeek = { to, at: Date.now() }; soughtAt = 0; jumped = Date.now(); // un double clic ne rejoue pas le passage
  if (!n || !Number.isFinite(to)) return false; let ok;
  if (MAC && !T) {
    if (MACAPPS.includes(n.app)) ok = (await osa(`tell application "${n.app}" to set player position to ${to.toFixed(2)}`)) !== null; if (!ok) ok = (await osa(mac.goto(to), '-l', 'JavaScript')) === 'ok'; // les autres applis : par le centre de contrôle
  } else ok = await command(`seek ${to.toFixed(3)} ${(clock?.end || 0).toFixed(3)}`);
  if (!ok || now?.title !== n.title) { lastSeek.at = 0; return false; } const at = soughtAt > Date.now() - 6000 ? soughtAt : Date.now(), t = tempo.jump(to, Date.now(), at); if (t) timed({ pos: t.pos, end: t.end, playing: t.playing }); return true;
}
async function command(c, wait = 6000) {
  if (MAC && !T) {
    macStart();
    const v = /^volume (-?\d+)$/.exec(c); if (v) return (await osa(`set volume output volume ((output volume of (get volume settings)) + ${v[1] * 2})`)) !== null;
    if (c === 'mute') return (await osa('set volume output muted (not (output muted of (get volume settings)))')) !== null;
    return macCommand(c);
  }
  start(); if (!helper) return false; return new Promise((ok) => { let done = false; const f = (v) => { if (!done) { done = true; ok(v); } }; waiting.push(f); setTimeout(() => f(false), wait); helper.stdin.write(c + '\n'); });
}

// ---------- Spotify : connexion officielle, avec l'identifiant de l'utilisateur ----------
const keyFile = file('cle-spotify.bin'); let token = null, login = null;
const keep = (o) => fs.writeFileSync(keyFile, safeStorage.encryptString(JSON.stringify(o)), { mode: 0o600 }), kept = () => { try { return JSON.parse(safeStorage.decryptString(fs.readFileSync(keyFile))); } catch { return null; } };
async function trade(body) { const r = await fetch(ACCOUNTS + '/api/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(body), signal: AbortSignal.timeout(15000) }); if (!r.ok) throw Object.assign(new Error('Spotify a refusé la connexion.'), { status: r.status }); return r.json(); }
function connect(id) {
  id = String(id || '').trim(); if (!/^[0-9a-f]{32}$/i.test(id)) return { error: 'Le Client ID fait 32 caractères. Ne colle pas le « Client secret ».' };
  if (!safeStorage.isEncryptionAvailable()) return { error: 'Impossible de protéger la connexion sur cette machine.' }; login?.cancel();
  const verifier = crypto.randomBytes(48).toString('base64url'), state = crypto.randomBytes(16).toString('hex');
  return new Promise((ok) => {
    const end = (r) => { clearTimeout(limit); srv.close(); srv.closeAllConnections?.(); if (login === me) login = null; ok(r); };
    const page = (res, t) => { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', Connection: 'close' }); res.end(`<!doctype html><meta charset="utf-8"><title>Oryon AI</title><body style="background:#050608;color:#fff;font:18px sans-serif;display:grid;place-content:center;height:90vh">${t}</body>`); };
    const srv = http.createServer(async (q, res) => {
      const u = new URL(q.url, BACK); if (u.pathname !== '/callback') { res.writeHead(404); return res.end(); }
      if (u.searchParams.get('state') !== state) { res.writeHead(400); return res.end(); }
      const code = u.searchParams.get('code'); if (!code) { page(res, 'Connexion annulée. Tu peux fermer cette page.'); return end({ error: 'Connexion annulée.' }); }
      try { const t = await trade({ grant_type: 'authorization_code', code, redirect_uri: BACK, client_id: id, code_verifier: verifier }); keep({ id, refresh: t.refresh_token }); token = { value: t.access_token, until: Date.now() + (t.expires_in - 60) * 1000 }; page(res, 'C’est connecté. Tu peux revenir sur Oryon.'); end({ ok: true }); }
      catch (e) { page(res, 'La connexion a échoué. Reviens sur Oryon pour réessayer.'); end({ error: e.message }); }
    });
    const limit = setTimeout(() => end({ error: 'Pas de réponse de Spotify. Réessaie.' }), 180000), me = login = { cancel: () => end({ error: 'Connexion annulée.' }) };
    srv.on('error', () => end({ error: `Le port ${PORT} est déjà pris par un autre programme.` }));
    srv.listen(PORT, '127.0.0.1', () => open(`${ACCOUNTS}/authorize?` + new URLSearchParams({ client_id: id, response_type: 'code', redirect_uri: BACK, state, code_challenge_method: 'S256', code_challenge: crypto.createHash('sha256').update(verifier).digest('base64url'), scope: 'user-read-playback-state user-modify-playback-state' })));
  });
}
async function spotify(method, url, body) {
  if (!token || Date.now() > token.until) { const k = kept(); if (!k) throw new Error('Spotify n’est pas connecté.'); let t; try { t = await trade({ grant_type: 'refresh_token', refresh_token: k.refresh, client_id: k.id }); } catch (e) { if (e.status === 400) { fs.rmSync(keyFile, { force: true }); throw new Error('La connexion à Spotify a expiré. Reconnecte-le dans Réglages, Connexions, Musique.'); } throw e; } token = { value: t.access_token, until: Date.now() + (t.expires_in - 60) * 1000 }; if (t.refresh_token) keep({ id: k.id, refresh: t.refresh_token }); }
  const r = await fetch(SPOTIFY + url, { method, headers: { Authorization: `Bearer ${token.value}`, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body && JSON.stringify(body), signal: AbortSignal.timeout(12000) });
  if (r.status === 401) token = null; if (r.status === 403) throw new Error('Spotify refuse : il faut un compte Premium.'); if (!r.ok) throw new Error(`Spotify a répondu ${r.status}.`); const t = await r.text(); try { return JSON.parse(t); } catch { return {}; }
}
const flat = (t) => String(t).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
async function playSpotify(q) {
  const f = await spotify('GET', `/search?type=track,artist&limit=5&q=${enc(q)}`), artist = f.artists?.items?.find((a) => a && flat(a.name) === flat(q)), track = f.tracks?.items?.find(Boolean); if (!artist && !track) return { error: `Je n’ai pas trouvé « ${q} » sur Spotify.` };
  const list = async () => (await spotify('GET', '/me/player/devices')).devices?.filter((d) => !d.is_restricted) || []; let d = await list();
  if (!d.length) { await open(has('spotify') ? 'spotify:' : 'https://open.spotify.com'); for (let i = 0; i < 12 && !d.length; i++) { await sleep(T ? 50 : 1000); d = await list(); } } if (!d.length) return { error: 'Ouvre Spotify, puis redemande-moi.' };
  const dev = d.find((x) => x.is_active) || d.find((x) => x.type === 'Computer') || d[0];
  await spotify('PUT', `/me/player/play?device_id=${enc(dev.id)}`, artist ? { context_uri: artist.uri } : { context_uri: track.album.uri, offset: { uri: track.uri } });
  return artist ? { playing: artist.name } : { playing: track.name, by: track.artists?.[0]?.name };
}
async function playDeezer(q) {
  const r = await (await fetch(`${DEEZER}/search?limit=5&q=${enc(q)}`, { signal: AbortSignal.timeout(10000) })).json(), t = r.data?.[0]; if (!t) return { error: `Je n’ai pas trouvé « ${q} » sur Deezer.` };
  const own = has('deezer'); await open(own ? `deezer://www.deezer.com/track/${+t.id}?autoplay=true` : `https://www.deezer.com/track/${+t.id}?autoplay=true`);
  setTimeout(() => { if (now && !now.playing && /deezer/i.test(now.app) && flat(now.title) === flat(t.title)) command('play'); }, 7000); // l'appli ouvre parfois le titre sans le lancer
  return { playing: t.title, by: t.artist?.name, opened: 'Deezer' };
}
async function playApple(q) {
  const r = await (await fetch(`${ITUNES}/search?media=music&entity=song&country=FR&limit=3&term=${enc(q)}`, { signal: AbortSignal.timeout(10000) })).json().catch(() => ({})), t = r.results?.[0];
  if (!t) return { error: `Je n’ai pas trouvé « ${q} » sur Apple Music.` };
  const link = String(t.trackViewUrl || ''), good = /^https:\/\/(?:music|itunes)\.apple\.com\//.test(link), b64 = (s) => Buffer.from(String(s)).toString('base64');
  if (appleApp()) { // l'appli de Windows : on ouvre le titre, on le lance, et on vérifie que c'est bien lui qui joue
    const s = appleLink(); if (s && good) await open(link.replace('https://', s)); else await appleOpen();
    if (await command(`apple ${b64(t.trackName)} ${b64(t.artistName)} ${b64(file('applemusic.log'))}`, 30000)) return { playing: t.trackName, by: t.artistName };
    return { found: t.trackName, by: t.artistName, search: 'Apple Music', missed: true };
  }
  if (MAC && !T) { // sur Mac, un titre de la bibliothèque se lance directement ; pour les autres, la page s'ouvre
    const safe = (x) => String(x).replace(/["\\]/g, ''), ok = await osa(`tell application "Music"\nset l to (every track of library playlist 1 whose name is "${safe(t.trackName)}" and artist contains "${safe(t.artistName)}")\nif (count of l) > 0 then\nplay item 1 of l\nreturn "ok"\nend if\nend tell`);
    if (ok === 'ok') return { playing: t.trackName, by: t.artistName }; if (good) await open(link.replace('https://', 'music://')); return { found: t.trackName, by: t.artistName, search: 'Musique' };
  }
  if (!good || !/^https:\/\/(?:music|itunes)\.apple\.com\//.test(t.trackViewUrl)) { await open(SERVICES.apple.find(q)); return { search: 'Apple Music' }; } await open(t.trackViewUrl); return { found: t.trackName, by: t.artistName, search: 'Apple Music' };
}
const choice = () => { const c = read().service; if (SERVICES[c]) return c; const k = now && Object.keys(SERVICES).find((s) => SERVICES[s].id.test(now.app)); return k || (kept() ? 'spotify' : appleApp() ? 'apple' : has('spotify') ? 'spotify' : has('deezer') ? 'deezer' : 'ytmusic'); };
async function play({ query, service }) {
  const s = SERVICES[service] ? service : choice(), S = SERVICES[s], own = has(s); query = String(query || '').trim().slice(0, 200);
  if (!query && s === 'apple' && (appleApp() || MAC && !T)) { MAC ? await open('music://') : await appleOpen(); return { launched: S.name }; }
  if (!query) { await open(own ? S.app : S.web); return { launched: S.name }; }
  if (s === 'spotify' && kept()) return playSpotify(query); if (s === 'deezer') return playDeezer(query); if (s === 'apple') return playApple(query);
  await open(S.find(query, own)); return { search: S.name };
}
const state = () => ({ now, time: clock && { ...clock, pos: clock.pos + (clock.playing ? (Date.now() - clock.at) / 1000 : 0) }, service: read().service || '', auto: choice(), services: Object.entries(SERVICES).map(([id, s]) => ({ id, name: s.name })), spotify: !!kept(), back: BACK, mac: MAC, refused: MAC && !now ? refused : '', report: fs.existsSync(file('applemusic.log')) });
async function handle(action, v) {
  try {
    if (action === 'state') { start(); return state(); } if (action === 'command') return /^(?:play|pause|toggle|next|prev|mute|volume -?\d{1,2})$/.test(v) && command(v);
    if (action === 'seek') return await seek(v);
    if (action === 'lyrics') return await lyrics();
    if (action === 'wrong') return await wrongCover();
    if (action === 'cover') return known(now) || (now && forced.has(coverKey(now))) ? await fetchCover(now, true) : '';
    if (action === 'play') return await play(v || {}); if (action === 'service') { write({ ...read(), service: SERVICES[v] ? v : '' }); return state(); }
    if (action === 'connect') { const r = await connect(v); return { ...state(), ...r }; } if (action === 'disconnect') { login?.cancel(); fs.rmSync(keyFile, { force: true }); token = null; return state(); }
    if (action === 'opened' && T) return opened;
  } catch (e) { return { error: e.name === 'TimeoutError' || e.message === 'fetch failed' ? 'Le service de musique ne répond pas. Vérifie ta connexion.' : e.message }; }
  throw new Error('action inconnue');
}
module.exports = { handle, init: (n) => { notify = n; }, stop: () => { closing = true; clearTimeout(poll); login?.cancel(); helper?.stdin.end(); helper?.kill(); } };
