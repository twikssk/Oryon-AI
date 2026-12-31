// Ordres qui changent l'écran : « fais apparaître la Terre », « montre-moi Saturne », « fais défiler les planètes »…
// Exécutés tout de suite, sans attendre le modèle.
const scene = (() => {
  const flat = (t) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const WORDS = { terre: 'terre', earth: 'terre', 'globe terrestre': 'terre', lune: 'lune', moon: 'lune', soleil: 'soleil', sun: 'soleil', mercure: 'mercure', mercury: 'mercure', venus: 'venus', mars: 'mars', jupiter: 'jupiter', saturne: 'saturne', saturn: 'saturne', uranus: 'uranus', neptune: 'neptune' };
  const LABEL = { terre: 'la Terre', lune: 'la Lune', soleil: 'le Soleil', mercure: 'Mercure', venus: 'Vénus', mars: 'Mars', jupiter: 'Jupiter', saturne: 'Saturne', uranus: 'Uranus', neptune: 'Neptune' };
  const TOUR = ['soleil', 'mercure', 'venus', 'terre', 'mars', 'jupiter', 'saturne', 'uranus', 'neptune'];
  const PRE = '(?:(?:moi|toi|nous|voir|la|le|les|une|en|l|the|planete|planet|globe|boule|sphere|terrestre|sur|a|vers|to|astre) )*';
  const BODY = `${PRE}(${Object.keys(WORDS).sort((a, b) => b.length - a.length).join('|')})\\b(?! (?:battue|cuite|promise|ferme|mere|sainte|entiere d|\\d))`;
  const ALL = '(?:(?:moi|nous|voir|toutes|tous|tout|les|le|la|autres|entier|defiler|tour|du|des|de|the|all) )*(?:systeme solaire|solar system|planetes|planets)\\b';
  const DO = '(?:(?:fai[ts]?|faire) (?:a )?(?:apparai?t?re|apparait|paraitre|venir|voir)|affiche[rsz]?|montre[rsz]?|transforme[rsz]?(?: toi| te)?|devien(?:s|t)|devenir|met[ts]?(?: toi)?|remet[ts]?|invoque[rsz]?|passe[rsz]?|va|aller|allons|on va|emmene|direction|change(?:[rsz])?(?: pour)?|show(?: me)?|display|turn into|become|go)';
  const SHOW = new RegExp(`\\b${DO} ${BODY}(.*)`);
  const SYSTEM = new RegExp(`\\b${DO} ${ALL}(.*)`);
  const RUN = new RegExp(`\\b(?:(?:fai[ts]?|faire) (?:moi )?(?:defiler|passer|le tour|un tour|visiter)|defile[rsz]?|visite[rsz]?|montre[rsz]? (?:moi |nous )?(?:toutes|une par une|chaque)|show (?:me )?(?:all|every)) ?${ALL}(.*)`);
  const HIDE = new RegExp(`\\b(?:(?:fai[ts]?|faire) (?:disparaitre|partir)|enleve[rsz]?|retire[rsz]?|cache[rsz]?|supprime[rsz]?|arrete(?: avec)?|hide|remove) (?:${BODY}|${ALL})(.*)`);
  const BACK = /^(?:(?:ok|bon|allez|maintenant|vas y) )*(?:redevien[st]?|redevenir|revien[st]|revenir|repasse[rsz]?|remet[st]?) (?:(?:toi|en|a|au|le|la|comme|ton) )*(?:normale?|avant|noyau|sphere|boule d energie|apparence normale)\b(.*)/;
  const NEXT = /^(?:(?:ok|et|la|maintenant|passe|va|a|planete|montre|moi) )*(suivante|prochaine|precedente|d avant|next|previous)(?: (?:planete|planet|stp|s il te plait))*$/;
  const BARE = new RegExp(`^(?:(?:et|ok|maintenant|plutot|ou|puis|now|and) )*${BODY}(?: (?:maintenant|stp|s il te plait|please))*$`);
  const NOISE = /^(?:(?:stp|svp|s il te plait|please|merci|maintenant|la|ici|au milieu|au centre|a l ecran|de l ecran|sur l ecran|avec les autres planetes|avec les planetes autour|qui tourne|qui tourne sur elle meme|tout de suite|une par une|oryon|orion|terre) ?)*$/;
  const LEAD = /^(?:(?:ok|hey|bon|alors|allez|et|non|maintenant|oryon|orion|tu peux|peux tu|est ce que tu peux|vas y|je veux que tu|j aimerais que tu|tu|te|me|on|can you|please) ?)*$/;
  let tour = null;

  // ---------- lieux sur la Terre ----------
  let places = [], names = {}, caps = {}, conts = {}, wanted = '';
  const load = (d) => { places = d.places; names = d.names; towns_ = places.filter((p) => p.c).sort((a, b) => (b.p || 0) - (a.p || 0)); caps = d.caps; conts = d.conts;
    for (const m of monuments.list) { // les monuments se demandent par leur nom, comme les villes
      const i = places.push({ n: m.n, s: m.s, x: m.x, y: m.y, w: 3, c: 1, mon: m }) - 1; for (const k of [m.n, ...m.k.split('|')]) { const q = flat(k), old = places[names[q]]; if (q && !(old && (old.r || (old.p || 0) > 60))) names[q] = i; }
    }
    for (const g of globalThis.regions || []) { const known = places[names[flat(g.n)]]; if (known && !known.c && !known.mon) { known.d ||= g.d; for (const k of g.k) names[flat(k)] ??= names[flat(g.n)]; continue; } const i = places.push({ n: g.n, s: g.s, x: g.x, y: g.y, w: g.w, d: g.d }) - 1; for (const k of [g.n, g.s.replace(/^(?:les? |la |l’)/, ''), ...g.k]) { const q = flat(k), old = places[names[q]]; if (q && !(old && (!old.c || (old.p || 0) > 300))) names[q] = i; } }
  };
  // « c'est où la Patagonie ? » : la réponse, avec les bons petits mots
  const at = (p) => { const s = p.s || p.n; return s.startsWith('le ') ? 'au ' + s.slice(3) : s.startsWith('les ') ? 'aux ' + s.slice(4) : /^(?:la |l’)/.test(s) ? 'en ' + s.replace(/^(?:la |l’)/, '') : 'à ' + s; };
  function whereIs(p) {
    const name = (p.s || p.n).replace(/^./u, (c) => c.toUpperCase()); let d = p.d || ''; if (!d && p.where) d = `dans ${/^\p{Lu}/u.test(p.where) ? 'la zone ' : ''}${p.where}`;
    if (!d && p.r) { const z = Object.keys(conts).find((k) => conts[k].includes(p.k)), c = z && places.find((q) => q.z === z); d = c ? at(c) : ''; } if (!d && !p.z) { const c = p.r ? null : countryOf(p) || countryAt(p.x, p.y, true); if (c && c.n !== p.n) d = at(c); } return d ? `${name}, c’est ${d}.` : `Voilà ${p.s || p.n}.`;
  }
  if (typeof window !== 'undefined') window.api.places().then(load, console.error);
  const GO = /\b(?:montre[rsz]?|affiche[rsz]?|(?:fai[ts]?|faire) (?:a )?(?:apparai?t?re|apparait|paraitre|voir)|zoom(?:e[rsz]?)?|survole[rsz]?|localise[rsz]?|situe[rsz]?|show(?: me)?|(?:c est|ca se trouve|ca se situe|elle est|il est|c est situe) ou(?: que? (?:c est|se trouve(?:nt)?|se situe(?:nt)?))?|dans quel pays (?:est|sont|se trouve(?:nt)?|se situe(?:nt)?)|ou est(?: situee?)?|ou sont|ou (?:se|ce) (?:trouve(?:nt)?|situe(?:nt)?)|where is|va|vas|aller|allons|emmene[rsz]?|direction)\b/g;
  const LIGHT = /^(?:va|vas|aller|allons|emmene|direction|ou|where|c est|ca se|elle est|il est|dans quel)/, ASKED = /(?:^| )ou(?: |$)|^dans quel pays|^where/; // verbes trop courants : seulement si la phrase ne dit rien d'autre
  const SMALL = new Set('moi nous voir ou est sont se trouve trouvent situe a au aux en sur dans vers la le les l du de des d carte pays ville region continent ile the to in on of map'.split(' '));
  const ARTICLE = new Set('la le les l du des'.split(' '));
  const ON_MAP = /^(?:(?:sur|la|le|une|un|terre|globe|carte|planete|mappemonde|du|monde|on|the|map|earth|stp|svp|s|il|te|plait|please|merci|maintenant|oryon|orion|ici|exactement|au juste|dans|deja) ?)*$/;
  // Cherche un lieu au début de « words », après les petits mots. Renvoie [lieu, mots restants].
  function find(words, land) { // land : pays et régions seulement
    for (let s = 0; s < words.length; s++) {
      for (let k = Math.min(6, words.length - s); k > 0; k--) {
        if (k === 1 && SMALL.has(words[s])) continue;
        const p = places[names[words.slice(s, s + k).join(' ')]];
        if (p && !(land && p.c) && !(p.c && !p.mon && ARTICLE.has(words[s - 1]))) return [p, words.slice(s + k).join(' ')];
      }
      if (!SMALL.has(words[s])) return null;
    }
    return null;
  }
  // Le pays qui contient un point, pour tracer ses frontières autour d'une ville
  function countryAt(px, py, whole) {
    for (const p of places) for (const r of p.r || []) {
      let x = 0, y = 0, a, b, inside = false;
      for (let i = 0; i < r.length; i += 2) { a = x; b = y; x += r[i]; y += r[i + 1]; if (i && (y > py * 100) !== (b > py * 100) && px * 100 < ((a - x) * (py * 100 - y)) / (b - y) + x) inside = !inside; }
      if (inside) return whole ? p : p.r;
    }
    return null;
  }
  // « du Japon », « de la France », « des États-Unis »
  const of = (p) => { const s = p.s || p.n; return s.startsWith('le ') ? 'du ' + s.slice(3) : s.startsWith('les ') ? 'des ' + s.slice(4) : /^(?:la |l’)/.test(s) ? 'de ' + s : /^[AEIOUYÉÈÎÔ]/i.test(s) ? 'd’' + s : 'de ' + s; };
  const inside = (p) => of(p).replace(/^de la /, 'de ').replace(/^de l’/, 'd’'); // « les villes de France », « d'Italie »
  const countryOf = (p) => (p?.r ? p : p?.k ? places.find((q) => q.r && q.k === p.k) : null);
  const WORLD = { n: 'le monde', y: 24, x: 14, w: 100 };
  const near = (p, q, deg) => { const c = Math.PI / 180, d = Math.sin(p.y * c) * Math.sin(q.y * c) + Math.cos(p.y * c) * Math.cos(q.y * c) * Math.cos((p.x - q.x) * c); return Math.acos(Math.min(1, d)) / c < deg; };
  const codes = (p) => (p === WORLD ? Object.values(conts).flat() : p.z ? conts[p.z] : p.r ? [p.k] : Object.keys(caps).filter((k) => near(p, caps[k], p.w * 0.55)));
  const capital = (k, main) => caps[k] && { ...caps[k], n: caps[k].n.replace(/^la C/, 'C'), main };
  // Points à poser : la capitale, les capitales, ou les plus grandes villes bien réparties
  const spotted = (p) => !p.r && !p.z && p !== WORLD && Number.isFinite(p.y); // une région, un lac, un désert : pas de frontières, donc son nom sur le globe
  function marksFor(what, p) {
    if (!p) return [];
    if (what === 'capitales') return codes(p).map((k) => capital(k, p.r)).filter(Boolean).sort((a, b) => b.p - a.p);
    if (what === 'villes') {
      const main = p.r ? capital(p.k, true) : null, most = p.r ? 18 : 30, list = main ? [main] : [], gap = Math.min(p.w, 90) * 0.055, zone = p.r ? null : new Set(p.z || p === WORLD ? codes(p) : []);
      const all = places.filter((c) => c.c && (p.r ? c.k === p.k : zone.size ? zone.has(c.k) : near(p, c, p.w * 0.5))).sort((a, b) => (b.p || 0) - (a.p || 0));
      for (const c of all) { if (list.length >= most) break; if (!list.some((q) => near(q, c, gap))) list.push({ n: c.n, y: c.y, x: c.x, p: c.p }); }
      return list;
    }
    return p.c || spotted(p) ? [{ n: p.n, y: p.y, x: p.x, main: true }] : [];
  }
  // « montre-moi la capitale du Japon », « les capitales d'Europe », « les villes »
  const TOWNS = /\b(?:(?:la |sa |quelle est la |c est quoi la )?(capitale)|(?:toutes |tous )?(?:les |ses |des )?(?:principales |grandes |plus grandes |autres )?(capitales|villes|cites))\b/;
  function towns(n) {
    const m = n.match(TOWNS); if (!m) return null;
    const before = n.slice(0, m.index).trim(), after = n.slice(m.index + m[0].length).trim().split(' ').filter(Boolean), what = m[1] ? 'capitale' : m[2] === 'capitales' ? 'capitales' : 'villes';
    if (/\b(?:enleve[rsz]?|cache[rsz]?|retire[rsz]?|efface[rsz]?|(?:fai[ts]?|faire) disparaitre|sans)$/.test(before)) return orb.place ? { towns: '', alone: !after.length || ON_MAP.test(after.join(' ')) } : null;
    const ask = /^(?:quelle est la|c est quoi la)/.test(m[0]) || /\bquelle est$|\bc est quoi$/.test(before), show = [...before.matchAll(GO)].at(-1), lead = show ? before.slice(0, show.index).trim() : before;
    if (!ask && !show && !(orb.place && LEAD.test(before))) return null;
    if (show && before.slice(show.index + show[0].length).trim().split(' ').some((w) => w && !SMALL.has(w))) return null;
    let where = null, rest = after.join(' ');
    if (/^(?:du monde|de la terre|mondiales|de tous les pays|in the world)\b/.test(rest)) { where = WORLD; rest = rest.replace(/^(?:du monde|de la terre|mondiales|de tous les pays|in the world)/, '').trim(); }
    else { const hit = find(after, true); if (hit) [where, rest] = hit; }
    if (!where && rest && !ON_MAP.test(rest) && !/^(?:de ce pays|du pays|la|et )/.test(rest)) return null; // « les villes jumelées… »
    const here = orb.place;
    if (!where) where = what === 'capitales' ? (here && !here.c && !here.r ? here : WORLD) : what === 'capitale' ? countryOf(here) : here && here.c ? countryOf(here) : here;
    if (what === 'capitale') where = countryOf(where);
    if (!where) return null;
    return { body: 'terre', towns: what === 'capitale' ? 'capitales' : what, one: what === 'capitale', place: where, alone: (ask || LEAD.test(lead)) && (!rest || ON_MAP.test(rest) || /^(?:de ce pays|du pays|la)$/.test(rest)) };
  }
  // Un village ou une ville que la liste ne connaît pas : cherché dans le monde entier. « zoome sur Saint-Dié-des-Vosges », « montre-moi le village de Riquewihr »
  function seekOf(text, n) {
    if (n.length > 90 || !text) return null; const t = text.trim().replace(/[’`]/g, "'").replace(/[ .!?]+$/, '').replace(/[ ,]+(?:s'il te pla[iî]t|stp|please|en 3 ?d|en trois d)$/i, ''), earth = orb.body === 'terre';
    const m = t.match(/^(?:(?:ok|bon|allez|et|maintenant|oryon|orion|tu peux|peux-tu|on)[ ,]+)*(zoome?r?|survole[rz]?|localise[rz]?|situe[rz]?|vas?|aller|allons|emm[eè]ne|direction|descends?|entre|plonge|visite|montre[rz]?|affiche[rz]?|(?:c'est|[cç]a se trouve|[cç]a se situe) o[uù]|o[uù] (?:est|se trouve|se situe))(?:[- ](?:moi|nous))?[ ,]+(.{2,60})$/i); if (!m) return null;
    let name = m[2], sure = false; const verb = flat(m[1]), kind = name.match(/^(?:(?:sur|dans|[aà]|au|vers|pour) )?(?:le |la |mon |ma |l')?(?:petit |petite )?(?:village|ville|commune|bourg|hameau|lieu[- ]dit)(?: de la| de| du| des)?(?: d')?[ ]+(.+)$/i) || name.match(/^(?:(?:sur|dans|[aà]|au|vers|pour) )?(?:le |la )?(?:village|ville|commune|bourg|hameau) d'(.+)$/i); if (kind) { name = kind[1].replace(/^d'/i, ''); sure = true; }
    const small = name.match(/^(?:sur|dans|[aà]|au|aux|en|vers|jusqu'[aà]) (.+)$/i); if (small) name = small[1]; else if (/^(?:vas?|aller|allons|descend|entre|plonge|emmene)/.test(verb) && !kind) return null; const cap = /^(?:(?:la|le|les|l'|Saint|Sainte)[ -]?)?\p{Lu}/u.test(name);
    if (name.split(/[ -]/).length > 8 || /\b(?:photos?|images?|vid[ée]os?|recette|code|comment|pourquoi|exemple|musique|voitures?|fen[eê]tre|[ée]cran|page|r[ée]glages?|param[eè]tres|discussion)\b/i.test(name)) return null;
    const asks = /^(?:c est|ca se) |^ou /.test(verb), LAND = /^(?:(?:la|le|les) |l')?(?:lacs?|monts?|montagnes?|volcan|[iî]les?|mer|oc[ée]an|golfe|d[ée]sert|d[ée]troit|cap|baie|canal|chutes?|for[eê]t|vall[ée]e|fleuve|rivi[eè]re|p[ée]ninsule|archipel|r[ée]gion|province|parc|zone|presqu'[iî]le) .{2,}/i.test(name); if (/^(?:c est|ca se) /.test(verb) || (asks && LAND)) return cap || LAND ? { body: 'terre', seek: name, ask: true, alone: true } : null;
    if (!sure && !cap && !(earth && !/^(?:montre|affiche|ou )/.test(verb) && !/^(?:le|la|les|l'|mon|ma|mes|ton|ta|tes|ce|cette|un|une|des|du) ?/i.test(name))) return null; if (!sure && !earth && /^(?:montre|affiche|visite|entre|ou )/.test(verb)) return null; return { body: 'terre', seek: name, alone: true };
  }
  // Tout le reste : « fais apparaître la Joconde », « montre-moi un ordinateur ». Avec un verbe courant (montre, affiche), il faut un article et un nom de chose : « montre-moi la recette » reste une question.
  const MAGIC = /^(?:(?:ok|hey|bon|alors|allez|et|maintenant|oryon|orion|tu peux|peux tu|est ce que tu peux|tu pourrais|vas y|je veux que tu|j aimerais que tu|stp|s il te plait|me|m) )*((?:fai[ts]?|faire|fasses)(?: (?:moi|nous))?(?: a)? (?:apparai?t?re|apparait|paraitre|surgir)|transforme[rsz]?(?: (?:toi|te|la sphere|la boule))? en|(?:devien[st]?|devenir)|prend[st]? la forme (?:de|d)|materialise[rsz]?|invoque[rsz]?|(?:fai[ts]?|faire)(?: (?:moi|nous))? voir|(?:je (?:veux|voudrais|peux)|j aimerais)(?: bien)? voir|montre[rsz]?|affiche[rsz]?|show(?: me)?|display)(?: (?:moi|nous|voir))* (.+)$/;
  const TALK = /^(?:comment|pourquoi|quand|combien|que|qu|qui|quoi|quel\w*|ce|cette|cet|ces|ou|si|mon|ma|mes|ton|ta|tes|son|sa|ses|leurs?|notre|nos|votre|vos|moi|toi|ca|cela|tout|toute|tous|plus|encore|autre|autres|\d+)\b/, NOUN = new RegExp(`\\b(?:${'recettes?|exemples?|listes?|codes?|scripts?|fonctions?|programmes?|html|css|python|javascript|json|sql|site|pages?|sites|fichiers?|dossiers?|documents?|textes?|messages?|mails?|lettres?|cv|poemes?|blagues?|histoires?|phrases?|citations?|idees?|conseils?|astuces?|methodes?|techniques?|formules?|equations?|calculs?|exercices?|tutos?|tutoriels?|resumes?|syntheses?|analyses?|statistiques?|stats|preuves?|schemas?|diagrammes?|graphiques?|courbes?|arguments?|definitions?|traductions?|conjugaisons?|plans?|etapes?|solutions?|reponses?|resultats?|differences?|heure|heures|date|jour|meteo|temps|temperature|calendrier|agenda|discussions?|conversations?|historique|reglages?|parametres?|options?|menus?|aide|commandes?|raccourcis|notes?|erreurs?|bugs?|problemes?|lignes?|valeurs?|donnees|tableaux?(?! .*(?:gogh|picasso|monet|manet|vinci|dali|klimt|munch|rembrandt|vermeer|renoir|cezanne|matisse|botticelli|delacroix|magritte|kahlo|warhol|hopper|hokusai))|actions?|bourse|villes?|villages?|pays|capitales?|suivante?s?|precedente?s?|modeles?(?: 3 ?d)?|.* (?:a vendre|d occasion|pas chere?)|lumiere|medecin|cours|prix|actualites?|actus?|news|infos?|informations?|details?|scores?|matchs?|classements?|itineraires?|trajets?|chemin|route|carte|musiques?|chansons?|sons?|videos?|films? a|paroles|photos?|images?|dessins?|ecrans?|fenetres?|notifications?|batterie|performances?|version|suite|debut|fin|cote|facon|maniere|sens|chose|choses|truc|trucs|gens|bon|bonne|meilleure?s?|moyens?|vie|amour|sphere|noyau|boule|onglets?|boutons?|barre|texture|police|couleurs?|tour|demo|garage|voitures? disponibles'}|test|tests)\\b`);
  // « C'est quoi la Joconde ? », « qu'est-ce qu'un hamster », « c'est qui Napoléon », « parle-moi de Mozart » : ça apparaît, et c'est raconté à voix haute
  const ASKS = /^(?:(?:ok|hey|bon|et|alors|dis|dis moi|oryon|orion|tu peux me dire|tu sais|en fait|au fait|mais) )*(c est quoi|c est qui|c etait quoi|c etait qui|qu est ce que c est(?: qu(?:e|oi)?)?|qu est ce que?|qu est ce qu|qui est(?: ce(?: que)?)?|qui etait|tu (?:connais|sais (?:c est )?qui est|sais qui c est)|est ce que tu connais|connais tu|(?:explique|dis)(?: moi)? (?:ce qu est|ce que c est que?|c est quoi|qui est|c est qui)|ce que c est que?|(?:parle|parler)(?: (?:moi|nous))? (?=(?:de |du |des |d )))\s*(.+)$/, US = /^(?:je|tu|il|elle|on|nous|vous|ils|elles|te|me|se|y|en|lui|eux|a|au|aux|dans|sur|pour|avec|bien|mieux|le mieux|la mieux|le plus|la plus|ta|toi|moi|ces?|cet(?:te)?|ca|cela|qui|que|quoi)\b/, BY = 'ecrans?|fenetres?|cartes?|routes?|photos?|musiques?|videos?|tableaux?|boutons?|barres?|images?|sons?|batteries?|calendriers?|chansons?|films?';
  const AGAIN = /^(?:(?:ok|oui|et|super|cool|d accord|vas y|bah|allez|oryon|orion|tu peux|peux tu|tu pourrais|est ce que tu peux|je veux que tu|stp) )*(?:(?:m |nous |me )?en (?:dire|dis|raconter?|apprendre) (?:un peu |encore )?(?:plus|davantage)|(?:dis|dit|raconte|parle|donne)(?: (?:moi|m|nous))?(?: en)? (?:un peu |encore )?(?:plus|davantage)|(?:(?:donne|dis)(?: (?:moi|m en))? )?(?:plus de|plus d|d autres|encore des) (?:infos?|informations?|details?)|(?:raconte|dis|lis|donne)(?: moi)? (?:la suite|encore)|continue(?: (?:a|de) (?:lire|raconter|parler))?|la suite|quoi d autre|developpe|(?:j|je) (?:veux|voudrais|aimerais) en savoir (?:un peu )?plus|en savoir plus)(?: (?:sur|a propos de?) (?:lui|elle|ca|eux|cet?t?e? \w+))?(?: (?:stp|s il te plait))*$/;
  // « Kji e Rimka » : le début mal entendu (ou écrit vite) de « c'est qui Rimka »
  const BLUR = /^(?:(?:et|ok|bon|alors|oryon|orion|dis|dis moi) )?(?:(?:qui|ki|kji|kj|khi|kui|qi|key|guy|gui|ce ?ki|se ?ki|ces? ki) (?:e|es|et|ai|ait|hait|eh|he|est|c|c est|s est)|(?:c|s|ce|se|ces|ses|cet|cette|sait|set|cest|c est|s est|c e|c et|t es|tes) (?:qui|ki|kji|khi|key|qi)|(?:cest|cet|set|sai|ce|se)(?:qui|ki)|(?:tu|t) (?:conais?|connai|conait|connait|connaient|conaît|cone))$/;
  function clear(text) {
    if (ASKS.test(flat(text)) && !/^(?:qui|c) (?:es|et|e) /.test(flat(text))) return text; const w = text.trim().split(/\s+/); for (let k = Math.min(5, w.length - 1); k > 0; k--) { const rest = w.slice(k), r = flat(rest.join(' ')); if (rest.length < 4 && r.length > 2 && !/^(?:la|ici|les?|des?|du|un|une|venu|parti|fait|dit|mort|bon|vrai|possible|pour|sur|dans)\b(?! \w)|^(?:venu|parti|fait|dit|mort|en) /.test(r) && !US.test(r) && !TALK.test(r) && BLUR.test(flat(w.slice(0, k).join(' ')))) return `c'est qui ${rest.join(' ')}`; } return text;
  }
  function aboutOf(text, n) {
    if (AGAIN.test(n) && globalThis.invoque?.more && !(typeof current !== 'undefined' && current)) return { body: '', any: { about: true, more: true }, alone: true };
    text = clear(text.replace(/œ/g, 'oe').replace(/Œ/g, 'Oe')); n = flat(text); if (!globalThis.invoque?.explain || n.length > 90) return null; const m = n.match(ASKS); if (!m) return null; const who = /\bqui\b|conna/.test(m[1]) && !/^qu est/.test(m[1]); let rest = m[2].replace(/ (?:stp|svp|s il te plait|please|deja|exactement|au juste|en fait|en gros)$/, '').replace(/^(?:de (?=la |l )|de |d )/, ''); if (/^(?:du|des) /.test(rest) && /^parle/.test(m[1])) rest = rest.replace(/^du /, 'le ').replace(/^des /, 'les ');
    const art = rest.match(/^(une?|le|la|les|l|des) /), bare = rest.slice(art?.[0].length || 0).trim(); if (bare.length < 2 || US.test(rest) || /^(?:la|ici)$/.test(rest) || (!/^\d+ [a-z]{3,}/.test(bare) || /^c est quoi/.test(m[1])) && (TALK.test(rest) || TALK.test(bare)) || (/conna/.test(m[1]) && /^(?:une?|des|du) /.test(rest)) || bare.split(' ').length > (art ? 6 : 4) || /\b(?:que|qui|quand|comment|pourquoi|parce|dont|ou|entre|ici|mon|ma|mes|ton|ta|tes|notre|votre|ce|cette|ca|toi|moi|il|elle|tu|je|on)\b/.test(bare)) return null;
    if (NOUN.test(bare.replace(/^tours? (?=\w)/, '')) && !(/^une?$/.test(art?.[1] || '') && new RegExp(`^(?:${BY})(?: |$)`).test(bare)) || /^(?:probleme|question|difference|mieux|pire|meilleur|but|objectif|interet|avis|nom|capitale|numero|adresse|mot de passe|role|reste|total|rapport|risque|delire|soucis?|mission|projet|menu|plat|gateau)\b/.test(bare) && !/^une?$/.test(art?.[1] || '')) return null;
    if (!art && !who && !/^parle/.test(m[1]) && !/^c e/.test(m[1])) return null; const src = text.replace(/[’`]/g, "'").replace(/[?.!…\s]+$/, '').split(/\s+/), k = src.findIndex((x, i) => i > 0 && flat(x).split(' ').includes(bare.split(' ')[0]) && flat(src.slice(i).join(' ')).replace(/^(?:qu |l |d |de l )+/, '').startsWith(bare)), name = k > 0 ? src.slice(k, k + 9).join(' ').replace(/^(?:qu'|l'|d')+/i, '').replace(/[,;:]+$/, '') : bare; let q = name; while (flat(q).length > bare.length && q.includes(' ')) q = q.slice(0, q.lastIndexOf(' '));
    if (!art && !who && !/\p{Lu}|\d/u.test(q) && bare.split(' ').length > 2) return null; return { body: '', any: { about: true, who, ask: text.trim().slice(0, 120), q: q.slice(0, 80), said: (art ? (art[1] === 'l' ? "l'" : art[1] + ' ') : '') + q }, alone: true };
  }
  function anyOf(text, n) {
    text = text.replace(/œ/g, 'oe').replace(/Œ/g, 'Oe'); n = flat(text); if (!globalThis.invoque || n.length > 110 || /\bne (?:me |te )?(?:fai|montre|affiche|transforme|devien)/.test(n)) return null; if (invoque.here && /^(?:(?:ok|montre|affiche|mets|donne|cherche|trouve|fais voir|moi|m en|et|en)[rsz]? )*(?:une? )?autres?(?: (?:modele|version|exemplaire|image))?(?: (?:stp|s il te plait))*$/.test(n)) return { body: '', any: { next: true }, alone: true };
    const out = invoque.here && n.match(/^(?:(?:ok|bon|allez|maintenant|oryon|orion|tu peux) )*(?:(?:enleve|retire|cache|vire|supprime|range|degage)[rsz]?|(?:fai[ts]?|faire) (?:disparaitre|partir))(?: moi)? (?:(?:la|le|les|l|cette|ce|cet) )?(.{1,40}?)(?: (?:stp|s il te plait|maintenant))*$/); if (out && (/^(?:ca|la|le|objet|image|tableau|photo|modele|truc|chose|cadre)$/.test(out[1]) || invoque.named(out[1]))) return { body: '', alone: true };
    const cut = n.search(/ (?:et|puis) (?=(?:dis|raconte|explique|parle|donne|quel|combien|c est|qu |pourquoi|comment)\b)/), q = (cut < 0 ? n : n.slice(0, cut)).replace(/(?: (?:stp|svp|s il te plait|please|maintenant|a l ecran|sur l ecran|au milieu|au centre))+$/, ''), m = q.match(MAGIC); if (!m) return null; const weak = /^(?:je |j |montre|affiche|show|display|devien|devenir|fai[ts]?(?: (?:moi|nous))? voir|faire(?: (?:moi|nous))? voir)/.test(m[1]); let rest = m[2], mode = '';
    if (/\b(?:en 3 ?d|en trois d)$/.test(rest)) { mode = '3d'; rest = rest.replace(/ en (?:3 ?d|trois d)$/, ''); } const pic = rest.match(/^(?:une? |la |l |des )?(?:vraie )?(?:photos?|images?) (?:de |du |des |d )(.+)$/); if (pic) { mode = 'photo'; rest = pic[1]; } const art = rest.match(/^(?:une?|le|la|les|l|des|du|d|the|an?|de la|de l) /); if (TALK.test(rest.slice(art?.[0].length || 0)) || TALK.test(rest)) return null; const bare = rest.slice(art?.[0].length || 0).trim();
    if (bare.length < 2 || bare.split(' ').length > (weak ? 5 : 8) || NOUN.test(bare) && (weak || /^(?:code|script|recette|html|python|texte|message)/.test(bare)) && !pic) return null; const named = !art && /^(?:\p{Lu}[\p{L}\d'’.$-]*|\d+)(?: (?:\p{Lu}|\d|de |la |le )[\p{L}\d'’.$-]*){0,3}$/u.test(text.trim().replace(/[.!?…]+$/, '').split(/\s+/).slice(-bare.split(' ').length).join(' ')); if (weak && !art && !pic && mode !== '3d' && !named) return null; if (/\b(?:qui|que|dont|pour|avec lequel|comment|parce)\b/.test(bare) && weak) return null;
    // le nom d'origine, avec ses accents
    const src = text.replace(/[’`]/g, "'").replace(/[.!?…]+\s*$/, '').split(/\s+/), first = bare.split(' ')[0], i = src.findIndex((x, k) => k > 0 && flat(x).split(' ').includes(first) && flat(src.slice(k).join(' ')).replace(/^(?:l|d) /, '').startsWith(bare)); let name = bare; if (i > 0) { let k = i, got = ''; while (k < src.length && flat(got).replace(/^(?:l|d) /, '').length < bare.length) got += (got ? ' ' : '') + src[k++]; name = got.replace(/^[ld]'/i, '').replace(/[,;:]+$/, ''); }
    return { body: '', any: { q: name.slice(0, 80), mode, lone: !art && !pic }, alone: cut < 0 };
  }
  // « Oui, tu peux me montrer », « montre-la-moi sur le globe » : le lieu dont on vient de parler dans la discussion
  const POINT = /^(?:(?:oui|ouais|ok|okay|vas y|d accord|bah|ben|stp|super|carrement|volontiers|alors|et|oryon|orion|bien sur|je veux bien|avec plaisir) )*(?:(?:tu (?:peux|pourrais)|peux tu|est ce que tu peux|je veux que tu|j aimerais que tu|je veux) )?(?:(?:me|nous|m|la|le|les|l) )*(?:montre[rsz]?|affiche[rsz]?|situe[rsz]?|localise[rsz]?|fai[st] voir|faire voir|voir)(?: (?:moi|nous|la|le|les|ca|cela|ou c est|ou ca se trouve|ou elle est|ou il est))*(?: (?:sur|dans) (?:la|le|une|un|ta|ton) (?:carte|globe|terre|planete|mappemonde))?(?: (?:stp|s il te plait|maintenant))*$|^(?:(?:et|oui|ok) )*(?:sur|dans) (?:la|le|une|un|ta|ton) (?:carte|globe|mappemonde)(?: (?:stp|alors))*$/;
  function pointOf(n) {
    if (n.length > 80 || !POINT.test(n) || typeof current === 'undefined' || !current?.messages?.length) return null;
    for (const m of current.messages.filter((x) => x.content).slice(-8).reverse()) {
      const w = String(m.content).replace(/œ/g, 'oe').split(/[^\p{L}\d’'-]+/u).flatMap((x) => x.split(/[’'-]/)).filter(Boolean); if (POINT.test(flat(m.content))) continue; let best = null;
      for (let i = 0; i < w.length; i++) for (let k = Math.min(5, w.length - i); k > 0; k--) { const l = w.slice(i, i + k), q = flat(l.join(' ')); if (q.length < 4 || SMALL.has(flat(l[0])) || !/^\p{Lu}/u.test(l.find((x) => !SMALL.has(flat(x))) || '')) continue; const p = places[names[q]]; if (!p || (p.c && !p.mon && (p.p || 0) < (m.role === 'user' ? 0 : 80))) continue; if (!best || (best.p.c && !p.c && !best.p.mon && i - best.i < 12)) best = { p, i }; i += k - 1; break; }
      if (best) return best.p.mon ? { body: 'terre', dive: best.p, alone: true, ask: true } : { body: 'terre', place: best.p, alone: true, ask: true };
    } return null;
  }
  async function seek(name, ask) {
    const mine = ++count; let p; const h = document.getElementById('hint'); h.textContent = `Je cherche ${name}…`;
    try { const v = orb.view; p = await api.lieu(name.replace(/^(?:la |le |les |l['’])(?=lac |mont |ile |île |mer |golfe |d[ée]sert |d[ée]troit |cap |zone )/i, ''), city.at ? { lat: city.at.y, lon: city.at.x } : v && v.size > 1.5 ? { lat: v.lat, lon: v.lon } : null, !!ask); } catch (e) { console.error(e); return 'Je n’arrive pas à chercher ce lieu. Vérifie ta connexion Internet.'; }
    if (mine !== count) return ''; if (!p && ask) { h.textContent = ''; return { none: true }; }
    if (p?.wide) { const q = { n: p.n, y: p.y, x: p.x, w: p.wide, d: p.d }; diving++; city.leave(); if (!(await orb.show({ ...q, inside: q.w <= 7 ? countryAt(q.x, q.y) : null }))) return OFFLINE; wanted = ''; orb.marks([{ n: q.n, y: q.y, x: q.x, title: true }]); return p.d ? `${p.n} : ${p.d}.` : `Voilà ${p.n}.`; }
    if (!p) return globalThis.invoque ? invoque.run({ q: name.replace(/^(?:la |le |les |l')/i, '') }) : `Je ne trouve pas « ${name} » sur la carte.`; return (await dive({ ...p, c: 1 })) ? `Voilà ${p.n}${p.where ? `, ${p.where}` : ''}.` : OFFLINE;
  }
  function whereTo(n) {
    const tail = n.match(/^(?:(?:et|ok|oryon|orion|dis|dis moi|alors) )*(.{3,50}?) (?:c est|ca se trouve|ca se situe|se trouve|se situe|est|sont|elle est|il est|c est situe) ou(?: (?:exactement|au juste|sur la carte|sur le globe|dans le monde|deja|stp))*$/), hit0 = tail && find(tail[1].split(' ')); if (hit0 && !hit0[1]) return hit0[0].mon ? { body: 'terre', dive: hit0[0], alone: true } : { body: 'terre', place: hit0[0], alone: true, ask: true };
    for (const m of n.matchAll(GO)) {
      const hit = find(n.slice(m.index + m[0].length).trim().split(' ')); if (!hit) continue;
      const alone = LEAD.test(n.slice(0, m.index).trim()) && ON_MAP.test(hit[1]); if (!alone && LIGHT.test(m[0])) continue;
      return hit[0].mon || (hit[0].c && /^zoom/.test(m[0])) ? { body: 'terre', dive: hit[0], alone } : { body: 'terre', place: hit[0], alone, ...(alone && ASKED.test(m[0]) && { ask: true }) };
    }
    if (orb.place) { // déjà au-dessus d'un pays : « et l'Italie ? », « maintenant Tokyo »
      if (/^(?:(?:ok|et|maintenant) )*(?:de ?zoo?me?[rsz]?|des zoo?ms?|recule[rsz]?|eloigne[rsz]?|vue d ensemble|zoom out|p?rend[st]? du recul)\b/.test(n)) return { body: 'terre', alone: true };
      const hit = find(n.replace(/^(?:(?:et|ok|maintenant|plutot|puis|now|and|non) )*/, '').split(' ')); if (hit && ON_MAP.test(hit[1])) return { body: 'terre', [hit[0].mon ? 'dive' : 'place']: hit[0], alone: true };
    }
    return null;
  }

  // ---------- voitures ----------
  const RIDES = { citadine: 'une citadine', compacte: 'une compacte', berline: 'une berline', break: 'un break', suv: 'un SUV', '4x4': 'un 4x4', coupe: 'un coupé', sportive: 'une sportive', supercar: 'une supercar', muscle: 'une muscle car', cabriolet: 'un cabriolet', pickup: 'un pick-up', monospace: 'un monospace', van: 'un van', limousine: 'une limousine', retro: 'une voiture rétro', futuriste: 'une voiture futuriste', monoplace: 'une monoplace de course' };
  const FLEET = Object.keys(RIDES), HUES = { rouge: 'rouge rouges red', orange: 'orange', jaune: 'jaune jaunes yellow', vert: 'vert verte vertes green', bleu: 'bleu bleue bleues blue', turquoise: 'turquoise', violet: 'violet violette violettes mauve purple', rose: 'rose roses pink', noir: 'noir noire noires black', blanc: 'blanc blanche blanches white', gris: 'gris grise grises grey gray', argent: 'argent argente argentee silver', or: 'or dore doree gold', marron: 'marron brun brune brown', sable: 'sable beige' };
  const SAID = { argent: 'argenté', or: 'doré', sable: 'beige' }, list = (o) => Object.fromEntries(Object.entries(o).flatMap(([k, v]) => v.split(/ ?\| ?/).map((w) => [w, k]))), HUE = Object.fromEntries(Object.entries(HUES).flatMap(([k, v]) => v.split(' ').map((w) => [w, k])));
  const TYPE = list({ citadine: 'citadine|citadines|petite voiture|voiture de ville|city car', compacte: 'compacte|compactes|hatchback', berline: 'berline|berlines|sedan|voiture familiale', break: 'break|breaks|station wagon', suv: 'suv|suvs|crossover|grosse voiture', '4x4': '4x4|4 x 4|4 4|quatre quatre|4 par 4|tout terrain|voiture tout terrain|off road', coupe: 'coupe|coupes', sportive: 'sportive|sportives|voiture de sport|voiture sportive|voitures de sport|sports car', supercar: 'supercar|supercars|super car|hypercar|hypercars|super voiture|voiture de luxe', muscle: 'muscle car|muscle cars|voiture americaine', cabriolet: 'cabriolet|cabriolets|decapotable|decapotables|voiture decapotable|convertible', pickup: 'pick up|pickup|pick ups|pickups', monospace: 'monospace|monospaces|minivan', van: 'van|vans|camionnette|fourgon|fourgonnette|utilitaire', limousine: 'limousine|limousines|limo', retro: 'voiture retro|vieille voiture|voiture ancienne|ancienne voiture|voiture de collection|voiture vintage|vieilles voitures|voitures anciennes|voitures de collection|retro|old car', futuriste: 'voiture futuriste|voiture du futur|voiture electrique|concept car|futuriste', monoplace: 'monoplace|monoplaces|formule 1|formule un|f1|voiture de course|voitures de course|race car|racing car' });
  // Une marque ou un modèle connu donne une voiture originale du même genre, pas une copie
  const BRAND = list({ supercar: 'ferrari|lamborghini|lambo|bugatti|mclaren|mc laren|pagani|koenigsegg|bugatti chiron', sportive: 'porsche|911|corvette|alpine|lotus|maserati|aston martin|nissan gtr|gtr|gt r|skyline|supra', muscle: 'mustang|ford mustang|dodge|challenger|charger|camaro|chevrolet', berline: 'mercedes|mercedes benz|bmw|audi|lexus|volvo|jaguar|alfa romeo|skoda|cadillac', limousine: 'rolls royce|rolls|bentley', futuriste: 'tesla|byd|polestar', compacte: 'volkswagen|golf|megane|renault|peugeot|308|honda|civic|seat|leon|cupra|opel|astra|ford|focus|toyota|corolla|mazda|kia|hyundai|a3|classe a', citadine: 'polo|volkswagen polo|clio|renault clio|twingo|208|peugeot 208|206|207|c3|citroen|fiat|fiat 500|smart|mini|mini cooper|yaris|corsa|fiesta|micra|suzuki', suv: 'lamborghini urus|lamborghini hurus|lambo urus|urus|ferrari purosangue|purosangue|porsche cayenne|cayenne|porsche macan|macan|bentley bentayga|bentayga|rolls royce cullinan|cullinan|audi q8|audi rsq8|rsq8|audi q7|bmw x5|bmw x6|range rover sport|range rover|qashqai|3008|2008|captur|duster|dacia|cayenne|tiguan|nissan|mitsubishi', '4x4': 'jeep|land rover|defender|hummer|classe g', pickup: 'hilux|ranger|raptor|ford raptor', monospace: 'scenic|espace|touran', van: 'kangoo|berlingo|trafic|vito|sprinter', retro: '2cv|deux chevaux|coccinelle|4l|ds' });
  const ANY = new Set('voiture voitures auto autos automobile automobiles bagnole bagnoles caisse caisses vehicule vehicules car cars'.split(' ')), OTHER = new Set('autre autres suivante suivant prochaine nouvelle nouveau another next change'.split(' '));
  const FILL = new Set('moi toi te nous voir en une un le la les l des de du d a an the me my ma ton ta et ou est belle beau jolie grande gros grosse petite petit marque modele modeles genre type style couleur sphere boule noyau au milieu centre s il te plait stp svp please maintenant ici alors ok of into please oryon orion plutot monde entier'.split(' '));
  const CAR_DO = /\b(?:(?:fai[ts]?|faire) (?:a )?(?:apparai?t?re|apparait|paraitre|venir|voir|defiler)|affiche[rsz]?|montre[rsz]?|transforme[rsz]?|devien(?:s|t)|devenir|je (?:veux|voudrais) voir|show(?: me)?|display|turn into|become)\b/;
  const built = {};
  const phrase = (words, i, map) => { for (let k = Math.min(3, words.length - i); k > 0; k--) { const w = words.slice(i, i + k).join(' '); if (Object.hasOwn(map, w)) return [map[w], k, w]; } return null; };
  function carOf(n) {
    const up = orb.vehicle, cut = n.search(/ (?:et|puis) (?=(?:dis|raconte|explique|parle|donne|quel|combien|c est|qu |pourquoi|comment)\b)/), alone = cut < 0, q = alone ? n : n.slice(0, cut);
    if (/^(?:(?:ok|bon|allez|tu peux) )*(?:enleve|retire|cache|supprime|gare|range|(?:fai[ts]?|faire) disparaitre)[rsz]? (?:la |les |cette |ma )?(?:voitures?|bagnole|caisse|auto|vehicule)(?: (?:stp|s il te plait|maintenant))*$/.test(q)) return up ? { body: '', alone: true, parked: true } : null;
    const show = q.match(CAR_DO); let rest = q;
    if (show) { if (!LEAD.test(q.slice(0, show.index).trim())) return null; rest = q.slice(show.index + show[0].length).trim(); }
    else if (!up) return null; else rest = q.replace(/^(?:(?:mets?|remets?|passe|change|peins|colorie|repeins)(?: (?:la|le|moi|de))* ?)/, '').trim();
    const words = rest.split(' ').filter(Boolean); if (!words.length || words.length > 14) return null;
    let kind, color, brand, noun = false, other = /^change/.test(q), all = /defiler/.test(show?.[0] || ''), article = false;
    for (let i = 0; i < words.length;) {
      const w = words[i], t = phrase(words, i, TYPE) || phrase(words, i, BRAND);
      if (t) { const named = Object.hasOwn(BRAND, t[2]); if (!article && !up && !noun && Object.hasOwn(names, t[2])) return null; if (/^(?:golf|mini|smart|seat|focus|espace|leon|ds|trafic|ranger|charger|challenger|alpine|corsa|break|coupe|retro|\d+|4 4)$/.test(t[2]) && !/^(?:une|la|un|le|des|les|en|a)$/.test(words[i - 1] || '') && !noun) return null; if (!kind || !named) kind = t[0]; brand ||= named; i += t[1]; continue; }
      if (ANY.has(w)) noun = true; else if (HUE[w]) color = HUE[w]; else if (OTHER.has(w)) other = true; else if (w === 'toutes' || w === 'tous' || w === 'all') all = true; else if (!FILL.has(w)) return null;
      if (/^(?:une|un|la|le|les|des|l|ma|ta|en|a|the)$/.test(w)) article = true; i++;
    }
    if (!kind && !noun && !(up && (color || other || (/^change/.test(q) && /couleur/.test(q))))) return null;
    if (!show && !kind && !color && !other) return null;
    if (all && (noun || kind)) return { car: { all: true, kind: kind || FLEET[0] }, alone };
    if (up && !kind && !color && /couleur/.test(q)) { const c = Object.keys(HUES); return { car: { kind: up.kind, seed: up.seed, color: c[(c.indexOf(up.color) + 1) % c.length], paint: true }, alone }; }
    if (up && !kind && color && !other) return { car: { kind: up.kind, seed: up.seed, color, paint: true }, alone };
    return { car: { kind: kind || null, color, brand, fresh: other }, alone };
  }
  // Une vraie marque : cherchée dans le garage (Sketchfab). Sans clé, on garde la voiture dessinée du même genre.
  const MAKE = new Set('audi bmw mercedes porsche volkswagen vw renault peugeot citroen ferrari lamborghini lambo mclaren bugatti pagani koenigsegg toyota nissan honda mazda subaru mitsubishi suzuki lexus infiniti acura ford dodge chevrolet cadillac jeep chrysler pontiac buick gmc tesla rivian lucid rimac fiat abarth lancia maserati skoda opel vauxhall volvo saab kia hyundai dacia bentley hummer byd polestar daihatsu isuzu datsun alfa aston rolls land range'.split(' '));
  const MODELS = new Set('golf clio megane twingo supra skyline gtr corvette mustang camaro challenger charger civic corolla yaris polo corsa astra fiesta focus 206 207 208 308 3008 2008 911 cayenne macan panamera taycan urus huracan aventador gallardo countach purosangue bentayga cullinan duster qashqai tiguan captur scenic touran kangoo berlingo hilux raptor defender coccinelle 2cv 4l impreza silvia miata chiron veyron huayra mini smart seat cupra alpine lotus jaguar leon ranger ds a3 c3 micra'.split(' '));
  const TRIM = new Set('g gti gtd gte r s rs gt gt2 gt3 gt4 st sport amg m turbo cooper countryman clubman coupe cabriolet cabrio spider spyder svj sv se sto tdi tsi type evo sti wrx nismo hellcat demon shelby cobra raptor plaid performance black series competition touring break suv berline abarth quattro carrera superfast stradale speciale trophy cup williams v6 v8 v10 v12'.split(' '));
  const NOT = new Set('boyard lux logo prix photo photos image images video videos usine histoire site boutique magasin concession concessionnaire annonce annonces occasion moteur plan fiche code liste comment pourquoi que qui quoi pour avec sur entre contre dans vs ou mon son ses conso consommation performances performance chiffres ventes vente gamme difference differences jeu maison derniere dernier dernieres derniers meilleure meilleur meilleures comparatif caracteristiques resultats action bourse cours publicite pub entretien probleme problemes defauts avis essai pourrait serait'.split(' '));
  function wantOf(n) {
    const up = orb.vehicle, cut = n.search(/ (?:et|puis) (?=(?:dis|raconte|explique|parle|donne|quel|combien|c est|qu |pourquoi|comment)\b)/), alone = cut < 0, q = alone ? n : n.slice(0, cut);
    if (up?.kind === 'objet' && globalThis.showroom?.more && /^(?:(?:montre|affiche|mets|cherche|trouve|donne)[rsz]? )?(?:(?:moi|m en) )?(?:une? )?(?:autre|suivante?|prochaine?)(?: (?:modele|version|exemplaire))(?: (?:stp|s il te plait))*$/.test(q)) return { car: { next: true }, alone: true };
    const show = q.match(CAR_DO) || q.match(/\b(?:cherche|trouve|telecharge)[rsz]?\b/); if (show ? !LEAD.test(q.slice(0, show.index).trim()) : !up) return null; if (/defiler/.test(show?.[0] || '')) return null;
    const words = (show ? q.slice(show.index + show[0].length) : q).trim().split(' ').filter(Boolean); let i = 0, fresh = false, article = false, color;
    for (; i < words.length; i++) { const w = words[i]; if (MAKE.has(w) || MODELS.has(w)) break; if (OTHER.has(w)) fresh = true; else if (HUE[w]) color = HUE[w]; else if (!FILL.has(w) && !ANY.has(w)) return null; if (/^(?:une|la|un|le|les|l|ma|cette)$/.test(w)) article = true; }
    const from = i, first = words[i]; if (!first || words.length > 12) return null; const make = MAKE.has(first), two = { alfa: 'romeo', aston: 'martin', rolls: 'royce', land: 'rover', range: 'rover' }[first]; if (two && words[i + 1] !== two && first !== 'rolls') return null;
    if (!make && !article && (Object.hasOwn(names, first) || /^(?:golf|mini|smart|seat|focus|leon|ds|trafic|ranger|charger|challenger|alpine|corsa|espace|polo|lotus|jaguar|\d+)$/.test(first))) return null;
    const keep = []; for (; i < words.length; i++) { const w = words[i]; if (NOT.has(w)) return null; if (OTHER.has(w)) fresh = true; else if (HUE[w] && !(i === from)) color = HUE[w]; else if (MAKE.has(w) || MODELS.has(w) || TRIM.has(w) || /\d/.test(w) || w === two) keep.push(w); else if (FILL.has(w) || ANY.has(w)) continue; else if (make && show && w.length > 1) keep.push(w); else return null; }
    if (keep.length > 6) return null; const t = [...keep.keys()].map((k) => phrase(keep, k, BRAND)).filter(Boolean).sort((a, b) => b[2].length - a[2].length)[0], best = [...keep.keys()].map((k) => phrase(keep, k, BRAND)).filter(Boolean).at(-1);
    return { car: { want: keep.join(' ').replace(/^vw\b/, 'volkswagen').replace(/^lambo\b/, 'lamborghini'), name: keep.map((w) => (/^(?:\w{1,3}|\w*\d\w*)$/.test(w) ? w.toUpperCase() : w[0].toUpperCase() + w.slice(1))).join(' '), kind: (t && t[2].includes(' ') ? t : best || t)?.[0] || 'berline', color, brand: true, fresh }, alone };
  }
  // Les objets 3D que l'utilisateur a ajoutés se demandent par leur nom, ou un morceau : « montre-moi la Ferrari »
  let mine = []; const things = (list) => { mine = list.map((o) => ({ o, w: flat(o.name).split(' ').filter(Boolean), more: flat(o.ask || '').split(' ').filter(Boolean) })); };
  function thingOf(n) {
    if (!mine.length) return null; const up = orb.vehicle, cut = n.search(/ (?:et|puis) (?=(?:dis|raconte|explique|parle|donne|quel|combien|c est|qu |pourquoi|comment)\b)/), alone = cut < 0, q = alone ? n : n.slice(0, cut), show = q.match(CAR_DO); if (show ? !LEAD.test(q.slice(0, show.index).trim()) : !up) return null;
    const rest = show ? q.slice(show.index + show[0].length).trim() : q; if (show && /^(?:(?:moi|nous|toutes|tous|voir) )*(?:mes|les) (?:objets|modeles)(?: 3 ?d| en 3 ?d)?$/.test(rest)) return { car: { things: true }, alone };
    const words = rest.split(' ').filter(Boolean); let best = null;
    for (const { o, w, more } of mine) {
      let color, hit = 0, bad = false, named = false;
      for (const k of words) { if (w.includes(k) || more.includes(k)) { hit++; if (k.length > 2 && !/^\d+$/.test(k) && !FILL.has(k) && !ANY.has(k) && !Object.hasOwn(TYPE, k)) named = true; } else if (HUE[k]) color = HUE[k]; else if (!FILL.has(k) && !ANY.has(k) && k !== 'mon' && k !== 'mes' && k !== 'objet' && k !== 'modele' && k !== '3d') { bad = true; break; } }
      if (!bad && (named || hit === w.length) && (!best || hit > best.hit)) best = { hit, car: { thing: o, color } };
    }
    return best && { car: best.car, alone };
  }
  const display = (o, again, color) => { diving++; city.leave(); wanted = ''; orb.marks([]); return park({ thing: o, again, color }); };
  let lastRide = -1;
  async function park(c) {
    if (c.style) return atelier.apply(c.style);
    if (c.doors != null) return orb.doors(c.doors) ? (c.doors ? 'C’est ouvert.' : 'C’est fermé.') : orb.vehicle.kind === 'monoplace' ? 'Une monoplace n’a pas de portes.' : 'Sur ce modèle, les portes ne sont pas des pièces séparées : je ne peux pas les ouvrir.';
    if (c.garage === false) { showroom.close(); return 'C’est fermé.'; } if (c.garage) { showroom.open(); return 'Voilà le garage.'; } if (c.next) return showroom.next() || 'Je n’ai pas d’autre modèle.';
    if (c.want) { const say = globalThis.showroom?.want(c); if (say) { stop(); return say; } }
    if (c.thing) { stop(); const o = c.thing; if (!(await orb.car({ kind: 'objet', seed: o.id, color: c.color, again: c.again }))) return `Je n’arrive pas à ouvrir ${o.name}.`; return c.color && !orb.paintable ? `Voilà ${o.name}, mais je ne sais pas quelle partie repeindre.` : `Voilà ${o.name}.`; }
    if (c.things) { stop(); let i = 0; const go = () => orb.car({ kind: 'objet', seed: mine[i].o.id }); await go(); if (mine.length > 1) tour = setInterval(() => { if (!orb.vehicle || ++i >= mine.length) return stop(); go(); }, 10000); return mine.length > 1 ? 'Voilà tes objets, l’un après l’autre.' : `Voilà ${mine[0].o.name}.`; }
    if (c.keep) { stop(); return 'Je la garde.'; }
    if (c.all) { stop(); let i = 0; const at = FLEET.indexOf(c.kind), go = () => orb.car(spec({ kind: FLEET[(at + i) % FLEET.length] })); if (!(await go())) return NOCAR; tour = setInterval(() => { if (!orb.vehicle || ++i >= FLEET.length) return stop(); go(); }, 8000); return 'C’est parti, je te fais défiler toutes les voitures du garage.'; }
    stop(); const s = c.paint ? c : spec(c); if (!(await orb.car({ kind: s.kind, color: s.color, seed: s.seed }))) return NOCAR;
    if (c.paint) return orb.paintable ? 'Et voilà.' : 'Je ne sais pas quelle partie repeindre sur cet objet.'; const say = `${RIDES[s.kind]}${c.color ? `, en ${SAID[c.color] || c.color}` : ''}`;
    return c.brand ? `Je n’ai pas encore la vraie, alors voilà ${say}, dessinée pour toi. Dis « ouvre le garage » pour l’avoir.`.replace(/dessinée(?= pour toi)/, /^une/.test(say) ? 'dessinée' : 'dessiné') : `Voilà ${say}.`;
  }
  // La première de chaque type est le modèle de base, les suivantes sont des variantes, chaque fois différentes
  function spec(c) { const kind = c.kind || FLEET[lastRide = lastRide < 0 ? FLEET.indexOf('supercar') : (lastRide + 1) % FLEET.length], seed = built[kind] = (built[kind] ?? -1) + 1, hues = Object.keys(HUES); lastRide = FLEET.indexOf(kind); return { kind, seed, color: c.color || (seed ? hues[(seed * 5 + lastRide * 3) % hues.length] : cars.KINDS[kind].color) }; }
  const NOCAR = 'Je n’arrive pas à afficher les voitures sur cette machine.';

  // « dessine-moi un dragon », « crée une image de… » : dans l'espace Images. Le texte d'origine est gardé, avec ses accents.
  const PICTURE = 'images?|photos?|illustrations?|dessins?|peintures?|affiches?|posters?|logos?|fonds? d.[ée]crans?|pictures?|drawings?';
  const DRAW = new RegExp(`^(?:(?:ok|bon|allez|oryon|orion|stp|s.il te pla[iî]t|tu peux|peux[- ]tu|est[- ]ce que tu peux|je veux que tu|can you|please)[ ,]+)*(?:(?:me |m.)?(?:dessine[rsz]?|peins|peindre|draw)(?:[- ](?:moi|nous|me))? (?:${PICTURE}[ ,:]+(?:de |d.|du |des |of )?)?|(?:me )?(?:g[ée]n[èée]re[rsz]?|cr[ée]{1,2}[rsz]?|fai[ts]|faire|fabrique[rsz]?|imagine[rsz]?|generate|create|make)(?:[- ](?:moi|nous|me))? (?:une?|des|an?|the)? ?(?:nouvelle |belle |petite )?(?:${PICTURE})(?: (?:de |d.|du |des |avec |of |with )|[ ,:]+(?:de |d.)?))(.{2,})$`, 'i');
  // « fais-moi un plan 3D d'une maison de 100 m² » : dans Images, onglet Plan 3D
  function planOf(text) {
    const n = flat(text); if (/^(?:(?:ok|bon|allez|oryon|orion|stp|tu peux|peux tu|je veux|je voudrais) )*(?:prends?|prendre|fais|faire) (?:une |la |en )?photo (?:pour (?:le |un |faire )?(?:un )?(?:plan )?|en |et (?:mets|met|fais) (?:la |le |en )*)(?:en )?(?:3 ?d|plan 3 ?d)(?: stp)?$/.test(n)) return { body: '', image: '', plan: '', snap: true, alone: true }; if (/\b(?:code|script|programme|python|html|comment|pourquoi)\b/.test(n)) return null; if (!/\b(?:plans?|maquettes?) (?:en )?3 ?d\b|\bmodeles? 3 ?d (?:de|d)\b|\bplans? (?:de|d|pour|du) (?:un |une |ma |mon |la |l )?(?:\w+ )?(?:maison|villa|appart\w*|studio|chalet|loft|duplex)\b/.test(n)) return null; const m = n.match(/^(?:(?:ok|bon|allez|oryon|orion|stp|tu peux|peux tu|je veux|je voudrais|j aimerais|il me faut) )*(?:(?:me |m )?(?:fais|fait|faire|cree|creer|dessine[rsz]?|genere[rsz]?|montre[rsz]?|prepare[rsz]?|construis|construire|modelise[rsz]?|ouvre[rsz]?|imagine[rsz]?)(?: (?:moi|nous))? )?(?:(?:un|une|le|la|les|des) )?(?:nouveau |nouvelle )?(?:plans?|maquettes?|modeles?)\b/); if (!m) return null; return { body: '', image: '', plan: /^(?:.*\b)?(?:plans?|maquettes?|modeles?)(?: en)?(?: 3 ?d)?$/.test(n) ? '' : text.trim(), alone: true };
  }
  // « fais une vidéo d'un renard dans la neige », « anime cette image »
  const FILM = /^(?:(?:ok|bon|allez|maintenant|oryon|orion|stp|tu peux|peux[- ]tu|je veux que tu|et)[ ,]+)*(?:(?:me |m')?(?:fai[st]|faire|cr[ée]e[rsz]?|g[ée]n[èeé]re[rsz]?|fabrique[rsz]?|r[ée]alise[rsz]?)(?:[- ](?:moi|nous))?|make|create|generate)(?: me)? (?:une?|la|a)(?: (?:petite?|courte?|longue?|long|grande?|belle|nouvelle|short|plus))* (?:vid[ée]os?|clip|film|animation|video)(?: (?:ia|par ia|ai))?(?:$|[ ,:]+(?:(?:de |d'|du |des |avec |o[uù] |sur |qui montre |of |with )(.+)|(.+)))/i, ANIM = /^(?:(?:ok|oryon|stp|maintenant)[ ,]+)*(?:anime[rsz]?(?:[- ]la|[- ]le)?|(?:fai[st]|transforme[rsz]?|met[st]?) (?:bouger|en vid[ée]o)|transforme[rsz]? (?:cette |l')image en vid[ée]o)(?: (?:cette |cet |l'|la |mon )?(?:image|photo|dessin))?(?: en vid[ée]o)?(?:$|[ ,:]+(.+))/i;
  // « de 10 secondes », « avec du son », « sans le son » : des réglages, pas la scène
  const COUNT = { cinq: 5, dix: 10, quinze: 15, vingt: 20, trente: 30 }, LASTS = /[ ,]+(?:(?:qui dure|d'une dur[ée]e|pendant|sur|en|de) )*(?:d'(?=une? min))?(?:environ )?(\d{1,3}|une?|deux|trois|cinq|dix|quinze|vingt|trente) ?(secondes?|sec|s|minutes?|min)(?![\p{L}\d])/iu, LOUD = /[ ,]+(?:et )?(?:avec (?:du|de l'|un|le) (?:son|audio)(?! (?:de |du |des |d'(?!une? )))|(?:et )?(?:du|le) son (?:aussi|avec)|sonore|sonoris[ée]e)(?![\p{L}])/iu, MUTE = /[ ,]+(?:et )?(?:sans (?:le |de |aucun )?(?:son|audio|bruit)|muette?)(?![\p{L}])/iu;
  function filmOf(raw) {
    const o = {}; let text = raw.replace(/[’`]/g, "'"); if (!/vid[ée]o|clip|film|anim|bouger/i.test(text)) return null; const d = text.match(LASTS); if (d) { const n = +d[1] || COUNT[d[1].toLowerCase()] || { une: 1, un: 1, deux: 2, trois: 3 }[d[1].toLowerCase()]; o.long = /^m/i.test(d[2]) ? n * 60 : n; text = text.replace(LASTS, ''); } else if (/\b(?:longue?|long)\b/i.test(text.slice(0, 45)) && /longue? (?:vid|clip|film|anim)|(?:vid[ée]o|clip|film|animation) (?:plus |tr[eè]s |bien )?longue?/i.test(text)) { o.long = 20; text = text.replace(/((?:vid[ée]o|clip|film|animation)) (?:plus |tr[eè]s |bien )?longue?/i, '$1'); }
    if (MUTE.test(text)) { o.sound = false; text = text.replace(MUTE, ''); } else if (LOUD.test(text)) { o.sound = true; text = text.replace(LOUD, ''); } else if (/\bavec (?:le |les |des )?(?:sons?|bruits?|voix|musique)\b|\bqui (?:dit|parle|chante)\b/i.test(text)) o.sound = true;
    const r = filmText(text); return r && Object.keys(o).length ? { ...r, how: o } : r;
  }
  function filmText(text) {
    const t = text.trim().replace(/[’`]/g, "'").replace(/\s+/g, ' ').replace(/[ ,]*(?:s'il te pla[iî]t|stp|please)?[ .!?]*$/i, ''); let m = t.match(FILM); if (m && !/\b(?:youtube|tik ?tok|insta\w*|montage|script|code|page|site|appel|visio|tuto\w*)\b/i.test(t)) return { body: '', film: (m[1] || m[2] || '').trim(), alone: true };
    m = t.match(ANIM); return m && globalThis.painter?.shown && views.at === 'image' ? { body: '', film: (m[1] || '').trim(), still: true, alone: true } : null;
  }
  function imageOf(text) {
    if (/\bmontages?\b/i.test(text) && text.length < 200 && globalThis.realisateur.demande(text)) return { body: '', cut: text, alone: true };
    if (/^(?:(?:ok|bon|allez|oryon|orion|stp|tu peux|je veux|je voudrais) )*(?:ouvre|ouvrir|lance|va (?:dans|sur|au)|aller (?:dans|au)|fais(?: moi)?|faire|affiche)(?: (?:le|la|l|un|du|mon|au|espace|onglet|mode))* montages?(?: video)?(?: (?:stp|maintenant))?$/.test(flat(text))) return { body: '', image: '', cut: true, alone: true };
    { const s = globalThis.morceaux?.demande(text); if (s != null) return { body: '', image: '', song: s, alone: true }; }
    { const n = flat(text).replace(/^(?:(?:ok|bon|allez|oryon|orion|stp|tu peux|peux tu|je veux(?: que tu)?|je voudrais|j aimerais) )+/, ''); if (/^(?:ouvre|ouvrir|lance|va (?:dans|sur|au)|affiche)(?: (?:le|la|l|un|mon|au|espace|onglet|mode))* (?:prods?|studio(?: de musique)?|beatmaker)(?: (?:stp|maintenant))?$/.test(n)) return { body: '', image: '', beat: '', alone: true }; if (globalThis.prod?.lien(text) && /\b(?:prods?|instrus?|instrumentales?|beats?)\b/.test(n) && !/\b(?:code|script|site|discord|telecharge\w*|paroles?)\b/.test(n)) return { body: '', image: '', beat: text.trim(), alone: true }; if (/^(?:(?:fais|cree|genere|compose|donne)(?: moi)? )?(?:une? )?(?:nouvelle )?(?:production|prod|instru\w*|beat)\b/.test(n) && !/\b(?:bot|discord|code|script|site|logo|image|video)\b/.test(n) && globalThis.artistes?.brief(text)) return { body: '', image: '', beat: text.trim(), alone: true }; if (/\btype ?beat\b|\bprods?\b|\binstrus?\b/.test(n) && !/\b(?:bot|discord|code|script|site|paroles?|logo|image|video)\b/.test(n) && globalThis.artistes?.read(text)?.ask === 'prod') return { body: '', image: '', beat: text.trim(), alone: true }; if (/^(?:fais|fait|faire|cree|creer|compose|composer|genere|generer)(?: (?:moi|nous))?(?: (?:une?|des|la))?(?: (?:nouvelle|petite|belle|grosse))* (?:prods?|instrus?|instrumentales?|beats?|type beat)\b/.test(n) && !/\b(?:bot|discord|code|script|site|paroles?|logo|image|video)\b/.test(n)) return { body: '', image: '', beat: text.trim(), alone: true }; }
    const mv = filmOf(text); if (mv) return mv;
    const pl = planOf(text); if (pl) return pl;
    const t = text.trim().replace(/[’`]/g, "'").replace(/\s+/g, ' '), m = t.match(DRAW), n = flat(text);
    if (m && !/\b(?:tableau|sch[ée]ma|diagramme|graphique|plan|code|script|fonction)\b/i.test(m[1].slice(0, 25)) && !/^(?:(?:mieux|bien|pas|plus|comment|quoi|ça)\b|\W)/i.test(m[1])) { const kind = t.slice(0, t.length - m[1].length).match(new RegExp(`(${PICTURE})[ ,:]+(?:de |d.|du |des |avec |of |with )?$`, 'i')), lead = kind && !/^(?:image|picture)/i.test(kind[1]) ? kind[0].replace(/[ ,:]+$/, ' ') : ''; return { body: '', image: (lead + m[1]).replace(/[ ,]*(?:s'il te pla[iî]t|stp|please)?[ .!?]*$/i, '').trim(), alone: true }; }
    if (/^(?:(?:ok|bon|allez|maintenant|oryon|orion|tu peux) )*(?:ouvre[rsz]?|ouvrir|passe[rsz]?|va|affiche[rsz]?|montre[rsz]?|open)(?: (?:moi|toi|en|dans|sur|a|la|le|l))* ?(?:partie|mode|espace|page|onglet) (?:des |d |de )?(?:images?|dessins?)(?: (?:stp|maintenant))*$/.test(n)) return { body: '', image: '', alone: true };
    return null;
  }

  // { body } : astre à mettre au centre, '' pour revenir au noyau. alone : rien d'autre n'est demandé dans la phrase.
  // La voix répète parfois la commande, entière ou coupée : « Ouvre les graphiques. Ouvre les graph »
  function once(text) {
    const l = String(text || '').split(/(?<=[.!?…])\s+/).filter((x) => flat(x)); if (l.length < 2 || l.length > 5) return text; const a = flat(l[0]); if (a.length < 6) return text;
    return l.slice(1).every((x) => { const b = flat(x); return b === a || a.startsWith(b); }) ? l[0] : text;
  }
  // ---------- plusieurs demandes dans une phrase ----------
  // « coupe la musique et lance YouTube », « ouvre Discord, Steam et Fortnite » : on coupe la phrase, et chaque morceau doit être une vraie commande
  const ACT = '(?:ouvr|lanc|demarr|ferm|quitt|coup|arret|stopp?|mets?\\b|mettre|remet|enlev|retir|vir|cach|affich|montr|fais\\b|fait\\b|faire|baiss|mont|augment|eteins|allum|verrouill|reduis|agrandi|deplac|jou|zoom|dezoom|pass|chang|active|desactive|reactive|mut|demut|raccroch|rejoin|cliqu|annul|supprim|personnalis|tourn|va\\b|vas\\b|redemarr|cherch|recharg|actualis|descend|remont|defil|appui|avanc|recul|repren|revien|retourn|saut|nouvelle)', STARTS = new RegExp(`^(?:(?:ok|bon|allez|apres|ensuite|puis|enfin|aussi|en meme temps|tu peux|peux tu|stp|moi|me|m|maintenant|d abord|egalement|oryon|orion) )*${ACT}`), SAYS = /^(?:(?:ensuite|puis|apres) )*(?:dis|raconte|explique|parle|donne|quel|quelle|quels|quelles|combien|c est|qu est|pourquoi|comment|qui|quand|aide|propose|calcule|traduis|resume)\b/;
  const CUT = /\s*(?:[,;]\s*(?:et\s+)?(?:puis\s+|ensuite\s+|apr[eè]s\s+)?|[.!?…]+\s+(?:et\s+)?|\s(?:et|puis|ensuite|and|then)\s+(?:(?:puis|ensuite|apr[eè]s|en m[eê]me temps|aussi|then)\s+)?|\s(?:en m[eê]me temps que|tout en)\s+)/i, TOGETHER = /[ ,]+(?:(?:tout )?en m[eê]me temps|[àa] la fois|d'un coup|en une fois)(?=\s*(?:stp|s'il te pla[iî]t)?[.!?\s]*$)/i;
  const fit = (t) => { const o = one(t); return o && o.alone && !o.seek?.pc && !o.demo && !(o.pc && ['learn', 'forget'].includes(o.pc.act)) && !o.any?.more ? o : null; }, tidy = (t) => t.trim().replace(/^(?:et|puis|ensuite|apr[eè]s|aussi|en m[eê]me temps)\s+/i, '');
  function split(text) {
    if (!text || text.length > 240) return null; const n = flat(text); if (/^(?:(?:ok|oryon|orion|fais en sorte que) )*(?:quan[dst]?|si|ecri[st]?|redige|traduis|explique|comment|pourquoi|resume|corrige)\b/.test(n) || !CUT.test(text.trim())) return null;
    const bits = text.replace(TOGETHER, '').split(CUT).map(tidy).filter((x) => flat(x)); if (bits.length < 2 || bits.length > 10) return null; const l = []; // un morceau sans verbe appartient au précédent : « mets Simon et Garfunkel »
    let from = 0; const src = text.replace(TOGETHER, ''); for (const b of bits) { const at = src.indexOf(b, from), v = STARTS.test(flat(b)), q = SAYS.test(flat(b)); if (l.length && !v && !q) l.at(-1).to = at + b.length; else l.push({ at, to: at + b.length, q: q && !v }); from = at + b.length; }
    return { bits, parts: l.map((x) => ({ t: src.slice(x.at, x.to).trim(), q: x.q })) };
  }
  // Les verbes à l'infinitif après « tu peux » : « tu peux couper la musique et lancer YouTube »
  const plain = (t) => t.replace(/^(?:(?:est-ce que )?tu (?:peux|pourrais)|peux[- ]tu|je veux que tu|j'aimerais que tu|il faut que tu)\s+(?:me\s+|m')?/i, '');
  function several(text) { // chaque morceau a son verbe
    const s = split(text); if (!s || s.parts.length < 2 || s.parts.length > 6) return null; const cmd = s.parts.map((p) => (p.q ? null : fit(p.t) ? p.t : fit(plain(p.t)) ? plain(p.t) : lists(p.t))); if (cmd.every(Boolean)) return { body: '', multi: cmd.flat(), alone: true };
    const k = cmd.findIndex((x) => !x); if (k < 1 || !s.parts.slice(k).every((p) => p.q)) return null; return { body: '', multi: cmd.slice(0, k).flat(), rest: true, alone: false }; // « coupe la musique et raconte-moi une blague » : la fin va au modèle
  }
  function lists(text) { // un seul verbe pour plusieurs noms : « ouvre Discord, Steam et Fortnite »
    const s = split(plain(text)); if (!s) return null; const m = s.bits[0].match(/^((?:(?:ok|bon|allez|tu peux|oryon)\s+)*[\p{L}]+(?:[- ](?:moi|nous))?)\s+(.+)$/iu); if (!m || !/^(?:(?:ok|bon|allez|tu peux|oryon) )*(?:ouvr|lanc|demarr|ferm|quitt|montr|affich)/.test(flat(m[1]))) return null;
    const force = /^(?:compl[eè]tement|vraiment|de force)\s+/i.exec(m[2])?.[0] || '', l = s.bits.map((b, i) => (i ? (STARTS.test(flat(b)) ? b : `${m[1]} ${force}${b}`) : b)); return l.length < 9 && l.every((x) => { const o = fit(x); return o && !o.any && !(o.pc?.seek) || (o?.pc?.seek && globalThis.appName?.known(o.pc.seek)); }) ? l : null;
  }
  function order(text) {
    text = once(text); const o = one(text); if (o?.touch || o?.cry || o?.guild || o?.image != null || o?.film != null || o?.plan != null || o?.pc?.act === 'learn' || o?.trade) return o;
    const m = several(text); if (m && (m.alone || !o)) return m; if (o?.alone) return o; const l = lists(text); return l ? { body: '', multi: l, alone: true } : o || m;
  }
  const SEEN = (o) => !!o && !o.pc && !o.music && !o.orbs && !o.guild && !o.reglage && !o.touch && !o.cry && !o.chart && !o.agent && o.chat == null; // ce qui prend toute la scène : l'un après l'autre
  async function both(l) {
    const out = []; let shown = 0; for (const t of l) { const o = one(t); if (SEEN(o) && shown) await new Promise((r) => setTimeout(r, Math.max(0, 6500 - (Date.now() - shown)))); let r; try { r = await run(t); } catch (e) { console.error(e); } if (SEEN(o)) shown = Date.now(); const say = r?.none ? `Je n’ai rien trouvé pour « ${t} ».` : r?.say || (r ? '' : `Je n’ai pas réussi : « ${t} ».`); if (say) { out.push(say); if (typeof document !== 'undefined' && l.length > 1) { const h = document.getElementById('hint'); if (h) h.textContent = out.join(' '); } } }
    return out.length > 2 && out.every((x) => x === out[0]) ? out[0] : [...new Set(out)].join(' ') || 'C’est fait.';
  }
  function one(text) { // d'abord la phrase telle quelle, puis ses synonymes
    const p = globalThis.parler && typeof text === 'string' ? parler.lis(text) : null; if (p && globalThis.plugins?.order(text)?.plugin === 'raccourci') return un(text); if (p?.libre) return null; if (p?.agent) return { body: '', agent: p.agent, alone: true }; if (p?.outil) return { body: '', pc: { act: 'outil', outil: p.outil }, alone: true }; if (p?.t && !p.doux) return un(p.t) || un(text); const a = un(text); if (!p?.t || a && !a.any) return a; const b = un(p.t); return b || a;
  }
  function un(text) {
    const o = exact(text); if (globalThis.synonymes && text && (!o || (o.car?.brand && !o.car.want) || (o.any && !o.any.about))) { const t = synonymes.autos(text, HUE, !!orb.vehicle), r = t && exact(t); if (r?.car && r.alone) return r; } // une marque mal entendue
    if ((o && !o.pc?.seek && !(o.place && /^vire/.test(flat(text)))) || !globalThis.synonymes || !text) return o; for (const t of synonymes.variants(text)) { const r = exact(t); if (synonymes.sure(r)) return r; } return o;
  }
  function exact(text) {
    const n = flat(text), up = orb.body, ride = orb.vehicle; let m;
    // « enlève la discussion » : les messages laissent la place à ce qui est derrière. Rien n'est supprimé.
    if (/^(?:(?:ok|bon|allez|maintenant|oryon|orion|tu peux|et) )*(?:(?:enleve|cache|ferme|masque|quitte|retire|vire|degage|range|reduis)[rsz]?(?: moi)? (?:la |le |les |cette |ce |mes |tous les )?(?:discussions?|conversations?|chat|messages?|textes?)|(?:(?:ouvre|commence|lance|demarre|cree|fais)[rsz]?(?: moi)? )?(?:une )?nouvelle (?:discussion|conversation))(?: (?:stp|s il te plait|a l ecran|de l ecran|maintenant))*$/.test(n)) return { body: '', chat: false, alone: true };
    if (orb.place && /^(?:(?:et|ok|dans) )*la ville$/.test(n)) return into('entre dans la ville');
    // « lance la démo », « montre-moi une démonstration de tout ce que tu sais faire »
    if ((m = n.match(/^(?:(?:ok|bon|allez|vas y|oryon|orion|stp|tu peux|peux tu|est ce que tu peux) )*(?:(?:relance|lance|demarre|commence|joue|affiche|montre|fai[st]?|faire|start|play|show|arrete|stop|stoppe|coupe|quitte)[rsz]? )?(?:(?:moi|nous|me|toi|en|la|le|une|ta|the|a) )*(?:demo|demonstration|visite guidee)(?: (?:complete|generale|de tout|de l ia|de l appli|de l application|de toute l ia|de toi|d oryon|de tout ce que tu (?:sais|peux) faire|de ce que tu (?:sais|peux) faire|stp|s il te plait|maintenant|please))*$/))) return { body: '', demo: !/\b(?:arrete|stop|stoppe|coupe|quitte)[rsz]?\b/.test(n), alone: true };
    const walk = globalThis.rando?.order(text); if (walk) return { body: '', walk, alone: true };
    const tune1 = globalThis.reglages?.order(text); if (tune1) return { body: '', reglage: tune1, alone: true };
    const touch = globalThis.retouche?.order(text); if (touch) return { body: '', touch, alone: true };
    const cry = globalThis.crieur?.order(text); if (cry) return { body: '', cry, alone: true };
    const guild = globalThis.serveur?.order(text); if (guild) return { body: '', guild, alone: true };
    const hor = globalThis.horloge?.order(text); if (hor) return { body: '', hor, alone: true };
    const orbs = globalThis.spheres?.order(n); if (orbs) return { body: '', orbs, alone: true };
    const deal = globalThis.trade?.order(text); if (deal) return { body: '', trade: deal, chart: true, alone: true };
    const chart = globalThis.bourse?.order(n); if (chart) return { body: '', chart, alone: true };
    const now = globalThis.pc?.order(text, true); if (now) return now;
    const skill = globalThis.skills?.order(text); if (skill) return { body: '', skill, alone: true };
    const plug = globalThis.plugins?.order(text); if (plug) return { body: '', ...plug };
    const dress = ride && !/\bne (?:me )?(?:fai|montre|affiche|passe|va)/.test(n) && globalThis.atelierOrder?.(n, HUE); if (dress) return { car: dress, alone: true };
    const pic = imageOf(text); if (pic) return pic;
    const song = tune.order(text); if (song && !((up || ride) && /^volume/.test(song.music.do) && /^(?:monte|descend)/.test(n) && !/son|volume|musique/.test(n))) return song;
    if (/^(?:(?:ok|bon|allez|maintenant|oryon|orion|tu peux) )*(?:ouvre[rsz]?|ouvrir|passe[rsz]?|va|affiche[rsz]?|montre[rsz]?|lance[rsz]?|active[rsz]?|open|met[st]?(?: toi)?)(?: (?:moi|toi|en|dans|sur|a|la|le|l))* ?(?:partie|mode|espace|page|onglet)? ?(?:code|codage|coder)(?: (?:stp|s il te plait|maintenant))*$/.test(n) && /partie|mode|espace|page|onglet|coder|^(?:passe|va|open)/.test(n)) return { body: '', code: true, alone: true };
    if (n.length > 300 || /\bne (?:me )?(?:fai|montre|affiche|passe|va)/.test(n)) return null;
    const alone = (m) => LEAD.test(n.slice(0, m.index).trim()) && NOISE.test((m.at(-1) || '').trim());
    if ((m = n.match(HIDE)) || ((up || ride) && (m = n.match(BACK)))) return { body: '', named: WORDS[m.length > 2 && m[1]], alone: alone(m) };
    if ((m = n.match(RUN))) return { body: 'soleil', tour: true, alone: alone(m) };
    if ((m = n.match(SYSTEM)) && alone(m)) return { body: 'soleil', system: true, alone: true };
    if ((m = n.match(SHOW)) && (alone(m) || !/\b(?:passe[rsz]?|va|aller|allons|direction|change[rsz]?|go|met[ts]?|devien[st]|devenir)\b/.test(m[0].split(' ')[0]))) return { body: WORDS[m[1]], alone: alone(m) };
    if (city.at && /^(?:(?:ok|et|maintenant|bon|allez) )*(?:reviens|revenir|retour|sors|sortir|remonte|quitte|p?rend[st]? du recul|vue d ensemble|retourne|montre moi la terre|ferme)\b/.test(n)) return { body: 'terre', back: true, alone: true };
    const doors = ride && n.match(/^(?:(?:ok|et|maintenant|tu peux|vas y|allez|oryon|orion|please) )*(ouvre[rsz]?|ouvrir|ouvres|open|referme[rsz]?|ferme[rsz]?|close)(?: (?:moi|lui|toutes?|les|la|ses|sa|l|the|her|its|voiture|de))* (?:portes?|portieres?|doors?)(?: (?:de|la|voiture|stp|s|il|te|plait|maintenant|du|bolide))*$/); if (doors) return { car: { doors: /^(?:ouv|open)/.test(doors[1]) }, alone: true };
    if (/^(?:(?:ok|bon|allez|maintenant|oryon|orion|tu peux) )*(?:(?:ouvre|ouvrir|affiche|montre|va)[rsz]?(?: (?:moi|dans|a|au))* (?:le |mon |ton )?garage|(?:montre|affiche)[rsz]?(?: moi)? (?:toutes )?les voitures (?:disponibles|a telecharger)|(?:cherche|trouve|telecharge|ajoute)[rsz]?(?: moi)? (?:une|des)(?: autres?)? voitures?)(?: (?:stp|s il te plait))*$/.test(n)) return { car: { garage: true }, alone: true };
    if (globalThis.showroom?.shown && /^(?:ferme|quitte)[rsz]?(?: moi)? (?:le |mon )?garage$/.test(n)) return { car: { garage: false }, alone: true };
    const step = (up || ride) && moves(n, ride); if (step) return step;
    if (tour && ride && /^(?:(?:ok|oui|attends) )*(?:stop|pause|arrete(?: toi| la)?|(?:garde|reste sur|j aime bien|je veux) (?:celle|celui|la|cette voiture)(?: (?:ci|la))?)$/.test(n)) return { car: { keep: true }, alone: true };
    if (globalThis.invoque?.here && /\bautres?\b/.test(n)) { const o = anyOf(text, n); if (o?.any.next) return o; }
    const auto = thingOf(n) || wantOf(n) || carOf(n); if (auto) return auto;
    const deep = up || IN3D.test(n) || ENTER.test(n) ? into(n) : null; if (deep) return deep;
    const sights = tourOf(n); if (sights) return sights;
    const spot = towns(n) || whereTo(n) || pointOf(n); if (spot) return spot;
    if (up && (m = n.match(NEXT))) { const i = TOUR.indexOf(up === 'lune' ? 'terre' : up), back = /prec|avant|prev/.test(m[1]); return { body: TOUR[(i + (back ? TOUR.length - 1 : 1)) % TOUR.length], alone: true }; }
    if (up && (m = n.match(BARE))) return { body: WORDS[m[1]], alone: true };
    return globalThis.pc?.order(text) || seekOf(text, n) || aboutOf(text, n) || anyOf(text, n);
  }
  const stop = () => { clearInterval(tour); tour = null; };
  let count = 0; const turn = () => count; // change à chaque nouvelle demande
  async function apply(o) {
    count++;
    if (o.multi) return both(o.multi);
    if (o.demo != null) { if (!o.demo) demo.stop(); else setTimeout(demo.start, 60); return ''; }
    if (o.walk) return globalThis.rando.run(o.walk);
    if (o.reglage) return globalThis.reglages.run(o.reglage);
    if (o.touch) return globalThis.retouche.run(o.touch);
    if (o.cry) return globalThis.crieur.run(o.cry);
    if (o.guild) return globalThis.serveur.run(o.guild);
    if (o.hor) return globalThis.horloge.run(o.hor);
    if (o.orbs) return globalThis.spheres.run(o.orbs);
    if (o.trade) return globalThis.trade.run(o.trade);
    if (o.chart) return globalThis.bourse.run(o.chart);
    if (o.pc) return globalThis.pc.run(o.pc);
    if (o.skill) return globalThis.skills.run(o.skill);
    if (o.plugin) return plugTalk(o.text || '', o, true);
    if (o.code) { views.go('code'); return ''; }
    if (o.chat === false) { $('new').click(); return ''; }
    if (o.music) return tune.run(o.music); if ($('big').open) $('big').close(); globalThis.bourse?.close(); // on demande à voir autre chose
    if (o.film != null) { if (o.still) films.animate(painter.shown); painter.setMode('video'); views.go('image').then(() => { $('pText').value = o.film; painter.refresh(); if (o.film || o.still) films.create(o.film, o.how || {}); }); return ''; }
    if (o.plan != null) { painter.setMode('plan'); views.go('image').then(() => (o.snap ? capture.open() : o.plan && planner.ask(o.plan, true))); return ''; }
    if (o.song != null) { globalThis.morceaux.ouvre(o.song); return ''; }
    if (o.beat != null) { painter.setMode('prod'); views.go('image').then(() => o.beat && studio.ask(o.beat)); return ''; }
    if (o.cut) { painter.setMode('montage'); views.go('image'); if (typeof o.cut === 'string') setTimeout(() => monteur.ask(o.cut), 700); return ''; }
    if (o.image != null) { painter.setMode('image'); views.go('image').then(() => o.image && painter.create(o.image)); return ''; }
    if (o.sights) return visitAll(o.sights);
    if (o.seek) return seek(o.seek, o.ask);
    if (o.any?.more) return invoque.explain(o.any);
    if (o.any) { stop(); diving++; if (city.at) city.leave(); return o.any.about ? invoque.explain(o.any) : invoque.run(o.any); }
    if (o.dive) return (await dive(o.dive)) ? `Voilà ${o.dive.s || o.dive.n}${o.dive.mon ? '' : ' en 3D'}.` : OFFLINE;
    if (o.back) { city.rise(); return ''; }
    if (o.move && city.at) { city.move(o.move); return ''; }
    if (o.place?.c && city.at && !o.towns) { const p = o.place; return (await dive(p)) ? `Voilà ${p.s || p.n}.` : OFFLINE; } // déjà en 3D : on change de ville
    diving++; city.leave();
    if (o.move) { if (o.move === 'in' || o.move === 'out') orb.zoom(o.move === 'in' ? 1.8 : 1 / 1.8); else orb.fling(o.move[0] * 700, o.move[1] * 700); return ''; }
    if (o.car) { wanted = ''; orb.marks([]); return park(o.car); }
    stop(); const was = orb.body || orb.vehicle, over = orb.place;
    if (o.towns === '') { wanted = ''; orb.marks([]); return 'C’est fait.'; }
    if (o.place) {
      const p = o.place; if (!(await orb.show(p.r ? (o.towns === 'villes' || (!o.towns && over && !p.c && wanted === 'villes') ? { ...p, w: p.w * 0.66, near: 11 } : o.one && over?.n === p.n ? over : p) : { ...p, inside: p.w <= 7 ? countryAt(p.x, p.y) : null }))) return 'Je n’arrive pas à afficher la Terre sur cette machine.';
      wanted = o.towns || (over && !p.c ? wanted : ''); orb.marks(marksFor(wanted, p)); // en passant d'un pays à l'autre, on garde les villes affichées
      if (!o.towns) return o.ask ? whereIs(p) : `Voilà ${p.s || p.n}.`;
      const cap = o.one && caps[p.k]; if (o.one) return cap ? cap.say || `La capitale ${of(p)}, c’est ${cap.n}.` : `Je ne connais pas la capitale ${of(p)}.`;
      return p === WORLD ? `Voilà les ${o.towns} du monde.` : o.towns === 'villes' ? `Voilà les grandes villes ${inside(p)}.` : p.r ? `Voilà la capitale ${of(p)}.` : `Voilà les capitales ${inside(p)}.`;
    }
    wanted = ''; orb.marks([]);
    if (!(await orb.planet(o.body))) return 'Je n’arrive pas à afficher les planètes sur cette machine.';
    if (!o.body) return was ? 'C’est fait.' : 'Aucune planète n’est affichée.';
    if (o.tour) { let i = 0; tour = setInterval(() => { if (++i >= TOUR.length) { stop(); orb.planet('terre'); } else orb.planet(TOUR[i]); }, 9000); return 'C’est parti pour le tour du système solaire.'; }
    if (o.system) return 'Voilà le système solaire.';
    return was === o.body && !over ? `On y est déjà : ${LABEL[o.body]}.` : `Voilà ${LABEL[o.body]}.`;
  }
  // À la souris : choisir une planète autour, ou un pays sur la Terre
  async function go(body) { stop(); diving++; wanted = ''; orb.marks([]); await orb.planet(body); }
  async function visit(lat, lon) {
    const p = countryAt(lon, lat, true); if (!p || (orb.place?.n === p.n && !orb.place.moved)) return; stop();
    if (await orb.show(wanted === 'villes' ? { ...p, w: p.w * 0.66, near: 11 } : p)) orb.marks(wanted ? marksFor(wanted, p) : [{ n: p.n, y: p.y, x: p.x, title: true }]);
  }
  // ---------- villes ----------
  let towns_ = [], diving = 0, seen = null;
  function closest(lat, lon) { // la ville connue la plus proche, sinon l'endroit visé
    let best = null, d = 1; const c = Math.cos(lat * Math.PI / 180);
    const away = (p) => Math.hypot(p.y - lat, (p.x - lon) * c);
    for (const [least, reach] of [[100, 0.5], [20, 0.4], [0, 0.3]]) { d = reach; for (const p of towns_) if ((p.p || 0) >= least && away(p) < d) { d = away(p); best = p; } if (best) break; } // une grande ville si possible
    return best || { n: 'cet endroit', y: lat, x: lon };
  }
  // Descend dans une ville en 3D, en passant par le globe. Renvoie faux si la carte ne se charge pas.
  async function dive(p) {
    const mine = ++diving; stop(); city.warm();
    if (!city.at) {
      const full = { n: p.n, y: p.y, x: p.x, w: 3, c: 1, near: 13.5, k: p.k }; if (!(await orb.show({ ...full, inside: countryAt(p.x, p.y) }))) return false;
      orb.marks([{ n: p.n, y: p.y, x: p.x, main: true }]);
      const t = performance.now(); while (!orb.settled && performance.now() - t < 5500) await new Promise((r) => setTimeout(r, 100)); if (mine !== diving) return true;
    }
    else { orb.show({ n: p.n, y: p.y, x: p.x, w: 3, c: 1, near: 13.5, k: p.k, inside: countryAt(p.x, p.y) }); orb.marks([{ n: p.n, y: p.y, x: p.x, main: true }]); } // le globe suit, pour le retour
    if (await city.enter(p)) return true;
    const h = document.getElementById('hint'), before = h.textContent; h.textContent = OFFLINE; setTimeout(() => { if (h.textContent === OFFLINE) h.textContent = before === OFFLINE ? '' : before; }, 6000); return false;
  }
  const OFFLINE = 'Impossible de charger la ville en 3D. Vérifie ta connexion Internet.';
  // Plus on s'approche de la Terre, plus il y a de villes
  function reveal() {
    if (typeof document === 'undefined' || document.hidden || city.at) return; const v = orb.view;
    if (!v || v.size < 3 || wanted) { if (seen && !wanted) orb.marks([]); seen = null; return; }
    if (v.busy) { if (seen) seen.size = 0; return; }
    const reach = Math.min(60, 110 / v.size), here = { y: v.lat, x: v.lon };
    if (seen && Math.abs(Math.log(v.size / seen.size)) < 0.1 && near(here, seen, reach * 0.12)) return;
    const o = orb.place, main = o && (o.c || spotted(o)) ? { n: o.n, y: o.y, x: o.x, main: true } : null, list = main ? [main] : [], gap = reach * 0.055, own = o?.r && !o.moved ? o.k : countryAt(v.lon, v.lat, true)?.k;
    if (own && !main) { const top = capital(own); if (top && near(here, top, reach)) list.push(top); }
    // Le pays qu'on regarde d'abord, bien rempli, puis quelques grandes villes autour
    for (const [mine, most, space] of [[true, 24, gap], [false, 32, gap * 2.4]]) for (const c of towns_) { if (list.length >= most) break; if ((c.k === own) === mine && near(here, c, reach) && !list.some((q) => near(q, c, space))) list.push({ n: c.n, y: c.y, x: c.x, k: c.k }); }
    seen = { ...here, size: v.size }; orb.marks(list);
  }
  if (typeof window !== 'undefined') setInterval(reveal, 350);
  // « montre-moi Paris en 3D », « entre dans la ville », « visite Lyon », « montre les immeubles »
  const IN3D = /\b(?:en|in|version|vue)? ?(?:3 ?d|trois d|trois dimensions|relief)\b/, ENTER = /^(?:(?:ok|et|maintenant|tu peux|vas y) )*(?:(?:zoom(?:e[rsz]?)?|va|vas|rentre[rsz]?|on va|emmene moi)(?= (?:dans|sur|vers|en|a) (?:la|cette|sa) ville(?: |$))|entre[rsz]?|visite[rsz]?|descend[sr]?e?|plonge[rsz]?|survole[rsz]?|promene[rsz]?(?: moi| toi)?|balade[rsz]?(?: moi| toi)?|(?:montre[rsz]?|affiche[rsz]?|voir)(?: moi)? (?:les |ses |des )?(?:immeubles|batiments|buildings|rues|maisons))\b(.*)/;
  function into(n) {
    const flat3 = n.replace(IN3D, ' ').replace(/ +/g, ' ').trim(), m = n.match(ENTER), here = city.at || orb.place;
    if (flat3 === n && !m) return null; if (m && flat3 === n && /descend|plonge/.test(m[0].split(' ')[0]) && !/^ (?:dans|sur|a|vers|en)\b/.test(m[1])) return null;
    let rest = m ? m[1].trim() : flat3.replace(GO, ' ').replace(/ +/g, ' ').trim(); rest = rest.replace(IN3D, ' ').trim();
    const words = rest.split(' ').filter(Boolean), hit = words.length && find(words); let p = hit && (ON_MAP.test(hit[1]) || !m && /^(?:et|puis) /.test(hit[1])) ? hit[0] : null;
    if (!p && here && (!rest || /^(?:(?:dans|la|le|les|ville|cette|dedans|de|du|a|au|y|ici|ca|stp|s|il|te|plait) ?)*$/.test(rest))) p = here;
    if (!p) return null; if (p.r || p.z) { const k = caps[p.k]; if (!k) return null; p = { ...k, n: k.n.replace(/^la C/, 'C'), c: 1, k: p.k }; } // un pays : sa capitale
    return { body: 'terre', dive: p, alone: !hit || ON_MAP.test(hit[1]) };
  }
  // « montre-moi les monuments (de Paris) » : la visite, l'un après l'autre
  function tourOf(n) {
    const m = n.match(/\bmonuments\b(.*)/); if (!m) return null; const before = n.slice(0, m.index).trim(); if (!before.match(GO) && !ENTER.test(n) && !/^(?:(?:et|les|visite|voir|ses|des) ?)*$/.test(before)) return null;
    const words = m[1].trim().split(' ').filter(Boolean), hit = words.length ? find(words) : null; if (words.length && !(hit && ON_MAP.test(hit[1])) && !/^(?:(?:en|3d|de|la|cette|ville|ici|d|stp) ?)*$/.test(m[1].trim())) return null;
    let p = hit ? hit[0] : city.at || orb.place; if (!p) return null; if (p.r) { const k = caps[p.k]; if (!k) return null; p = { ...k, c: 1, k: p.k }; }
    return { body: 'terre', sights: p, alone: true };
  }
  async function visitAll(p) {
    const list = monuments.near(p.x, p.y, 18); if (!list.length) return `Je n’ai pas encore de monument modélisé ici.`; const as = (m) => ({ n: m.n, s: m.s, x: m.x, y: m.y, w: 3, c: 1, mon: m });
    if (!(await dive(as(list[0])))) return OFFLINE; const mine = diving; let i = 0;
    if (list.length > 1) tour = setInterval(() => { if (mine !== diving || !city.at || ++i >= list.length) return stop(); city.enter(as(list[i])); }, 13000);
    return list.length > 1 ? `Voilà les monuments ${/^[AEIOUYÉÈÎÔ]/i.test(p.n) ? 'd’' : 'de '}${p.mon ? 'la ville' : p.n}.` : `Voilà ${list[0].s || list[0].n}.`;
  }
  // « zoome », « dézoome », « tourne à gauche », « plus au nord »
  const MOVES = { gauche: [1, 0], ouest: [1, 0], left: [1, 0], droite: [-1, 0], est: [-1, 0], right: [-1, 0], haut: [0, 1], nord: [0, 1], up: [0, 1], monte: [0, 1], bas: [0, -1], sud: [0, -1], down: [0, -1], descend: [0, -1], descends: [0, -1] };
  const MORE = '(?: (?:encore|plus|un|peu|beaucoup|toi|la|dessus|fort|stp|s il te plait|maintenant|fois|autre|planete))*';
  const IN = new RegExp(`^(?:(?:ok|et|encore|vas y|re) )*(?:re ?)?(?:zoome[rsz]?|zoom|zoom in|rapproche[rsz]?|approche[rsz]?|plus pres|agrandi[st]?|grossi[st]?)${MORE}$`);
  const OUT = new RegExp(`^(?:(?:ok|et|encore|vas y|re) )*(?:de ?zoo?me?[rsz]?|zoom out|recule[rsz]?|eloigne[rsz]?|plus loin)${MORE}$`);
  const SIDE = /^(?:(?:ok|et|encore|vas y|maintenant|un peu|plus) )*(?:(?:tourne[rsz]?|va|vas|bouge[rsz]?|deplace[rsz]?|glisse[rsz]?|go|turn|move)(?: toi| la| planete| terre| un| peu| plus| encore)* )?(?:(?:a|au|vers|en|plus|la|le|l|to|the) )*(gauche|ouest|left|droite|est|right|haut|nord|up|bas|sud|down|monte|descends?)(?: (?:encore|un|peu|plus|stp))*$/;
  function moves(n, ride) {
    if (IN.test(n)) return { move: 'in', alone: true }; if (OUT.test(n) && (ride || !orb.place || city.at)) return { move: 'out', alone: true };
    const m = n.match(SIDE); return m ? { move: MOVES[m[1]], alone: true } : null;
  }
  // Applique l'ordre et renvoie ce qu'il faut en dire, ou null si la phrase n'en contient pas.
  async function run(text) { const o = order(text); if (o?.agent) return { say: String(await agent.play(...o.agent)).replace(/^Fait\.$/, '') }; if (o?.plugin) o.text = text; if (!o) return o; const r = await apply(o); return r && typeof r === 'object' ? r : { say: r }; }
  const note = (o) => (o.multi ? `Oryon vient de faire : ${o.multi.map((t) => `« ${t} »`).join(', ')}. Ne le refais pas et n’en parle pas : réponds seulement au reste de la demande.` : o.any ? `« ${o.any.q || 'un autre modèle'} » va apparaître à l’écran : Oryon s’en occupe. Réponds au reste de la demande.` : o.trade ? 'La demande sur le TP et le SL vient d’être traitée par Oryon.' : o.chart ? 'Les graphiques de trading en direct viennent de s’ouvrir à l’écran.' : o.music ? 'La demande de musique vient d’être faite.' : o.image != null ? 'L’espace Images vient de s’ouvrir.' : o.code ? 'L’espace Coder vient de s’ouvrir.' : o.car?.thing || o.car?.things ? `L’écran affiche maintenant ${o.car.thing ? `l’objet 3D « ${o.car.thing.name} »` : 'les objets 3D'} de l’utilisateur. C’est déjà fait : réponds au reste de la demande.` : o.car?.want && globalThis.showroom && !globalThis.showroom.ready ? 'Le garage vient de s’ouvrir : pour télécharger cette voiture 3D, l’utilisateur doit y coller sa clé Sketchfab. Réponds au reste de la demande.' : o.car?.want && globalThis.showroom ? `Oryon télécharge en ce moment la voiture 3D demandée (${o.car.name}), elle va apparaître à l’écran. Réponds au reste de la demande.` : o.car ? `L’écran affiche maintenant ${o.car.all ? 'des voitures, l’une après l’autre' : 'une voiture en 3D'}, un dessin original et non un modèle de marque. C’est déjà fait : réponds au reste de la demande.` : o.sights ? 'L’écran fait visiter les monuments de la ville en 3D. C’est déjà fait : réponds au reste de la demande.' : o.dive ? `L’écran affiche maintenant ${o.dive.s || o.dive.n} en 3D, avec ses immeubles. C’est déjà fait : réponds au reste de la demande.` : o.back ? 'La vue est revenue au globe.' : o.move ? 'La vue vient de bouger comme demandé.' : o.towns === '' ? 'Les villes viennent d’être retirées du globe. C’est déjà fait : réponds au reste de la demande.' : o.towns ? `L’écran affiche maintenant ${o.towns === 'villes' ? 'les grandes villes' : o.one ? 'la capitale' : 'les capitales'} ${o.place === WORLD ? 'du monde' : of(o.place)} sur le globe terrestre${o.one && caps[o.place.k] ? ` (${caps[o.place.k].say || caps[o.place.k].n})` : ''}. C’est déjà fait : réponds au reste de la demande.` : o.place ? `L’écran survole maintenant ${o.place.s || o.place.n} sur le globe terrestre. C’est déjà fait : réponds au reste de la demande.` : o.body ? `L’écran vient d’afficher ${o.tour || o.system ? 'le système solaire' : LABEL[o.body] + ', avec les planètes du système solaire en orbite autour'}. C’est déjà fait : réponds au reste de la demande.` : 'Les planètes viennent de disparaître de l’écran, la sphère d’énergie est revenue. C’est déjà fait : réponds au reste de la demande.');
  return { FLEET, things, display, turn, order, run, note, load, go, visit, dive, closest, landAt: (lon, lat) => countryAt(lon, lat, true)?.k || '' };
})();
if (typeof module !== 'undefined') module.exports = scene;
