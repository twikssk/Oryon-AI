// Réglages > Connexions : les applis à connecter (Gmail, Notion…). La connexion elle-même se passe dans connect.js.
const connectors = (() => {
  const el = (t, c = '', x = '') => { const n = document.createElement(t); if (c) n.className = c; if (x) n.textContent = x; return n; }, button = (t, f, c = '') => { const b = el('button', c, t); b.type = 'button'; b.onclick = f; return b; };
  // dessins neutres, affichés tant que le logo officiel n'est pas chargé
  const ICON = { gmail: ['#e2685c', '<rect x="3.500" y="5.500" width="17" height="13" rx="2.500"/><path d="M4 7.500l8 6 8-6"/>'], calendar: ['#5b9bf0', '<rect x="4" y="5.500" width="16" height="14.500" rx="2.500"/><path d="M4 10h16M8.500 3.500v4M15.500 3.500v4"/>'], drive: ['#55b37a', '<path d="M3.500 7.500a2 2 0 0 1 2-2h4l2 2.500h7a2 2 0 0 1 2 2v7.500a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>'], docs: ['#6a9cf5', '<path d="M6 3.500h8l4 4v13H6zM9 11h6M9 14h6M9 17h4"/>'], sheets: ['#4fb07a', '<rect x="4" y="4.500" width="16" height="15" rx="2"/><path d="M4 9.500h16M4 14.500h16M10 4.500v15"/>'], slides: ['#e0ae45', '<rect x="3.500" y="4.500" width="17" height="11.500" rx="2"/><path d="M12 16v4M8.500 20h7"/>'], notion: ['#c9c9cf', '<path d="M5 4.500h10.500L19 8v11.500H5zM8.500 9h4M8.500 12.500h7M8.500 16h7"/>'], microsoft: ['#5aa7e6', '<path d="M4.500 4.500h6.500V11H4.500zM13 4.500h6.500V11H13zM4.500 13h6.500v6.500H4.500zM13 13h6.500v6.500H13z"/>'], canva: ['#4cc3cf', '<path d="M14.500 4l5.500 5.500L9.500 20H4v-5.500zM12 6.500l5.500 5.500"/>'], supabase: ['#4fc796', '<ellipse cx="12" cy="6" rx="7" ry="2.800"/><path d="M5 6v12c0 1.500 3.100 2.800 7 2.800s7-1.300 7-2.800V6M5 12c0 1.500 3.100 2.800 7 2.800s7-1.300 7-2.800"/>'], atlassian: ['#6f94ee', '<rect x="4" y="4.500" width="4.500" height="15" rx="1.200"/><rect x="10" y="4.500" width="4.500" height="9" rx="1.200"/><rect x="16" y="4.500" width="4" height="12" rx="1.200"/>'], slack: ['#c07bd0', '<path d="M4 5.500h16v10.500h-9l-4 3.500v-3.500H4zM8 9.500h8M8 12.500h5"/>'], figma: ['#ef8a62', '<path d="M12 3.500l3.500 3.500L12 10.500 8.500 7zM12 13.500l3.500 3.500-3.500 3.500L8.500 17zM5 8.500L8.500 12 5 15.500M19 8.500L15.500 12l3.500 3.500"/>'] };
  // Les services qui demandent une clé personnelle : quoi faire, et quoi coller
  // Une étape : [quoi faire, précision, { go: [texte, lien], copy: true, id: libellé, secret: libellé }]. Les adresses des liens sont dans connect.js.
  const HOME = 'http://127.0.0.1:8898/callback', LOCAL = 'http://localhost:8898/callback', GUIDE = {
    google: { title: 'Crée ta clé Google', about: 'À faire une seule fois : la même clé sert pour Gmail, Agenda, Drive, Docs, Sheets et Slides. C’est gratuit.', back: HOME, hint: '….apps.googleusercontent.com', steps: [
      ['Ouvre la page de Google', 'Connecte-toi avec le compte Gmail que tu veux utiliser.', { go: ['Ouvrir la page Google', 'google'] }],
      ['Clique sur « Créer un projet »', 'Si Google te demande un nom, écris Oryon.'],
      ['Ajoute l’adresse d’Oryon', 'Sous « URI de redirection autorisés », clique sur « + Ajouter un URI » et colle ceci :', { copy: true }],
      ['Coche « J’accepte le Règlement… », puis « Continuer »', 'Google affiche alors ton ID client et ton code secret.'],
      ['Colle les deux ici', '', { id: 'ID client', secret: 'Code secret du client' }]], after: ['Tu as fermé la page ? Retrouve ta clé ici', 'google-cles'] },
    microsoft: { title: 'Crée ton identifiant Microsoft', about: 'Microsoft demande un compte Azure. L’inscription peut demander une carte pour vérifier ton identité.', back: LOCAL, hint: '00000000-0000-0000-0000-000000000000', steps: [
      ['Crée un compte Azure', 'Choisis « Essayez Azure gratuitement », pas « Paiement au fur et à mesure ». Si tu as déjà un compte, passe à l’étape 2.', { go: ['Ouvrir Azure', 'azure'] }],
      ['Ouvre la page des applis et clique sur « Nouvelle inscription »', 'Nom : Oryon. Types de comptes : « Tout locataire Entra ID + comptes Microsoft personnels ». Puis « Inscrire ».', { go: ['Ouvrir la page des applis', 'microsoft'] }],
      ['Ajoute l’adresse d’Oryon', 'Dans le menu « Authentification », ajoute la plateforme pour applis mobiles et de bureau, puis colle ceci :', { copy: true }],
      ['Colle ton identifiant ici', 'Il est dans « Vue d’ensemble ».', { id: 'ID d’application (client)' }]] },
    canva: { title: 'Crée ta clé Canva', about: '', back: HOME, hint: '', steps: [
      ['Active la double vérification', 'Canva l’exige avant de te laisser créer une clé.', { go: ['Ouvrir la sécurité Canva', 'canva-securite'] }],
      ['Crée une appli', 'Appelle-la Oryon, puis active « Canva MCP ».', { go: ['Ouvrir Canva Developers', 'canva'] }],
      ['Ajoute l’adresse d’Oryon', 'Dans « Redirect URLs », colle ceci :', { copy: true }],
      ['Colle les deux codes ici', 'Ils sont dans « Credentials ».', { id: 'Client ID', secret: 'Client Secret' }]] },
    slack: { title: 'Crée ton identifiant Slack', about: 'Le lien remplit tout pour toi. Dans un espace d’entreprise, l’administrateur doit parfois accepter.', hint: '1234567890.1234567890', steps: [
      ['Crée l’appli déjà remplie', 'Choisis ton espace Slack, puis « Next » et « Create ».', { go: ['Créer l’appli Slack', 'slack'] }],
      ['Active l’accès MCP', 'Dans les réglages de l’appli qui vient de s’ouvrir.'],
      ['Colle ton identifiant ici', 'Il est dans « Basic Information », sous le nom « Client ID ».', { id: 'Client ID' }]], after: ['Tu as fermé la page ? Retrouve ton appli ici', 'slack-applis'] },
    figma: { title: 'Crée ton jeton Figma', about: '', hint: 'figd_…', hide: true, steps: [
      ['Ouvre tes réglages Figma', 'Va dans l’onglet « Security ».', { go: ['Ouvrir Figma', 'figma'] }],
      ['Clique sur « Generate new token »', 'Coche current_user:read, file_content:read et file_comments:read.'],
      ['Colle le jeton ici', 'Copie-le tout de suite, avant de fermer la fenêtre.', { id: 'Jeton' }]] },
  };
  let find = '', state = null, waiting = '', open = '', msg = { id: '', text: '', bad: false }, box = null;
  const logos = {}, load = async () => { state = await api.connect('list'); paint(); }; let asked = false;
  async function dress() { if (asked) return; asked = true; await Promise.all(state.list.map(async (c) => { logos[c.id] ||= await api.connect('logo', c.id); })); if (state.list.some((c) => !logos[c.id])) asked = false; for (const c of state.list) { const i = box.querySelector(`[data-app="${c.id}"]`); if (i && logos[c.id] && !i.classList.contains('logo')) { const m = el('img'); m.alt = ''; m.src = logos[c.id]; i.classList.add('logo'); i.replaceChildren(m); } } }
  async function link(c) { if (!c.ready) { open = open === c.id ? '' : c.id; msg = {}; return paint(); } waiting = c.id; msg = {}; paint(); const r = await api.connect('connect', c.id); if (waiting === c.id) waiting = ''; msg = r?.ok ? { id: c.id, text: `C’est connecté. Essaie : « ${c.ask} »` } : { id: c.id, text: r?.error || 'Ça n’a pas marché. Réessaie.', bad: true }; load(); }
  async function unlink(c) { await api.connect('disconnect', c.id); msg = { id: c.id, text: `Oryon a oublié ton accès. Tu peux aussi le retirer dans ton compte ${c.by}.` }; load(); }
  const link2 = (t, key) => { const b = button(t, () => api.connect('site', key), 'conLink'); b.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5h10v10M19 5L6 18"/></svg>'); return b; };
  function guide(c) {
    const g = GUIDE[c.keys], f = el('div', 'conGuide'), ol = el('ol'), err = el('small', 'err'); let id, secret;
    const field = (label, hint, hide) => { const l = el('label'), i = el('input'); i.placeholder = hint || ''; i.type = hide ? 'password' : 'text'; i.maxLength = 300; i.spellcheck = false; i.autocomplete = 'off'; l.append(el('small', '', label), i); return [l, i]; };
    const save = async () => { const r = await api.connect('keys', { kind: c.keys, id: id.value, secret: secret?.value || '' }); if (r?.error) return void (err.textContent = r.error); open = ''; state = await api.connect('list'); link(state.list.find((x) => x.id === c.id)); };
    f.append(el('b', 'conTitle', g.title)); if (g.about) f.append(el('small', '', g.about));
    for (const [what, more, o = {}] of g.steps) {
      const li = el('li'), d = el('div'); d.append(el('b', '', what)); if (more) d.append(el('small', '', more)); if (o.go) d.append(link2(...o.go));
      if (o.copy) { const r = el('div', 'conBack'), b = button('Copier', async () => { try { await navigator.clipboard.writeText(g.back); b.textContent = 'Copié'; } catch { b.textContent = 'Copie impossible'; } setTimeout(() => { b.textContent = 'Copier'; }, 1500); }); r.append(el('code', '', g.back), b); d.append(r); }
      if (o.id) { let l; [l, id] = field(o.id, g.hint, g.hide); d.append(l); if (o.secret) { [l, secret] = field(o.secret, '', true); d.append(l); } const go = el('span', 'go'); go.append(err, button('Connecter', save, 'primary')); d.append(el('small', '', 'Ne colle ça qu’ici, jamais dans une discussion. C’est chiffré sur ton PC.'), go); }
      li.append(d); ol.append(li);
    }
    for (const i of [id, secret]) if (i) i.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); save(); } }; f.append(ol); if (g.after) f.append(link2(...g.after)); return f;
  }
  function card(c) {
    const n = el('div', 'con' + (c.on ? ' on' : '') + (open === c.id ? ' open' : '')), top = el('div', 'conTop'), i = el('span', 'ico'), t = el('span', 'what'), [color, d] = ICON[c.id]; i.dataset.app = c.id; i.style.setProperty('--c', color); i.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`; if (logos[c.id]) { const m = el('img'); m.alt = ''; m.src = logos[c.id]; i.classList.add('logo'); i.replaceChildren(m); } t.append(el('b', '', c.name), el('small', '', waiting === c.id ? 'Termine la connexion dans ton navigateur…' : c.about));
    const b = waiting === c.id ? button('Annuler', () => { waiting = ''; api.connect('cancel'); paint(); }) : c.on ? button('Retirer', () => unlink(c)) : open === c.id ? button('Fermer', () => link(c)) : button('+', () => link(c), 'plus'); b.setAttribute('aria-label', `${b.textContent === '+' ? 'Connecter' : b.textContent} ${c.name}`); b.title = b.getAttribute('aria-label'); b.disabled = !!waiting && waiting !== c.id; top.append(i, t, b); n.append(top);
    if (c.on) n.append(el('small', 'say', `« ${c.ask} »`)); else if (!c.ready && open !== c.id) n.append(el('small', 'tag', c.keys === 'google' ? 'Clé Google à créer une seule fois' : 'Clé perso à créer')); if (msg.id === c.id && msg.text) n.append(el('small', msg.bad ? 'err' : 'fine', msg.text)); if (open === c.id) n.append(guide(c)); return n;
  }
  const norm = (t) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  function paint() {
    if (!box || !state) return; let q = box.querySelector('#conFind'); if (!q) { q = el('input'); q.id = 'conFind'; q.type = 'search'; q.placeholder = 'Rechercher une appli'; q.setAttribute('aria-label', 'Rechercher une appli'); q.oninput = () => { find = q.value; paint(); }; q.onkeydown = (e) => { if (e.key === 'Enter') e.preventDefault(); }; box.append(el('p', 'conIntro', 'Connecte tes applis, puis demande : « j’ai des mails importants ? ». Oryon lit seulement, il n’envoie et ne modifie rien.'), q, el('div', 'conRes')); }
    const res = box.querySelector('.conRes'), list = state.list.filter((c) => norm(`${c.name} ${c.about} ${c.by}`).includes(norm(find.trim()))), on = list.filter((c) => c.on), off = list.filter((c) => !c.on).sort((a, b) => !!a.keys - !!b.keys), out = []; const grid = (l) => { const g = el('div', 'conGrid'); g.append(...l.map(card)); return g; };
    if (on.length) out.push(el('h4', '', 'Connectées'), grid(on)); if (off.length) out.push(el('h4', '', on.length ? 'À connecter' : 'Applis'), grid(off)); if (!list.length) out.push(el('p', 'conIntro', 'Aucune appli à ce nom.'));
    const keys = [...new Set(state.list.filter((c) => c.keys && c.ready).map((c) => c.keys))]; if (keys.length) { const p = el('div', 'conKeys'); p.append(el('small', '', 'Clés enregistrées :')); for (const k of keys) p.append(button(`Oublier ${k[0].toUpperCase() + k.slice(1)}`, async () => { await api.connect('forget', k); load(); })); out.push(p); }
    out.push(el('p', 'credit', 'Avec un modèle sur ton PC, ce qu’Oryon lit reste chez toi. Avec un modèle en ligne, les passages lus sont envoyés au modèle pour répondre.')); res.replaceChildren(...out);
  }
  return { draw(b) { box = b; load().then(dress); }, async show(id) { find = ''; if (!state) state = await api.connect('list'); const c = state.list.find((x) => x.id === id); if (!c) return; if (!c.on && !c.ready) open = id; paint(); const f = box?.querySelector('#conFind'); if (f) f.value = ''; box?.querySelector(`[data-app="${id}"]`)?.closest('.con')?.scrollIntoView({ block: 'start' }); } }; // ouvre directement la bonne appli
})();
