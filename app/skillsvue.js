// Les skills côté fenêtre : la rubrique des réglages, la liste qui s'ouvre quand on tape « / », et « crée un skill pour… ». Les fiches sont tenues dans skills.js.
globalThis.skills = (() => {
  let data = { on: true, list: [] }, box = null, edit = null, found = null, note = '', busy = '', ticket = 0; const A = globalThis.appel;
  const el = (t, c = '', x = '') => { const n = document.createElement(t); if (c) n.className = c; if (x) n.textContent = x; return n; };
  const button = (t, f, c = '') => { const b = el('button', c, t); b.type = 'button'; b.onclick = f; return b; };
  const take = (r) => { if (Array.isArray(r?.list)) data = r; return r; }, ready = api.skills('list').then(take).catch(console.error);
  const act = async (a, v) => { try { return take(await api.skills(a, v)) || {}; } catch (e) { console.error('skills', e); return { error: 'Ça n’a pas marché. Réessaie.' }; } };
  const list = () => (data.on ? data.list : []);
  const now = (text, past = []) => (data.on ? A.now(text, past, data.list) : { id: '', name: '', rest: text, goal: text, kept: false });
  const called = (text) => data.on && !!A.call(text, data.list);

  // ---------- rubrique des réglages ----------
  const blank = () => ({ id: '', name: '', hint: '', words: '', text: '', hand: false, keep: false });
  const open1 = (x) => { edit = x; found = null; note = ''; paint(); box?.querySelector('.skForm')?.scrollIntoView({ block: 'nearest' }); };
  async function work(label, a, v) { const me = ++ticket; busy = label; note = ''; paint(); const r = await act(a, v); if (me !== ticket) return null; busy = ''; if (r.error) note = r.error; return r; }
  function stop() { ticket++; busy = ''; api.skills('stop'); paint(); }
  async function write(want) { const r = await work('Oryon écrit la fiche…', 'ecrire', { want }); if (!r) return; if (r.one) return open1({ ...blank(), ...r.one }); paint(); }
  async function fetch1(link) { const r = await work('Je regarde sur GitHub…', 'link', { link }); if (!r) return; if (r.one) return open1({ ...blank(), ...r.one }); if (r.many) found = r; paint(); }
  function row(x) {
    const r = el('div', 'row sk'), t = el('span', 'what'), h = el('small', '', x.hint || x.words); t.append(el('b', '', x.name), el('code', '', `/${x.id}`), h);
    const how = x.always ? 'À chaque demande de code' : x.hand ? 'Seulement quand tu l’appelles' : x.words ? `Sort tout seul : ${x.words}` : 'Sort tout seul quand il faut'; t.append(el('small', 'say', how + (x.from ? ` · ${x.from}` : '') + (x.pack && x.changed ? ' · modifié' : '')));
    const s = el('input'); s.type = 'checkbox'; s.setAttribute('role', 'switch'); s.checked = x.on; s.ariaLabel = x.name; s.onchange = async () => { await act('active', { id: x.id, on: s.checked }); };
    r.append(t, button(x.pack && !x.changed ? 'Voir' : 'Modifier', () => open1({ ...x }))); r.append(s); return r;
  }
  function form() {
    const f = el('div', 'card skForm'), g = el('div', 'maker'), line = (label, node, small) => { const l = el('label'); l.append(el('small', '', label), node); if (small) l.append(el('small', 'dim', small)); g.append(l); return node; };
    const input = (k, hint, tag = 'input', max = 600) => { const i = el(tag); i.value = edit[k] || ''; i.placeholder = hint; i.maxLength = max; i.oninput = () => { edit[k] = i.value; }; return i; }, pack = !!edit.pack;
    g.append(el('h4', '', edit.id ? edit.name : 'Nouveau skill'));
    line('Nom', input('name', 'Description TikTok', 'input', 60), edit.id ? `Pour l’appeler : /${edit.id}` : ''); line('À quoi il sert', input('hint', 'Écrit mes descriptions à ma façon.'));
    if (!edit.always) {
      const s = line('Quand', el('select')); for (const [v, t] of [['', 'Tout seul, quand ma phrase s’y prête'], ['1', 'Seulement quand je l’appelle avec /']]) s.append(new Option(t, v)); s.value = edit.hand ? '1' : ''; const w = line('Expressions qui le déclenchent', input('words', pack && edit.auto ? 'Laisse vide pour garder celles d’origine' : 'description tiktok, légende tiktok'), 'Séparées par des virgules.').parentNode;
      const k = el('label', 'keep'), c = el('input'); c.type = 'checkbox'; c.setAttribute('role', 'switch'); c.checked = !!edit.keep; c.onchange = () => { edit.keep = c.checked; }; k.append(el('span', '', 'Reste actif sur plusieurs messages, jusqu’au code ou à /stop'), c); g.append(k);
      const show = () => { w.hidden = !!edit.hand; k.hidden = !edit.hand; }; s.onchange = () => { edit.hand = !!s.value; show(); }; show();
    }
    const big = line('Consignes à suivre', input('text', 'Écris en deux phrases, avec un emoji et trois hashtags…', 'textarea', 40000), (edit.text || '').length > 5000 ? 'C’est long : un modèle installé sur ton PC n’en lira que le début. « Adapter à Oryon » en fait une version courte.' : ''); big.rows = 11;
    if (edit.from && !edit.id) g.append(el('small', 'dim', `Vient de ${edit.from}. Relis-le avant de l’enregistrer : Oryon suivra ce qui est écrit là. Un skill ne peut rien lancer sur ton PC.`));
    const go = el('div', 'go'); go.append(el('small', 'err', busy || note));
    if (edit.pack && edit.changed) go.append(button('Remettre l’original', async () => { await act('remove', { id: edit.id }); edit = null; paint(); }));
    if (edit.id && !edit.pack) { const b = button('Supprimer', async () => { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Supprimer ?'; return; } await act('remove', { id: edit.id }); edit = null; paint(); }); go.append(b); }
    if (busy) go.append(button('Arrêter', stop)); else if (!edit.pack && (edit.from || (edit.text || '').length > 1500)) go.append(button('Adapter à Oryon', async () => { const was = edit, r = await work('Oryon en fait une version courte en français…', 'ecrire', { name: was.name, hint: was.hint, text: was.text }); if (!r || edit !== was) return; if (r.one) edit = { ...was, ...r.one }; paint(); }));
    go.append(button('Annuler', () => { if (busy) stop(); edit = null; note = ''; paint(); })); const ok = button('Enregistrer le skill', async () => { const r = await act('save', edit); if (r.error) { note = r.error; return paint(); } edit = null; note = ''; paint(); }, 'primary'); ok.disabled = !!busy; go.append(ok); g.append(go); f.append(g); f.onkeydown = (e) => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') e.preventDefault(); }; return f;
  }
  function paint() {
    if (!box) return; const out = [], top = el('div', 'card'), all = el('label', 'row'), s = el('input'), t = el('span'); s.type = 'checkbox'; s.setAttribute('role', 'switch'); s.checked = data.on; s.onchange = async () => { await act('on', { on: s.checked }); paint(); }; t.append(el('b', '', 'Utiliser les skills'), el('small', '', 'Des consignes qu’Oryon suit quand ta demande s’y prête. Tape / dans un message pour en choisir un.')); all.append(t, s); top.append(all); out.push(top);
    if (edit) { out.push(form()); return box.replaceChildren(...out); }
    if (data.on) {
      const add = el('div', 'card'), one = (title, small, hint, label, f) => { const r = el('form', 'row skAdd'), x = el('span'), i = el('input'); x.append(el('b', '', title), el('small', '', small)); i.placeholder = hint; i.maxLength = 1500; i.ariaLabel = title; const b = el('button', '', label); b.type = 'submit'; b.disabled = !!busy; r.onsubmit = (e) => { e.preventDefault(); e.stopPropagation(); if (i.value.trim() && !busy) f(i.value.trim()); }; r.append(x, i, b); return r; };
      add.append(one('Créer un skill', 'Dis ce que tu veux, Oryon l’écrit et tu relis.', 'mes descriptions TikTok, courtes et drôles', 'Écrire', write), one('Importer depuis GitHub', 'Le lien d’un dépôt ou d’un fichier SKILL.md.', 'github.com/mattpocock/skills', 'Chercher', fetch1));
      const r = el('div', 'row'); r.append(el('small', busy || !note ? '' : 'err', busy || note), ...(busy ? [button('Arrêter', stop)] : [button('Ouvrir un fichier', async () => { const x = await act('fichier'); if (x.error) note = x.error; if (x.one) return open1({ ...blank(), ...x.one }); paint(); }), button('L’écrire moi-même', () => open1(blank()))])); r.classList.add('skEnd'); add.append(r); out.push(add);
      if (found) { const c = el('div', 'card'), h = el('div', 'row'), x = el('span'); x.append(el('b', '', found.repo), el('small', '', `${found.many.length} skills. Choisis-en un pour le lire.`)); h.append(x, button('Fermer', () => { found = null; paint(); })); const l = el('div', 'skMany'); for (const y of found.many) { const b = button(y.name, () => fetch1(y.link)); if (y.group) b.append(el('small', '', y.group)); b.disabled = !!busy; l.append(b); } c.append(h, l); out.push(c); }
      const own = data.list.filter((x) => !x.pack); if (own.length) { const c = el('div', 'card'); c.append(...own.map(row)); out.push(el('h4', '', 'Les tiens'), c); }
      const c = el('div', 'card'); c.append(...data.list.filter((x) => x.pack).map(row)); out.push(el('h4', '', 'Habitudes de développeur'), c, el('p', 'credit', 'Adaptées en français des skills de Matt Pocock (github.com/mattpocock/skills, licence MIT).'));
    }
    box.replaceChildren(...out);
  }
  function draw(b) { box = b; paint(); api.skills('list').then(take).then(() => !edit && !busy && !box.contains(document.activeElement) && paint()).catch(console.error); }

  // ---------- « / » dans un message ----------
  function slash(area) {
    const pop = el('div', 'skPop'); pop.setAttribute('role', 'listbox'); pop.ariaLabel = 'Skills'; pop.popover = 'manual'; document.body.append(pop); let shown = [], at = 0;
    const hide = () => { if (pop.matches(':popover-open')) pop.hidePopover(); shown = []; }, put = (x) => { area.value = `/${x.id} `; hide(); area.dispatchEvent(new Event('input', { bubbles: true })); area.focus(); };
    const mark = () => [...pop.children].forEach((b, i) => { b.classList.toggle('on', i === at); b.setAttribute('aria-selected', i === at); if (i === at) b.scrollIntoView({ block: 'nearest' }); });
    function look() {
      const m = /^\/([\p{L}\d-]*)$/u.exec(area.value); if (!m || !data.on || document.activeElement !== area) return hide(); const q = A.slug(m[1]); shown = list().filter((x) => !x.always && (!q || x.id.includes(q) || A.slug(x.name).includes(q))).sort((a, b) => b.id.startsWith(q) - a.id.startsWith(q) || !!a.pack - !!b.pack).slice(0, 40); if (!shown.length) return hide(); at = 0;
      pop.replaceChildren(...shown.map((x) => { const b = button('', () => put(x)); b.setAttribute('role', 'option'); b.append(el('b', '', `/${x.id}`), el('small', '', x.hint || x.name)); b.onpointerdown = (e) => e.preventDefault(); return b; }));
      if (!pop.matches(':popover-open')) pop.showPopover(); const r = (area.closest('form') || area).getBoundingClientRect(), w = Math.max(300, Math.min(520, r.width)); pop.style.width = `${w}px`; pop.style.left = `${Math.max(8, Math.min(r.left, innerWidth - w - 8))}px`; pop.style.bottom = `${innerHeight - r.top + 8}px`; pop.style.maxHeight = `${Math.max(120, Math.min(330, r.top - 24))}px`; mark();
    }
    area.addEventListener('input', look); area.addEventListener('blur', () => setTimeout(hide, 120));
    area.addEventListener('keydown', (e) => { if (!shown.length || e.isComposing) return; const go = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (go) at = (at + go + shown.length) % shown.length; else if (e.key === 'Escape') hide(); else if (e.key === 'Enter' && !e.shiftKey && area.value === `/${shown[at].id}`) return hide(); // déjà écrit en entier : on envoie
      else if (e.key === 'Tab' || (e.key === 'Enter' && !e.shiftKey)) put(shown[at]); else return; e.preventDefault(); e.stopImmediatePropagation(); mark(); }, true);
  }

  // « crée un skill pour mes descriptions TikTok », « ouvre mes skills »
  const go = () => { $('openSettings').click(); setTab($('tab-skills')); };
  function order(text) {
    const n = A.flat(text), m = /^(?:(?:ok|bon|allez|oryon|orion|stp|tu peux|peux tu|est ce que tu peux|je veux que tu|j aimerais que tu) )*(?:cree|creer|crees|fais|faire|fasses|ajoute|ajouter|ecris|ecrire|fabrique|prepare)(?: moi)? (?:un |le |mon )?(?:nouveau )?skills?\b/.exec(n); if (m) { const w = /skills?\b[\s:,]*([\s\S]*)$/i.exec(text); return { do: 'cree', want: (w?.[1] || '').replace(/^(?:pour|qui)\s+/i, (x) => (/^qui/i.test(x) ? x : '')).trim() }; }
    return /^(?:(?:ok|bon|allez|oryon|orion|stp) )*(?:ouvre|affiche|montre|va dans|gere)(?: moi)? (?:mes |les |tes |la liste des |la page des )?skills?$/.test(n) ? { do: 'ouvre' } : null;
  }
  async function run(o) { await ready; go(); if (o.do === 'ouvre') return 'Voilà tes skills.'; if (busy) return 'Je finis d’abord le skill en cours.'; if (o.want.length < 3) { open1(blank()); return 'Dis-moi à quoi il sert, puis enregistre-le.'; } write(o.want); return 'J’écris la fiche. Relis-la, puis enregistre.'; }
  return { now, called, draw, slash, order, run, ready, get on() { return data.on; }, get list() { return data.list; } };
})();
