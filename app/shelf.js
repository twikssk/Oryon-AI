// Les objets 3D de l'utilisateur : glisser un fichier pour l'ajouter, la liste, et le crédit de l'auteur affiché à l'écran.
const shelf = (() => {
  let all = [], last = null; const lent = new Map(), byId = (id) => all.find((o) => o.id === id) || lent.get(id)?.o, say = (t) => { $('hint').textContent = t; }, plain = (e) => String(e?.message || e).replace(/^Error invoking remote method '[^']*': (?:\w*Error: )?/, '');
  const credit = (o) => [o.author && `par ${o.author}`, o.license].filter(Boolean).join(', ');
  function keep(list) { all = list; scene.things(all); draw(); }
  async function model(id) { // gardé en mémoire tant qu'on n'en demande pas un autre
    const o = byId(id); if (!o) throw new Error('Objet inconnu.'); const key = id + o.tilt; if (last?.key !== key) last = { key, m: Object.assign(await gltf.parse(lent.get(id)?.bytes || await api.objects('read', id), o), { flat: !!o.view }) }; return last.m;
  }
  // Une image encadrée, faite pour cette fois : elle ne va pas dans « Mes objets 3D »
  let count = 0; function lend(o, bytes) { const id = 'vue' + ++count; if (lent.size > 5) lent.delete(lent.keys().next().value); lent.set(id, { o: { ...o, id, tilt: 0, any: true, view: true }, bytes }); return lent.get(id).o; }
  async function add(file) {
    if (!file) return; $('objMsg').textContent = ''; say('J’ouvre ton objet 3D…'); let o = null; const had = new Set(all.map((q) => q.id));
    try {
      if (file.size > 200 * 1024 * 1024) throw new Error('Ce fichier est trop lourd (200 Mo au maximum).');
      o = await api.objects('add', { name: file.name, bytes: new Uint8Array(await file.arrayBuffer()) }); keep(await api.objects('list')); await model(o.id);
    } catch (e) { console.error(e); if (o && !had.has(o.id)) keep(await api.objects('remove', o.id)); const t = plain(e); say(t); $('objMsg').textContent = t; return; }
    $('objects').close(); if ($('settings').open) $('settings').close(); await scene.display(o); say(`C’est ajouté. Dis « montre-moi ${o.name} » pour le revoir.`);
  }
  let sure = null;
  function draw() {
    sure = null; $('objList').replaceChildren(...all.map((o) => {
      const r = el('div', 'row'), t = el('div', 'thing'), n = document.createElement('input'), b = (text, f) => { const k = el('button', '', text); k.type = 'button'; k.onclick = f; return k; };
      n.value = o.name; n.maxLength = 60; n.setAttribute('aria-label', 'Nom de l’objet'); n.onchange = async () => keep(await api.objects('change', { id: o.id, name: n.value }));
      t.append(n, el('small', '', [credit(o), `${(o.size / 1048576).toFixed(o.size < 1e7 ? 1 : 0).replace('.', ',')} Mo`].filter(Boolean).join(' · ')));
      r.append(t, b('Voir', () => { $('objects').close(); $('settings').close(); scene.display(o).then((s) => say(s)); }), b('Redresser', async () => { keep(await api.objects('change', { id: o.id, tilt: (o.tilt + 1) & 3 })); if (orb.vehicle?.seed === o.id) scene.display(byId(o.id), true); }),
        b('Supprimer', async (e) => { if (sure !== o.id) { sure = o.id; e.target.textContent = 'Sûr ?'; return; } if (orb.vehicle?.seed === o.id) orb.planet(''); last = null; keep(await api.objects('remove', o.id)); })); return r;
    })); $('objEmpty').hidden = !!all.length;
  }
  $('objOpen').onclick = () => { $('objMsg').textContent = ''; draw(); $('objects').showModal(); }; $('objClose').onclick = () => $('objects').close();
  $('objAdd').onclick = () => $('objFile').click(); $('objFile').onchange = () => { const f = $('objFile').files[0]; $('objFile').value = ''; add(f); };
  const files = (e) => [...(e.dataTransfer?.types || [])].includes('Files'); let before = null;
  addEventListener('dragover', (e) => { if (!files(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; if (before == null) { before = $('hint').textContent; say([...e.dataTransfer.items].some((i) => i.type.startsWith('image/')) ? 'Lâche ton image ici' : 'Lâche ton objet 3D ici'); } });
  addEventListener('dragleave', (e) => { if (!e.relatedTarget && before != null) { say(before); before = null; } });
  addEventListener('drop', (e) => { if (!files(e)) return; e.preventDefault(); const f = e.dataTransfer.files[0], old = before; before = null; const pics = [...e.dataTransfer.files].filter((x) => x.type.startsWith('image/')); if (pics.length && pieces.inCode()) { say(old || ''); pieces.code.add(pics); return; } if (pics.length && pieces.here()) { say(old || ''); pieces.add(pics); return; } if (/\.(?:glb|zip|gltf)$/i.test(f?.name || '')) add(f); else say(f ? 'Je n’ouvre que les objets 3D en GLB, ou en zip glTF.' : old || ''); });
  // Le nom de l'auteur reste à l'écran avec son objet : la plupart des licences le demandent.
  const sign = (s = orb.vehicle) => { const o = s?.kind === 'objet' && byId(s.seed), t = o ? credit(o) : ''; $('credit').textContent = t ? `${o.name}, ${t}${s.color || globalThis.atelierTouched?.() ? ' (modifié)' : ''}` : ''; }; orb.onvehicle = sign;
  api.objects('list').then(keep, console.error);
  return { model, lend, add, byId, all: () => all, refresh: async () => keep(await api.objects('list')), credit: () => sign() };
})();
