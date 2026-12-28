// Choix du modèle et fenêtre « Modèles ». Utilise settings, refresh, drawAll et busy de renderer.js.
const picker = (() => {
  const $ = (id) => document.getElementById(id), P = 'openrouter/';
  const IDEAS = [...(MODELE.nom ? [[MODELE.court, 'Oryon 1.5, le modèle maison : code et français', MODELE.octets / 1e9]] : []), ['qwen3.5:4b', 'Rapide et léger', 3.3], ['ministral-3:8b', 'Mistral, bon en français', 6], ['gemma4:12b', 'Google, polyvalent', 7.7], ['ministral-3:14b', 'Mistral, plus costaud', 9.1], ['qwen3.6:35b-a3b', 'Très costaud, fait pour être partagé entre la carte et la mémoire vive', 23, true]]; let spots = {};
  const MOE = /(?:^|[-:])\d+b-a\d+b|gpt-oss|mixtral|qwen3\.6:(?:35b|latest)/, spot = (n) => { const s = make('small', spots[n]?.text || '', 'spot'); if (spots[n]) s.dataset.at = spots[n].state; return s; };
  async function where() { const r = await api.partage('voir', [...locals.map((m) => ({ name: m.name, size: m.size, moe: MOE.test(m.name) })), ...IDEAS.map(([name, , s, moe]) => ({ name, size: s * 1e9, moe: !!moe }))]).catch(() => null); if (r) { spots = r.at; drawLocal(); } }
  const FAMILIES = ['openai/gpt', 'anthropic/claude-opus', 'anthropic/claude-sonnet', 'anthropic/claude-haiku', 'google/gemini', 'mistralai/', 'deepseek/', 'x-ai/grok'];
  let locals = [], list = null, names = {};
  const make = (tag, text, cls) => { const n = document.createElement(tag); if (text != null) n.textContent = text; if (cls) n.className = cls; return n; };
  const go = (n) => `${n.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} Go`;
  const usd = (n) => `${n.toLocaleString('fr-FR', { maximumFractionDigits: 2 })} $`;
  const free = () => strong.LIST.filter((m) => strong.via(m.id) !== 'openrouter' || !list || list.some((x) => x.id === m.id && !(x.in + x.out))), good = (id) => strong.LIST.find((m) => strong.full(m.id) === id), label = (id) => (id === 'auto' ? 'Automatique' : good(id)?.name || (id.startsWith(P) ? names[id] || settings.online.find((o) => o.id === id)?.name || id.slice(P.length) : /^oryon\d+(\.\d+)?(:latest)?$/.test(id) ? 'Oryon ' + id.slice(5).replace(':latest', '') : id));

  async function fill() {
    const all = await api.models('local');
    if (all.length || ready) locals = all;
    await keyed(); const known = settings.model === 'auto' || locals.some((m) => m.name === settings.model) || settings.online.some((o) => o.id === settings.model) || free().some((m) => strong.full(m.id) === settings.model);
    if (!known && locals.length) settings.model = locals[0].name;
    const group = (title, items) => { const g = make('optgroup'); g.label = title; g.append(...items.map(([v, t]) => new Option(t, v, false, v === settings.model))); return g; };
    const parts = [new Option('Automatique', 'auto', false, settings.model === 'auto')];
    if (locals.length) parts.push(group('Sur cette machine', locals.map((m) => [m.name, /^oryon\d+(\.\d+)?(:latest)?$/.test(m.name) ? 'Oryon ' + m.name.slice(5).replace(':latest', '') : m.name])));
    if (free().length) parts.push(group('En ligne, gratuits et puissants', free().map((m) => [strong.full(m.id), m.name + (keys && !keys[strong.via(m.id)] ? ' (clé à ajouter)' : '')])));
    const mine = settings.online.filter((o) => !strong.has(o.id.slice(P.length))); if (mine.length) parts.push(group('En ligne', mine.map((o) => [o.id, o.name])));
    $('model').replaceChildren(...parts, new Option('Gérer les modèles…', '+'));
    refresh();
  }
  let keys = null, later = ''; const keyed = async () => (keys ??= await api.models('keys')), any = () => !!keys && Object.values(keys).some(Boolean), viaOf = (id) => strong.via(id.startsWith(P) ? id.slice(P.length) : id);
  async function choose(id) { if (netModel(id) && !(await keyed())[viaOf(id)]) { later = id; await open(); $('orMsg').textContent = `Pour utiliser ${label(id)}, crée ta clé ${strong.VIA[viaOf(id)].name} avec le lien, puis colle-la ici.`; $('orKey').focus(); return; } settings = (await api.saveSettings({ model: id, ...(!netModel(id) && id !== 'auto' && { base: id }) })).settings; refresh(); if (!current) drawAll(); }

  // ---------- fenêtre ----------
  function drawLocal() {
    const rows = locals.map((m) => {
      const r = make('div'), b = make('button', 'Supprimer'); let sure = false;
      b.disabled = locals.length < 2;
      b.onclick = async () => { if (!sure) { sure = true; b.textContent = 'Confirmer'; return; } const e = await api.models('remove', m.name); $('pullMsg').textContent = e.error || ''; await fill(); drawLocal(); };
      const s = make('span', m.name); s.append(spot(m.name)); r.append(s, make('small', go(m.size / 1e9)), b); return r;
    });
    for (const [n, about, size, moe] of IDEAS) if (!locals.some((m) => m.name === n || m.name === `${n}:latest`) && !(moe && !['carte', 'partage'].includes(spots[n]?.state))) { // les très gros : seulement si ce PC peut les porter
      const r = make('div'), s = make('span', n + ' '), b = make('button', 'Télécharger');
      s.append(make('small', about), spot(n)); b.onclick = () => pull(n);
      r.append(s, make('small', go(size)), b); rows.push(r);
    }
    $('localList').replaceChildren(...rows);
  }
  let pulling = false;
  async function pull(name) {
    if (pulling || !name.trim()) return;
    pulling = true; $('pullGo').textContent = 'Arrêter'; $('pullMsg').textContent = `${name} : préparation…`;
    const r = await api.models('pull', name);
    pulling = false; $('pullGo').textContent = 'Télécharger';
    $('pullMsg').textContent = r.error || (r.stopped ? 'Arrêté. Relance-le pour reprendre où il en était.' : `${name} est prêt.`);
    if (r.ok) { $('pullName').value = ''; await fill(); drawLocal(); }
  }
  function drawAccount(a) {
    if (a.keys) keys = a.keys; $('orZone').hidden = !keys?.openrouter; drawKeys(); drawFree();
    $('orMsg').textContent = a.error || (a.usage != null ? `Dépensé avec cette clé : ${usd(a.usage)}${a.left != null ? `, reste ${usd(a.left)} avant ta limite` : ' (aucune limite fixée sur la clé)'}.` : '');
  }
  if (!strong.VIA.gemini) $('gemLimit')?.remove();
  function drawKeys() { // un compte gratuit par service
    $('keyList').replaceChildren(...Object.entries(strong.VIA).map(([v, o]) => { const r = make('div'), s = make('span', o.name + ' '); s.append(make('small', o.what)); let b;
      if (keys?.[v]) { b = make('button', 'Retirer'); b.type = 'button'; b.onclick = async () => { const back = netModel(settings.model) && viaOf(settings.model) === v; drawAccount(await api.models('removeKey', v)); if (v === 'openrouter') settings = (await api.saveSettings({ online: [] })).settings; if (back && locals.length) await choose(locals[0].name); await fill(); drawFree(); }; r.append(s, make('small', 'branché'), b); }
      else { b = make('a', 'Créer ma clé'); b.href = o.site; b.target = '_blank'; b.rel = 'noreferrer'; r.append(s, b); } return r; }));
  }
  function drawFree() { const on = settings.model === 'auto', a = $('autoGo'); a.disabled = on; a.textContent = on ? 'Choisi' : 'Choisir'; a.onclick = async () => { await choose('auto'); $('model').value = 'auto'; drawFree(); }; $('freeList').replaceChildren(...free().map((m) => { const r = make('div'), s = make('span', m.name + ' '), id = strong.full(m.id), b = make('button', settings.model === id ? 'Choisi' : 'Choisir'); b.type = 'button'; b.disabled = settings.model === id; b.onclick = async () => { await choose(id); if (settings.model === id) { $('model').value = settings.model; drawFree(); } }; s.append(make('small', m.about)); r.append(s, make('small', strong.VIA[strong.via(m.id)].name), b); return r; })); }
  function drawOnline() {
    if (!list) { $('onlineList').replaceChildren(make('div', 'Liste indisponible. Vérifie ta connexion.')); return; }
    const words = $('orSearch').value.toLowerCase().split(/\s+/).filter(Boolean), on = new Set(settings.online.map((o) => o.id));
    let show;
    if (words.length) show = list.filter((m) => words.every((w) => (m.id + ' ' + m.name).toLowerCase().includes(w))).slice(0, 60);
    else {
      const pick = FAMILIES.flatMap((f) => list.filter((m) => m.id.startsWith(f) && !/cyber|:|image|audio|guard/.test(m.id)).slice(0, 2));
      show = [...list.filter((m) => on.has(P + m.id)), ...pick.filter((m) => !on.has(P + m.id))];
    }
    $('onlineList').replaceChildren(...show.map((m) => {
      const r = make('label'), c = make('input'), id = P + m.id; c.type = 'checkbox'; c.checked = on.has(id);
      c.onchange = async () => {
        const next = c.checked ? [...settings.online, { id, name: m.name.replace(/^[^:]+: /, '') }] : settings.online.filter((o) => o.id !== id);
        settings = (await api.saveSettings({ online: next })).settings;
        if (!c.checked && settings.model === id && locals.length) await choose(locals[0].name);
        fill();
      };
      const p = make('small', m.in + m.out ? `${usd(m.in)} / ${usd(m.out)}` : 'gratuit'); p.title = 'Prix pour un million de tokens : lecture / écriture';
      r.append(c, make('span', m.name), p); return r;
    }));
    if (!show.length) $('onlineList').append(make('div', 'Aucun modèle trouvé.'));
  }
  async function open() {
    $('model').value = settings.model; $('models').showModal(); drawLocal(); where();
    const a = await api.models('account'); drawAccount(a);
    if (a.hasKey) await loadOnline();
  }
  async function loadOnline() {
    if (!list) $('onlineList').replaceChildren(make('div', 'Chargement…'));
    list = await api.models('catalog');
    for (const m of list || []) names[P + m.id] = m.name.replace(/^[^:]+: /, '');
    drawOnline(); drawFree(); fill();
  }

  $('model').onchange = (e) => (e.target.value === '+' ? open() : choose(e.target.value));
  $('pullForm').onsubmit = (e) => { e.preventDefault(); pulling ? api.models('stop') : pull($('pullName').value); };
  $('keyForm').onsubmit = async (e) => {
    e.preventDefault(); const k = $('orKey').value; if (!k.trim()) return;
    $('orKey').value = ''; $('orMsg').textContent = 'Vérification…';
    const a = await api.models('key', k); if (a.error) { $('orMsg').textContent = a.error; return; } drawAccount(a); const done = `${strong.VIA[a.added].name} est branché.`; if (a.added === 'openrouter') await loadOnline(); else await fill();
    if (later && keys[viaOf(later)]) { const id = later; later = ''; await choose(id); $('model').value = id; drawFree(); $('orMsg').textContent = `${done} ${label(id)} est choisi.`; } else { refresh(); $('orMsg').textContent = done; }
  };
  $('orSearch').oninput = drawOnline;
  $('modelsClose').onclick = () => $('models').close();
  api.onPull((p) => { $('pullMsg').textContent = `${p.name} : ${p.percent} %`; });
  return { fill, open, label, pull, choose, get any() { return locals.length > 0; }, get keyed() { return any(); } };
})();
