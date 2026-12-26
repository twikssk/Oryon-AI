// Retrouve une appli par son nom, même approximatif. Le même fichier sert à l'écran et au processus principal.
const appName = (() => {
  const flat = (t) => String(t ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const NICK = { chrome: 'google chrome', 'vs code': 'visual studio code', vscode: 'visual studio code', edge: 'microsoft edge', explorateur: 'explorateur de fichiers', 'bloc note': 'bloc notes', reglages: 'parametres' };
  function match(apps, name) { // le nom exact, puis le début du nom, puis tous les mots
    const q = flat(name); if (q.replace(/ /g, '').length < 2) return null;
    for (const w of [q, NICK[q], q.replace(/^(?:le|la|les|l|mon|ma|mes) /, '')].filter(Boolean)) { const tight = w.replace(/ /g, ''), rank = (a) => { const n = flat(a.name), t = n.replace(/ /g, ''); return n === w || t === tight ? 0 : tight.length > 2 && n.startsWith(w + ' ') ? 1 : tight.length > 3 && w.split(' ').every((k) => n.split(' ').includes(k)) ? 2 : 9; }, best = apps.map((a) => [rank(a), a.name.length, a]).filter((x) => x[0] < 9).sort((a, b) => a[0] - b[0] || a[1] - b[1])[0]; if (best) return best[2]; } return null;
  }
  const named = (apps, text) => { const n = ` ${flat(text)} `; return Object.keys(NICK).slice(0, 4).some((k) => n.includes(` ${k} `)) || apps.some((a) => { const f = flat(a.name); return f.length > 3 && n.includes(` ${f} `); }); };
  return { flat, match, named };
})();
if (typeof module !== 'undefined') module.exports = appName;
