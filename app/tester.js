// Le bouton « Tester » sous les réponses qui contiennent du Python ou du JavaScript. Le code tourne dans une bulle isolée (bulle.js).
const tester = (() => {
  const LANG = /```(?:python3?|py|js|javascript|node|mjs)\b[^\n]*\n[\s\S]{20,}?```/i;
  const button = (m) => {
    if (m.role !== 'assistant' || !LANG.test(m.content) || busy) return [];
    const b = el('button', 'try'); b.type = 'button'; b.title = 'Lance le code dans une bulle isolée, sans accès à tes fichiers ni à Internet';
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.500v13l10.500-6.500z"/></svg>'; b.append(m.test ? 'Retester' : 'Tester'); b.onclick = () => go(m); return [b];
  };
  const TEXT = {
    ok: (t) => (t.fixes ? `Corrigé ${t.fixes === 1 ? 'une fois' : t.fixes + ' fois'}, puis testé : le code marche dans l’essai.${t.learned ? ' J’ai noté l’erreur pour ne plus la refaire.' : ''}` : 'Testé : le code marche dans l’essai.'),
    ko: () => 'Le code ne passe toujours pas le test après 2 corrections. Ne t’y fie pas tel quel.',
    doute: () => 'Le test échoue, mais le modèle pense que c’est le test qui se trompe. À vérifier toi-même.',
    vieux: () => 'Ce code a un problème : la version corrigée est juste en dessous.',
    non: (t) => `Pas testé : ${t.why}.`,
  };
  function badge(m) {
    if (m.trial) return [el('div', 'trial run', m.trial)];
    if (!m.test || !TEXT[m.test.state]) return [];
    const n = el('div', `trial ${m.test.state}`, TEXT[m.test.state](m.test));
    if (!m.test.out && !m.test.test) return [n];
    const d = el('details'), s = el('summary', '', 'Voir l’essai'); d.append(s); if (m.test.out) d.append(el('b', '', 'Ce que ça affiche'), el('pre', '', m.test.out)); if (m.test.test) d.append(el('b', '', 'Le test lancé'), el('pre', '', m.test.test)); n.append(d); return [n];
  }
  async function go(m) {
    if (busy || !current) return; const chat = current, i = chat.messages.indexOf(m); if (i < 0) return;
    const clean = (x) => ({ role: x.role, content: x.content }), past = chat.messages.slice(0, i).filter((x) => x.content), ask = past.findLastIndex((x) => x.role === 'user');
    const id = crypto.randomUUID(); delete m.test; m.trial = 'J’écris un test…';
    busy = { id, on(x) { if (x.type === 'step') { m.trial = x.data; paint(); } } };
    const paint = () => { if (current === chat) { const box = $('messages'), top = box.scrollTop; drawAll(); box.scrollTop = top; } };
    refresh(); paint(); let r;
    try { r = await api.essai({ id, model: settings.model, question: past[ask]?.content || '', answer: m.content, before: past.slice(0, Math.max(ask, 0)).map(clean), priv: chat.messages.some((x) => x.priv) }); } catch (e) { r = { state: 'non', why: e.message }; }
    busy = null; delete m.trial;
    if (r.state !== 'stop') {
      const { answer, ...test } = r; test.out = test.out?.slice(0, 4000); test.test = test.test?.slice(0, 12000);
      if (answer) { m.test = { state: 'vieux' }; chat.messages.splice(i + 1, 0, { role: 'assistant', content: answer, test, ...(m.priv && { priv: true }), ...(m.meta && { meta: m.meta }) }); } else m.test = test;
    }
    save(); refresh(); if (current === chat) { drawAll(); const n = $('messages').children[i + (r.answer ? 1 : 0)]; n?.scrollIntoView({ block: r.answer ? 'start' : 'nearest' }); }
  }
  return { button, badge, go };
})();
