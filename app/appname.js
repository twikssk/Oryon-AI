// Retrouve une appli par son nom, même approximatif. Le même fichier sert à l'écran et au processus principal.
const appName = (() => {
  const flat = (t) => String(t ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const NICK = { chrome: 'google chrome', 'vs code': 'visual studio code', vscode: 'visual studio code', edge: 'microsoft edge', explorateur: 'explorateur de fichiers', 'bloc note': 'bloc notes', reglages: 'parametres' };
  // Les petits noms des jeux, et comment le micro les écrit
  const GAMES = { 'grand theft auto v': 'gta gta5|gta v|gta cinq|gta online|gta', 'rocket league': 'rocket ligue|rocket leag|roquette league|roquette ligue|roket league|rocketleague|rocket lig|rocket leagues|rl|rocket', fortnite: 'fort night|fort nite|fortnight|fortenite|fort naite|fortnaite|forte nite|forte night|fortnit|fornite|fort knight', valorant: 'valo|valorent|valorante|valoran', 'league of legends': 'lol|league|ligue of legends|ligue des legendes', 'counter strike 2': 'cs|cs 2|cs2|cs go|csgo|counter strike|counter', 'call of duty': 'cod|call of|warzone|war zone|black ops', 'minecraft launcher': 'minecraft|maincraft|mine craft', 'rainbow six siege': 'r6|rainbow six|rainbow 6|r six', 'red dead redemption 2': 'rdr2|rdr 2|red dead|rdr', 'ea sports fc': 'fifa|ea fc|fc 26|fc 25', roblox: 'robloxe|robelox', 'apex legends': 'apex', 'cyberpunk 2077': 'cyberpunk', 'the witcher 3': 'witcher|le witcher' }, ALSO = {};
  for (const [full, l] of Object.entries(GAMES)) for (const w of l.replace('gta gta5', 'gta 5|gta5').split('|')) ALSO[w] = full;
  // Une ou deux lettres d'écart, pour un nom long
  function near(a, b) { const max = Math.min(a.length, b.length) > 8 ? 2 : 1; if (Math.min(a.length, b.length) < 6 || a[0] !== b[0] || Math.abs(a.length - b.length) > max) return false; let p = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); p = c; } return p[b.length] <= max; }
  function match(apps, name) { // le nom exact, puis le début du nom, puis tous les mots
    const q = flat(name); if (q.replace(/ /g, '').length < 2) return null;
    for (const w of [q, NICK[q], ALSO[q], q.replace(/^(?:le|la|les|l|mon|ma|mes) /, '')].filter(Boolean)) { const tight = w.replace(/ /g, ''), rank = (a) => { const n = flat(a.name), t = n.replace(/ /g, ''); return n === w || t === tight ? 0 : tight.length > 2 && n.startsWith(w + ' ') ? 1 : tight.length > 3 && w.split(' ').every((k) => n.split(' ').includes(k)) ? 2 : 9; }, best = apps.map((a) => [rank(a), a.name.length, a]).filter((x) => x[0] < 9).sort((a, b) => a[0] - b[0] || a[1] - b[1])[0]; if (best) return best[2]; } const t = q.replace(/ /g, ''); return apps.filter((a) => near(t, flat(a.name).replace(/ /g, ''))).sort((a, b) => a.name.length - b.name.length)[0] || null;
  }
  const named = (apps, text) => { const n = ` ${flat(text)} `; return Object.keys(NICK).slice(0, 4).some((k) => n.includes(` ${k} `)) || apps.some((a) => { const f = flat(a.name); return f.length > 3 && n.includes(` ${f} `); }); };
  const known = (q) => { const f = flat(q), g = ALSO[f] || (GAMES[f] && f); return g || ''; };
  return { flat, match, named, known };
})();
if (typeof module !== 'undefined') module.exports = appName;
