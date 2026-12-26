// Réglages > Oryon 1 : choisir les discussions qui serviront à entraîner ton propre modèle, puis les exporter.
// Seules tes questions partent dans le fichier : les réponses sont réécrites par le grand modèle pendant l'entraînement.
const oryon1 = (() => {
  const picked = new Set(); let seen = false;
  const priv = (c) => c.messages.some((m) => m.priv);
  const questions = (c) => c.messages.filter((m) => m.role === 'user' && typeof m.content === 'string' && m.content.trim().length > 1).map((m) => m.content.trim());
  const usable = () => chats.filter((c) => c.id !== 'demo' && questions(c).length);
  const when = (c) => { const t = c.messages.find((m) => m.at)?.at; return t ? new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : ''; };

  function draw(root) {
    const list = usable();
    if (!seen) { seen = true; for (const c of list) if (!priv(c)) picked.add(c.id); }
    const btn = (t, f, c = '') => { const b = el('button', c, t); b.type = 'button'; b.onclick = f; return b; };
    const msg = el('p', 'credit'), card = el('div', 'card o1List'), state = el('p', 'credit', '');
    const count = () => list.filter((c) => picked.has(c.id)).length, go = btn('', send, 'primary');
    const label = () => { go.textContent = `Exporter ${count()} discussion${count() > 1 ? 's' : ''}`; go.disabled = !count(); };
    for (const c of list) {
      const r = el('label', 'row'), w = el('span'), box = el('input'), n = questions(c).length;
      box.type = 'checkbox'; box.checked = picked.has(c.id); box.onchange = () => { box.checked ? picked.add(c.id) : picked.delete(c.id); label(); };
      w.append(el('b', '', c.title || 'Sans titre'), el('small', '', [when(c), `${n} question${n > 1 ? 's' : ''}`, priv(c) && 'contient des infos privées'].filter(Boolean).join(' · ')));
      r.append(w, box); card.append(r);
    }
    if (!list.length) card.append(el('div', 'row', 'Aucune discussion pour l’instant.'));
    const all = (on) => () => { for (const c of list) on ? picked.add(c.id) : picked.delete(c.id); draw(root); };
    async function send() {
      const items = list.filter((c) => picked.has(c.id)).map((c) => ({ titre: c.title || '', questions: questions(c) }));
      go.disabled = true; const r = await api.oryon1('export', items); label();
      msg.textContent = r?.path ? `C’est enregistré : ${r.path}. Mets ce fichier dans le dossier oryon1 de la machine louée, avant de lancer l’entraînement.` : r?.error || '';
    }
    label();
    root.replaceChildren(
      el('p', 'credit', 'Choisis les discussions qui serviront à entraîner Oryon 1. Seules tes questions sont exportées : le grand modèle réécrit les réponses. Celles qui contiennent des infos privées sont décochées au départ.'),
      state, card, (() => { const r = el('div', 'row o1Go'); r.append(btn('Tout cocher', all(true)), btn('Tout décocher', all(false)), go); return r; })(), msg);
    api.models('local').then((l) => { const o = l.map((m) => m.name.match(/^oryon(\d+(?:\.\d+)?)/)).filter(Boolean).map((x) => 'Oryon ' + x[1]); state.textContent = o.length ? `${o.join(' et ')} ${o.length > 1 ? 'sont installés' : 'est installé'} : choisis-le dans la liste des modèles.` : ''; });
  }

  if (EDITION.public) { document.getElementById('tab-o1')?.remove(); document.getElementById('set-o1')?.remove(); }
  return { draw, questions };
})();
