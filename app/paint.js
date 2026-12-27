// Espace Images : on décrit, la sphère violette travaille, l'image apparaît à sa place. On peut ensuite la modifier avec des mots, seulement dans une zone peinte, ou la retoucher. L'onglet Plan 3D est dans plan3d.js.
globalThis.painter = (() => {
  const urls = new Map(); let all = [], shown = null, info = null, open = false, size = 'carre', waiting = null, error = '', mode = 'image', wantAi = false, editing = false, touch = null, mask = null, before = false;
  const url = async (kind, id) => { const k = kind + id; if (!urls.has(k)) urls.set(k, URL.createObjectURL(new Blob([await api.images(kind, id)], { type: kind === 'read' ? 'image/png' : 'image/jpeg' }))); return urls.get(k); };
  const drop = (id) => ['read', 'thumb'].forEach((k) => { if (urls.has(k + id)) { URL.revokeObjectURL(urls.get(k + id)); urls.delete(k + id); } });
  function sphere() {
    if (!open) return; const b = $('canvas').getBoundingClientRect(); if (!b.width) return;
    const behind = shown && !info?.busy, r = Math.min(b.width * 0.22, b.height * 0.29, 210); orb.work({ x: b.left + b.width / 2, y: b.top + b.height * 0.5, r: behind || mode === 'plan' ? r * 1.5 : r, dim: mode === 'plan' ? 0.12 : behind ? 0.35 : 1, who: 'image' });
  }
  new ResizeObserver(sphere).observe($('canvas'));
  function draw() {
    if (!info) return; const flat3 = mode === 'plan', setup = !info.ready && !flat3, busy = info.busy; document.querySelectorAll('#pMode button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.mode === mode)); $('plan').hidden = !flat3;
    $('pSetup').hidden = !setup || busy || (!!shown && !info.load && !wantAi); $('pBar').hidden = flat3;
    $('pSetupText').textContent = !info.supported ? 'La création d’images n’est pas disponible sur cette machine.' : info.load ? `${info.load.label}… ${info.load.percent} %` : info.error || `Pour créer des images sur ta machine, il faut télécharger un modèle, une seule fois : ${info.size.toFixed(1).replace('.', ',')} Go. C’est gratuit, et rien ne part en ligne ensuite.`;
    $('pGet').hidden = !info.supported; $('pGet').textContent = info.load ? 'Annuler' : info.error ? 'Réessayer' : 'Télécharger'; $('pLoad').hidden = !info.load; $('pLoad').value = info.load?.percent || 0;
    const ed = editing && !!shown && !flat3, T = $('pText'); T.placeholder = flat3 ? (planner.cur?.obj ? 'Plus large, ajoute une tablette, en noir…' : planner.cur ? 'Agrandis le salon, ajoute une chambre, enlève le garage…' : 'Maison de 100 m² avec 3 chambres et un garage…') : ed ? (mask?.any ? 'Dans la zone peinte : mets un chien, enlève l’arbre…' : 'Mets un ciel de nuit, ajoute de la neige, enlève l’arbre…') : 'Un loup en armure sous la pluie, style cinéma…';
    $('pGo').textContent = busy && !flat3 ? 'Arrêter' : flat3 ? (planner.cur ? 'Modifier' : 'Créer') : ed ? 'Modifier' : 'Créer'; $('pGo').disabled = !(busy && !flat3) && !T.value.trim();
    $('pMsg').hidden = flat3; $('pMsg').textContent = busy ? info.step || 'Je prépare…' : error; $('pMsg').classList.toggle('bad', !busy && !!error); $('pProg').hidden = !busy || flat3; $('pProg').value = info.percent || 0;
    $('pShow').hidden = flat3 || !shown || busy; $('pHello').hidden = flat3 || !!shown || busy || setup; $('pSizes').classList.toggle('editing', ed); document.querySelectorAll('#pSizes [data-size]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.size === size));
    $('pEdit').hidden = !shown; $('pEdit').setAttribute('aria-pressed', ed); $('pTouch').setAttribute('aria-pressed', !!touch); $('pAgain').hidden = !shown || !!shown.photo || !!shown.from || !info.ready; $('pOld').hidden = !shown?.from || !all.some((x) => x.id === shown.from); $('pOld').setAttribute('aria-pressed', before); tools(); sphere();
  }
  async function show(i) { stopTools(); shown = i; error = ''; before = false; if (i) { const u = await url('read', i.id); if (shown !== i) return; $('pImg').src = u; $('pImg').alt = i.prompt; $('pCap').textContent = i.prompt; $('pImg').animate([{ opacity: 0, filter: 'blur(24px)', scale: .82 }, { opacity: 1, filter: 'none', scale: 1 }], { duration: 700, easing: 'ease-out' }); } draw(); strip(); }
  function strip() {
    if (mode === 'plan') return planner.draw(); $('pStrip').replaceChildren(...all.slice(0, 60).map((i) => { const b = el('button', i.id === shown?.id ? 'on' : ''), m = document.createElement('img'); b.title = i.prompt; b.setAttribute('aria-label', i.prompt); m.alt = ''; url('thumb', i.id).then((u) => { m.src = u; }, () => b.remove()); b.append(m); b.onclick = () => show(i); return b; }));
  }
  function setMode(m) { if (m === mode) return; mode = m; stopTools(); error = ''; $('pText').value = ''; if (!open) return; if (m === 'plan') planner.enter(); else planner.leave(); draw(); strip(); $('pText').focus(); }
  async function run(kind, v, tries) { info.busy = true; orb.set({ mode: 'think' }); draw(); const r = await api.images(kind, v).catch((e) => ({ error: String(e.message || e) })); info = await api.images('state'); orb.set({ mode: 'idle' }); return r; }
  async function create(text = $('pText').value, kind = size) {
    text = text.trim(); if (!text || info?.busy) return; stopTools(); $('pText').value = text; size = kind; error = '';
    info = await api.images('state'); if (!info.ready) { waiting = { text, kind }; if (info.supported && !info.load) error = ''; return draw(); } // gardé pour la fin du téléchargement
    const r = await run('create', { prompt: text, size: kind }); if (r.image) { all = await api.images('list'); await show(r.image); } else { error = r.error || ''; draw(); }
  }

  // ---------- modifier avec des mots ----------
  const pic = (u) => new Promise((ok, no) => { const m = new Image(); m.onload = () => ok(m); m.onerror = no; m.src = u; }), bytes = async (c) => new Uint8Array(await (await new Promise((r) => c.toBlob(r, 'image/png'))).arrayBuffer());
  async function modify(text = $('pText').value) {
    text = String(text).trim(); if (!text || info?.busy || !shown) return; info = await api.images('state'); if (!info.ready) { wantAi = true; error = info.supported ? 'Télécharge d’abord le modèle, puis redemande.' : 'L’IA d’images n’est pas disponible sur cette machine.'; return draw(); } wantAi = false; const src = shown, zone = mask?.any ? mask.c : null; error = ''; before = false;
    const r = await run('edit', { id: src.id, prompt: text }); if (!r.image) { error = r.error || ''; return draw(); }
    if (zone) { // le reste de l'image vient de l'original, avec un bord adouci
      const [a, b] = await Promise.all([pic(await url('read', src.id)), pic(await url('read', r.image.id))]), c = document.createElement('canvas'), m = document.createElement('canvas'); c.width = m.width = a.naturalWidth; c.height = m.height = a.naturalHeight; const g = m.getContext('2d'); g.filter = `blur(${Math.round(c.width / 90)}px)`; g.drawImage(zone, 0, 0, m.width, m.height); g.filter = 'none'; g.globalCompositeOperation = 'source-in'; g.drawImage(b, 0, 0, m.width, m.height); const k = c.getContext('2d'); k.drawImage(a, 0, 0); k.drawImage(m, 0, 0); await api.images('add', { replace: r.image.id, bytes: await bytes(c) }); drop(r.image.id);
    }
    all = await api.images('list'); $('pText').value = ''; await show(r.image); editing = true; draw();
  }
  // ---------- la zone et les retouches ----------
  function stopTools() { editing = false; touch = null; mask = null; $('pMask').hidden = true; $('pMask').classList.remove('crop'); $('pImg').style.filter = $('pImg').style.transform = ''; }
  function brush() {
    const c = $('pMask'), i = $('pImg'), b = { c: document.createElement('canvas'), any: false, r: 0.05 }; mask = b; b.c.width = c.width = i.naturalWidth; b.c.height = c.height = i.naturalHeight; c.hidden = false; c.style.width = i.clientWidth + 'px'; c.style.height = i.clientHeight + 'px'; const g = b.c.getContext('2d'), k = c.getContext('2d'); g.lineCap = g.lineJoin = 'round'; let p = null;
    const pos = (e) => { const q = c.getBoundingClientRect(); return [(e.clientX - q.left) / q.width * c.width, (e.clientY - q.top) / q.height * c.height]; }, dot = (e) => { const q = pos(e); g.strokeStyle = '#fff'; g.lineWidth = b.r * 2 * c.width; g.beginPath(); g.moveTo(...(p || q)); g.lineTo(q[0] + 0.1, q[1]); g.stroke(); p = q; k.clearRect(0, 0, c.width, c.height); k.globalCompositeOperation = 'source-over'; k.drawImage(b.c, 0, 0); k.globalCompositeOperation = 'source-in'; k.fillStyle = '#ff4fc3'; k.fillRect(0, 0, c.width, c.height); };
    c.onpointerdown = (e) => { c.setPointerCapture(e.pointerId); p = null; dot(e); if (!b.any) { b.any = true; draw(); } }; c.onpointermove = (e) => { if (e.buttons & 1) dot(e); }; c.onpointerup = () => { p = null; $('pText').focus(); };
  }
  const css = (t) => `brightness(${t.lum}) contrast(${t.con}) saturate(${t.sat}) sepia(${t.sep})`, FRESH = () => ({ lum: 1, con: 1, sat: 1, sep: 0, turn: 0, flip: false, crop: [0, 0, 1, 1] });
  // Recadrer : on trace un rectangle, seule cette partie est gardée
  function frame() {
    const c = $('pMask'), i = $('pImg'), k = c.getContext('2d'); Object.assign(touch, { turn: 0, flip: false, crop: [0, 0, 1, 1] }); preview(); c.width = i.naturalWidth; c.height = i.naturalHeight; c.style.width = i.clientWidth + 'px'; c.style.height = i.clientHeight + 'px'; c.hidden = false; c.classList.add('crop'); let a = null;
    const pos = (e) => { const q = c.getBoundingClientRect(); return [Math.max(0, Math.min(1, (e.clientX - q.left) / q.width)), Math.max(0, Math.min(1, (e.clientY - q.top) / q.height))]; }, show = () => { const [x, y, w, h] = touch.crop, W = c.width, H = c.height; k.clearRect(0, 0, W, H); k.fillStyle = '#000a'; k.fillRect(0, 0, W, H); k.clearRect(x * W, y * H, w * W, h * H); k.strokeStyle = '#fff'; k.lineWidth = Math.max(2, W / 400); k.strokeRect(x * W, y * H, w * W, h * H); }; k.clearRect(0, 0, c.width, c.height);
    c.onpointerdown = (e) => { c.setPointerCapture(e.pointerId); a = pos(e); $('pTools').style.visibility = 'hidden'; }; c.onpointermove = (e) => { if (!a || !(e.buttons & 1)) return; const b = pos(e); touch.crop = [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])]; show(); }; c.onpointerup = c.onpointercancel = () => { a = null; $('pTools').style.visibility = ''; if (!touch) return; if (touch.crop[2] < 0.03 || touch.crop[3] < 0.03) { touch.crop = [0, 0, 1, 1]; k.clearRect(0, 0, c.width, c.height); } };
  }
  function preview() { $('pImg').style.filter = css(touch); const i = $('pImg'), odd = touch.turn % 180, k = odd ? Math.min(i.clientHeight / i.clientWidth, i.clientWidth / i.clientHeight, 1) : 1; i.style.transform = `rotate(${touch.turn}deg) scale(${(touch.flip ? -1 : 1) * k}, ${k})`; }
  const nocrop = () => { touch.crop = [0, 0, 1, 1]; $('pMask').hidden = true; $('pMask').classList.remove('crop'); };
  async function keepTouch() {
    const t = touch, src = shown, m = await pic(await url('read', src.id)), odd = t.turn % 180, [X, Y, w, h] = t.crop, sw = Math.max(16, Math.round(m.naturalWidth * w)), sh = Math.max(16, Math.round(m.naturalHeight * h)), sx = Math.min(m.naturalWidth - sw, Math.round(m.naturalWidth * X)), sy = Math.min(m.naturalHeight - sh, Math.round(m.naturalHeight * Y)), c = document.createElement('canvas'); c.width = odd ? sh : sw; c.height = odd ? sw : sh; const g = c.getContext('2d'); g.filter = css(t); g.translate(c.width / 2, c.height / 2); g.rotate(t.turn * Math.PI / 180); g.scale(t.flip ? -1 : 1, 1); g.drawImage(m, sx, sy, sw, sh, -sw / 2, -sh / 2, sw, sh);
    const o = await api.images('add', { from: src.id, prompt: src.prompt, bytes: await bytes(c) }); all = await api.images('list'); await show(all.find((x) => x.id === o.id));
  }
  function tools() {
    const h = $('pTools'), ed = editing && shown && mode === 'image' && !info.busy, tt = touch && shown && mode === 'image' && !info.busy, k = ed ? 'e' + !!mask + !!mask?.any : tt ? 't' : ''; h.hidden = !k; if (h.dataset.k === k) return; h.dataset.k = k; const b = (t, f, on) => { const x = el('button', '', t); x.type = 'button'; x.onclick = f; if (on != null) x.setAttribute('aria-pressed', on); return x; };
    if (ed) { const r = document.createElement('input'); r.type = 'range'; r.min = 0.015; r.max = 0.16; r.step = 0.005; r.value = mask?.r || 0.05; r.setAttribute('aria-label', 'Taille du pinceau'); r.oninput = () => { mask.r = +r.value; }; h.replaceChildren(b('Toute l’image', () => { mask = null; $('pMask').hidden = true; draw(); }, !mask), b('Peindre une zone', () => { brush(); draw(); }, !!mask), ...(mask ? [r, b('Effacer la zone', () => { brush(); h.dataset.k = ''; draw(); })] : [])); }
    if (tt) { const s = (name, key, lo, hi) => { const l = document.createElement('label'), i = document.createElement('input'); l.textContent = name; i.type = 'range'; i.min = lo; i.max = hi; i.step = 0.01; i.value = touch[key]; i.oninput = () => { touch[key] = +i.value; preview(); }; l.append(i); return l; }; h.replaceChildren(s('Lumière', 'lum', 0.4, 1.8), s('Contraste', 'con', 0.4, 1.8), s('Couleurs', 'sat', 0, 2.2), s('Ambiance chaude', 'sep', 0, 0.8), b('Recadrer', frame), b('Tourner', () => { nocrop(); touch.turn = (touch.turn + 90) % 360; preview(); }), b('Miroir', () => { nocrop(); touch.flip = !touch.flip; preview(); }), b('Remettre à zéro', () => { nocrop(); touch = FRESH(); h.dataset.k = ''; preview(); draw(); }), b('Garder', keepTouch)); h.lastChild.className = 'primary'; }
  }
  $('pEdit').onclick = () => { const on = !editing; stopTools(); editing = on; draw(); if (on) $('pText').value = ''; draw(); $('pText').focus(); };
  $('pTouch').onclick = () => { const on = !touch; stopTools(); if (on) { touch = FRESH(); before = false; } show2(); draw(); };
  const show2 = async () => { if (shown) $('pImg').src = await url('read', before ? shown.from : shown.id); };
  $('pOld').onclick = () => { before = !before; show2(); $('pOld').textContent = before ? 'Voir l’après' : 'Voir l’avant'; draw(); };
  // Un fichier déposé : un plan enregistré s'ouvre en 3D, le reste est une image
  async function drop3(f) { if (!f) return; if (await planner.file(f, mode === 'image').catch((e) => { console.error('fichier', e); return false; })) return draw(); if (mode === 'image') photo(f); }
  async function photo(f) {
    if (!f || !/^image\//.test(f.type)) return; error = ''; const u = URL.createObjectURL(f); try { const m = await pic(u), k = Math.min(1, 3000 / Math.max(m.naturalWidth, m.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(m.naturalWidth * k); c.height = Math.round(m.naturalHeight * k); c.getContext('2d').drawImage(m, 0, 0, c.width, c.height); const o = await api.images('add', { photo: true, prompt: f.name.replace(/\.\w+$/, ''), bytes: await bytes(c) }); all = await api.images('list'); await show(all.find((x) => x.id === o.id)); editing = true; $('pText').value = ''; draw(); $('pText').focus(); } catch (e) { console.error(e); error = 'Cette image ne peut pas être lue.'; draw(); } finally { URL.revokeObjectURL(u); }
  }
  $('pOpen').onclick = () => $('pFile').click(); $('pFile').onchange = (e) => { photo(e.target.files[0]); e.target.value = ''; }; $('paint').addEventListener('paste', (e) => { const f = [...e.clipboardData.files][0]; if (f && mode === 'image') { e.preventDefault(); photo(f); } }); $('canvas').addEventListener('dragover', (e) => e.preventDefault()); $('canvas').addEventListener('drop', (e) => { e.preventDefault(); drop3(e.dataTransfer.files[0]); }); $('plFile').onchange = (e) => { drop3(e.target.files[0]); e.target.value = ''; }; $('plOpen').onclick = () => $('plFile').click();

  const submit = async () => { if (mode === 'plan') { const t = $('pText').value.trim(); if (!t || planner.busy) return; $('pText').value = ''; draw(); const w = planner.ask(t); draw(); await w; return draw(); } return editing && shown ? modify() : create(); };
  api.onImages((s) => { const was = info?.ready; info = { ...s, busy: s.busy || !!(info?.busy && s.step) }; if (open) draw(); if (!was && s.ready && waiting) { const w = waiting; waiting = null; create(w.text, w.kind); } });
  $('pForm').onsubmit = (e) => { e.preventDefault(); info?.busy && mode === 'image' ? api.images('stop') : submit(); };
  $('pText').oninput = draw; $('pText').onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (!info?.busy || mode === 'plan') submit(); } };
  $('pMode').onclick = (e) => { const b = e.target.closest('button'); if (b) setMode(b.dataset.mode); };
  $('pSizes').onclick = (e) => { const b = e.target.closest('[data-size]'); if (b) { size = b.dataset.size; draw(); } };
  $('plEx').append(...['Maison de 100 m² avec 3 chambres et un garage', 'Maison à étage de 150 m², cuisine ouverte et terrasse', 'Étagère de 80 cm avec 3 tablettes'].map((t) => { const b = el('button', '', t); b.type = 'button'; b.onclick = () => { $('pText').value = t; submit(); }; return b; }));
  $('pGet').onclick = async () => { info = { ...info, error: '' }; info.load ? (waiting = null, await api.images('cancelInstall')) : api.images('install'); };
  $('pAgain').onclick = () => shown && create(shown.prompt, shown.size);
  $('pSave').onclick = async () => { if (await api.images('save', shown.id)) flash($('pSave'), 'Enregistrée'); };
  $('pCopy').onclick = async () => { await api.images('copy', shown.id); flash($('pCopy'), 'Copiée'); };
  $('pDel').onclick = async () => { const id = shown.id; all = await api.images('remove', id); drop(id); await show(all[0] || null); };
  const flash = (b, t) => { const old = b.dataset.t ||= b.textContent; b.textContent = t; setTimeout(() => { b.textContent = old; }, 1600); };
  return {
    create, modify, sphere, setMode, refresh() { if (open) draw(); }, get mode() { return mode; }, get shown() { return shown; }, async before() { info = await api.images('state'); all = await api.images('list'); },
    enter() { open = true; $('paint').hidden = false; if (mode === 'plan') planner.enter(); draw(); strip(); if (shown) sphere(); $('pText').focus(); }, leave() { open = false; planner.leave(); $('paint').hidden = true; },
  };
})();
