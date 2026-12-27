// L'atelier des sphères : celle de chaque espace (Discuter, Coder, Images) a ses couleurs, sa matière, sa taille et ses effets. Tout se voit en direct et se garde tout seul.
globalThis.spheres = (() => {
  const SPACES = { chat: 'Discuter', code: 'Coder', image: 'Images' }, STYLES = ['Énergie', 'Plasma', 'Cristal', 'Hologramme', 'Vortex', 'Étoiles', 'Ondes'];
  const HUES = { Rouge: '#ff2f3f', Orange: '#ff7a1f', Or: '#ffc23a', Vert: '#2fe07a', Turquoise: '#22e6cf', Bleu: '#3aa0ff', 'Bleu nuit': '#3350ff', Violet: '#9a4dff', Rose: '#ff4fb0', Blanc: '#eef4ff' };
  const NEW = { a: '', b: '', style: 0, blend: 0, size: 1, glow: 1, speed: 1, sparks: 1, rings: 1, arc: false }, LIMITS = { blend: [0, 1], size: [0.6, 1.25], glow: [0.4, 1.7], speed: [0.2, 3], sparks: [0, 2], rings: [0, 1.6] };
  const READY = {
    Origine: {}, Feu: { a: '#ff4a12', b: '#ffc23a', style: 1, blend: 0.7, speed: 1.5, sparks: 1.7 }, Glace: { a: '#7fd4ff', b: '#eef4ff', style: 2, blend: 0.4, speed: 0.6, glow: 1.1 }, Matrice: { a: '#19e06a', b: '#b7ffcf', style: 3, rings: 1.3 }, Galaxie: { a: '#7a5cff', b: '#ff6bc4', style: 5, blend: 0.8, sparks: 1.6, rings: 0.6 },
    'Trou noir': { a: '#ff8a2a', b: '#8a3cff', style: 4, blend: 0.6, speed: 1.6, rings: 0.3 }, Néon: { a: '#ff2fa8', b: '#22e6ff', style: 6, blend: 1, glow: 1.25 }, 'Arc-en-ciel': { style: 1, blend: 1, arc: true }, Calme: { a: '#9fb4cc', b: '#dfe8f2', style: 0, glow: 0.75, speed: 0.4, sparks: 0.3, rings: 0.5 },
  };
  const hex = (v) => (/^#[0-9a-f]{6}$/i.test(v || '') ? v.toLowerCase() : ''), num = (v, [lo, hi], d) => (Number.isFinite(+v) && v !== '' && v != null ? Math.max(lo, Math.min(hi, +v)) : d);
  const clean = (s) => ({ a: hex(s?.a), b: hex(s?.b), style: Math.round(num(s?.style, [0, STYLES.length - 1], 0)), ...Object.fromEntries(Object.entries(LIMITS).map(([k, l]) => [k, num(s?.[k], l, NEW[k])])), arc: !!s?.arc });
  let now = Object.fromEntries(Object.keys(SPACES).map((k) => [k, { ...NEW }])), at = 'chat', open = false, past = [], timer = 0, box = null, mood = 'idle', beat = 0;
  const show1 = () => Object.keys(SPACES).forEach((k) => orb.skin(k, now[k]));
  function apply() { if (timer || !settings) return; for (const k of Object.keys(SPACES)) now[k] = clean(settings.spheres?.[k]); show1(); if (open) paint(); }
  const put = async () => { timer = 0; const r = await api.saveSettings({ spheres: now }).catch((e) => console.error('sphères', e)); if (r) settings = { ...settings, spheres: r.settings.spheres }; };
  const keep = () => { clearTimeout(timer); timer = setTimeout(put, 350); };
  function change(who, o, quiet) { if (!quiet) { past.push(JSON.stringify(now)); if (past.length > 60) past.shift(); } for (const k of [].concat(who)) now[k] = clean({ ...now[k], ...o }); show1(); keep(); }
  const base = (k) => (k === 'chat' ? [settings.accent, settings.warm] : orb.base(k)), colour = (s) => now[at][s] || base(at)[s === 'a' ? 0 : 1];

  // ---------- le panneau ----------
  const make = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; }, btn = (t, f, cls) => { const b = make('button', cls, t); b.type = 'button'; b.onclick = f; return b; }, svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  function block(title, ...inner) { const n = make('div', 'spBlock'); n.append(make('b', '', title), ...inner); return n; }
  function hues(title, k) {
    const g = make('div', 'spHues'), v = now[at][k], none = btn('', () => { change(at, { [k]: '' }); paint(); }, 'none'); none.ariaLabel = none.title = 'D’origine'; none.style.setProperty('--c', base(at)[k === 'a' ? 0 : 1]); none.setAttribute('aria-pressed', !v); g.append(none);
    for (const [n, h] of Object.entries(HUES)) { const b = btn('', () => { change(at, { [k]: h, arc: false }); paint(); }); b.style.setProperty('--c', h); b.ariaLabel = b.title = n; b.setAttribute('aria-pressed', v === h); g.append(b); }
    const own = make('label', 'own'), i = make('input'); i.type = 'color'; i.value = colour(k); i.setAttribute('aria-label', `${title} : une autre couleur`); own.title = 'Une autre couleur'; if (v && !Object.values(HUES).includes(v)) { own.classList.add('on'); own.style.setProperty('--c', v); } let first = true;
    i.oninput = () => { change(at, { [k]: i.value, arc: false }, !first); first = false; own.classList.add('on'); own.style.setProperty('--c', i.value); }; i.onchange = () => paint(); own.append(i); g.append(own); return block(title, g);
  }
  function slide(title, k, left, right) {
    const i = make('input'), ends = make('div', 'spEnds'); i.type = 'range'; [i.min, i.max] = LIMITS[k]; i.step = 0.01; i.value = now[at][k]; i.setAttribute('aria-label', title); let first = true;
    i.oninput = () => { change(at, { [k]: +i.value }, !first); first = false; undo.disabled = false; }; i.onchange = () => { first = true; }; i.ondblclick = () => { change(at, { [k]: NEW[k] }); i.value = NEW[k]; }; ends.append(make('small', '', left), make('small', '', right)); return block(title, i, ends);
  }
  const undo = btn('', () => { if (!past.length) return; const o = JSON.parse(past.pop()); for (const k of Object.keys(o)) now[k] = clean(o[k]); show1(); keep(); paint(); });
  function paint() {
    const y = box.querySelector('.spBody')?.scrollTop || 0, on = document.activeElement?.closest?.('#spheres') && document.activeElement.ariaLabel, head = make('div', 'spHead'), shut = btn('', close); undo.innerHTML = svg('<path d="M8.500 5 4 9.500 8.500 14M4 9.500h10a5.500 5.500 0 0 1 0 11h-3"/>'); undo.ariaLabel = undo.title = 'Annuler'; undo.disabled = !past.length; shut.innerHTML = svg('<path d="M6 6l12 12M18 6 6 18"/>'); shut.ariaLabel = shut.title = 'Fermer'; head.append(make('h2', '', 'Sphères'), undo, shut);
    const tabs = make('div', 'spTabs'); tabs.setAttribute('role', 'tablist'); for (const [k, n] of Object.entries(SPACES)) { const b = btn(n, () => { at = k; place(); paint(); }); b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', k === at); b.style.setProperty('--c', now[k].a || base(k)[0]); tabs.append(b); }
    const ready = make('div', 'spChips'); for (const [n, s] of Object.entries(READY)) ready.append(btn(n, () => { change(at, { ...NEW, ...s }); paint(); }));
    const kinds = make('div', 'spChips'); STYLES.forEach((n, i) => { const b = btn(n, () => { change(at, { style: i }); paint(); }); b.setAttribute('aria-pressed', now[at].style === i); kinds.append(b); });
    const arc = make('label', 'spRow'), c = make('input'); c.type = 'checkbox'; c.setAttribute('role', 'switch'); c.checked = now[at].arc; c.onchange = () => { change(at, { arc: c.checked }); paint(); }; arc.append(make('b', '', 'Couleurs qui changent toutes seules'), c);
    const moods = make('div', 'spChips'); for (const [k, n] of [['idle', 'Au repos'], ['listen', 'Elle écoute'], ['think', 'Elle réfléchit'], ['speak', 'Elle parle']]) { const b = btn(n, () => { feel(k); paint(); }); b.setAttribute('aria-pressed', mood === k); moods.append(b); }
    const body = make('div', 'spBody'); body.append(block('Tout prêt', ready), block('Matière', kinds), hues('Couleur', 'a'), hues('Deuxième couleur', 'b'), arc, slide('Mélange des deux couleurs', 'blend', 'Une seule', 'Les deux'), slide('Taille', 'size', 'Petite', 'Grande'), slide('Lumière', 'glow', 'Douce', 'Forte'), slide('Vitesse', 'speed', 'Lente', 'Rapide'), slide('Étincelles', 'sparks', 'Aucune', 'Beaucoup'), slide('Anneaux', 'rings', 'Aucun', 'Marqués'), block('Voir comment elle réagit', moods));
    const foot = make('div', 'spFoot'); foot.append(btn('Mettre pareil sur les trois', () => { change(Object.keys(SPACES), { ...now[at], a: colour('a'), b: colour('b') }); paint(); }), btn('Remettre d’origine', () => { change(at, { ...NEW }); paint(); }));
    box.replaceChildren(head, tabs, body, foot); body.scrollTop = y; if (on) [...box.querySelectorAll('[aria-label]')].find((n) => n.ariaLabel === on)?.focus({ preventScroll: true });
  }
  function feel(m) { mood = m; clearInterval(beat); orb.set({ mode: m, level: 0 }); if (m === 'speak' || m === 'listen') beat = setInterval(() => orb.set({ level: 0.25 + 0.6 * Math.abs(Math.sin(performance.now() / 260) * Math.sin(performance.now() / 710)) }), 60); }
  function place() { if (!open) return; const w = innerWidth, h = innerHeight, side = w > 720 ? 338 : 0, r = Math.min((w - side) * 0.26, h * 0.27) / 1.25; orb.studio({ x: side + (w - side) / 2, y: side ? h / 2 : h * 0.24, r: side ? r : Math.min(w * 0.2, h * 0.14), dim: 1, who: at }); }
  function show(who) {
    if ($('settings').open) $('settings').close(); if ($('big').open) $('big').close(); globalThis.bourse?.close(); if (city.at) city.leave(); if (globalThis.atelier?.open) atelier.show(false); if (demo.on) demo.stop();
    if (!box) { box = make('section'); box.id = 'spheres'; box.setAttribute('aria-label', 'Personnaliser les sphères'); document.body.append(box); } at = who || (SPACES[views.at] ? views.at : 'chat'); if (!open) past = []; open = true; box.hidden = false; document.body.classList.add('sphering'); if (!talk.on && !busy) feel('idle'); place(); paint(); box.querySelector('[aria-selected=true]').focus({ preventScroll: true });
  }
  function close() { if (!open) return; open = false; box.hidden = true; document.body.classList.remove('sphering'); clearInterval(beat); mood = 'idle'; orb.set({ mode: talk.on ? 'listen' : busy ? 'think' : 'idle', level: 0 }); orb.studio(null); if (timer) { clearTimeout(timer); put(); } }
  addEventListener('resize', place); addEventListener('keydown', (e) => { if (e.key === 'Escape' && open && !document.querySelector('dialog[open]')) { e.stopImmediatePropagation(); close(); } }, true);

  // ---------- à la voix ou au clavier ----------
  const LEAD = '(?:(?:ok|bon|allez|et|maintenant|oryon|orion|stp|tu peux|peux tu|je veux|j aimerais|je voudrais) )*', BALL = '(?:(?:(?:la|ta|ma|les|mes|tes|toutes les|toutes tes|chaque|cette) )?spheres?|(?:la|ta) boule)', WHERE = '((?: (?:du|de|des|dans|pour|le|la|les|l|partie|espace|mode))* (?:codes?|coder|codage|images?|dessins?|discussions?|discuter|chat|accueil))?', END = '(?: (?:stp|s il te plait|maintenant))*$';
  const NAMES = { rouge: 'Rouge', orange: 'Orange', or: 'Or', dore: 'Or', doree: 'Or', jaune: 'Or', vert: 'Vert', verte: 'Vert', turquoise: 'Turquoise', cyan: 'Turquoise', bleu: 'Bleu', bleue: 'Bleu', 'bleu nuit': 'Bleu nuit', 'bleu fonce': 'Bleu nuit', violet: 'Violet', violette: 'Violet', mauve: 'Violet', rose: 'Rose', blanc: 'Blanc', blanche: 'Blanc' }, CO = Object.keys(NAMES).sort((a, b) => b.length - a.length).join('|');
  const plain = (t) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(), KINDS = Object.fromEntries([...STYLES.map((n, i) => [plain(n), { style: i }]), ...Object.entries(READY).filter(([n]) => n !== 'Origine').map(([n, s]) => [plain(n), { ...NEW, ...s }])]), KI = Object.keys(KINDS).sort((a, b) => b.length - a.length).join('|');
  const spot = (n, w) => (/\b(?:toutes|les|mes|tes|chaque)\b.*\b(?:spheres?|boules?)\b/.test(n) && !w ? Object.keys(SPACES) : /cod/.test(w || '') ? 'code' : /imag|dessin/.test(w || '') ? 'image' : w ? 'chat' : '');
  function order(n) { // n : la phrase sans accents ni ponctuation
    if (n.length > 110 || !/\b(?:spheres?|boules?)\b/.test(n) || /\bne\b/.test(n)) return null; let m; const is = (r) => (m = n.match(new RegExp(`^${LEAD}${r}${END}`)));
    if (is(`(?:mets|met|mettre|passe|passer|fais|fait|change|changer|colore|colorie|peins|rends)(?: moi)? ${BALL}${WHERE} (?:en |couleur |en couleur |de couleur )?(${CO})(?: (?:et|avec du|et en) (${CO}))?`)) return { who: spot(n, m[1]), set: { a: HUES[NAMES[m[2]]], ...(m[3] && { b: HUES[NAMES[m[3]]], blend: 0.8 }), arc: false } };
    if (is(`(?:mets|met|mettre|passe|passer|fais|fait|change|transforme)(?: moi)? ${BALL}${WHERE} (?:en |style |en style |en mode |facon )(?:de |d )?(${KI})`)) return { who: spot(n, m[1]), set: KINDS[m[2]] };
    if (is(`(?:remets|remet|remettre|reinitialise|reinitialiser)(?: moi)? ${BALL}${WHERE}(?: (?:d origine|par defaut|comme (?:avant|au debut)|a zero))?`)) return { who: spot(n, m[1]), set: { ...NEW } };
    if (is(`(agrandis|agrandir|grossis|grossir|reduis|reduire|retrecis|retrecir)(?: moi)? ${BALL}${WHERE}`)) return { who: spot(n, m[2]), size: /^(?:ag|gr)/.test(m[1]) ? 0.15 : -0.15 };
    if (is(`(?:mets|met|fais|fait|rends)(?: moi)? ${BALL}${WHERE} (?:en )?(plus|moins) (grande?|grosse?|petite?)`)) return { who: spot(n, m[1]), size: (m[2] === 'plus') === /^g/.test(m[3]) ? 0.15 : -0.15 };
    if (is(`(?:personnalise|personnaliser|personnalise|customise|customiser|modifie|modifier|change|changer|configure|configurer|regle|regler|ouvre|ouvrir)(?: moi)? (?:(?:le|la|les|l) (?:style|styles|couleur|couleurs|apparence|look|atelier|reglages?|matiere|taille) (?:de |des |d )?)?${BALL}${WHERE}`)) return { open: true, who: spot(n, m[1]) };
    return null;
  }
  function run(o) {
    if (o.open) { show(typeof o.who === 'string' ? o.who : ''); return ''; } const who = o.who || (open ? at : SPACES[views.at] ? views.at : 'chat');
    if (o.size) for (const k of [].concat(who)) change(k, { size: now[k].size + o.size }); else change(who, o.set); if (open) paint(); return 'C’est fait.';
  }
  $('sSpheres').onclick = () => show(); if (settings) apply();
  return { apply, show, close, order, run, get open() { return open; }, get at() { return at; }, get now() { return now; } };
})();
