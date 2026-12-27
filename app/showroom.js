// Le garage : toutes les voitures 3D de Sketchfab, à demander par leur nom ou à choisir dans la fenêtre.
const showroom = (() => {
  const BRANDS = 'Audi BMW Mercedes Porsche Volkswagen Renault Peugeot Citroën Ferrari Lamborghini McLaren Bugatti Toyota Nissan Honda Mazda Subaru Ford Dodge Chevrolet Tesla Alpine Fiat Mini'.split(' ');
  const say = (t) => { $('hint').textContent = t; }, plain = (e) => String(e?.message || e).replace(/^Error invoking remote method '[^']*': (?:\w*Error: )?/, ''), mo = (n) => (n ? `${Math.max(1, Math.round(n / 1048576))} Mo` : '');
  let ready = false, list = [], more = '', asked = '', turn = 0, busy = '', pending = null, last = null, seq = 0, note = '', wantKey = false;
  api.garage('state').then((s) => { ready = s.ready; }, console.error);
  const box = document.createElement('dialog'); box.id = 'garage'; box.setAttribute('aria-labelledby', 'garTitle'); document.body.append(box);
  const btn = (t, f, c = '') => { const b = el('button', c, t); b.type = 'button'; b.onclick = f; return b; };
  const title = el('h2', '', 'Garage'); title.id = 'garTitle'; const form = el('form', 'garFind'), input = el('input'), chips = el('div', 'garChips'), setup = el('div', 'garSetup'), msg = el('p', 'garMsg'), grid = el('div', 'garGrid'), foot = el('div', 'end'), from = el('small', '', 'Modèles 3D de Sketchfab et de l’archive libre Objaverse, avec le nom de leur auteur.');
  input.type = 'search'; input.placeholder = 'Marque et modèle : Golf GTI, RS3, Supra…'; input.maxLength = 80; input.setAttribute('aria-label', 'Chercher une voiture'); msg.setAttribute('role', 'status'); const go = el('button', 'primary', 'Chercher'); go.type = 'submit'; form.append(input, go);
  form.onsubmit = (e) => { e.preventDefault(); if (input.value.trim()) find(input.value.trim()); }; for (const b of BRANDS) chips.append(btn(b, () => { input.value = b; find(b); }));
  const forget = btn('Retirer ma clé', async () => { await api.garage('forget'); ready = false; draw(); }, 'quiet'); const plus = btn('Plus de voitures', () => { wantKey = !wantKey; draw(); if (wantKey) { box.scrollTop = 0; setup.querySelector('input')?.focus({ preventScroll: true }); } }, 'quiet'); foot.append(from, plus, forget, btn('Fermer', () => box.close())); box.append(title, form, chips, msg, setup, grid, foot);
  function guide() { // la clé se crée une seule fois
    forget.hidden = !ready; setup.hidden = ready || !(pending || wantKey); if (ready) return setup.replaceChildren(); if (setup.firstChild) return;
    const ol = el('ol'), step = (t, more, ...x) => { const li = el('li'), d = el('div'); d.append(el('b', '', t)); if (more) d.append(el('small', '', more)); d.append(...x); li.append(d); ol.append(li); }, link = (t, k) => btn(t, () => api.garage('site', k), 'conLink');
    const f = el('div', 'garKey'), i = el('input'), err = el('small', 'err'), ok = btn('Brancher', save, 'primary'); i.type = 'password'; i.maxLength = 64; i.autocomplete = 'off'; i.spellcheck = false; i.setAttribute('aria-label', 'Clé Sketchfab'); i.placeholder = '32 lettres et chiffres'; f.append(i, ok);
    async function save() { err.textContent = ''; ok.disabled = true; const r = await api.garage('key', i.value).catch((e) => ({ error: plain(e) })); ok.disabled = false; if (r.error) return void (err.textContent = r.error); i.value = ''; ready = true; note = 'C’est branché. Choisis une voiture, ou demande-la à la voix.'; draw(); const p = pending; pending = null; if (p) take(p, null, p.color); }
    i.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); save(); } };
    step('Crée ton compte Sketchfab', 'C’est gratuit. Si tu en as déjà un, passe à la suite.', link('Créer mon compte', 'compte')); step('Copie ta clé', 'Sur cette page, cherche « API token » et copie le code.', link('Ouvrir la page de la clé', 'cle')); step('Colle-la ici', 'Seulement ici, jamais dans une discussion. Elle est chiffrée sur ton PC.', f, err);
    setup.replaceChildren(el('b', 'conTitle', 'Encore plus de voitures, avec une clé gratuite'), ol);
  }
  function draw() {
    plus.hidden = ready; guide(); msg.textContent = note; msg.hidden = !note;
    const cards = list.map((o) => { const c = el('div', 'garCar'), p = el('div', 'pic'), have = shelf.all().find((t) => t.source.endsWith(o.uid)); if (o.pic) { const m = el('img'); m.alt = ''; m.src = o.pic; p.append(m); }
      const act = have ? btn('Voir', () => { box.close(); $('objects').close(); $('settings').close(); scene.display(have).then(say); }) : busy === o.uid ? btn('Annuler', () => api.garage('cancel')) : btn('Ajouter', () => take(o)); act.dataset.uid = o.uid; act.setAttribute('aria-label', `${act.textContent} ${o.name}`);
      c.append(p, el('b', '', o.name), el('small', '', [o.author && `par ${o.author}`, o.license].filter(Boolean).join(' · ')), el('small', '', mo(o.size)), act); return c; });
    if (more) cards.push(btn('Voir plus', () => find(asked, true), 'garMore')); grid.replaceChildren(...cards);
  }
  async function dress() { const mine = turn; for (const o of list) if (!o.pic && o.thumb) api.garage('thumb', o.thumb).then((s) => { if (s && mine === turn) { o.pic = s; const b = grid.querySelector(`[data-uid="${o.uid}"]`)?.parentNode.querySelector('.pic'); if (b && !b.firstChild) { const m = el('img'); m.alt = ''; m.src = s; b.append(m); } } }, () => {}); }
  async function find(q, next) {
    const mine = ++turn; asked = q; note = 'Je cherche…'; pending = null; if (!next) { list = []; more = ''; } const page = more; draw();
    try { const r = await api.garage('search', { q, more: next ? page : '' }); if (mine !== turn) return; list = next ? [...list, ...r.list.filter((o) => !list.some((x) => x.uid === o.uid))] : r.list; more = r.more; note = list.length ? '' : r.left ? `Pas de « ${q} » sans clé : ${r.left > 1 ? `il y en a ${r.left}, mais elles sont récentes` : 'il y en a une, mais elle est récente'}. « Plus de voitures », en bas, explique comment les avoir.` : `Je n’ai rien trouvé pour « ${q} ». Essaie avec moins de mots.`; } catch (e) { if (mine !== turn) return; note = plain(e); if (!ready && /archive des voitures/.test(note)) wantKey = true; }
    draw(); dress();
  }
  // Télécharge, range, puis affiche si on n'a rien demandé d'autre entre-temps
  async function take(o, ask, color) {
    if (!ready && !o.lib) { pending = o; note = 'Celle-là demande une clé Sketchfab gratuite : ça prend deux minutes, une seule fois. Ensuite je la télécharge.'; draw(); box.scrollTop = 0; setup.querySelector('input')?.focus({ preventScroll: true }); return; }
    const mine = ++seq, was = scene.turn(); busy = o.uid; note = `Je télécharge ${o.name}…`; draw(); say(note);
    try { const t = await api.garage('get', { uid: o.uid, name: o.name, author: o.author, license: o.license, ask: ask || asked }); if (mine === seq) busy = ''; await shelf.refresh(); note = `${o.name} est dans ton garage.`; draw();
      if (mine !== seq) return; if (was !== scene.turn()) return say(`${t.name} est prête. Dis « montre-moi ${t.name} ».`); box.close(); if ($('objects').open) $('objects').close(); if ($('settings').open) $('settings').close(); say(await scene.display(t, false, color)); } catch (e) { if (mine !== seq) return; busy = ''; note = plain(e); draw(); say(note); }
  }
  api.onGarage((p) => { if (p.table) { const t = `Première fois : je télécharge la liste des modèles 3D${p.size ? `, ${Math.min(99, Math.round(p.got / p.size * 100))} %` : ''}…`; say(t); if (box.open) msg.textContent = t; return; } if (p.uid !== busy) return; const o = list.find((x) => x.uid === p.uid) || last?.list.find((x) => x.uid === p.uid); say(p.done ? `J’installe ${o?.name || 'la voiture'}…` : `Je télécharge ${o?.name || 'la voiture'}${p.size ? ` : ${Math.min(99, Math.round(p.got / p.size * 100))} %` : ` : ${mo(p.got)}`}`); });
  // « montre-moi une Golf GTI » : la meilleure trouvée. « un autre modèle » : la suivante.
  function want(c) {
    const q = c.want; (async () => {
      const was = scene.turn(); try { if (!(c.fresh && last?.q === q)) { const r = await api.garage('search', { q }); last = { q, i: -1, list: r.list.filter((o) => o.score > 45) }; if (c.fresh) last.i = last.list.findIndex((o) => shelf.all().some((t) => t.id === orb.vehicle?.seed && t.source.endsWith(o.uid))); } // « une autre » : pas celle déjà affichée
        if (was !== scene.turn()) return; if (!last.list.length) return say(ready ? `Je n’ai pas trouvé de ${c.name || q} à télécharger. Dis « ouvre le garage » pour chercher autrement.` : `Pas de ${c.name || q} sans clé. Dis « ouvre le garage », puis « Plus de voitures » pour en avoir davantage.`); await step(c); } catch (e) { say(plain(e)); }
    })(); return `Je vais chercher ${c.name ? `« ${c.name} »` : 'ça'}.`;
  }
  async function step(c) { last.i = (last.i + 1) % last.list.length; const o = last.list[last.i], have = shelf.all().find((t) => t.source.endsWith(o.uid)); if (have) return say(await scene.display(have, false, c?.color)); return take(o, last.q, c?.color); }
  const next = () => { if (!last?.list.length) return ''; step().catch((e) => say(plain(e))); return 'J’en cherche une autre.'; };
  function open(q) { for (const d of ['objects', 'settings']) if ($(d).open) $(d).close(); if (!box.open) box.showModal(); note = ''; if (q) { input.value = q; find(q); } else { draw(); if (!list.length) { input.value = ''; } } input.focus(); }
  $('objFind').onclick = $('garOpen').onclick = () => open();
  return globalThis.showroom = { open, close: () => box.close(), get shown() { return box.open; }, want, next, get ready() { return ready; }, get more() { return !!last?.list.length; } };
})();
