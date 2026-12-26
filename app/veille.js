// Réglages > Oryon 1 > Entraînement de nuit : lancer, arrêter, suivre et enregistrer.
const veille = (() => {
  let root, st, pick = ''; const n = (x, a, b = a + 's') => `${x.toLocaleString('fr-FR')} ${x > 1 ? b : a}`;
  const time = (s) => (s < 3600 ? `${Math.round(s / 60)} min` : `${Math.floor(s / 3600)} h ${String(Math.round(s % 3600 / 60)).padStart(2, '0')}`);
  function paint(error) {
    if (!root || !st) return; const card = el('div', 'card'), r = el('div', 'row'), w = el('span'), b = el('button', st.on ? '' : 'primary', st.on ? 'Arrêter' : 'Lancer'); b.type = 'button';
    w.append(el('b', '', st.on ? st.what || 'Démarrage…' : 'Entraînement arrêté'), el('small', '', st.essais ? `${n(st.raisonnements, 'raisonnement gardé', 'raisonnements gardés')} sur ${n(st.gardes, 'problème difficile', 'problèmes difficiles')}, en ${time(st.secs)}` : 'Rien pour l’instant'));
    b.onclick = async () => { b.disabled = true; const x = await api.nuit(st.on ? 'stop' : 'start', pick); if (x.error) return paint(x.error); st = { ...st, ...x }; paint(); }; r.append(w);
    if (!st.on) { const s = el('select'); s.setAttribute('aria-label', 'Modèle à entraîner'); for (const m of st.models) { const o = el('option', '', m); o.value = m; s.append(o); } pick ||= st.models.find((m) => /^qwen4/.test(m)) || st.models[0] || ''; s.value = pick; s.onchange = () => { pick = s.value; }; r.append(s); b.disabled = !st.models.length; }
    r.append(b); card.append(r);
    if (st.essais) { const d = el('div', 'row'), t = el('span'); t.append(el('b', '', 'Le détail'), el('small', '', `${n(st.essais, 'problème inventé', 'problèmes inventés')}, dont ${st.valides} valables : ${n(st.faciles, 'trop facile', 'trop faciles')}, ${st.rates} jamais ${st.rates > 1 ? 'réussis' : 'réussi'}, ${st.gardes} utiles`)); const x = el('button', '', 'Enregistrer le fichier'); x.type = 'button'; x.disabled = !st.raisonnements; x.onclick = async () => { const z = await api.nuit('export'); paint(z.error || (z.path ? `C’est enregistré : ${z.path}` : '')); }; d.append(t, x); card.append(d); }
    root.replaceChildren(el('h4', '', 'Entraînement de nuit'), el('p', 'credit', 'Le modèle invente des problèmes difficiles et s’exerce dessus. Oryon ne garde que les raisonnements dont le code marche vraiment, pour préparer Oryon 2. Laisse le PC et l’appli allumés. Si tu te sers d’Oryon, il se met en pause tout seul.'), card, ...(error ? [el('p', 'credit', error)] : []));
  }
  async function draw(r) { root = r; st = await api.nuit('state'); paint(); }
  api.onNuit((p) => { if (!st) return; st = { ...st, ...p }; if (!root?.contains(document.activeElement) || document.activeElement.tagName !== 'SELECT') paint(p.error); });
  return { draw };
})();
