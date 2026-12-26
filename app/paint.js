// Espace Images : on décrit, la sphère violette travaille, l'image apparaît à sa place.
globalThis.painter = (() => {
  const TINT = ['#a03cff', '#ff7ad9'], urls = new Map(); let all = [], shown = null, info = null, open = false, size = 'carre', waiting = null, error = '';
  const url = async (kind, id) => { const k = kind + id; if (!urls.has(k)) urls.set(k, URL.createObjectURL(new Blob([await api.images(kind, id)], { type: kind === 'read' ? 'image/png' : 'image/jpeg' }))); return urls.get(k); };
  const drop = (id) => ['read', 'thumb'].forEach((k) => { if (urls.has(k + id)) { URL.revokeObjectURL(urls.get(k + id)); urls.delete(k + id); } });
  function sphere() {
    if (!open) return; const b = $('canvas').getBoundingClientRect(); if (!b.width) return;
    const behind = shown && !info?.busy, r = Math.min(b.width * 0.22, b.height * 0.29, 210); orb.work({ x: b.left + b.width / 2, y: b.top + b.height * 0.5, r: behind ? r * 1.5 : r, dim: behind ? 0.35 : 1, tint: TINT });
  }
  new ResizeObserver(sphere).observe($('canvas'));
  function draw() {
    if (!info) return; const setup = !info.ready, busy = info.busy;
    $('pSetup').hidden = !setup || busy; $('pBar').hidden = setup;
    $('pSetupText').textContent = !info.supported ? 'La création d’images n’est pas disponible sur cette machine.' : info.load ? `${info.load.label}… ${info.load.percent} %` : info.error || `Pour créer des images sur ta machine, il faut télécharger un modèle, une seule fois : ${info.size.toFixed(1).replace('.', ',')} Go. C’est gratuit, et rien ne part en ligne ensuite.`;
    $('pGet').hidden = !info.supported; $('pGet').textContent = info.load ? 'Annuler' : info.error ? 'Réessayer' : 'Télécharger'; $('pLoad').hidden = !info.load; $('pLoad').value = info.load?.percent || 0;
    $('pGo').textContent = busy ? 'Arrêter' : 'Créer'; $('pGo').disabled = !busy && !$('pText').value.trim();
    $('pMsg').textContent = busy ? info.step || 'Je prépare…' : error; $('pMsg').classList.toggle('bad', !busy && !!error); $('pProg').hidden = !busy; $('pProg').value = info.percent || 0;
    $('pShow').hidden = !shown || busy || setup; $('pHello').hidden = !!shown || busy || setup; document.querySelectorAll('#pSizes button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.size === size)); sphere();
  }
  async function show(i) { shown = i; error = ''; if (i) { const u = await url('read', i.id); if (shown !== i) return; $('pImg').src = u; $('pImg').alt = i.prompt; $('pCap').textContent = i.prompt; $('pImg').animate([{ opacity: 0, filter: 'blur(24px)', scale: .82 }, { opacity: 1, filter: 'none', scale: 1 }], { duration: 700, easing: 'ease-out' }); } draw(); strip(); }
  function strip() {
    $('pStrip').replaceChildren(...all.slice(0, 60).map((i) => { const b = el('button', i.id === shown?.id ? 'on' : ''), m = document.createElement('img'); b.title = i.prompt; b.setAttribute('aria-label', i.prompt); m.alt = ''; url('thumb', i.id).then((u) => { m.src = u; }, () => b.remove()); b.append(m); b.onclick = () => show(i); return b; }));
  }
  async function create(text = $('pText').value, kind = size) {
    text = text.trim(); if (!text || info?.busy) return; $('pText').value = text; size = kind; error = '';
    info = await api.images('state'); if (!info.ready) { waiting = { text, kind }; if (info.supported && !info.load) error = ''; return draw(); } // gardé pour la fin du téléchargement
    info.busy = true; orb.set({ mode: 'think' }); draw(); const r = await api.images('create', { prompt: text, size: kind }).catch((e) => ({ error: String(e.message || e) }));
    info = await api.images('state'); orb.set({ mode: 'idle' }); if (r.image) { all = await api.images('list'); await show(r.image); } else { error = r.error || ''; draw(); }
  }
  api.onImages((s) => { const was = info?.ready; info = { ...s, busy: s.busy || !!(info?.busy && s.step) }; if (open) draw(); if (!was && s.ready && waiting) { const w = waiting; waiting = null; create(w.text, w.kind); } });
  $('pForm').onsubmit = (e) => { e.preventDefault(); info?.busy ? api.images('stop') : create(); };
  $('pText').oninput = draw; $('pText').onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (!info?.busy) create(); } };
  $('pSizes').onclick = (e) => { const b = e.target.closest('button'); if (b) { size = b.dataset.size; draw(); } };
  $('pGet').onclick = async () => { info = { ...info, error: '' }; info.load ? (waiting = null, await api.images('cancelInstall')) : api.images('install'); };
  $('pAgain').onclick = () => shown && create(shown.prompt, shown.size);
  $('pSave').onclick = async () => { if (await api.images('save', shown.id)) flash($('pSave'), 'Enregistrée'); };
  $('pCopy').onclick = async () => { await api.images('copy', shown.id); flash($('pCopy'), 'Copiée'); };
  $('pDel').onclick = async () => { const id = shown.id; all = await api.images('remove', id); drop(id); await show(all[0] || null); };
  const flash = (b, t) => { const old = b.dataset.t ||= b.textContent; b.textContent = t; setTimeout(() => { b.textContent = old; }, 1600); };
  return {
    create, sphere, async before() { info = await api.images('state'); all = await api.images('list'); },
    enter() { open = true; $('paint').hidden = false; draw(); strip(); if (shown) sphere(); $('pText').focus(); }, leave() { open = false; $('paint').hidden = true; },
  };
})();
