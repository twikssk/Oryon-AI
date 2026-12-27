// Réglages > Voix > Apprendre ma voix : la personne dit vingt commandes à sa façon, et Oryon retient ce que son micro en a écrit. Rien ne sort du PC, et aucun son n'est gardé.
globalThis.mavoix = (() => {
  const CALL = 'OK Oryon', LIST = [CALL, CALL, CALL, 'ouvre les graphiques', 'ferme les graphiques', 'montre-moi le bitcoin', "montre-moi l'or", "mets un TP et un SL sur l'or", 'mets un TP et un SL sur le bitcoin', 'montre-moi la Terre', 'montre-moi Saturne', 'montre-moi une Ferrari', "montre-moi l'Urus", 'ouvre le garage', 'ouvre les portes', 'ferme les portes', 'mets la voiture en bleu', 'mets les jantes en or', "enlève l'aileron", 'mets la musique en pause', 'musique suivante', 'baisse le son', 'enlève la discussion'];
  const el = (t, c = '', x = '') => { const e = document.createElement(t); if (c) e.className = c; if (x) e.textContent = x; return e; }; let box = null, at = 0, tries = 0, got = 0, timer = 0;
  function info() { const n = Object.keys(ouie.voice).length + (ouie.names.length ? 1 : 0); $('mvForget').hidden = !n; $('mvGo').textContent = n ? 'Refaire' : 'Commencer'; if (n) $('mvInfo').textContent = `Il connaît déjà ta façon de dire ${n} commande${n > 1 ? 's' : ''}. Refais-le pour qu’il apprenne encore mieux.`; }
  function build() {
    box = el('dialog'); box.id = 'mavoix'; box.setAttribute('aria-labelledby', 'mvT'); const h = el('h2', '', 'Apprendre ma voix'); h.id = 'mvT'; const say = el('p', 'mvSay'), told = el('p', 'mvTold'), bar = el('div', 'mvBar'), row = el('div', 'mvRow'), skip = el('button', '', 'Passer'), end = el('button', '', 'Arrêter'); bar.append(el('i')); say.setAttribute('aria-live', 'polite'); told.setAttribute('role', 'status');
    for (const b of [skip, end]) b.type = 'button'; skip.onclick = () => next(); end.onclick = () => box.close(); row.append(skip, end); box.append(h, el('p', 'mvHow', 'Dis cette phrase comme tu parles d’habitude. Pas besoin d’articuler.'), say, told, bar, row); box.addEventListener('close', () => { clearTimeout(timer); talk.teach(null); info(); }); document.body.append(box);
  }
  const show = (t) => { box.querySelector('.mvTold').textContent = t; };
  function draw() { box.querySelector('.mvSay').textContent = `« ${LIST[at]} »`; box.querySelector('.mvBar i').style.width = `${at / LIST.length * 100}%`; }
  function next() { clearTimeout(timer); at++; tries = 0; if (at >= LIST.length) { box.querySelector('.mvSay').textContent = 'C’est fini !'; box.querySelector('.mvBar i').style.width = '100%'; show(got ? `Il a appris ${got} de tes prononciations.` : 'Il te comprenait déjà bien sur ces phrases.'); talk.teach(null); return; } draw(); talk.listen0(); }
  function heard(text) {
    if (!box.open || at >= LIST.length) return; const cmd = LIST[at]; if (!text) { show('Je n’ai rien entendu. Redis-la.'); return talk.listen0(); }
    if (cmd === CALL) { const w = text.trim().split(/\s+/).length, d = Math.min(...['ok orion', 'oké orion', 'au quai orion'].map((c) => ouie.alike(text, c))); if (w > 4 || d > 0.42) { if (++tries >= 2) { show(`J’ai entendu « ${text} ». Trop loin, je passe.`); timer = setTimeout(next, 1300); return; } show(`J’ai entendu « ${text} ». Redis « OK Oryon ».`); return talk.listen0(); } ouie.teachName(text); got++; show(`Entendu « ${text} » : retenu.`); timer = setTimeout(next, 900); return; }
    const d = ouie.alike(text, cmd); if (d > 0.62) { if (++tries >= 2) { show(`J’ai entendu « ${text} ». Trop loin, je passe.`); timer = setTimeout(next, 1300); return; } show(`J’ai entendu « ${text} ». Redis-la encore une fois.`); return talk.listen0(); }
    const n = Object.values(ouie.voice).flat().length; ouie.teach(cmd, text); if (Object.values(ouie.voice).flat().length > n) got++; show(d < 0.02 ? 'Parfaitement compris.' : `Entendu « ${text} » : retenu.`); timer = setTimeout(next, 900);
  }
  function open() { if (!box) build(); at = tries = got = 0; $('settings').close(); show('Le micro s’ouvre…'); draw(); box.showModal(); if (busy) api.stop(busy.id); talk.teach(heard); }
  $('mvGo').onclick = open; $('mvForget').onclick = () => { ouie.forgetVoice(); $('mvInfo').textContent = 'C’est oublié. Tu peux recommencer quand tu veux.'; $('mvForget').hidden = true; $('mvGo').textContent = 'Commencer'; }; info();
  return { open, heard, LIST };
})();
