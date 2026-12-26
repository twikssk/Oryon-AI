// « Lance la démo » : une visite guidée d'Oryon, racontée à voix haute. Rien n'est enregistré, et rien n'est envoyé à un modèle.
globalThis.demo = (() => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms)), box = $('demo'); let run = 0, away = [];
  const later = (f, ms) => { const mine = run; setTimeout(() => { if (mine === run) f(); }, ms); };
  const EXAMPLE = { ask: 'Fais-moi une page web avec un bouton qui donne l’heure.', text: 'Voilà, à mettre dans un fichier `heure.html` :\n\n```html\n<button onclick="heure.textContent = new Date().toLocaleTimeString()">\n  Quelle heure est-il ?\n</button>\n<p id="heure"></p>\n```\n\nOuvre-le dans ton navigateur et clique.' };
  // Une fausse discussion, jamais ajoutée à la liste
  async function talkShow(mine) {
    current = { id: 'demo', title: 'Démo', messages: [{ role: 'user', content: EXAMPLE.ask }, { role: 'assistant', content: '', note: 'Réflexion…' }] }; drawAll(); await wait(900); const m = current?.messages[1], node = $('messages').lastElementChild; if (!m) return; m.note = '';
    for (let i = 0; i <= EXAMPLE.text.length && mine === run; i += 4) { m.content = EXAMPLE.text.slice(0, i); fillBot(node, m); await wait(28); } if (mine === run) { m.content = EXAMPLE.text; fillBot(node, m); }
  }
  const ground = () => { if (box.parentNode !== document.body) document.body.append(box); }; // la vue musique passe par-dessus tout : le sous-titre y entre, puis en ressort
  const go = (t) => () => scene.run(t), home = () => { current = null; drawAll(); };
  const STEPS = [
    { say: () => `Salut, moi c’est ${settings.name}. Installe-toi, je te montre ce que je sais faire.`, min: 4000 },
    { say: 'Tu me parles ou tu m’écris, et j’affiche ce que tu veux. Par exemple, la Terre.', do: go('fais apparaître la terre'), min: 8000 },
    { say: 'Je peux survoler un pays, avec ses grandes villes. Ici, la Nouvelle-Zélande.', do: () => scene.run('montre-moi les villes de Nouvelle-Zélande'), min: 8500 },
    { say: 'Et je descends dans les villes, en 3D. Direction Paris et sa tour Eiffel.', do: go('montre-moi la tour Eiffel'), min: 9000, load: 14000, stay: 5000, skip: 'La ville en 3D demande internet, on la verra une autre fois.' },
    { say: 'Il y a aussi tout le système solaire. Tu peux attraper les planètes et zoomer.', do: go('montre-moi Saturne'), min: 8000 },
    { say: 'Plutôt voitures ? J’en ai un garage entier, et les portes s’ouvrent.', do: async () => { const p = scene.run('montre-moi une supercar rouge'); later(() => orb.doors(true), 5200); return p; }, min: 10500 },
    { say: 'Bien sûr, je réponds à tes questions, je lis tes images, et je garde tes discussions.', do: async () => { scene.run('enlève la voiture'); home(); await wait(500); const mine = run; talkShow(mine); }, min: 10500 },
    { say: 'Tout est rangé ici. Tu cherches, tu épingles, tu supprimes.', do: () => { home(); drawer(true); }, min: 6500, end: () => drawer(false) },
    { say: 'Pour programmer, j’ai un espace rien que pour ça. Tu ouvres un dossier, et je te propose les modifications.', do: () => views.go('code'), min: 7500 },
    { say: 'Et là, tu décris une image, et je la dessine sur ta machine.', do: () => views.go('image'), min: 7000 },
    { say: () => (tune.now?.title ? 'Je pilote aussi ta musique, avec les paroles qui défilent.' : 'Je pilote aussi ta musique : tu me demandes un titre, et je le lance, avec les paroles.'), do: async () => { await views.go('chat'); if (tune.now?.title) { tune.run({ big: true }); $('big').append(box); } }, min: 7000, end: () => { ground(); if ($('big').open) $('big').close(); } },
    { say: 'Voilà pour la visite. Maintenant, à toi de jouer. Demande-moi ce que tu veux !', min: 4500 },
  ];
  async function speak(text) { await Promise.race([talk.read(text, undefined, undefined, 'fr').catch(() => {}), wait(16000)]); }
  async function start() {
    if (busy) return void ($('hint').textContent = 'Attends la fin de ma réponse, puis redis « lance la démo ».'); if (box.hidden === false) return;
    const mine = ++run; away = document.querySelectorAll('dialog[open]'); away.forEach((d) => d.close()); if (talk.on) talk.stop(); drawer(false); if (views.at !== 'chat') await views.go('chat'); home(); document.activeElement?.blur(); document.body.classList.add('demo'); box.hidden = false; $('demoBar').replaceChildren(...STEPS.map(() => el('i')));
    for (const [i, s] of STEPS.entries()) {
      const text = typeof s.say === 'function' ? s.say() : s.say; $('demoText').textContent = text; [...$('demoBar').children].forEach((b, k) => { b.className = k < i ? 'done' : k === i ? 'now' : ''; });
      let r = null, over = !s.load; const act = Promise.resolve().then(() => s.do?.()).then((x) => { r = x; over = true; }, (e) => { console.error('démo', e); over = true; }), t = performance.now(); // l'action et la voix partent ensemble
      await Promise.all([speak(text), wait(s.min)]); if (mine !== run) return;
      if (s.load) { while (!over && performance.now() - t < s.load + s.min && mine === run) await wait(150); if (mine !== run) return; if (!over || /^Impossible/.test(r?.say || '')) { $('demoText').textContent = s.skip; await Promise.all([speak(s.skip), wait(2500)]); } else await wait(s.stay); if (mine !== run) return; }
      await s.end?.(); await wait(350); if (mine !== run) return;
    }
    finish();
  }
  async function finish(cut) {
    if (box.hidden) return; run++; box.hidden = true; ground(); document.body.classList.remove('demo'); talk.pause(); drawer(false); if ($('big').open) $('big').close(); if (city.at) city.leave(); if (current?.id === 'demo') home();
    if (views.at !== 'chat') await views.go('chat'); if (orb.body || orb.vehicle) await scene.go(''); talk.standby(); if (cut) { $('hint').textContent = 'Démo arrêtée.'; setTimeout(() => { if ($('hint').textContent === 'Démo arrêtée.') $('hint').textContent = ''; }, 3000); } $('input').focus();
  }
  const stop = () => finish(true); $('demoStop').onclick = (e) => { e.stopPropagation(); stop(); };
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !box.hidden) { e.preventDefault(); e.stopImmediatePropagation(); stop(); } }, true);
  return { start, stop, get on() { return !box.hidden; } };
})();
