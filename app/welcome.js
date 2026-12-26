// Premier démarrage : ni modèle sur la machine, ni clé en ligne. On propose les deux chemins, avec les liens.
const welcome = (() => {
  const box = document.createElement('dialog'), btn = (t, f, c = '') => { const b = el('button', c, t); b.type = 'button'; b.onclick = f; return b; }; box.id = 'welcome'; box.setAttribute('aria-labelledby', 'welTitle'); document.body.append(box); let later = false, last = null;
  function card(title, about, ...acts) { const c = el('div', 'welCard'), a = el('div', 'welActs'); a.append(...acts); c.append(el('b', '', title), el('p', '', about), a); return c; }
  const link = (t, href) => { const a = el('a', 'welLink', t); a.href = href; a.target = '_blank'; a.rel = 'noreferrer'; return a; };
  function draw(s) {
    const title = el('h2', '', `Bienvenue dans ${settings.name}`); title.id = 'welTitle'; const foot = el('div', 'end'); foot.append(btn('Plus tard', () => { later = true; box.close(); }));
    const local = s.state === 'ready'
      ? card('Sur ton PC, privé', 'Ollama est là. Il reste à télécharger le modèle, environ 7 Go. Tout reste sur ton PC. Une carte graphique avec 8 Go de mémoire est conseillée.', btn('Télécharger le modèle', () => { box.close(); picker.open(); picker.pull('qwen3.5:9b'); }, 'primary'))
      : card('Sur ton PC, privé', 'Tout reste sur ton PC et marche sans Internet. Il faut Ollama, gratuit, environ 7 Go pour le modèle, et de préférence une carte graphique avec 8 Go de mémoire.', link('Télécharger Ollama', 'https://ollama.com/download'), btn('C’est installé', () => { box.close(); api.retry(); }));
    box.replaceChildren(title, el('p', 'help', 'Choisis comment il réfléchit. Tu pourras changer ou combiner les deux.'), card('En ligne, gratuit', 'Rien à télécharger, et des modèles plus forts. Il faut une clé gratuite, avec une limite par jour. Tes messages partent sur les serveurs du service.', btn('Ajouter une clé', async () => { box.close(); await picker.open(); $('keyList').scrollIntoView({ block: 'start' }); $('orKey').focus({ preventScroll: true }); }, 'primary')), local, el('p', 'help', 'Les voix, environ 1 Go, se téléchargent toutes seules pendant ce temps.'), foot);
  }
  // Sans Ollama ni clé, ce n'est pas une panne : un message calme et un bouton, au lieu de l'erreur en rouge.
  const pickOne = btn('Choisir un modèle', () => { later = false; draw(last); if (!box.open) box.showModal(); }, 'primary'); pickOne.id = 'pickOne'; $('banner').append(pickOne);
  function calm(s) { const on = !!s.absent && !picker.any && !picker.keyed; $('banner').classList.toggle('choose', on); if (on) $('bannerText').textContent = 'Choisis un modèle pour commencer.'; else if (lastState === s) $('bannerText').textContent = s.text; }
  function look(s) { last = s; calm(s); if (later || s.state === 'starting' || (s.state === 'error' && !s.absent) || picker.any || picker.keyed) { if (box.open && (picker.any || picker.keyed)) box.close(); return; } if (document.querySelector('dialog[open]:not(#welcome)')) return; draw(s); if (!box.open) box.showModal(); }
  $('models').addEventListener('close', () => { if (last) look(last); });
  if (lastState) look(lastState); // l'état est parfois arrivé avant ce fichier
  return globalThis.welcomeLook = look;
})();
