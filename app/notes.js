// Réglages > Oryon 1 > Examen de code : une note sur 50 pour chaque modèle installé sur le PC.
const exam = (() => {
  let root, st, hard = false; const nice = (n) => { const m = n.match(/^oryon(\d+(?:\.\d+)?)(:latest)?$/); return m ? `Oryon ${m[1]}` : n; };
  const time = (s) => (s < 90 ? `${s} s` : `${Math.round(s / 60)} min`);
  function row(model, think) {
    const n = st.notes[`${hard ? 'dur|' : ''}${model}|${think ? 1 : 0}`], now = st.now && st.now.model === model && st.now.think === think && !!st.now.hard === hard, r = el('div', 'row'), w = el('span'), b = el('button', '', now ? 'Arrêter' : n ? 'Repasser' : 'Passer l’examen'); b.type = 'button';
    w.append(el('b', '', `${nice(model)}${think ? ', avec réflexion' : ', réponse directe'}`), el('small', '', now ? `Question ${Math.min(st.now.done + 1, st.now.total)} sur ${st.now.total}, ${st.now.good} bonne${st.now.good > 1 ? 's' : ''} pour l’instant` : n ? `Fait en ${time(n.secs)}, le ${new Date(n.at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}` : 'Pas encore noté'));
    if (n?.rates.length && !now) { const d = el('details', 'exMiss'); d.append(el('summary', '', `Voir ${n.rates.length > 1 ? `les ${n.rates.length} ratées` : 'la ratée'}`)); for (const x of n.rates) d.append(el('p', '', `${x.n}. ${x.q.replace(/`/g, '')}`), el('small', '', x.why)); w.append(d); }
    b.disabled = !!st.now && !now; b.onclick = async () => { if (now) { b.disabled = true; await api.examen('stop'); return; } const x = await api.examen('start', { model, think, hard }); if (x.error) paint(x.error); else { st.now = x; paint(); } };
    r.append(w); if (n && !now) r.append(el('strong', 'exNote', `${n.note}/${n.total}`)); r.append(b); return r;
  }
  function paint(error) {
    if (!root || !st) return; const card = el('div', 'card'), order = [...st.models].sort((a, b) => /^oryon/.test(b) - /^oryon/.test(a) || a.localeCompare(b));
    for (const m of order) card.append(row(m, false), row(m, true)); if (!order.length) card.append(el('div', 'row', 'Aucun modèle installé sur ce PC.'));
    const lv = el('div', 'exLv'); lv.setAttribute('role', 'group'); lv.setAttribute('aria-label', 'Difficulté'); for (const [t, h] of [['Normal', false], ['Difficile', true]]) { const b = el('button', '', t); b.type = 'button'; b.setAttribute('aria-pressed', hard === h); b.onclick = () => { hard = h; paint(); }; lv.append(b); }
    root.replaceChildren(el('h4', '', 'Examen de code'), lv, el('p', 'credit', hard ? 'Le même examen, avec 50 exercices beaucoup plus durs. C’est lui qui dira si Oryon 2 progresse vraiment.' : '50 exercices en Python et en JavaScript. Le code de chaque réponse est lancé et vérifié pour de vrai, dans une bulle isolée. Laisse le PC tranquille pendant l’examen : il utilise la carte graphique.'), card, ...(error ? [el('p', 'credit exErr', error)] : []));
  }
  async function draw(r) { root = r; st = await api.examen('state'); paint(); }
  api.onExamen(async (p) => { if (!st) return; if (p.end) { st = await api.examen('state'); return paint(p.error); } st.now = p; paint(); });
  return { draw };
})();
