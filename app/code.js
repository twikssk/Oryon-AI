// Espace Code : fichiers, éditeur (CodeMirror) et IA qui propose des modifications.
globalThis.coder = (() => {
  const cm = CM;
  const LOCAL_MAX = 20000; // au-delà, le modèle local n'a pas la place de relire et réécrire le fichier
  let folder = null, view = null, active = null, shown = false, started = false, targetMenu = null, sureTrash = false, log = [];
  const open = new Map(), expanded = new Set();
  const base = (p) => p.split('/').pop(), dirname = (p) => p.split('/').slice(0, -1).join('/');
  const dirty = (f) => !f.state.doc.eq(f.saved);
  const msg = (t = '') => { $('codeMsg').textContent = t; };
  async function call(action, ...args) {
    const r = await api.code(action, ...args);
    if (r.error) { msg(r.error); return null; }
    msg(); return r.ok ?? {};
  }

  // La sphère, en rouge : au milieu tant qu'aucun fichier n'est ouvert, à peine visible derrière le code ensuite
  const RED = ['#ff2436', '#ff8a5c'];
  function sphere() {
    if (!shown) return; const b = $('work').getBoundingClientRect(); if (!b.width) return;
    const r = Math.min(b.width * 0.24, b.height * 0.19, 190); orb.work({ x: b.left + b.width / 2, y: b.top + b.height * (active ? 0.52 : 0.40), r: active ? r * 1.25 : r, dim: active ? 0.085 : 1, tint: RED });
  }
  new ResizeObserver(sphere).observe($('work'));
  const redraw = window.refresh; // boutons des deux vues (renderer.js)

  // ---------- vues ----------
  const viewer = {
    async before() { if (!started) { started = true; const r = await api.code('info'); folder = r.ok; await drawTree(); } },
    enter() { swap(true); }, leave() { swap(false); }, sphere,
  };
  function swap(on) {
    shown = on; for (const id of ['new', 'list']) $(id).hidden = on;
    $('files').hidden = $('code').hidden = !on;
    (on ? $('askRow') : $('under')).prepend($('model'));
    on ? $('openSettings').before($('corner')) : document.querySelector('main').before($('corner')); // un seul sélecteur de modèle pour les deux vues
    if (!on) return; requestAnimationFrame(sphere); view && active ? view.focus() : $('ask').focus();
  }



  // ---------- arborescence ----------
  async function drawTree() {
    $('folderName').textContent = folder ? folder.name : ''; $('folder').hidden = !folder;
    $('openFolder').textContent = folder ? 'Changer de dossier' : 'Ouvrir un dossier';
    $('tree').replaceChildren(...(folder ? await branch('', 0) : []));
  }
  async function branch(dir, depth) {
    const r = await api.code('list', dir), out = [];
    if (r.error) { if (!dir) msg(r.error); return out; }
    for (const it of r.ok) {
      const b = el('button', 'node' + (it.path === active?.path ? ' on' : '') + (expanded.has(it.path) ? ' open' : ''));
      b.style.paddingLeft = 8 + depth * 13 + 'px'; b.title = it.path; b.dataset.path = it.path;
      b.append(el('i', '', it.dir ? '›' : ''), el('span', '', it.name));
      b.onclick = () => { if (!it.dir) return openFile(it.path); expanded.has(it.path) ? expanded.delete(it.path) : expanded.add(it.path); drawTree(); };
      b.oncontextmenu = (e) => { e.preventDefault(); menu(it, b, e.clientX, e.clientY); };
      out.push(b);
      if (it.dir && expanded.has(it.path)) out.push(...await branch(it.path, depth + 1));
    }
    return out;
  }
  function menu(it, node, x, y) {
    targetMenu = { it, node }; sureTrash = false; $('fTrash').textContent = 'Mettre à la corbeille';
    const m = $('fmenu'); m.showPopover();
    m.style.left = Math.min(x, innerWidth - m.offsetWidth - 8) + 'px'; m.style.top = Math.min(y, innerHeight - m.offsetHeight - 8) + 'px';
  }
  // Champ de saisie dans l'arborescence, pour créer ou renommer.
  function ask4name(value, place, done) {
    const box = el('input', 'rename'); box.value = value; box.setAttribute('aria-label', 'Nom du fichier'); let over = false;
    const end = async (ok) => { if (over) return; over = true; if (ok && box.value.trim() && box.value !== value) await done(box.value.trim()); await drawTree(); };
    box.onkeydown = (e) => { if (e.key === 'Enter') end(true); else if (e.key === 'Escape') end(false); }; box.onblur = () => end(false);
    place(box); box.focus(); box.setSelectionRange(value.lastIndexOf('/') + 1, value.length);
  }
  function newFile(dir = '', text = '', suggestion = '') {
    if (!folder) return pick().then(() => { if (folder) newFile(dir, text, suggestion); });
    ask4name(dir ? dir + '/' : '', (b) => { b.placeholder = 'client.lua'; if (suggestion) b.value = suggestion; $('tree').prepend(b); }, async (name) => {
      const r = await call('create', name, text); if (!r) return;
      for (let d = dirname(r.path); d; d = dirname(d)) expanded.add(d);
      await openFile(r.path);
    });
  }
  async function pick() {
    if ([...open.values()].some(dirty)) return msg('Enregistre tes fichiers avant de changer de dossier.');
    const r = await api.code('pick'); if (!r || r.root === folder?.root) return;
    folder = r; open.clear(); expanded.clear(); active = null; msg(); display(); drawTree();
  }

  // ---------- éditeur ----------
  function make(text, name) {
    return cm.state(text, name, { onSave: save, onChange: (u) => { if (!active) return; active.state = u.state; if (u.docChanged) { drawTabs(); } drawDiff(); drawScope(); } });
  }
  async function openFile(path) {
    if (!open.has(path)) {
      const r = await call('read', path); if (!r) return null;
      const state = make(r.text, path);
      open.set(path, { path, state, saved: state.doc, enc: r.enc, bom: r.bom, crlf: r.crlf, mtime: r.mtime });
    }
    active = open.get(path); display(); return active;
  }
  function display() {
    $('codeEmpty').hidden = !!active; $('editor').hidden = !active; sphere();
    if (active) { view ||= cm.view($('editor')); const f = active; view.setState(f.state); view.focus(); }
    drawTabs(); drawDiff(); drawScope();
    for (const n of $('tree').children) n.classList?.toggle('on', !!active && n.dataset.path === active.path);
  }
  function drawTabs() {
    const files = [...open.values()], n = files.filter(dirty).length;
    api.code('unsaved', n);
    $('saveFile').disabled = !active || !dirty(active);
    $('openTabs').replaceChildren(...files.map((f) => {
      const t = el('div', 'ftab' + (f === active ? ' on' : '')), a = el('button', '', base(f.path) + (dirty(f) ? ' •' : '')), x = el('button', '', '×');
      a.title = f.path; a.onclick = () => { active = f; display(); }; x.setAttribute('aria-label', `Fermer ${base(f.path)}`);
      x.onclick = () => {
        if (dirty(f) && x.textContent === '×') { x.textContent = 'Fermer sans enregistrer ?'; return; }
        open.delete(f.path); if (f === active) active = [...open.values()].at(-1) || null; display();
      };
      t.append(a, x); return t;
    }));
  }
  async function save(force) {
    const f = active; if (!f) return;
    if (cm.pending(view)?.length) return msg('Garde ou refuse d’abord les changements proposés, puis enregistre.');
    const doc = f.state.doc, r = await call('write', { path: f.path, text: doc.toString(), enc: f.enc, bom: f.bom, crlf: f.crlf, mtime: f.mtime, force: force === true });
    if (!r) return;
    if (r.conflict) {
      msg('Ce fichier a été modifié par un autre programme. '); const b = el('button', '', 'Écraser avec ma version'); b.onclick = () => save(true); $('codeMsg').append(b); return;
    }
    f.saved = doc; f.mtime = r.mtime; f.enc = r.enc; drawTabs();
  }
  // Au retour dans l'appli, on recharge les fichiers changés ailleurs s'ils n'ont pas été touchés ici.
  async function recheck() {
    if (!shown || !folder) return;
    for (const f of [...open.values()]) {
      if (dirty(f)) continue;
      const r = await api.code('read', f.path); if (r.error || r.ok.mtime === f.mtime || dirty(f)) continue;
      f.state = make(r.ok.text, f.path); f.saved = f.state.doc; Object.assign(f, { mtime: r.ok.mtime, enc: r.ok.enc, crlf: r.ok.crlf, bom: r.ok.bom });
      if (f === active) view.setState(f.state);
    }
    if (!$('tree').querySelector('input')) drawTree();
  }

  // ---------- modifications proposées ----------
  function drawDiff() {
    const p = active && view ? cm.pending(view) : null;
    if (p && !p.length) { active.before = null; queueMicrotask(() => { if (active && cm.pending(view)?.length === 0) cm.settle(view); }); }
    $('diffBar').hidden = !p?.length;
    if (p?.length) $('diffText').textContent = p.length > 1 ? `${p.length} changements proposés` : '1 changement proposé';
  }
  async function apply(block, target, button) {
    const f = await openFile(target.path); if (!f) return;
    if (cm.pending(view)?.length) return msg('Garde ou refuse d’abord les changements en cours.');
    const old = f.state.doc.toString(); let next;
    if (target.sel) {
      const at = old.slice(target.from, target.from + target.sel.length) === target.sel ? target.from : old.indexOf(target.sel);
      if (at < 0) return msg('La partie sélectionnée a changé depuis. Sélectionne-la à nouveau et redemande.');
      next = old.slice(0, at) + (target.sel.endsWith('\n') ? block : block.replace(/\n$/, '')) + old.slice(at + target.sel.length);
    } else {
      if (old.length > 120 && block.length < old.length * 0.5 && !button.dataset.sure) {
        button.dataset.sure = 1; button.textContent = 'Remplacer quand même';
        return msg('Ce bloc est bien plus court que ton fichier : l’IA n’en a peut-être donné qu’un morceau. « Insérer » le place au curseur.');
      }
      next = old.endsWith('\n') || !old ? block : block.replace(/\n$/, '');
    }
    if (next === old) return msg('Aucun changement : le fichier est déjà comme ça.');
    msg(); f.before = old;
    if (!cm.propose(view, next)) cm.settle(view);
    drawDiff();
  }
  function insert(block) {
    const s = view.state.selection.main;
    view.dispatch({ changes: { from: s.from, to: s.to, insert: block }, selection: { anchor: s.from + block.length }, scrollIntoView: true }); view.focus();
  }

  // ---------- IA ----------
  function selection() { const s = active?.state.selection.main; return s && !s.empty ? s : null; }
  function drawScope() {
    const s = selection();
    const [x, y] = s ? [s.from, s.to].map((n) => active.state.doc.lineAt(n).number) : [];
    $('scope').textContent = !active ? 'Aucun fichier ouvert' : base(active.path) + (!s ? '' : x === y ? `, sélection ligne ${x}` : `, sélection lignes ${x} à ${y}`);
  }
  function refresh() {
    if (!started) return;
    $('askGo').textContent = busy ? 'Arrêter' : 'Demander'; $('askGo').disabled = !busy && (!canSend() || !$('ask').value.trim());
  }
  const fence = (t) => { let f = '```'; while (t.includes(f)) f += '`'; return f; };
  const quote = (t, p) => { const f = fence(t); return `${f}${p.split('.').pop()}\n${t}${t.endsWith('\n') ? '' : '\n'}${f}`; };
  function bubble(node, m, target) {
    fillBot(node, m);
    if (m.note) return; // boutons seulement une fois la réponse finie
    node.querySelectorAll('pre').forEach((pre) => {
      const block = pre.querySelector('code')?.textContent; if (!block) return;
      const acts = el('div', 'acts'), add = (t, f) => { const b = el('button', '', t); b.onclick = () => f(b); acts.append(b); };
      if (target) add('Appliquer', (b) => apply(block, target, b));
      if (block.length < 1e6) add(active ? 'Insérer' : 'Créer le fichier', () => (active ? insert(block) : newFile('', block, 'script.' + ({ javascript: 'js', python: 'py', typescript: 'ts' }[m.lang] || m.lang || 'lua'))));
      pre.append(acts);
    });
  }
  async function send() {
    const text = $('ask').value.trim(); if (!text || busy || !canSend()) return;
    const f = active, s = selection(), all = f?.state.doc.toString() ?? '', sel = s && all.slice(s.from, s.to);
    const small = online() ? 200000 : LOCAL_MAX;
    if ((sel || all).length > small) return msg(online() ? 'Ce fichier est trop long. Sélectionne la partie à modifier.' : 'Ce fichier est trop long pour un modèle local. Sélectionne la partie à modifier, ou choisis un modèle en ligne.');
    msg();
    let sent = '';
    if (f && sel) sent = (all.length <= small ? `Fichier ${f.path}, pour le contexte :\n${quote(all, f.path)}\n\n` : `Extrait de ${f.path}.\n\n`) + `Partie sélectionnée, la seule à modifier. Dans le bloc de code, renvoie uniquement cette partie :\n${quote(sel, f.path)}\n\n`;
    else if (f && all.trim()) sent = `Fichier ${f.path} :\n${quote(all, f.path)}\n\n`;
    else if (f) sent = `Le fichier ${f.path} est vide.\n\n`;
    const target = f && { path: f.path, sel, from: s?.from };
    // Les anciens échanges restent courts : le fichier actuel fait foi.
    const past = log.slice(-4).map((m) => ({ role: m.role, content: m.content.replace(/```[\s\S]*?```/g, '[code]').slice(0, 1500) || '…' }));
    const user = { role: 'user', content: text }, reply = { role: 'assistant', content: '', note: 'Réflexion…' };
    log.push(user, reply); $('ask').value = '';
    const box = $('talkLog'), node = el('div', 'bot'); box.append(draw(user), node);
    let queued = false;
    const paint = () => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; const stick = box.scrollHeight - box.scrollTop - box.clientHeight < 120; bubble(node, reply, target); if (stick) box.scrollTop = box.scrollHeight; }); };
    paint(); box.scrollTop = box.scrollHeight;
    const id = crypto.randomUUID(), asked = settings.model;
    busy = { id, on(m) { if (m.type === 'text') { reply.content += m.data; reply.note = 'Écriture en cours…'; paint(); } } };
    redraw();
    orb.set({ mode: 'think' }); // la sphère s'active pendant qu'il écrit
    const r = await api.chat({ id, model: asked, messages: [...past, { role: 'user', content: sent + text }], code: true });
    busy = null; if (r.text?.length > reply.content.length) reply.content = r.text; reply.note = ''; orb.set({ mode: 'idle' });
    reply.lang = reply.content.match(/^```(\w+)/m)?.[1];
    if (!r.ok) reply.error = `Pas de réponse : ${r.error}`;
    else if (r.stopped) reply.error = 'Réponse arrêtée : le code est peut-être incomplet.';
    else if (r.cut) reply.error = 'La réponse a été coupée car trop longue. Sélectionne une partie du fichier et redemande.';
    else if (!reply.content) reply.error = 'Réponse vide. Reformule ou réessaie.';
    if (reply.content && metaOf(asked, r)) reply.meta = metaOf(asked, r);
    paint(); redraw();
  }

  $('openFolder').onclick = pick; $('newFile').onclick = () => newFile(); $('saveFile').onclick = () => save();
  $('diffYes').onclick = () => { active.before = null; cm.settle(view); drawDiff(); view.focus(); };
  $('diffNo').onclick = () => { const t = active.before; cm.settle(view); if (t != null) view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: t } }); active.before = null; drawDiff(); };
  $('fNew').onclick = () => { $('fmenu').hidePopover(); const { it } = targetMenu; newFile(it.dir ? it.path : dirname(it.path)); };
  $('fReveal').onclick = () => { $('fmenu').hidePopover(); call('reveal', targetMenu.it.path); };
  $('fRename').onclick = () => {
    $('fmenu').hidePopover(); const { it, node } = targetMenu;
    ask4name(it.name, (b) => node.replaceWith(b), async (name) => {
      const r = await call('rename', it.path, name); if (!r) return;
      for (const f of [...open.values()]) if (f.path === it.path || f.path.startsWith(it.path + '/')) { open.delete(f.path); f.path = r.path + f.path.slice(it.path.length); open.set(f.path, f); }
      drawTabs(); drawScope();
    });
  };
  $('fTrash').onclick = async () => {
    if (!sureTrash) { sureTrash = true; $('fTrash').textContent = 'Confirmer'; return; }
    $('fmenu').hidePopover(); const { it } = targetMenu; if (!(await call('trash', it.path))) return;
    for (const p of [...open.keys()]) if (p === it.path || p.startsWith(it.path + '/')) { if (open.get(p) === active) active = null; open.delete(p); }
    active ||= [...open.values()].at(-1) || null; display(); drawTree();
  };
  $('askForm').onsubmit = (e) => { e.preventDefault(); busy ? api.stop(busy.id) : send(); };
  $('ask').oninput = () => { const i = $('ask'); i.style.height = 'auto'; i.style.height = i.scrollHeight + 'px'; refresh(); };
  $('ask').onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (!busy) send(); } };
  addEventListener('keydown', (e) => { if (shown && (e.ctrlKey || e.metaKey) && e.key === 's' && !e.defaultPrevented) { e.preventDefault(); save(); } });
  addEventListener('focus', recheck);
  return { refresh, view: viewer };
})();
