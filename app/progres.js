// La fenêtre « Ce qu'il a appris en codant » : ses leçons, à lire, compléter ou effacer. Elles sont tenues dans lecons.js.
(() => {
  const make = (t, c = '', x = '') => { const n = document.createElement(t); if (c) n.className = c; if (x) n.textContent = x; return n; }, SRC = { verif: 'Trouvée en vérifiant son code', test: 'Trouvée en testant son code', signale: 'Bug que tu as signalé', toi: 'Ajoutée par toi' }; let sure = null;
  function draw(s) {
    const l = s.list; $('leOn').checked = s.on; $('leClear').hidden = !l.length; $('leClear').textContent = 'Tout effacer'; clearTimeout(sure); sure = null;
    $('leList').replaceChildren(...(l.length ? l.map((x) => {
      const r = make('div'), t = make('span', 'leText'), b = make('button', '', 'Oublier'); t.append(make('b', '', x.rule)); if (x.ex) { const e = make('span', 'leEx'); e.append(make('code', 'was', x.ex.a), make('code', 'now', x.ex.b)); t.append(e); }
      t.append(make('small', '', [x.lang, SRC[x.src], x.n > 1 && `${x.n} fois`].filter(Boolean).join(', '))); b.type = 'button'; b.setAttribute('aria-label', `Oublier : ${x.rule}`); b.onclick = async () => draw(await api.lecons('remove', x.id)); r.append(t, b); return r;
    }) : [make('p', '', 'Rien pour l’instant. Demande-lui du code : dès qu’il corrige une erreur, il la note ici.')]));
  }
  $('leOpen').onclick = async () => { draw(await api.lecons('list')); $('lecons').showModal(); }; $('leClose').onclick = () => $('lecons').close(); $('leOn').onchange = async () => draw(await api.lecons('set', $('leOn').checked));
  $('leForm').onsubmit = async (e) => { e.preventDefault(); const t = $('leText').value.trim(); if (!t) return; $('leText').value = ''; draw(await api.lecons('add', t)); };
  $('leClear').onclick = async () => { if (sure) return draw(await api.lecons('clear')); $('leClear').textContent = 'Clique encore pour tout effacer'; sure = setTimeout(() => { sure = null; $('leClear').textContent = 'Tout effacer'; }, 4000); };
})();
