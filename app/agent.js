// Ce que l'IA fait dans l'appli : chaque outil (agir.js) devient une commande qu'Oryon connaît déjà à la voix.
globalThis.agent = (() => {
  let moved = false; const no = (t) => `Erreur : ${t}`;
  async function say(t) { const o = scene.order(t); if (!o) return ''; if (!o.music && !o.pc && !o.plugin) moved = true; const r = await scene.run(t); return r?.say || 'Fait.'; }
  const first = async (...l) => { for (const t of l) { const r = await say(t); if (r) return r; } return ''; }, clean = (t) => String(t ?? '').replace(/[\n«»"]/g, ' ').trim().slice(0, 120);
  // Ce qui est affiché, en mots, pour que l'IA sache de quoi on parle
  function screen() {
    const l = []; if (bourse.open) { const v = bourse.shown; l.push(v.four ? `quatre graphiques de trading (or, bitcoin, ethereum, BNB) en ${v.span}` : `le graphique de trading en direct de ${v.name}, en ${v.span}${((t) => (t.length ? `, avec tracés dessus : ${t.map((m) => `${m.side} à ${m.entry}, SL ${m.sl ?? 'aucun'}, TP ${m.tp ?? 'aucun'}`).join(' ; ')}` : ''))(trade.marks.filter((m) => v.syms.includes(m.sym)))}.`); }
    else if (orb.vehicle) { const t = shelf.all().find((x) => x.id === orb.vehicle.seed), p = [...new Set((orb.auto?.pieces || []).map((x) => x.label.replace(/ \d+$/, '')))].filter((x) => x !== 'Pièce').slice(0, 16); l.push(t ? `la voiture 3D « ${t.name} »${t.author ? `, modèle de ${t.author}` : ''}` : 'une voiture 3D dessinée par Oryon', ...(p.length ? [`ses pièces : ${p.join(', ')}`] : []), orb.auto?.doors?.length ? `portes ${orb.opened ? 'ouvertes' : 'fermées'}` : 'ses portes ne s’ouvrent pas'); }
    else if (city.at) l.push(`${city.at.n} vu de près sur la carte en 3D`); else if (orb.place) l.push(`le globe terrestre, centré sur : ${orb.place.s || orb.place.n}`); else if (orb.body) l.push(orb.body === 'terre' ? 'la Terre' : `l’astre ${orb.body}`);
    const m = tune.now; if (m?.title && m.playing !== false) l.push(`musique en cours : ${m.title}${m.artist ? `, de ${m.artist}` : ''}`); return l.join(' ; ');
  }
  const SPANS = /^(?:\d+ (?:minutes?|heures?)|journalier|hebdomadaire)$/, HUES = { rouge: '#ff4757', orange: '#ff8a3d', jaune: '#ffd23f', vert: '#3ddc84', bleu: '#4db8ff', turquoise: '#2ee6d6', cyan: '#2ee6d6', violet: '#a06bff', mauve: '#a06bff', rose: '#ff6bb5', blanc: '#e8edf2', gris: '#9aa6b2', or: '#e0b040', dore: '#e0b040' };
  const flat = (t) => String(t || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim(), yes = (v) => (/^(?:oui|on|vrai|true|active|allum|1)/.test(flat(v)) ? true : /^(?:non|off|faux|false|desactiv|etein|0)/.test(flat(v)) ? false : null);
  async function setting(k, v) {
    const f = flat(v), ONOFF = { lire_a_voix_haute: 'readAloud', horloge: 'clock', recherche_internet: 'web', reflexion_pour_le_code: 'think' }; let next;
    if (ONOFF[k]) { const b = yes(v); if (b == null) return no('la valeur doit être oui ou non.'); next = { [ONOFF[k]]: b }; }
    else if (k === 'couleur') { const h = /^#[0-9a-f]{6}$/i.test(v.trim()) ? v.trim().toLowerCase() : HUES[f.split(' ').find((w) => HUES[w])]; if (!h) return no('je ne connais pas cette couleur.'); next = { accent: h }; }
    else if (k === 'langue') { const c = { francais: 'fr', anglais: 'en', espagnol: 'es', allemand: 'de', italien: 'it', portugais: 'pt', arabe: 'ar', toutes: '' }[f]; if (c == null) return no('langue inconnue.'); next = { lang: c }; }
    else if (k === 'modele') { const w = f.replace(/[^a-z0-9.]+/g, ' ').trim(), l = [...$('model').options].filter((o) => o.value && o.value !== '+'), hit = l.find((o) => flat(o.textContent).replace(/[^a-z0-9.]+/g, ' ').trim() === w) || l.find((o) => w && (flat(o.textContent) + ' ' + flat(o.value)).replace(/[^a-z0-9.]+/g, ' ').includes(w)); if (!hit) return no(`ce modèle n’est pas dans la liste. Il y a : ${l.slice(0, 12).map((o) => o.textContent).join(', ')}.`); const later = setInterval(() => { if (busy) return; clearInterval(later); picker.choose(hit.value).then(() => { $('model').value = settings.model; }); }, 300); return `Le modèle ${hit.textContent} sera utilisé à partir du prochain message.`; }
    else return no('réglage inconnu.'); const r = await api.saveSettings(next); settings = r.settings; applySettings(); refresh(); return 'Réglage changé.';
  }
  const DOES = {
    async oryon_montrer({ quoi, nom }) {
      const n = clean(nom); if (quoi === 'rien') { moved = true; if (bourse.open) bourse.close(); if (city.at) city.leave(); await scene.go(''); return 'L’écran est vide, la sphère est revenue.'; } if (quoi === 'systeme_solaire') return say('montre-moi le système solaire'); if (!n) return no('il manque le nom.');
      if (quoi === 'voiture') return (await first(`montre-moi une ${n}`, `montre-moi la ${n}`)) || no('je n’ai pas trouvé cette voiture.'); if (quoi === 'ville') return (await first(`zoome sur ${n}`, `montre-moi le village de ${n}`)) || no('je n’ai pas trouvé ce lieu.');
      return (await first(`montre-moi ${n}`, `montre-moi la ${n}`, `montre-moi le ${n}`, `montre-moi l'${n}`, ...(quoi === 'planete' ? [] : [`montre-moi le village de ${n}`]))) || no('je n’ai pas trouvé.');
    },
    async oryon_graphique({ action, valeur, unite }) { moved = true; if (action === 'fermer') return say('ferme les graphiques'); const u = SPANS.test(unite || '') ? ` en ${unite}` : ''; if (action === 'quatre') return say(`ouvre les quatre graphiques${u}`); return (await say(`ouvre le graphique ${valeur ? `de ${clean(valeur)}` : ''}${u}`)) || no('je n’ai pas ce graphique.'); },
    async oryon_position({ demande }) { const o = trade.order(clean(demande)); return o ? trade.run(o) : no('je n’ai pas compris. Il me faut le marché, achat ou vente, puis le SL ou le TP.'); },
    async oryon_voiture({ demande }) { if (!orb.vehicle) return no('aucune voiture n’est affichée. Affiches-en une d’abord avec oryon_montrer.'); const d = clean(demande), o = scene.order(d); if (!o?.car || o.car.want) return no('je n’ai pas compris ce changement. Dis-le plus simplement, par exemple « jantes en or » ou « ouvre les portes ».'); return say(d); },
    async oryon_vue({ action }) { const t = { zoomer: 'zoome', dezoomer: 'dézoome', gauche: 'tourne à gauche', droite: 'tourne à droite', haut: 'plus haut', bas: 'plus bas', revenir_au_globe: 'reviens', entrer_dans_la_ville: 'entre dans la ville' }[action]; return (t && (await say(t))) || no('il n’y a rien à bouger à l’écran.'); },
    async oryon_musique({ action, titre }) { const t = { lancer: clean(titre) ? `mets ${clean(titre)}` : 'mets de la musique', pause: 'mets en pause', reprendre: 'remets la musique', suivante: 'musique suivante', precedente: 'musique précédente', monter_le_son: 'monte le son', baisser_le_son: 'baisse le son', paroles: 'affiche les paroles', cacher_les_paroles: 'cache les paroles' }[action]; if (!t) return no('action inconnue.'); const o = scene.order(t); if (!o?.music) { if (action !== 'lancer') return no('je n’ai pas pu.'); return (await tune.run({ play: { query: clean(titre) } })) || 'Fait.'; } return (await scene.run(t))?.say || 'Fait.'; },
    async oryon_ouvrir({ endroit }) {
      if (['coder', 'images'].includes(endroit)) { setTimeout(() => views.go(endroit === 'coder' ? 'code' : 'image'), 900); return 'L’espace s’ouvre.'; } if (endroit === 'discuter') { await views.go('chat'); return 'Fait.'; }
      if (endroit === 'garage') { moved = true; return say('ouvre le garage'); } if (endroit === 'atelier') { if (!orb.vehicle) return no('il faut d’abord afficher une voiture.'); moved = true; return say('personnalise la voiture'); }
      if (endroit === 'reglages') { $('openSettings').click(); return 'Les réglages sont ouverts.'; } if (endroit === 'modeles') { await picker.open(); return 'La fenêtre Modèles est ouverte.'; } if (endroit === 'discussions') { drawer(true); return 'La liste des discussions est ouverte.'; }
      if (endroit === 'accueil' || endroit === 'nouvelle_discussion') { moved = true; return endroit === 'accueil' ? DOES.oryon_montrer({ quoi: 'rien' }) : 'Une nouvelle discussion est prête.'; } return no('endroit inconnu.');
    },
    async oryon_dessiner({ description }) { const d = clean(String(description || '').slice(0, 400)); if (!d) return no('il manque la description.'); setTimeout(() => views.go('image').then(() => painter.create(String(description).slice(0, 400))), 900); return 'L’image se crée dans l’espace Images.'; },
    oryon_reglage: ({ reglage, valeur }) => setting(reglage, String(valeur ?? '')),
  };
  async function play(name, args) { const f = Object.hasOwn(DOES, name) && DOES[name]; if (!f) return no('outil inconnu.'); try { return (await f(args || {})) || 'Fait.'; } catch (e) { console.error('agent', name, e); return no('ça n’a pas marché.'); } }
  return { screen, play, start() { moved = false; }, get moved() { return moved; } };
})();
