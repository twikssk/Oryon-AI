// Où tourne le modèle : la carte graphique, ou le processeur quand un jeu a besoin d'elle (processus principal).
// Le modèle est exactement le même dans les deux cas, donc les réponses aussi ; seule la vitesse change.
const { spawn } = require('child_process'), os = require('os'), path = require('path');
const T = process.env.TWIKS_ECO_TEST, WIN = process.platform === 'win32', FRESH = 20000, KEEP = '5m';
// Un jeu : ce qui tourne depuis un dossier de jeux, ou un programme connu. Les logiciels rangés chez Steam n'en sont pas.
const DIR = /\\(?:steamapps\\common|Epic Games|Riot Games|XboxGames|GOG Galaxy\\Games|GOG Games|EA Games|Rockstar Games|Ubisoft Game Launcher\\games|Call of Duty|FiveM(?:\.app|\\))/i;
const NAME = /-Win(?:64|GDK)-Shipping(?:_\w+)?$|^(?:cod\d*|cod_\w+|gta5(?:_enhanced)?|gta_sa|rdr2|cs2|rocketleague|r5apex(?:_dx12)?|league of legends|overwatch|escapefromtarkov|eldenring|rustclient|robloxplayerbeta|minecraft\.windows|fivem_\w*gtaprocess|dota2|rainbowsix\w*|destiny2|bf\d+\w*|fc2\d|f1_2\d|forzahorizon\d|cyberpunk2077)$/i;
const NOT = /launcher|riotclient|crashhandler|crashreport|wallpaper(?:32|64)|soundpad|blender|losslessscaling|webhelper|easyanticheat|battleye|vgc$|vgtray|steamvr|vrserver|obs64|aseprite|unrealeditor|godot/i;
const isGame = (p) => !!p?.ProcessName && !NOT.test(p.ProcessName) && !/\\(?:wallpaper_engine|Launcher|Riot Client)\\/i.test(p.Path || '') && (NAME.test(p.ProcessName) || DIR.test(p.Path || ''));
const CMD = "@(Get-Process | Where-Object { $_.WorkingSet64 -gt 500MB } | Select-Object ProcessName,Path) | ConvertTo-Json -Compress";
const list = (t) => { try { const j = JSON.parse(t || '[]'); return Array.isArray(j) ? j : [j]; } catch { return []; } };
function processes() {
  if (T) return fetch(T).then((r) => r.json()).catch(() => []);
  return new Promise((ok) => { const c = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', CMD], { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] }); let t = ''; const end = setTimeout(() => c.kill(), 8000); c.stdout.on('data', (d) => { t += d; }); c.on('error', () => { clearTimeout(end); ok([]); }); c.on('close', () => { clearTimeout(end); ok(list(t)); }); });
}
let split = null, want = () => 'auto', change = () => {}, free = async () => {}, busy = () => false, cpu = false, game = '', at = 0, asking = null, timer = null;
const threads = () => Math.max(2, Math.floor(os.cpus().length / 4)); // la moitié des vrais cœurs : le jeu garde les autres
function set(next, name) {
  if (next === cpu && name === game) return; const moved = next !== cpu; cpu = next; game = name; change({ cpu, game }); if (moved && cpu && !busy()) free(); // le jeu récupère la mémoire de la carte tout de suite
}
// Regarde si un jeu tourne, seulement quand on se sert du modèle : rien ne surveille le PC le reste du temps
async function look(force, model) { await see(force); if (model && !cpu) await split?.prepare(model); }
function see(force) {
  const w = want(); if (w === 'processeur' || w === 'carte') { set(w === 'processeur', ''); return Promise.resolve(); } if (!WIN && !T) { set(false, ''); return Promise.resolve(); } if (!force && Date.now() - at < FRESH) return Promise.resolve();
  return (asking ||= processes().then((l) => { at = Date.now(); const g = l.find(isGame); if (g && !cpu && os.freemem() < 7.5e9 && !T) return set(false, ''); set(!!g, g ? g.ProcessName : ''); }).catch((e) => console.error('économie', e.message)).finally(() => { asking = null; }));
}
// Après une réponse, le modèle reste cinq minutes en mémoire : pendant ce temps, un jeu qui démarre le fait partir
function after() { clearInterval(timer); let n = 0; timer = setInterval(() => { if (++n > 10) return clearInterval(timer); if (!cpu) look(true); }, 30000); timer.unref?.(); }
module.exports = {
  init(o) { ({ want, change, free, busy, split = null } = o); }, look, after, isGame, KEEP, get cpu() { return cpu; }, get game() { return game; },
  opts: (model) => (cpu ? { num_gpu: 0, num_thread: threads() } : split?.opts(model) || {}),
};
