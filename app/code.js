// Espace Code : fichiers, éditeur (CodeMirror) et IA qui propose des modifications.
globalThis.coder = (() => {
  const cm = CM;
  const localMax = () => (/qwen4/.test(settings.model === 'auto' ? '' : settings.model) ? 60000 : 20000); // au-delà, le modèle local n'a pas la place de relire et réécrire le fichier
  let folder = null, view = null, active = null, shown = false, started = false, targetMenu = null, sureTrash = false;
  let sessions = [], cur = null, live = null; // une session : sa discussion, son dossier et ses fichiers ouverts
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
  function sphere() {
    if (!shown) return; const b = $('work').getBoundingClientRect(); if (!b.width) return;
    const r = Math.min(b.width * 0.24, b.height * 0.19, 190); orb.work({ x: b.left + b.width / 2, y: b.top + b.height * (active ? 0.52 : 0.40), r: active || ghost ? r * 1.25 : r, dim: active || ghost ? 0.085 : 1, who: 'code' });
  }
  new ResizeObserver(sphere).observe($('work'));
  const redraw = window.refresh; // boutons des deux vues (renderer.js)

  // ---------- vues ----------
  const viewer = {
    async before() { if (!started) { started = true; const r = await api.code('info'); folder = r.ok; await wake(); await drawTree(); } },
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
    const mark = ++drawing, rows = !folder ? [] : all ? await branch('', 0) : await mineOnly(); if (mark !== drawing) return; // un dessin plus récent a pris la suite
    $('tree').replaceChildren(...rows); if (!folder) return;
    if (!all && !rows.length) $('tree').append(el('p', 'treeHint', 'Le fichier que tu fais apparaîtra ici.'));
    const b = el('button', 'treeAll', all ? 'Voir seulement mes fichiers' : 'Voir tout le dossier'); b.type = 'button'; b.onclick = () => { all = !all; drawTree(); }; $('tree').append(b);
  }
  // Par défaut : seulement les fichiers de cette session, ceux qu'Oryon a écrits et ceux qui sont ouverts
  let all = false, drawing = 0;
  function row(it, depth) {
    const b = el('button', 'node' + (it.path === active?.path ? ' on' : '') + (expanded.has(it.path) ? ' open' : '')); b.style.paddingLeft = 8 + depth * 13 + 'px'; b.title = it.path; b.dataset.path = it.path; b.append(el('i', '', it.dir ? '›' : ''), el('span', '', it.name));
    b.onclick = () => { if (!it.dir) return openFile(it.path); expanded.has(it.path) ? expanded.delete(it.path) : expanded.add(it.path); drawTree(); };
    b.oncontextmenu = (e) => { e.preventDefault(); menu(it, b, e.clientX, e.clientY); }; return b;
  }
  async function mineOnly() {
    const made = (cur?.messages || []).filter((m) => m.made?.root === folder.root).flatMap((m) => m.made.files), want = [...new Set([...made, ...open.keys()])], there = new Map(), out = [];
    for (const p of want) { const d = dirname(p); if (!there.has(d)) { const r = await api.code('list', d); there.set(d, new Set((r.ok || []).map((x) => x.path))); } if (there.get(d).has(p) || open.has(p)) out.push(row({ path: p, name: want.some((q) => q !== p && base(q) === base(p)) ? p : base(p), dir: false }, 0)); }
    return out;
  }
  async function branch(dir, depth) {
    const r = await api.code('list', dir), out = [];
    if (r.error) { if (!dir) msg(r.error); return out; }
    for (const it of r.ok) {
      out.push(row(it, depth));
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
    folder = r; open.clear(); expanded.clear(); active = null; all = true; msg(); display(); drawTree(); if (cur) cur.root = folder.root; keepAll();
  }

  // ---------- sessions ----------
  const fresh = () => ({ id: crypto.randomUUID(), title: '', at: Date.now(), root: folder?.root || '', dir: folder?.name || '', files: [], file: '', messages: [] });
  let saving = 0; const store = () => { clearTimeout(saving); saving = 0; sessions.sort((a, b) => b.at - a.at); return api.code('keepSessions', sessions.map(({ messages, ...s }) => ({ ...s, messages: messages.map(({ note, ...m }) => (note ? { ...m, error: 'Réponse interrompue.' } : m)) }))); };
  function keepAll() { // retient où on en est ; une session vide n'est pas gardée
    if (!cur) return; const at = cur.root || open.size ? folder : null; Object.assign(cur, { root: at?.root || '', dir: at?.name || '', files: [...open.keys()], file: active?.path || '' }); if (!cur.messages.length) return;
    if (!sessions.includes(cur)) sessions.unshift(cur); clearTimeout(saving); saving = setTimeout(store, 400);
  }
  async function wake() { const l = await api.code('sessions'); sessions = l.filter((s) => s?.id && Array.isArray(s.messages)); for (const s of sessions) { if (s.title === ALONE) s.title = 'Image'; for (const m of s.messages) if (m.images && m.content === ALONE) m.content = ''; } cur = sessions[0] || fresh(); if (cur.messages.length) await reopen(cur, true); show(); }
  async function reopen(s, quiet) { // remet le dossier et les fichiers de la session
    if (s.root && s.root !== folder?.root) {
      if ([...open.values()].some(dirty)) { msg('Enregistre tes fichiers avant de changer de session : elle est dans un autre dossier.'); return false; }
      const r = await api.code('goto', s.root); if (r.error) { if (!quiet) msg(r.error); return true; } folder = r.ok; open.clear(); expanded.clear(); active = null; display(); await drawTree();
    }
    if (!s.root) { if ([...open.values()].some(dirty)) { msg('Enregistre tes fichiers avant de changer de session.'); return false; } open.clear(); active = null; display(); } // née sans fichier : on repart de la discussion
    if (s.root && s.root === folder?.root) { tidy(s.files || []); const want = s.file; for (const p of s.files || []) if (!open.has(p)) { const r = await api.code('read', p); if (!r.error) { const state = make(r.ok.text, p); open.set(p, { path: p, state, saved: state.doc, enc: r.ok.enc, bom: r.ok.bom, crlf: r.ok.crlf, mtime: r.ok.mtime }); } } active = open.get(want) || active || [...open.values()].at(-1) || null; display(); }
    return true;
  }
  const tidy = (keepers = []) => { for (const [p, f] of [...open]) if (!dirty(f) && !keepers.includes(p)) open.delete(p); if (active && !open.has(active.path)) active = [...open.values()].at(-1) || null; }; // chaque session n'a que ses fichiers ; ce qui n'est pas enregistré reste ouvert
  const nameOf = (s) => s.title || 'Nouvelle session';
  function show() { // la discussion de la session en cours
    $('sessName').textContent = nameOf(cur); const box = $('talkLog');
    box.replaceChildren(...cur.messages.map((m) => { if (m.role === 'user') return draw(m); const node = el('div', 'bot'); if (live?.m === m) live.node = node; bubble(node, m, m.target); return node; }));
    if (!cur.messages.length) box.append(el('p', 'sessHint', 'Nouvelle session. Demande un script, ou ouvre un fichier pour le modifier.')); box.scrollTop = box.scrollHeight;
  }
  async function adopt(c) {
    const s = { ...fresh(), root: '', dir: '', from: c.id, title: titleOf(c).slice(0, 80), at: Date.now(), messages: c.messages.filter((m) => ['user', 'assistant'].includes(m.role) && m.content).map((m) => ({ role: m.role, content: m.content, ...(m.images && { images: m.images }), ...(m.meta && { meta: m.meta }), ...(m.role === 'assistant' && { lang: m.content.match(/^```(\w+)/m)?.[1] }) })) };
    await go(s); if (cur === s) { sessions.unshift(s); store(); }
  }
  async function go(s) { $('sessPop').hidePopover(); if (s === cur) return; keepAll(); msg(); if (!(await reopen(s))) return; cur = s; all = false; show(); drawTree(); $('ask').focus(); }
  function start() { if ($('sessPop').matches(':popover-open')) $('sessPop').hidePopover(); if (cur && !cur.messages.length) return $('ask').focus(); keepAll(); tidy(); cur = fresh(); all = false; msg(); display(); show(); drawTree(); $('ask').focus(); }
  function drawSessions() {
    const p = $('sessPop'), l = [...sessions].sort((a, b) => b.at - a.at); p.replaceChildren(el('h2', '', 'Sessions')); if (!l.length) p.append(el('p', 'sessHint', 'Aucune session pour l’instant. Elle se garde toute seule dès ta première demande.'));
    for (const s of l) {
      const row = el('div', 'sess' + (s === cur ? ' on' : '')), b = el('button', 'open'), pen = pict('pen', 'button', `Renommer ${nameOf(s)}`), bin = pict('bin', 'button', `Supprimer ${nameOf(s)}`); b.append(el('b', '', nameOf(s)), el('small', '', [live && s.messages.includes(live.m) ? 'Écrit en ce moment…' : when(s.at), s.dir].filter(Boolean).join(' · '))); b.onclick = () => go(s); if (s === cur) b.setAttribute('aria-current', 'true');
      pen.onclick = () => { const i = el('input', 'rename'); i.value = nameOf(s); i.maxLength = 80; i.setAttribute('aria-label', 'Nouveau nom'); let over = false; const end = (ok) => { if (over) return; over = true; if (ok && i.value.trim()) { s.title = i.value.trim(); store(); if (s === cur) $('sessName').textContent = s.title; } drawSessions(); }; i.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); end(true); } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); end(false); } }; i.onblur = () => end(true); b.replaceWith(i); i.focus(); i.select(); };
      bin.onclick = () => { if (!row.dataset.sure) { row.dataset.sure = 1; const y = el('button', 'sure', 'Supprimer ?'); y.onclick = bin.onclick; bin.replaceWith(y); y.focus(); return; } if (live && s.messages.includes(live.m)) api.stop(busy?.id); sessions = sessions.filter((x) => x !== s); if (s === cur) { cur = fresh(); show(); } store(); drawSessions(); };
      row.append(b, pen, bin); p.append(row);
    }
    // Le code demandé dans « Discuter » : on en fait une session, sans toucher à la discussion d'origine.
    const had = new Set(sessions.map((s) => s.from)), past = chats.filter((c) => c.id !== 'demo' && !had.has(c.id) && c.messages.some((m) => m.role === 'assistant' && /```\w*\n/.test(m.content || ''))).sort((a, b) => lastAt(b) - lastAt(a));
    if (past.length) p.append(el('h2', '', 'Code fait dans Discuter'));
    for (const c of past) { const row = el('div', 'sess'), b = el('button', 'open'); b.append(el('b', '', titleOf(c)), el('small', '', `${when(lastAt(c))} · à reprendre ici`)); b.onclick = () => adopt(c); row.append(b); p.append(row); }
  }
  $('sessOpen').onclick = () => { const p = $('sessPop'); if (p.matches(':popover-open')) return p.hidePopover(); drawSessions(); p.showPopover(); const r = $('sessBar').getBoundingClientRect(); p.style.left = r.left + 8 + 'px'; p.style.top = r.bottom + 4 + 'px'; p.style.width = r.width - 16 + 'px'; };
  $('sessNew').onclick = start; addEventListener('beforeunload', () => { if (saving) store(); });

  // ---------- éditeur ----------
  function make(text, name) {
    return cm.state(text, name, { onSave: save, onChange: (u) => { if (!active || ghost) return; active.state = u.state; if (u.docChanged) { drawTabs(); } drawDiff(); drawScope(); } });
  }
  async function openFile(path) {
    if (!open.has(path)) {
      const r = await call('read', path); if (!r) return null;
      const state = make(r.text, path);
      open.set(path, { path, state, saved: state.doc, enc: r.enc, bom: r.bom, crlf: r.crlf, mtime: r.mtime });
    }
    active = open.get(path); display(); return active;
  }
  // ---------- écriture en direct ----------
  // Pendant qu'Oryon écrit, l'éditeur montre un brouillon : les nouvelles lignes remplacent les anciennes au fur et à mesure.
  // Le vrai fichier n'est enregistré qu'à la fin, quand le code est complet.
  let ghost = null;
  function write(text, request, target, f) {
    if (ghost?.off || (active && view && cm.pending(view)?.length)) return; const b = creer.live(text, request); if (!b || (target && !creer.fits(b.ext, target.path))) return;
    if (!ghost || ghost.at !== b.at) {
      const old = target && f ? f.state.doc.toString() : '', from = target?.sel ? target.from : 0, name = target ? target.path : b.name; ghost = { at: b.at, name, done: '', pos: from, stop: target?.sel ? from + target.sel.length : old.length };
      $('codeEmpty').hidden = true; $('editor').hidden = false; $('editor').classList.add('writing'); view ||= cm.view($('editor')); view.setState(make(old, name)); view.contentDOM.blur(); drawTabs(); sphere();
    }
    if (!b.code.startsWith(ghost.done)) return; const add = b.code.slice(ghost.done.length); if (!add) return; ghost.done = b.code;
    const doc = view.state.doc, lines = add.split('\n').length - 1; let to = ghost.pos; for (let i = 0; i < lines && to < ghost.stop; i++) { const l = doc.lineAt(to); to = Math.min(ghost.stop, l.to + 1); }
    view.dispatch({ changes: { from: ghost.pos, to, insert: add }, selection: { anchor: ghost.pos + add.length }, scrollIntoView: true }); ghost.stop += add.length - (to - ghost.pos); ghost.pos += add.length;
  }
  function endWrite() { if (!ghost) return; const off = ghost.off; ghost = null; $('editor').classList.remove('writing'); if (!off) display(true); else drawTabs(); }

  function display(quiet) {
    if (ghost) { ghost.off = true; $('editor').classList.remove('writing'); } // il regarde un autre fichier : on le laisse tranquille
    $('codeEmpty').hidden = !!active; $('editor').hidden = !active; sphere();
    if (active) { view ||= cm.view($('editor')); const f = active; view.setState(f.state); if (quiet !== true) view.focus(); }
    drawTabs(); drawDiff(); drawScope(); if (!all && folder && !$('tree').querySelector('input')) drawTree();
    for (const n of $('tree').children) n.classList?.toggle('on', !!active && n.dataset.path === active.path);
  }
  function drawTabs() {
    const files = [...open.values()], n = files.filter(dirty).length;
    api.code('unsaved', n);
    $('saveFile').disabled = !active || !dirty(active);
    const inks = ghost && !ghost.off, ink = inks && !open.has(ghost.name) ? [Object.assign(el('div', 'ftab on ink'), { textContent: base(ghost.name) })] : [];
    $('openTabs').replaceChildren(...ink, ...files.map((f) => {
      const t = el('div', 'ftab' + ((inks ? f.path === ghost.name : f === active) ? ' on' : '') + (inks && f.path === ghost.name ? ' ink' : '')), a = el('button', '', base(f.path) + (dirty(f) ? ' •' : '')), x = el('button', '', '×');
      a.title = f.path; a.onclick = () => { active = f; display(); }; x.setAttribute('aria-label', `Fermer ${base(f.path)}`);
      x.onclick = () => {
        if (dirty(f) && x.textContent === '×') { x.textContent = 'Fermer sans enregistrer ?'; return; }
        open.delete(f.path); if (f === active) active = [...open.values()].at(-1) || null; display();
      };
      t.append(a, x); return t;
    }));
  }
  async function save(force) {
    const f = active; if (!f) return; if (ghost) return msg('Oryon écrit : le fichier s’enregistre tout seul à la fin.');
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
    if (!shown || !folder || ghost) return;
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

  // ---------- le code devient un fichier, sans rien demander ----------
  // Avant d'enregistrer : vérifier, et corriger s'il y a des erreurs
  async function mend(chat, m, text, target, { isNew, f, all: sent }, paint) {
    if (creer.asks(text)) return; let files = [], code = ''; const fit = (t, like) => (like.endsWith('\n') || !like ? t : t.replace(/\n$/, ''));
    if (target && f && f.path === target.path) { code = creer.mainFor(m.content, f.path); if (!code || (!target.sel && sent.length > 120 && code.length < sent.length * 0.5)) return; files = [{ name: f.path, text: target.sel ? sent.slice(0, target.from) + fit(code, target.sel) + sent.slice(target.from + target.sel.length) : fit(code, sent) }]; }
    else if (!target && (isNew || !chat.messages.some((x) => x.made))) files = creer.parse(m.content, isNew ? text : chat.title).map(({ name, text: t }) => ({ name, text: t })); if (!files.length) return;
    let exist = []; if (target && folder) { const dir = dirname(f.path), l = await api.code('list', dir); if (l.ok) exist = (l.ok.items || l.ok).map((x) => x.path); }
    const id = crypto.randomUUID(); busy = { id, on(x) { if (x.type === 'step') { m.note = x.data; paint(); } } }; m.note = 'Je vérifie le code…'; paint(); redraw(); orb.set({ mode: 'think' });
    const r = await api.soin({ id, model: settings.model, question: text, files, exist, ...(target && { old: sent }) }).catch(() => null); busy = null; m.note = ''; orb.set({ mode: 'idle' }); if (!r || r.state === 'non') return; const { files: done, ...rest } = r; m.check = rest;
    if (done) { m.fixed = {}; for (const x of done) { const old = files.find((y) => y.name === x.name); if (!old || old.text === x.text) continue; m.fixed[x.name] = x.text; if (!target?.sel) m.content = creer.swap(m.content, target ? code : old.text, x.text); } }
  }
  async function deliver(chat, m, text, target, { isNew, root, f, all: sent }) {
    if (creer.asks(text)) return; const here = chat === cur;
    if (target && f && f.path === target.path) { // le fichier ouvert est modifié directement, avec un bouton pour revenir en arrière
      const old = f.state.doc.toString(), code = creer.mainFor(m.content, f.path); if (!code || !here || open.get(f.path) !== f || old !== sent || (active === f && !ghost && cm.pending(view)?.length)) return; const fit = (t, like) => (like.endsWith('\n') || !like ? t : t.replace(/\n$/, ''));
      if (!target.sel && old.length > 120 && code.length < old.length * 0.5) return msg('Oryon n’a donné qu’un morceau du code : je n’ai pas touché à ton fichier. « Insérer » le place au curseur.');
      const own = target.sel ? old.slice(0, target.from) + fit(code, target.sel) + old.slice(target.from + target.sel.length) : fit(code, old), next = m.fixed?.[f.path] ?? own; if (next === old) return;
      const w = await api.code('write', { path: f.path, text: next, enc: f.enc, bom: f.bom, crlf: f.crlf, mtime: f.mtime }); if (w.error || w.ok.conflict) return msg(w.error || 'Ce fichier a été modifié par un autre programme : je n’y ai pas touché.');
      f.state = make(next, f.path); f.saved = f.state.doc; f.mtime = w.ok.mtime; f.enc = w.ok.enc; if (!ghost && active === f) { view.setState(f.state); drawTabs(); } m.before = old; m.made = { root: folder.root, dir: folder.name, files: [f.path], changed: true }; if (/\.[cm]?js$/i.test(f.path)) await follow(m, f.path, next); return;
    }
    if (target || !(isNew || !chat.messages.some((x) => x.made))) return; const list = creer.parse(m.content, isNew ? text : chat.title); if (!list.length) return; for (const x of list) if (m.fixed?.[x.name] && !x.extra) x.text = m.fixed[x.name];
    const k = await api.code('make', { root, files: list, group: creer.slug(isNew ? text : chat.title) }); if (k.error) { m.error = `Le fichier n’a pas pu être créé : ${k.error}`; return; } m.made = { ...k.ok, ...(list.next && { next: list.next }) }; const show1 = k.ok.files.filter((_, i) => !list[i]?.extra); chat.root ||= k.ok.root; chat.dir ||= k.ok.dir;
    if (!here || chat !== cur) { chat.files = [...new Set([...(chat.files || []), ...show1])]; chat.file = k.ok.files[0]; return; }
    if (folder?.root !== k.ok.root) { if ([...open.values()].some(dirty)) return; const g = await api.code('goto', k.ok.root); if (g.error) return; folder = g.ok; open.clear(); expanded.clear(); active = null; }
    for (const p of k.ok.files) for (let d = dirname(p); d; d = dirname(d)) expanded.add(d); for (const p of [...show1].reverse()) await openFile(p); all = false; await drawTree(); $('ask').focus();
  }
  // Le reste du projet suit le fichier modifié : package.json, .env et lancer.bat, sans jamais écraser ce qui existe
  async function follow(m, p, text) {
    const at = dirname(p), full = (n) => (at ? `${at}/${n}` : n), r = await api.code('read', full('package.json')); const did = [];
    if (r.ok) { const t = projet.sync(base(p), text, r.ok.text); if (t) { const w = await api.code('write', { path: full('package.json'), text: t, enc: r.ok.enc, bom: r.ok.bom, crlf: r.ok.crlf, mtime: r.ok.mtime }); if (w.ok && !w.ok.conflict) did.push('package.json mis à jour'); } }
    const list = projet.complete([{ name: base(p), text }]); if (!list.next || !/\.login\s*\(|\.listen\s*\(|\.launch\s*\(/.test(text)) { if (did.length) m.made.also = did; return; }
    for (const f of list.filter((x) => x.extra)) { const c = await api.code('create', full(f.name), f.text); if (c.ok) { did.push(`${f.name} créé`); m.made.files.push(full(f.name)); } } if (did.length) { m.made.also = did; m.made.next = list.next; await recheck(); }
  }
  async function undo(m) { // revient au fichier d'avant cette réponse
    const p = m.made.files[0]; if (m.made.root !== folder?.root) return msg('Ce fichier est dans un autre dossier.'); const f = await openFile(p); if (!f) return; if (dirty(f)) return msg('Enregistre d’abord tes changements.');
    const w = await call('write', { path: p, text: m.before, enc: f.enc, bom: f.bom, crlf: f.crlf, mtime: f.mtime }); if (!w) return; if (w.conflict) return msg('Ce fichier a été modifié par un autre programme.'); f.state = make(m.before, p); f.saved = f.state.doc; f.mtime = w.mtime; view.setState(f.state); drawTabs(); drawDiff(); m.made.undone = true; delete m.before; store(); show();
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
    $('askGo').textContent = busy ? 'Arrêter' : 'Demander'; $('askGo').disabled = !busy && (!canSend() || pieces.code.busy || (!$('ask').value.trim() && !pieces.code.any));
  }
  const fence = (t) => { let f = '```'; while (t.includes(f)) f += '`'; return f; };
  const quote = (t, p) => { const f = fence(t); return `${f}${p.split('.').pop()}\n${t}${t.endsWith('\n') ? '' : '\n'}${f}`; };
  function bubble(node, m, target) {
    fillBot(node, m); if (m.made && m.made.changed) { node.querySelector('.made')?.remove(); node.append(...creer.badge(m, () => undo(m))); }
    if (m.note) return; // boutons seulement une fois la réponse finie
    node.querySelectorAll('pre').forEach((pre) => {
      const block = pre.querySelector('code')?.textContent; if (!block) return;
      const acts = el('div', 'acts'), add = (t, f) => { const b = el('button', '', t); b.onclick = () => f(b); acts.append(b); };
      if (target) add('Appliquer', (b) => apply(block, target, b));
      if (block.length < 1e6) add(active ? 'Insérer' : 'Créer le fichier', () => (active ? insert(block) : newFile('', block, 'script.' + ({ javascript: 'js', python: 'py', typescript: 'ts' }[m.lang] || m.lang || 'lua'))));
      pre.append(acts);
    });
  }
  // Une image envoyée seule : cette consigne part au modèle, elle ne s'affiche jamais
  const BROKEN = /\b(?:marche|fonctionne|demarre|s ouvre|s affiche|lance|bouge|avance|charge|repond|tire|saute|clique)(?:nt|s)? (?:toujours |plus |meme )?(?:pas|plus|mal|rien|bizarre)\b|\bbug\w*\b|\bplante\w*\b|\bcrash\w*|\bfreez\w*|\bfige\w*\b|\becran (?:noir|blanc|vide)\b|\bcorrige\w*\b|\berreurs?\b|\brepare\w*\b/;
  const ALONE = 'Code ce que montre cette image.';
  async function send() { const was = busy; try { return await sendIt(); } catch (e) { console.error('code', e); if (busy && busy !== was) { busy = null; orb.set({ mode: 'idle' }); if (live?.m) { live.m.note = ''; if (!live.m.content) live.m.error = 'Quelque chose a planté. Redemande-moi.'; } redraw(); } } }
  async function sendIt() {
    const tray = pieces.code, shown0 = tray.any, typed = $('ask').value.trim(); if ((!typed && !shown0) || tray.busy || busy || !canSend()) return; const text = typed || ALONE;
    const how = skills.now(text, cur?.messages || []), want = how.goal || how.rest || text, isNew = creer.fresh(want) || (!!how.id && creer.fresh(`fais ${want}`)) || (how.kept && !active) || (shown0 && creer.copy(typed)), f = isNew && active && !selection() && active.state.doc.toString().trim() ? null : active, s = f && selection(), all = f?.state.doc.toString() ?? '', sel = s && all.slice(s.from, s.to);
    const small = online() ? 200000 : localMax();
    if ((sel || all).length > small) return msg(online() ? 'Ce fichier est trop long. Sélectionne la partie à modifier.' : 'Ce fichier est trop long pour un modèle local. Sélectionne la partie à modifier, ou choisis un modèle en ligne.');
    if (f && /(?:^|\/)\.env(?:\.|$)/i.test(f.path)) return msg('Ce fichier contient tes clés : Oryon ne l’envoie à aucun modèle. Clique sur un autre fichier, puis redemande.');
    msg();
    let sent = '';
    if (f && sel) sent = (all.length <= small ? `Fichier ${f.path}, pour le contexte :\n${quote(all, f.path)}\n\n` : `Extrait de ${f.path}.\n\n`) + `Partie sélectionnée, la seule à modifier. Dans le bloc de code, renvoie uniquement cette partie :\n${quote(sel, f.path)}\n\n`;
    else if (f && all.trim()) sent = `Fichier ${f.path} :\n${quote(all, f.path)}\n\n`;
    else if (f) sent = `Le fichier ${f.path} est vide.\n\n`;
    const from = folder?.root || ''; const target = f && { path: f.path, sel, from: s?.from };
    // Les anciens échanges restent courts : le fichier ouvert fait foi. Sans fichier ouvert, le dernier code donné part en entier, sinon il ne peut que le réécrire de zéro.
    const chat = cur, before = chat.messages.slice(how.kept ? -20 : -6), lastCode = !f && !isNew ? before.findLast((m) => m.role === 'assistant' && m.content.includes('```') && m.content.length <= small) : null;
    const past = before.map((m) => ({ role: m.role, content: m === lastCode ? m.content : m.content.replace(/```[\s\S]*?(?:```|$)/g, '[ancien code]').slice(0, 1500) || (m.images ? '(image envoyée sans texte)' : '…'), ...(m.images && !isNew && { images: m.images }) }));
    const images = tray.take(), user = { role: 'user', content: typed, ...(images.length && { images }) }, reply = { role: 'assistant', content: '', note: 'Réflexion…', ...(target && { target: { path: target.path, sel: target.sel || '', from: target.from } }) };
    if (!chat.messages.length) { $('talkLog').replaceChildren(); if (!chat.title) chat.title = (typed || 'Image').replace(/\s+/g, ' ').slice(0, 60); $('sessName').textContent = nameOf(chat); } chat.messages.push(user, reply); chat.at = Date.now(); $('ask').value = ''; $('ask').style.height = 'auto'; keepAll();
    const box = $('talkLog'), node = el('div', 'bot'); box.append(draw(user), node); live = { m: reply, node };
    let queued = false;
    const paint = () => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; const stick = box.scrollHeight - box.scrollTop - box.clientHeight < 120; if (chat !== cur) { if (ghost) ghost.off = true; return; } if (busy && !creer.asks(want)) write(reply.content, isNew ? want : chat.title || want, target, f); bubble(live?.m === reply ? live.node : node, reply, target); if (stick) box.scrollTop = box.scrollHeight; }); };
    paint(); box.scrollTop = box.scrollHeight;
    const id = crypto.randomUUID(), asked = settings.model;
    busy = { id, on(m) { if (m.type === 'step') { reply.note = m.data; paint(); } if (m.type === 'text') { reply.content += m.data; reply.note = 'Écriture en cours…'; paint(); } } };
    redraw();
    if (f && !sel && all.trim() && BROKEN.test(text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[’']/g, ' ')) && /\.(?:html?|js|py)$/i.test(f.path)) { // « ça marche pas » : on relance d'abord le fichier, pour lui donner la vraie erreur
      reply.note = 'Je lance ton fichier pour voir…'; orb.set({ mode: 'think' }); paint(); const l = await api.code('list', dirname(f.path)), exist = l.ok ? (l.ok.items || l.ok).map((x) => x.path) : []; const v = await api.soin({ id, model: asked, question: text, files: [{ name: f.path, text: all }], exist, only: true }).catch(() => null);
      if (v?.state === 'vu' && (v.errors.length || v.tried)) sent += v.errors.length ? `Je viens de lancer ce fichier, voici les vraies erreurs constatées :\n${v.text}\nCorrige-les, en plus de ce que je signale.\n\n` : 'Je viens de lancer ce fichier : aucune erreur affichée. Le problème vient donc de la logique : relis le code pas à pas en suivant ce que je décris.\n\n'; reply.note = 'Réflexion…'; paint(); }
    orb.set({ mode: 'think' }); // la sphère s'active pendant qu'il écrit
    const r = await api.chat({ id, model: asked, messages: [...past, { role: 'user', content: sent + text, ...(images.length && { images }) }], code: true, said: text });
    busy = null; if (r.text?.length > reply.content.length) reply.content = r.text; reply.note = ''; orb.set({ mode: 'idle' });
    reply.lang = reply.content.match(/^```(\w+)/m)?.[1];
    if (r.skills) reply.skills = r.skills; if (r.blind) reply.blind = true; else if (!r.ok) reply.error = `Pas de réponse : ${r.error}`;
    else if (r.stopped) reply.error = 'Réponse arrêtée : le code est peut-être incomplet.';
    else if (r.cut) reply.error = 'La réponse a été coupée car trop longue. Sélectionne une partie du fichier et redemande.';
    else if (!reply.content) reply.error = 'Réponse vide. Reformule ou réessaie.';
    if (reply.content && metaOf(asked, r)) reply.meta = metaOf(asked, r);
    if (r.ok && !r.stopped && !r.cut && reply.content) { const o = { isNew, root: chat.root || from, f, all }; await mend(chat, reply, want, target, o, paint); if (!reply.check?.keep) await deliver(chat, reply, want, target, o); delete reply.fixed; } endWrite();
    const here = live?.node || node; live = null; if (chat === cur) { const stick = box.scrollHeight - box.scrollTop - box.clientHeight < 160; bubble(here, reply, target); if (stick) box.scrollTop = box.scrollHeight; } chat.at = Date.now(); if (sessions.includes(chat)) store(); redraw();
  }

  $('askPic').onclick = () => $('askFile').click(); $('askFile').onchange = () => { const l = [...$('askFile').files]; $('askFile').value = ''; if (l.length) { msg(); pieces.code.add(l); } };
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
      for (const m of cur?.messages || []) if (m.made?.root === folder.root) m.made.files = m.made.files.map((p) => (p === it.path || p.startsWith(it.path + '/') ? r.path + p.slice(it.path.length) : p)); keepAll();
      drawTabs(); drawScope();
    });
  };
  $('fTrash').onclick = async () => {
    if (!sureTrash) { sureTrash = true; $('fTrash').textContent = 'Confirmer'; return; }
    $('fmenu').hidePopover(); const { it } = targetMenu; if (!(await call('trash', it.path))) return;
    for (const p of [...open.keys()]) if (p === it.path || p.startsWith(it.path + '/')) { if (open.get(p) === active) active = null; open.delete(p); }
    active ||= [...open.values()].at(-1) || null; display(); drawTree();
  };
  // ---------- la voix : on parle, il code, et il dit en deux phrases ce qu'il a fait. Le code, lui, n'est jamais lu ----------
  const plat = (t) => t.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, ' ').trim().replace(/^(?:(?:ok|oui|bon|allez|c est bon|stp|vas y|oryon|orion) )+/, '').replace(/(?: (?:stp|s il te plait|merci|maintenant))+$/, '');
  function resume(m) { if (m.error) return m.error; const code = /```/.test(m.content), t = m.content.replace(/```[\s\S]*?(?:```|$)/g, '\n').replace(/`([^`]*)`/g, '$1').replace(/^\s*(?:#+|[-*+]|>|\d+\.)\s+/gm, '').replace(/\*\*|__/g, '').split(/(?<=[.!?…])\s+|\n+/).map((x) => x.trim()).filter((x) => /[\p{L}]{3}/u.test(x) && !/[:：]$/.test(x)); let out = ''; for (const x of t) { if (out.length + x.length > (code ? 230 : 480)) break; out += (out ? ' ' : '') + x + (/[.!?…]$/.test(x) ? '' : '.'); } const choice = active?.before != null; return [out || (code ? 'Le code est prêt.' : 'C’est fait.'), choice ? 'Dis « garde tout » ou « refuse ».' : m.made?.changed && m.before != null ? 'Dis « annule » si ça ne te va pas.' : ''].filter(Boolean).join(' '); }
  async function turn(text) {
    const n = plat(text), diff = active?.before != null; if (/^(?:garde|accepte|valide|je garde)(?: (?:tout|ca|les changements|ces changements|le code))*$/.test(n)) { if (!diff) return cur?.messages.at(-1)?.made ? 'C’est déjà dans le fichier.' : 'Il n’y a pas de changement à garder.'; $('diffYes').click(); return 'C’est gardé.'; }
    if (/^(?:refuse|je refuse|rejette|annule|reviens en arriere|remets comme avant|remet comme avant)(?: (?:tout|ca|les changements|ces changements))*$/.test(n)) { if (diff) { $('diffNo').click(); return 'D’accord, j’ai remis comme avant.'; } const m = cur?.messages.at(-1); if (m?.made?.changed && m.before != null) { await undo(m); return $('codeMsg').textContent || 'D’accord, j’ai remis comme avant.'; } return 'Il n’y a rien à annuler.'; } if (/^(?:enregistre|sauvegarde)(?: (?:tout|ca|le fichier|le code|ce fichier))*$/.test(n)) { if (!active) return 'Aucun fichier n’est ouvert.'; await save(); return 'C’est enregistré.'; } if (/^(?:ouvre |lance |fais |commence )?(?:une )?nouvelle (?:session|discussion)$/.test(n)) { start(); return 'Nouvelle session. Je t’écoute.'; }
    if (busy) return 'Je finis d’abord ce que je fais.'; if (!canSend()) return 'Le modèle n’est pas encore prêt.'; const i = $('ask'), draft = i.value.trim(); i.value = draft ? `${draft}\n${text}` : text; const chat = cur, had = chat?.messages.length || 0; await send(); const m = (chat || cur)?.messages.at(-1); if (!m || m.role !== 'assistant' || (chat || cur).messages.length <= had) return $('codeMsg').textContent || 'Je n’ai pas pu envoyer ta demande.'; return resume(m);
  }
  const salle = { el: $('askVoice'), turn, order: (t) => /^(?:garde|accepte|valide|refuse|rejette|annule|enregistre|sauvegarde|arrete|stop)(?: (?:tout|ca|les changements|le fichier|le code))*$/.test(plat(t)), state(on) { const b = $('askMic'); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); b.title = b.ariaLabel = on ? 'Arrêter la voix' : 'Parler'; $('ask').placeholder = on ? 'Parle, je t’écoute…' : 'Que veux-tu coder ou modifier ?'; } };
  $('askMic').onclick = () => { if (!talk.on && !canSend()) return msg('Le modèle n’est pas encore prêt.'); talk.toggle(); };
  skills.slash($('ask'));
  $('askForm').onsubmit = (e) => { e.preventDefault(); busy ? api.stop(busy.id) : send(); };
  $('ask').oninput = () => { const i = $('ask'); i.style.height = 'auto'; i.style.height = i.scrollHeight + 'px'; refresh(); };
  $('ask').onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (!busy) send(); } };
  addEventListener('keydown', (e) => { if (shown && (e.ctrlKey || e.metaKey) && e.key === 's' && !e.defaultPrevented) { e.preventDefault(); save(); } });
  addEventListener('keydown', (e) => { if (shown && (e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'n') { e.preventDefault(); start(); } });
  addEventListener('focus', recheck);
  function again(m) { // « Réessayer » après l'installation d'un modèle qui voit
    const i = cur?.messages.indexOf(m) ?? -1, u = cur?.messages[i - 1]; if (!shown || i < 1 || !u?.images) return false; if (busy) return true;
    cur.messages.splice(i - 1, 2); show(); pieces.code.put(u.images).then(() => { $('ask').value = u.content || ''; send(); }); return true;
  }
  return { refresh, again, view: viewer, turn, salle };
})();
