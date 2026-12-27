// Premier démarrage : ni modèle sur la machine, ni clé en ligne. Un seul bouton installe tout ; une clé en ligne reste possible.
globalThis.welcome = (() => {
  const box = document.createElement('dialog'), btn = (t, f, c = '') => { const b = el('button', c, t); b.type = 'button'; b.onclick = f; return b; }; box.id = 'welcome'; box.setAttribute('aria-labelledby', 'welTitle'); document.body.append(box); let later = false, last = null, plan = null, asking = null;
  function card(title, about, ...acts) { const c = el('div', 'welCard'), a = el('div', 'welActs'); a.append(...acts); c.append(el('b', '', title), el('p', '', about), a); return c; }
  const link = (t, href) => { const a = el('a', 'welLink', t); a.href = href; a.target = '_blank'; a.rel = 'noreferrer'; return a; }, go = (n) => `${Math.ceil(n / 1e9)} Go`;
  const learn = () => (asking ||= api.install('plan').catch(() => null).then((p) => { asking = null; plan = p || { can: false }; if (box.open && last) draw(last); }));
  function draw(s) {
    const title = el('h2', '', `Bienvenue dans ${settings.name}`); title.id = 'welTitle'; const foot = el('div', 'end'); foot.append(btn('Plus tard', () => { later = true; box.close(); }));
    const net = card('En ligne, gratuit', 'Rien à télécharger, et des modèles plus forts. Il faut une clé gratuite, avec une limite par jour. Tes messages partent sur les serveurs du service.', btn('Ajouter une clé', async () => { box.close(); await picker.open(); $('keyList').scrollIntoView({ block: 'start' }); $('orKey').focus({ preventScroll: true }); }, plan?.can ? '' : 'primary'));
    const pc = !plan ? card('Sur ton PC, gratuit et privé', 'Je regarde ta carte graphique…')
      : plan.can ? card('Sur ton PC, gratuit et privé', `Un clic, et je m’occupe de tout. ${plan.ollama ? '' : 'J’installe Ollama, le moteur, puis '}${plan.ollama ? 'Je télécharge' : 'je télécharge'} un modèle choisi pour ton PC : environ ${go(plan.load)} en tout. Tu peux jouer avec moi pendant ce temps.${plan.slow ? ' Ta carte graphique est petite : ça marchera, mais je répondrai plus lentement et moins bien qu’en ligne.' : ''}`, btn('Tout installer', () => { later = true; box.close(); arrivee.begin(plan.model); }, 'primary'))
      : s.state === 'ready' ? card('Sur ton PC, privé', 'Ollama est là. Il reste à télécharger le modèle, environ 7 Go. Tout reste sur ton PC. Une carte graphique avec 8 Go de mémoire est conseillée.', btn('Télécharger le modèle', () => { box.close(); picker.open(); picker.pull('qwen3.5:9b'); }, 'primary'))
      : card('Sur ton PC, privé', 'Tout reste sur ton PC et marche sans Internet. Il faut Ollama, gratuit, environ 7 Go pour le modèle, et de préférence une carte graphique avec 8 Go de mémoire.', link('Télécharger Ollama', 'https://ollama.com/download'), btn('C’est installé', () => { box.close(); api.retry(); }));
    box.replaceChildren(title, el('p', 'help', 'Il me faut un cerveau pour te répondre. Choisis, tu pourras changer ou combiner les deux.'), pc, net, el('p', 'help', 'Les voix, environ 1 Go, se téléchargent toutes seules pendant ce temps.'), foot);
  }
  function open() { later = false; plan = null; draw(last || {}); if (!box.open) box.showModal(); learn(); }
  // Sans Ollama ni clé, ce n'est pas une panne : un message calme et un bouton, au lieu de l'erreur en rouge.
  const pickOne = btn('Choisir un modèle', open, 'primary'); pickOne.id = 'pickOne'; $('banner').append(pickOne);
  function calm(s) { const none = !picker.any && !picker.keyed, on = !!s.absent && none; $('banner').classList.toggle('choose', on); $('banner').hidden = arrivee.on && none; if (on) $('bannerText').textContent = 'Choisis un modèle pour commencer.'; else if (lastState === s) $('bannerText').textContent = s.text; }
  function look(s) { if (!s) return; last = s; calm(s); if (arrivee.on || later || s.state === 'starting' || (s.state === 'error' && !s.absent) || picker.any || picker.keyed) { if (box.open && (arrivee.on || picker.any || picker.keyed)) box.close(); return; } if (document.querySelector('dialog[open]:not(#welcome)')) return; if (!box.open) { plan = null; draw(s); box.showModal(); learn(); } else draw(s); }
  $('models').addEventListener('close', () => { if (last) look(last); });
  if (lastState) look(lastState); // l'état est parfois arrivé avant ce fichier
  globalThis.welcomeLook = look; return { open };
})();
