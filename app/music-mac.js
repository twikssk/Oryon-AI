// Ce qui joue sur le Mac, toutes applis confondues : lu là où le centre de contrôle le lit, par l'outil de script de macOS.
// L'ancienne méthode (interroger Musique ou Spotify) ne donne plus les titres en streaming d'Apple Music depuis macOS 26 ; elle reste en secours.
const LOOK = `function run() {
  ObjC.import('Foundation');
  $.NSBundle.bundleWithPath('/System/Library/PrivateFrameworks/MediaRemote.framework/').load;
  const R = $.NSClassFromString('MRNowPlayingRequest'), o = {}, safe = (f) => { try { const v = f(); return v === undefined || v === null ? null : v; } catch (e) { return null; } };
  const info = safe(() => R.localNowPlayingItem.nowPlayingInfo); if (!info) return '{}';
  const raw = (k) => safe(() => info.valueForKey('kMRMediaRemoteNowPlayingInfo' + k)), get = (k) => safe(() => ObjC.unwrap(raw(k)));
  o.title = get('Title'); o.artist = get('Artist'); o.album = get('Album'); o.end = get('Duration'); o.pos = get('ElapsedTime'); o.rate = get('PlaybackRate');
  o.upd = safe(() => raw('Timestamp').timeIntervalSince1970 * 1000); o.live = safe(() => R.localNowPlayingItem.metadata.calculatedPlaybackPosition);
  o.id = safe(() => ObjC.unwrap(R.localNowPlayingPlayerPath.client.bundleIdentifier)); o.parent = safe(() => ObjC.unwrap(R.localNowPlayingPlayerPath.client.parentApplicationBundleIdentifier)); o.app = safe(() => ObjC.unwrap(R.localNowPlayingPlayerPath.client.displayName));
  o.now = Date.now(); return JSON.stringify(o);
}`;
const ORDERS = { play: 0, pause: 1, toggle: 2, next: 4, prev: 5 };
const press = (c) => `use framework "Foundation"
(current application's NSBundle's bundleWithPath:"/System/Library/PrivateFrameworks/MediaRemote.framework/")'s load()
set c to (current application's NSClassFromString("MRNowPlayingController"))'s localRouteController()
c's sendCommand:${ORDERS[c]} options:(current application's NSDictionary's dictionary()) completion:(missing value)
delay 0.2`;
const goto = (s) => `function run() { $.NSBundle.bundleWithPath('/System/Library/PrivateFrameworks/MediaRemote.framework/').load; ObjC.bindFunction('MRMediaRemoteSetElapsedTime', ['void', ['double']]); $.MRMediaRemoteSetElapsedTime(${(+s).toFixed(2)}); delay(0.2); return 'ok'; }`;
const BROWSER = /safari|webkit|chrome|chromium|edgemac|firefox|opera|brave|vivaldi|thebrowser/i;
function parse(text) { // → { title, artist, album, app, playing, raw } ou null si rien ne joue
  let o; try { o = JSON.parse(text); } catch { return null; } const s = (v) => (typeof v === 'string' ? v.trim().slice(0, 300) : ''), n = (v) => (Number.isFinite(+v) ? +v : 0); if (!s(o?.title)) return null;
  const id = s(o.id) + ' ' + s(o.parent), app = /com\.apple\.Music\b/i.test(id) ? 'Music' : /spotify/i.test(id) ? 'Spotify' : /deezer/i.test(id) ? 'Deezer' : BROWSER.test(id) ? 'Navigateur' : s(o.app) || 'Musique', playing = n(o.rate) > 0;
  const dated = n(o.upd) > 9e11 && o.pos != null, live = n(o.live) >= 0 ? n(o.live) : 0, now = n(o.now) || Date.now();
  return { title: s(o.title), artist: s(o.artist), album: s(o.album), app, playing, raw: { pos: dated ? n(o.pos) : live || n(o.pos), upd: dated ? n(o.upd) : now, end: n(o.end), now, playing } };
}
module.exports = { LOOK, press, goto, parse, ORDERS };
