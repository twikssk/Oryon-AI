// « Tout installer », côté écran : la barre de progression, et de quoi s'amuser en attendant. installeur.js fait le travail.
globalThis.arrivee = (() => {
  const box = el('div'), line = el('b'), more = el('small'), bar = document.createElement('progress'), acts = el('div', 'insActs'), tries = el('div', 'insTries'), name = () => settings?.name || 'Oryon'; box.id = 'install'; box.hidden = true; box.setAttribute('role', 'status'); box.setAttribute('aria-live', 'off'); bar.max = 100; box.append(line, bar, more, tries, acts); document.body.append(box);
  let s = { state: 'idle' }, drawn = '', gone = null; const btn = (t, f, c = '') => { const b = el('button', c, t); b.type = 'button'; b.onclick = f; return b; };
  const play = (t) => btn(t, () => { if (busy) return; $('input').value = t; grow(); $('composer').requestSubmit(); });
  const time = (n) => (n < 90 ? 'encore une minute' : n < 3600 ? `encore ${Math.round(n / 60)} min` : `encore ${Math.floor(n / 3600)} h ${String(Math.round(n % 3600 / 60)).padStart(2, '0')}`);
  const on = () => s.state === 'on', waiting = () => ['on', 'paused', 'error'].includes(s.state) && !picker.any && !picker.keyed;
  function draw() {
    box.hidden = s.state === 'idle'; if (box.hidden) return; bar.hidden = s.state === 'done'; if (s.percent == null) bar.removeAttribute('value'); else bar.value = s.percent;
    line.textContent = s.state === 'done' ? 'C’est prêt !' : s.state === 'on' ? `Installation : ${s.percent || 0} %` : s.state === 'paused' ? `En pause à ${s.percent || 0} %` : 'L’installation s’est arrêtée';
    more.textContent = s.state === 'done' ? 'Pose-moi ta première question, ou clique sur le micro.' : s.state === 'on' ? s.text + (s.left != null ? `, ${time(s.left)}.` : '…') : s.state === 'paused' ? 'Rien n’est perdu, ça reprendra au même endroit.' : s.text;
    const k = [s.state, !!s.pause].join(); if (k === drawn) return; drawn = k; // les boutons ne sont refaits que si l'état change
    tries.replaceChildren(...(on() ? [el('p', '', 'En attendant, essaie déjà :'), play('Montre-moi Saturne'), play('Montre-moi Tokyo'), play('Fais apparaître une voiture rouge')] : []));
    acts.replaceChildren(...(s.state === 'on' ? (s.pause ? [btn('Mettre en pause', () => api.install('pause'))] : []) : s.state === 'done' ? [btn('Fermer', close)] : [btn(s.state === 'paused' ? 'Reprendre' : 'Réessayer', () => begin(s.model), 'primary'), btn('Autre solution', () => { close(); welcome.open(); })]));
  }
  function close() { clearTimeout(gone); api.install('forget'); s = { state: 'idle' }; draw(); refresh(); }
  const begin = (model) => api.install('go', model).then(show);
  async function show(n) {
    if (!n) return; const was = s.state; s = n; draw(); refresh(); if (was !== n.state) globalThis.welcomeLook?.(lastState);
    if (n.state === 'done' && was !== 'done') { settings = (await api.saveSettings({ base: n.model === MODELE.court ? `${n.model}:latest` : n.model, ...(settings.model !== 'auto' && !netModel(settings.model) && { model: n.model === MODELE.court ? `${n.model}:latest` : n.model }) })).settings; await picker.fill(); api.warm(n.model); globalThis.welcomeLook?.(lastState); gone = setTimeout(close, 30000); }
  }
  // Une vraie question avant la fin : on le dit, et la question reste dans la barre
  function patience() { const h = $('hint'), t = on() ? `Je n’ai pas encore mon cerveau : l’installation est à ${s.percent || 0} %. Garde ta question, ou essaie « montre-moi Saturne ».` : 'Il me manque mon cerveau pour répondre. Relance l’installation en haut à droite.'; h.textContent = t; setTimeout(() => { if (h.textContent === t) h.textContent = ''; }, 9000); }
  api.onInstall(show); const wait = setInterval(() => { if (!settings) return; clearInterval(wait); api.install('state').then((x) => { if (x?.state !== 'idle') show(x); }); }, 200);
  return { begin, patience, get on() { return s.state !== 'idle'; }, get waiting() { return waiting(); } };
})();
