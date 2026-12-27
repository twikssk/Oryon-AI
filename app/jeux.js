// Les jeux et logiciels installés qui n'ont pas de raccourci dans le menu Démarrer : on lit les listes que gardent Epic, Steam, Riot, Ubisoft, GOG, Rockstar et Windows.
// Rien n'est modifié. Chaque jeu se lance par son lanceur officiel, avec un identifiant vérifié ici.
const fs = require('fs'), fsp = fs.promises, path = require('path');
const T = process.env.TWIKS_PC_TEST, DATA = T ? path.join(T, 'programdata') : process.env.ProgramData || 'C:\\ProgramData', X86 = process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)';
const json = async (p) => { try { return JSON.parse((await fsp.readFile(p, 'utf8')).replace(/^\uFEFF/, '')); } catch { return null; } }, there = (p) => !!p && fs.existsSync(p), WORD = /^[\w.-]{1,120}$/, clean = (t) => String(t || '').replace(/[®™©]/g, '').replace(/\s+/g, ' ').trim().slice(0, 90);
async function epic() {
  const dir = path.join(DATA, 'Epic', 'EpicGamesLauncher', 'Data', 'Manifests'), l = []; for (const f of await fsp.readdir(dir).catch(() => [])) {
    if (!/\.item$/i.test(f)) continue; const m = await json(path.join(dir, f)); if (!m || m.bIsIncompleteInstall || !m.LaunchExecutable || (m.MainGameAppName && m.MainGameAppName !== m.AppName) || !there(m.InstallLocation) || !WORD.test(m.AppName || '')) continue;
    const id = WORD.test(m.CatalogNamespace || '') && WORD.test(m.CatalogItemId || '') ? [m.CatalogNamespace, m.CatalogItemId, m.AppName].join('%3A') : m.AppName; l.push({ name: clean(m.DisplayName), id: 'epic:' + m.AppName, url: `com.epicgames.launcher://apps/${id}?action=launch&silent=true`, exe: path.win32.basename(m.LaunchExecutable) });
  } return l;
}
const vdf = (t, k) => [...t.matchAll(new RegExp(`"${k}"\\s+"((?:[^"\\\\]|\\\\.)*)"`, 'gi'))].map((m) => m[1].replace(/\\\\/g, '\\'));
async function steam(root) {
  const roots = [root, T ? path.join(T, 'steam') : path.join(X86, 'Steam')].filter(there), libs = new Set(roots); for (const r of roots) for (const p of vdf(await fsp.readFile(path.join(r, 'steamapps', 'libraryfolders.vdf'), 'utf8').catch(() => ''), 'path')) libs.add(p); const l = new Map();
  for (const lib of libs) for (const f of await fsp.readdir(path.join(lib, 'steamapps')).catch(() => [])) { if (!/^appmanifest_\d+\.acf$/i.test(f)) continue; const t = await fsp.readFile(path.join(lib, 'steamapps', f), 'utf8').catch(() => ''), id = vdf(t, 'appid')[0], name = clean(vdf(t, 'name')[0]); if (!/^\d+$/.test(id || '') || !name || !(+vdf(t, 'StateFlags')[0] & 4) || /^(?:steamworks common|proton|steam linux runtime|steamvr$)|soundtrack|dedicated server/i.test(name)) continue; l.set(id, { name, id: 'steam:' + id, url: `steam://rungameid/${id}` }); }
  return [...l.values()];
}
const RIOT = { valorant: 'VALORANT', league_of_legends: 'League of Legends', bacon: 'Legends of Runeterra', lion: '2XKO' };
async function riot() {
  const base = path.join(DATA, 'Riot Games'), i = await json(path.join(base, 'RiotClientInstalls.json')), exe = [i?.rc_live, i?.rc_default].find(there); if (!exe || !/RiotClientServices\.exe$/i.test(exe)) return [];
  const l = []; for (const d of await fsp.readdir(path.join(base, 'Metadata')).catch(() => [])) { const m = /^([a-z_0-9]+)\.live$/.exec(d); if (!m || !Object.hasOwn(RIOT, m[1])) continue; const y = await fsp.readFile(path.join(base, 'Metadata', d, d + '.product_settings.yaml'), 'utf8').catch(() => ''), at = /product_install_full_path:\s*"?([^"\r\n]+)"?/.exec(y)?.[1]; if (at && !there(at)) continue; l.push({ name: RIOT[m[1]], id: 'riot:' + m[1], run: [exe, [`--launch-product=${m[1]}`, '--launch-patchline=live']] }); } return l;
}
// Le registre, lu une fois par PowerShell : dossier de Steam, jeux Ubisoft, GOG et Rockstar, et programmes installés
const REG = `$o=@{};$o.steam=(Get-ItemProperty 'HKCU:\\Software\\Valve\\Steam' -ErrorAction SilentlyContinue).SteamPath;$w='HKLM:\\SOFTWARE\\WOW6432Node';
$o.ubi=@(Get-ChildItem ($w+'\\Ubisoft\\Launcher\\Installs') -ErrorAction SilentlyContinue|%{[pscustomobject]@{id=$_.PSChildName;dir=(Get-ItemProperty $_.PSPath).InstallDir}});
$o.gog=@(Get-ChildItem ($w+'\\GOG.com\\Games') -ErrorAction SilentlyContinue|%{$p=Get-ItemProperty $_.PSPath;[pscustomobject]@{name=$p.gameName;exe=$p.exe;dep=$p.dependsOn}});
$o.rock=@(Get-ChildItem ($w+'\\Rockstar Games'),'HKLM:\\SOFTWARE\\Rockstar Games' -ErrorAction SilentlyContinue|%{[pscustomobject]@{name=$_.PSChildName;dir=(Get-ItemProperty $_.PSPath).InstallFolder}});
$o.prog=@('HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*','HKLM:\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*','HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*'|%{Get-ItemProperty $_ -ErrorAction SilentlyContinue}|?{$_.DisplayName -and $_.DisplayIcon -and -not $_.SystemComponent -and -not $_.ParentKeyName}|%{[pscustomobject]@{name=$_.DisplayName;icon=$_.DisplayIcon}});
ConvertTo-Json $o -Depth 4 -Compress`;
const list = (v) => (Array.isArray(v) ? v : v ? [v] : []), NOTAPP = /(?:unins|uninst|setup|install|update|updater|maintenance|crash|report|redist|helper|service|repair|vcredist|dotnet|bootstrap)/i, NOTNAME = /\b(?:redistributable|runtime|driver|pilote|sdk|update|mise a jour|hotfix|framework|toolkit|component|plugin|webview2?|language pack|anti-?cheat)\b/i;
function registry(r) {
  const l = []; for (const u of list(r?.ubi)) if (/^\d+$/.test(u.id || '') && there(u.dir)) l.push({ name: clean(path.win32.basename(u.dir.replace(/[\\/]+$/, ''))), id: 'ubi:' + u.id, url: `uplay://launch/${u.id}/0` });
  for (const g of list(r?.gog)) if (g.name && !g.dep && /\.exe$/i.test(g.exe || '') && there(g.exe)) l.push({ name: clean(g.name), id: 'exe:' + g.exe, open: g.exe });
  for (const g of list(r?.rock)) for (const n of ['PlayGTAV.exe', 'PlayRDR2.exe', 'RDR2.exe', 'GTAVLauncher.exe']) { const p = g.dir && path.join(g.dir, n); if (there(p)) { l.push({ name: clean(g.name), id: 'exe:' + p, open: p }); break; } }
  const apps = []; for (const p of list(r?.prog)) { const e = String(p.icon || '').replace(/^"|"?(?:,-?\d+)?$/g, '').replace(/"$/, ''); if (!/^[a-z]:\\.+\.exe$/i.test(e) && !(T && /\.exe$/i.test(e))) continue; if (NOTAPP.test(path.win32.basename(e)) || /\\(?:Windows|Package Cache|Installer)\\/i.test(e) || NOTNAME.test(p.name) || !there(e)) continue; apps.push({ name: clean(p.name).replace(/\s*(?:\(?(?:x64|x86|64-bit|32-bit)\)?|version [\d.]+|v?\d+(?:\.\d+){1,})\s*(?:\([^)]*\))?$/i, ''), id: 'exe:' + e, open: e }); }
  return { games: l, apps };
}
let reg = null, regAt = 0; const ask = (ps) => { if (!reg || Date.now() - regAt > 6e5) { regAt = Date.now(); reg = (T ? json(path.join(T, 'registre.json')) : ps(REG, 40000).then((t) => JSON.parse(t || '{}'))).catch((e) => { console.error('registre', e.message); reg = null; return null; }); } return reg; };
// all : attend aussi le registre. Renvoie { games, apps }
async function find(ps, all) {
  const r = all ? await ask(ps) : null, got = await Promise.all([epic(), steam(r?.steam && path.normalize(r.steam)), riot()].map((p) => p.catch((e) => { console.error('jeux', e.message); return []; }))), more = registry(r); return { games: [...got.flat(), ...more.games].filter((g) => g.name).map((g) => ({ ...g, game: true })), apps: more.apps.filter((a) => a.name) };
}
module.exports = { find };
