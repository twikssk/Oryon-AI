// Appeler un skill : « /debug mon jeu plante », « utilise le skill debug : … ». Le même fichier sert à l'appli et à la fenêtre, pour qu'elles comprennent pareil.
globalThis.appel = (() => {
  const flat = (t) => String(t || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9+#.]+/g, ' ').replace(/\.(?= |$)/g, ' ').replace(/ +/g, ' ').trim();
  const slug = (t) => flat(t).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/, '');
  const find = (l, n) => { const k = slug(n); return k ? l.find((x) => x.id === k) || l.find((x) => slug(x.name) === k) : undefined; };
  const START = 'Applique tes consignes à notre discussion. S’il te manque le sujet, demande-le en une phrase.', STOP = 'On arrête là avec ces consignes. Dis juste « D’accord. »';
  // La fiche appelée, et la phrase sans l'appel ; null si la phrase n'appelle rien
  function call(t, l) {
    const s = String(t || ''), m = /^\s*\/([\p{L}\d][\p{L}\d-]*)(?=\s|$)\s*/u.exec(s), v = m ? null : /^\s*(?:(?:oryon|ok|allez)[ ,]+)?(?:utilise|active|applique|lance|prends|suis|avec|en mode) (?:moi )?(?:le |ton |mon |la )?(?:skill|fiche) ["«“]?\s*([^"»”:,.\n]{2,40}?)\s*["»”]?(?:\s*[:,.]\s*|\s+(?=pour |et |sur )|\s*$)/i.exec(s), hit = m || v; if (!hit) return null;
    const rest = s.slice(hit[0].length).trim(); if (m && flat(m[1]) === 'stop') return { stop: true, rest }; const x = find(l, hit[1]); return x ? { skill: x, rest } : null;
  }
  const CODE = /```|\[ancien code\]/;
  // Ce qui vaut pour ce message : id de la fiche, goal (le sujet de départ quand elle dure depuis plusieurs messages)
  function now(text, past, l) {
    const c = call(text, l); if (c) return { id: c.skill?.id || '', name: c.skill?.name || '', stop: !!c.stop, rest: c.rest, goal: c.rest, kept: false };
    let next = ''; for (let i = past.length - 1, n = 0; i >= 0 && n < 14; i--) {
      if (past[i].role === 'assistant') { if (CODE.test(past[i].content || '')) break; continue; } n++;
      const p = call(past[i].content, l); if (p) { if (p.skill?.keep) return { id: p.skill.id, name: p.skill.name, rest: text, goal: p.rest || next || text, kept: true }; break; } next = past[i].content;
    } return { id: '', name: '', rest: text, goal: text, kept: false };
  }
  const clean = (t, l) => { const p = call(t, l); return p ? p.rest || (p.stop ? STOP : START) : t; };
  return { flat, slug, find, call, now, clean };
})();
if (typeof module !== 'undefined') module.exports = globalThis.appel;
