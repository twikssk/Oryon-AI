// Les Réglages, en le disant : « désactive internet », « mets la voix de Siwis », « appelle-toi Jarvis ». Aucun modèle n'est nécessaire.
// Les autorisations (Mon PC, clés, comptes) ne passent pas par ici : elles se donnent à la main, dans les Réglages.
globalThis.reglages = (() => {
  const flat = (t) => String(t || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(), LEAD = '(?:(?:ok|bon|allez|oryon|orion|stp|maintenant|tu peux|peux tu|est ce que tu peux|je veux que tu|j aimerais que tu|et) )*', END = '(?: (?:stp|s il te plait|maintenant|dans (?:l appli|les reglages)|de l appli))*', re = (s) => new RegExp(`^${LEAD}(?:${s})${END}$`);
  const ON = '(?:active|reactive|allume|autorise|remet|met|rallume)[rstz]*', OFF = '(?:desactive|eteins|eteindre|coupe|enleve|arrete|interdi|bloque|supprime|retire)[rstz]*', THE = '(?: (?:moi|la|le|les|l|ta|ton|tes))*';
  const SWITCH = [
    ['web', '(?:acces a )?internet|recherches? (?:sur )?(?:internet|(?:le )?web)|chercher? sur internet', 'La recherche sur Internet'],
    ['think', 'reflexion(?: (?:pour le code|avant de coder))?|reflechir avant de coder', 'La réflexion avant de coder'],
    ['titles', 'sous titres|affichage de ce que tu dis|texte quand tu parles', 'Les sous-titres'],
    ['readAloud', 'lecture (?:des reponses|a voix haute)|lire (?:les|tes) reponses(?: ecrites)?|reponses a voix haute', 'La lecture des réponses'],
    ['wake', '(?:ok|dis|hey) oryon|mot(?: magique| de reveil| d activation)|reveil vocal', 'L’appel « OK Oryon »'],
    ['barge', 'coupure de parole|interruption vocale|droit de te couper la parole', 'La coupure de parole'],
    ['miniEar', '(?:ecoute|micro) (?:auto(?:matique)? )?de la mini sphere', 'L’écoute automatique de la mini-sphère'],
    ['memory', 'memoire|souvenirs', 'La mémoire'],
    ['autostart', 'demarrage auto(?:matique)?|lancement auto(?:matique)?|demarrage avec (?:windows|le pc|l ordinateur|le mac)|lancement au demarrage', 'Le lancement au démarrage'],
    ['clock', 'horloge|heure a l ecran', 'L’horloge'],
  ].map(([k, w, name]) => ({ k, name, on: re(`(?:${ON}|affiche[rsz]?|montre[rsz]?)${THE} (?:${w})`), off: re(`(?:${OFF}|cache[rsz]?|masque[rsz]?)${THE} (?:${w})`) }));
  const HUES = { rouge: '#ff4757', orange: '#ff8a3d', jaune: '#ffd23f', vert: '#3ddc84', bleu: '#4db8ff', turquoise: '#2ee6d6', cyan: '#2ee6d6', violet: '#a06bff', mauve: '#a06bff', rose: '#ff6bb5', blanc: '#e8edf2', gris: '#9aa6b2', or: '#e0b040', dore: '#e0b040' }, LANG = { francais: 'fr', anglais: 'en', espagnol: 'es', allemand: 'de', italien: 'it', portugais: 'pt', arabe: 'ar' };
  const COIN = re('(?:met[st]?|place[rsz]?|deplace[rsz]?|bouge[rsz]?|affiche[rsz]?)(?: moi)? la mini sphere (?:en |dans le coin )?(haut|bas)(?: et)? a (gauche|droite)'), GPU = re('(?:fai[st]? tourner|met[st]?|passe[rsz]?|lance[rsz]?|utilise[rsz]?)(?: moi)? (?:(?:le |ton |mon )?(?:modele|ia|cerveau|l ia) )?(?:sur )?(?:la |le |mon |ma )?(carte graphique|gpu|processeur|cpu)'), GPUAUTO = re('(?:met[st]?|remet[st]?|laisse[rsz]?) (?:la carte graphique|le gpu|le processeur) en auto(?:matique)?');
  const VOICE = re('(?:met[st]?|prend[st]?|change[rsz]?|choisi[st]?|utilise[rsz]?|passe[rsz]?|parle[rsz]?)(?: moi)?(?: (?:pour|a|avec|sur))? (?:la |ta )?voix (?:pour |de |d |par |en |avec )*(?:la voix )?(?:de |d )?(?:celle de )?(\\w+)'), OTHER = re('(?:change[rsz]?|met[st]?)(?: (?:de|ta|la|une autre|d))* voix|(?:met[st]?|prend[st]?) une (?:autre )?voix (?:d |de |plus )?(homme|femme|grave|aigue|posee|claire)?|(?:une )?autre voix');
  const HUE = re(`(?:met[st]?|change[rsz]?|passe[rsz]?)(?: moi)? la couleur (?:principale|des boutons|du theme|d accent)(?: (?:en|par|sur|pour))? (${Object.keys(HUES).join('|')})`), WARM = re(`(?:met[st]?|change[rsz]?)(?: moi)? la couleur (?:quand tu (?:m )?ecoutes?|d ecoute)(?: (?:en|par))? (${Object.keys(HUES).join('|')})`);
  const NAME = /^(?:(?:ok|bon|allez|oryon|orion|maintenant|et|stp)[ ,]+)*(?:(?:appelle[- ]toi|tu t['’]appelles(?: maintenant)?|change ton nom (?:en|pour|par)|(?:change|remplace|modifie)[rsz]? le nom de l['’]\s?appli(?:cation)? (?:en|pour|par)|renomme[- ]toi(?: en)?|ton (?:nouveau )?nom (?:c['’]est|est|sera))\s+)[«"“]?\s*([\p{L}\d][\p{L}\d '’.-]{0,23}?)\s*[»"”]?(?:\s+(?:maintenant|stp))?\s*[.!]*$/iu;
  const KEYS = /^(?:(?:ok|bon|oryon|stp)[ ,]+)*(?:mets?|change|passe|règle)\s+le raccourci\s+(?:de\s+|d['’]\s*|pour\s+)?(?:la\s+|l['’]\s*)?(mini[- ]sph[eè]re|aide(?: partout)?|appli(?:cation)?|fen[eê]tre)\s+(?:sur|en|à|par|pour)\s+(.+?)\s*[.!]*$/i;
  const BACK = re('(?:annule|remet[st]?|defai[st]?)[rz]? (?:le |ce |mon )?(?:dernier )?reglage(?: (?:comme avant|d avant|precedent))?');
  const combo = (t) => { const M = { ctrl: 'Control', controle: 'Control', control: 'Control', alt: 'Alt', maj: 'Shift', shift: 'Shift', majuscule: 'Shift', espace: 'Space', cmd: 'Command', commande: 'Command', entree: 'Enter' }, l = t.split(/\s*(?:\+|\bplus\b|\bet\b|\s)\s*/i).map((x) => flat(x)).filter(Boolean).map((x) => M[x] || (/^(?:[a-z0-9]|f(?:1[0-2]|[1-9]))$/.test(x) ? x.toUpperCase() : null)); return l.length > 1 && l.length < 5 && l.every(Boolean) && /^(?:Control|Alt|Shift|Command)$/.test(l[0]) && !/^(?:Control|Alt|Shift|Command)$/.test(l.at(-1)) ? l.join('+') : ''; };
  function order(text) {
    if (!text || text.length > 140) return null; const n = flat(text); let m; if (/^(?:comment|pourquoi)\b/.test(n)) return null;
    for (const s of SWITCH) { if (s.on.test(n)) return { k: s.k, v: true, name: s.name }; if (s.off.test(n)) return { k: s.k, v: false, name: s.name }; }
    if (BACK.test(n)) return { back: true }; if ((m = COIN.exec(n))) return { k: 'miniCoin', v: `${m[1]}-${m[2]}`, say: `La mini-sphère s’affichera en ${m[1]} à ${m[2]}.` };
    if (GPUAUTO.test(n)) return { k: 'gpu', v: 'auto', say: 'Oryon choisit tout seul entre la carte graphique et le processeur.' }; if ((m = GPU.exec(n)) && /modele|ia|cerveau|sur|utilise/.test(n)) return { k: 'gpu', v: /carte|gpu/.test(m[1]) ? 'carte' : 'processeur', say: `Le modèle tourne sur ${/carte|gpu/.test(m[1]) ? 'ta carte graphique' : 'ton processeur, c’est plus lent'}.` };
    if ((m = HUE.exec(n))) return { k: 'accent', v: HUES[m[1]], say: `La couleur principale est ${m[1]}.` }; if ((m = WARM.exec(n))) return { k: 'warm', v: HUES[m[1]], say: `Quand je t’écoute, je passe en ${m[1]}.` };
    if ((m = VOICE.exec(n)) && !/^(?:haute|basse|off|autre|homme|femme|grave|aigue|posee|claire)$/.test(m[1])) return { voice: m[1], sure: true }; if ((m = OTHER.exec(n))) return { voice: m[1] || '' };
    if ((m = NAME.exec(text.trim()))) return { k: 'name', v: m[1].trim(), say: `D’accord, je m’appelle ${m[1].trim()}.` };
    if ((m = KEYS.exec(text.trim()))) { const c = combo(m[2]); return { k: /mini/i.test(m[1]) ? 'mini' : /^aide/i.test(m[1]) ? 'aide' : 'shortcut', v: c, say: `Le nouveau raccourci est ${m[2].trim()}.`, bad: !c && 'Donne-moi un raccourci comme « Alt + M » ou « Ctrl + Maj + K ».' }; }
    return null;
  }
  let last = null;
  async function save(o, say) { const was = {}; for (const k of Object.keys(o)) was[k] = settings[k]; const r = await api.saveSettings(o); settings = r.settings; applySettings(); refresh(); if ('wake' in o || 'barge' in o) talk.standby(); if ('voiceFr' in o) api.voice({ type: 'load', fr: settings.voiceFr }); if (r.warning) return r.warning; if (Object.keys(o).some((k) => settings[k] !== o[k])) return 'Ça n’a pas été enregistré. Réessaie dans les Réglages.'; last = was; return say; }
  async function run(o) {
    if (o.bad) return o.bad; if (o.back) { if (!last) return 'Je n’ai changé aucun réglage depuis que je suis ouvert.'; const b = last; const s = await save(b, 'Le réglage est comme avant.'); last = null; return s; }
    if (o.voice != null) { const all = [...$('sVoiceFr').options].filter((x) => x.value).map((x) => ({ id: x.value, name: x.textContent.split(',')[0], f: flat(x.textContent + ' ' + (x.closest('optgroup')?.label === 'Femmes' ? 'femme' : x.closest('optgroup')?.label === 'Hommes' ? 'homme' : '')) })), at = all.findIndex((x) => x.id === settings.voiceFr), named = o.voice && all.find((x) => flat(x.name) === o.voice), l = named ? [named] : o.sure ? [] : all.slice(at + 1).concat(all.slice(0, Math.max(0, at))).filter((x) => !o.voice || x.f.split(' ').includes(o.voice)); if (!l.length) return `Je n’ai pas cette voix. Il y a : ${all.map((x) => x.name).join(', ')}.`; return save({ voiceFr: l[0].id }, `Je prends la voix de ${l[0].name}.`); }
    if (o.name) { const same = !!settings[o.k] === o.v && (o.k !== 'web' && o.k !== 'think' || (settings[o.k] !== false) === o.v), pl = /^Les/.test(o.name), f = /^La/.test(o.name), word = `${o.v ? 'activé' : 'désactivé'}${f || o.k === 'clock' || o.k === 'miniEar' ? 'e' : ''}${pl ? 's' : ''}`; return same ? `${o.name} ${pl ? 'sont' : 'est'} déjà ${word}.` : save({ [o.k]: o.v }, `${o.name} ${pl ? 'sont' : 'est'} ${word}.`); }
    return save({ [o.k]: o.v }, o.say);
  }
  return { order, run };
})();
if (typeof module !== 'undefined') module.exports = globalThis.reglages;
