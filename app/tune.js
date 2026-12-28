// Musique : la carte « en cours », et les demandes (« mets pause », « joue Daft Punk sur Deezer »).
const tune = (() => {
  const flat = (t) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const NAMES = { spotify: 'spotify|spotifaille', deezer: 'deezer|dizer|deeser', apple: 'apple music|itunes', ytmusic: 'youtube music|you tube music', youtube: 'youtube|you tube', amazon: 'amazon music|amazone music', soundcloud: 'soundcloud|sound cloud', tidal: 'tidal', qobuz: 'qobuz|kobuz' };
  const ANY = Object.values(NAMES).join('|'), which = (t) => Object.keys(NAMES).find((k) => new RegExp(`^(?:${NAMES[k]})$`).test(t));
  const LEAD = '(?:(?:ok|bon|allez|oryon|orion|et|tu peux|peux tu|est ce que tu peux|vas y|maintenant|stp|please) )*', TAIL = '(?: (?:stp|s il te plait|maintenant|please|merci|un peu|oryon|orion))*';
  const M = '(?:musique|chanson|titre|morceau|piste|son|music|song)', re = (s) => new RegExp(`^${LEAD}(?:${s})${TAIL}$`);
  const MUTE = re('(?:coupe[rz]?|remet[st]?|retabli[st]?|enleve[rz]?) le (?:son|volume)|mute|unmute|met[st]? (?:en )?(?:sourdine|muet)');
  const PAUSE = re(`met[st]? (?:en )?pause (?:a|sur) (?:la |le )?${M}|(?:met[st]?|fai[st]) (?:(?:la |le |cette )?${M} )?(?:en |sur |une )?pause|(?:arrete[rz]?|stoppe?[rz]?|stop|pause|coupe[rz]?|eteins|eteindre) (?:la |le |cette |ma )?(?:musique|chanson|morceau|music)|met[st]? (?:la |le )?${M} en pause`);
  const RESUME = re(`(?:reprend[st]?|relance[rz]?|remet[st]?|continue[rz]?|met[st]?|lance[rz]?|joue[rz]?|demarre[rz]?|play|ecouter|je veux (?:ecouter )?)(?: moi| nous)? ?(?:un peu )?(?:la |de la |le |du |une |ma |some )?(?:musique|music|lecture|son|chanson)`);
  const NEXT = re(`(?:(?:passe[rz]?|met[st]?|va|saute[rz]?)(?: moi)? ?(?:a |au |la |le |une )*)?(?:${M} suivante?|(?:prochaine?|suivante?|autre) ${M})|change[rz]? (?:de |la |le )?${M}|(?:passe|saute|skip)[rz]? (?:cette |la |le |ce )?${M}|next song|skip`);
  const PREV = re(`(?:(?:passe[rz]?|remet[st]?|met[st]?|reviens?|retourne)(?: moi)? ?(?:a |au |la |le )*)?(?:${M} (?:precedente?|d avant)|precedente? ${M})|previous song`);
  const UP = re('(?:monte[rz]?|augmente[rz]?|hausse[rz]?)(?: un peu| encore)? (?:le |la )?(?:son|volume|musique)(?: un peu| encore| beaucoup)?|(?:met[st]? (?:la musique |le son )?)?(?:un peu |encore )?plus fort|louder|volume up'), DOWN = re('(?:baisse[rz]?|diminue[rz]?|descend[st]?|redui[st])(?: un peu| encore)? (?:le |la )?(?:son|volume|musique)(?: un peu| encore| beaucoup)?|(?:met[st]? (?:la musique |le son )?)?(?:un peu |encore )?moins fort|quieter|volume down');
  const WHAT = re('(?:c est quoi|c est|quelle est|quel est|quelle|comment s appelle|dis moi|donne moi|tu connais|what is|what s)(?: le titre de| le nom de| quoi)? ?(?:la |le |cette |ce )?(?:musique|chanson|morceau|song)(?: (?:qui passe|en cours|la|la s appelle comment|playing))*|qui chante(?: ca| la| cette chanson)?|c est quoi (?:cette musique|qui passe)');
  const OPEN = new RegExp(`^${LEAD}(?:ouvre[rz]?|ouvrir|lance[rz]?|demarre[rz]?|open|va sur|met[st]?) (?:moi )?(?:l appli |l application )?(${ANY})${TAIL}$`);
  // Demande d'un titre : sur le texte d'origine, pour garder les accents et les noms
  const L = "(?:(?:ok|bon|allez|oryon|orion|tu peux|peux[- ]tu|stp|s'il te pla[iî]t|maintenant|je veux que tu)[ ,]+)*", NOUN = "(?:(?:la |une |cette )?(?:musique|chanson|playlist)|(?:le |un |ce )?(?:titre|morceau|son)|l'album|un album|(?:the |a )?song)";
  const SURE = new RegExp(`^${L}(?:(?:me |m')?joue[rsz]?(?:[- ](?:moi|nous))?|(?:fais|fait)(?:[- ]moi| nous) [ée]couter|(?:je (?:veux|voudrais)|j'ai envie d'|on peut) ?[ée]couter|play)(?: me)? (?:${NOUN} )?(?:un peu )?(?:de la |de l'|du |des |de |d')?(.+)$`, 'i');
  const NAMED = new RegExp(`^${L}(?:mets?|lance[rsz]?|passe[rsz]?|balance[rsz]?|envoie)(?:[- ](?:moi|nous))? ${NOUN} (?:(?:de la |de l'|du |des |de |d')(?=\\S)|:? ?)(.+)$`, 'i'), SOFT = new RegExp(`^${L}(?:mets?|lance[rsz]?|balance[rsz]?)(?:[- ](?:moi|nous))? (?:un peu )?(du |de la |de l'|des |d')?(.+)$`, 'i');
  const GAME = /^(?:a|au|aux|avec|contre|un role|le role|le jeu|un jeu|un tour|cartes?|toi|moi)\b/, NOTMUSIC = /^(?:texte|code|temps|ordre|contexte|gras|sens|rouge|bleu|vert|noir|blanc|couleurs?|commentaires?|jour|cote|recul|chauffage|lumiere|exemples?|virgules?|points?|titres?|images?|vie|sel|sucre|cafe|eau)\b/;
  const clean = (q) => q.replace(/[ ,]*(?:s'il te pla[iî]t|stp|please|maintenant)?[ .!?]*$/i, '').replace(/^["«»\s]+|["«»\s]+$/g, '').trim();
  const COVER = re('(?:met[st]?|affiche[rz]?|montre[rz]?|agrandi[st]?|voir)(?: moi)? (?:la |l )?(?:pochette|album|photo de l album|musique|chanson)(?: de l album)?(?: en (?:grand|plein ecran))?|(?:pochette|musique) en grand'), UNCOVER = re('(?:ferme[rz]?|enleve[rz]?|cache[rz]?|reduis|retire[rz]?) (?:la |l )?(?:pochette|album|photo de l album)');
  const WORDS = re('(?:met[st]?|affiche[rz]?|montre[rz]?|voir|donne)(?: moi)? (?:les |la )?(?:paroles?|karaoke|lyrics)(?: (?:de (?:la|cette) (?:musique|chanson)|du (?:titre|morceau|son)|qui defilent|en cours))?|(?:mode )?karaoke|show (?:me )?(?:the )?lyrics'), NOWORDS = re('(?:enleve[rz]?|cache[rz]?|ferme[rz]?|retire[rz]?|arrete[rz]?|hide) (?:les |le |the )?(?:paroles|karaoke|lyrics)');
  let now = null, big = null, sing = null, nudge = null, jumpTo = null, whereAt = () => 0;
  // « les paroles sont en retard », « avance les paroles de 2 secondes »
  const LATE = /^(?:(?:oryon|orion|dis|mais|non|ok|hey) )*(?:les |des )?(?:paroles|lyrics)(?: de (?:la|cette) (?:musique|chanson))? (?:(?:sont|sonts|est|arrivent|defilent|ont|s affichent) )?(?:encore |toujours |un peu |trop |beaucoup |du |de l |en )*(retard|tard|lentes?|lentement|avance|tot|rapides?|vite)(?: d(?:e|une|un))?(?: (.+?) secondes?)?$/, MOVE = /^(?:(?:oryon|orion|dis|ok) )*(avance|retarde|recule)[rsz]? (?:les |des )?(?:paroles|lyrics)(?: d(?:e|une|un)(?: (.+?) secondes?)?)?$/, NUM = { une: 1, un: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, demi: 0.5, 'une demi': 0.5, 'une demie': 0.5, 'une et demie': 1.5 };
  function slide(n) { let m = n.match(LATE), sign; if (m) sign = /retard|tard|lent/.test(m[1]) ? 1 : -1; else if ((m = n.match(MOVE))) sign = m[1] === 'avance' ? 1 : -1; else return null; const q = m[2]?.replace(/^d /, ''), v = q ? NUM[q] ?? parseFloat(q.replace(/ /g, '.')) : /secondes?$/.test(n) ? 1 : 0.5; return sign * Math.min(15, v > 0 ? v : 0.5); }

  function order(text) {
    const n = flat(text); if (!n || n.length > 140) return null; const is = (music) => ({ body: '', music, alone: true });
    if (MUTE.test(n)) return is({ do: 'mute' }); if (WHAT.test(n)) return is({ what: true }); if (UP.test(n)) return is({ do: 'volume 6', say: '' }); if (DOWN.test(n)) return is({ do: 'volume -6', say: '' });
    if (PAUSE.test(n) || now?.playing && /^(?:pause|met[st]? (?:sur )?pause)$/.test(n)) return is({ do: 'pause' }); if (NEXT.test(n)) return is({ do: 'next' }); if (PREV.test(n)) return is({ do: 'prev' });
    if (now?.title && n.length < 130 && /\b(?:pochette|jaquette|cover)\b/.test(n) && /\b(?:pas (?:du tout )?(?:la |une )?(?:bonne|bon)|mauvaise?|fausse|faux|changer?s?|change[rsz]?|autre|bonne|corrige[rsz]?|remplace[rsz]?|trompe\w*)\b/.test(n) && !/\b(?:enleve|cache|agrandi|dessine|cree|fai[st])\w*\b/.test(n)) return is({ wrong: true });
    if (UNCOVER.test(n)) return is({ big: false }); if (COVER.test(n) && /pochette|photo|grand|ecran/.test(n)) return is({ big: true });
    if (now?.title) { const M2 = '(?:(?:la |le |cette |ce )?(?:musique|chanson|titre|morceau|son) )?', A = n.match(new RegExp(`^(?:(?:oryon|ok|stp) )*(avance|recule|reviens en arriere)[rsz]? ${M2}(?:de )?(\\d+) (secondes?|minutes?)$`)), B = n.match(new RegExp(`^(?:(?:oryon|ok|stp) )*(?:va|met[st]?|avance|passe|reprend[st]?) ${M2}(?:a|jusqu a) (?:(\\d+) ?(?:minutes?|mn?|min) ?)?(?:(\\d+)(?: ?(?:secondes?|s))?)?$`)); if (A) return is({ seek: 0, by: (A[1] === 'avance' ? 1 : -1) * A[2] * (/min/.test(A[3]) ? 60 : 1) }); if (B && (B[1] || (B[2] && /secondes?$/.test(n)))) return is({ seek: (+B[1] || 0) * 60 + (+B[2] || 0) }); if (new RegExp(`^(?:(?:oryon|ok|stp) )*(?:remet[st]?|recommence[rsz]?|relance[rsz]?|reprend[st]?) (?:la |le |cette )(?:musique|chanson|titre|morceau)(?: (?:au|du|depuis le) debut)$`).test(n)) return is({ seek: 0 }); }
    const sl = slide(n); if (sl) return is({ slide: sl }); if (/^(?:les )?paroles (?:sont |ne sont )?(?:pas |mal |de)(?:synchro\w*|calees?)$/.test(n)) return is({ slide: 0 });
    if (NOWORDS.test(n)) return is({ words: false }); if (WORDS.test(n)) return is({ words: true });
    let m = n.match(OPEN); if (m) return is({ play: { service: which(m[1]) } }); if (RESUME.test(n)) return is({ resume: true });
    const t = text.trim().replace(/[’`]/g, "'").replace(/\s+/g, ' ').replace(/[ .!?]+$/, ''), on = t.match(new RegExp(`^(.+?) (?:sur|avec|dans|on) (?:l'appli )?(${ANY.replace('spotifaille', 'spotifa[iï]lle')})$`, 'i')), body = on ? on[1] : t, service = on ? which(flat(on[2])) : undefined;
    if ((m = body.match(SURE))) { const q = clean(m[1]); return q.length > 1 && !GAME.test(flat(q)) ? is({ play: { query: q, service } }) : null; }
    if ((m = body.match(NAMED))) { const q = clean(m[1]); return q.length > 1 && !/^(?:en|plus|moins|suivante?|pr[ée]c[ée]dente?|à|a) ?/i.test(q) ? is({ play: { query: q, service } }) : null; }
    if ((m = body.match(SOFT)) && (service || m[1])) { const q = clean(m[2]); if (q.length > 1 && (service || q.split(' ').length <= 4 && !NOTMUSIC.test(flat(q)) && !/\b(?:dans|sur|en|au|pour)\b/.test(flat(q)))) return is({ play: { query: q, service } }); }
    return null;
  }
  const name = (s) => s.title + (s.artist ? `, de ${s.artist}` : '');
  async function run(o) {
    if (o.wrong) { const r = await api.music('wrong'); globalThis.retouche?.release?.(['#muCover', '#muArt', '#bgArt']); return r.error || (r.gone ? 'La musique a changé entre-temps.' : r.none ? 'Je n’ai pas trouvé d’autre pochette pour ce titre, je garde celle-là.'.replace('je garde celle-là', r.had ? 'je garde celle-là' : 'donc je n’en mets pas') : r.left ? 'Voilà une autre pochette. Si ce n’est toujours pas elle, redis-le-moi.' : 'Voilà une autre pochette.'); }
    if (o.seek != null) { if (!now?.title) return 'Je ne détecte pas de musique en ce moment.'; return (await jumpTo(o.by ? whereAt() + o.by : o.seek)) ? '' : 'Cette appli ne me laisse pas avancer dans le titre.'; }
    if (o.slide === 0) return 'Dis-moi « les paroles sont en retard » ou « en avance », et je les recale.'; if (o.slide) return nudge?.(o.slide) ? `C’est recalé de ${String(Math.abs(o.slide)).replace('.', ',')} seconde${Math.abs(o.slide) >= 2 ? 's' : ''}. Je m’en souviens pour ce titre.` : 'Affiche d’abord des paroles synchronisées.';
    if (o.words != null) return sing?.(o.words) ? '' : 'Je ne détecte pas de musique en ce moment.';
    if (o.big != null) return big?.(o.big) || !o.big ? '' : 'Je ne détecte pas de musique en ce moment.';
    if (o.what) return now?.title ? `C’est ${name(now)}.` : 'Je ne détecte pas de musique en ce moment.';
    if (o.resume) { if (now?.playing) return 'Elle tourne déjà.'; if (now && await api.music('command', 'play')) return ''; const r = await api.music('play', {}); return r.error || `J’ouvre ${r.launched}.`; }
    if (o.play) { if (o.play.query && typeof document !== 'undefined') $('hint').textContent = 'Je lance ta musique…'; const r = await api.music('play', o.play); return r.error || (r.playing ? `C’est parti : ${r.playing}${r.by ? `, de ${r.by}` : ''}.` : r.launched ? `J’ouvre ${r.launched}.` : r.missed ? `J’ai ouvert ${r.found}, de ${r.by}, mais je n’ai pas réussi à le lancer. Clique dessus pour l’écouter.` : r.found ? `Voilà ${r.found}, de ${r.by}, dans ${r.search}. Clique sur lecture.` : `J’ai ouvert la recherche dans ${r.search}. Clique sur le titre que tu veux.`); }
    return (await api.music('command', o.do)) ? '' : now ? 'L’appli de musique n’a pas répondu.' : 'Je ne détecte pas de musique. Lance-la d’abord dans ton appli.';
  }
  function mount() { // appelé une fois la page prête
    let art = '';
    const pic = (a) => `data:image/${/^\/9j/.test(a) ? 'jpeg' : /^UklG/.test(a) ? 'webp' : 'png'};base64,${a}`;
    // Pochette en grand : elle part de la carte et vient au milieu ; une image plus nette la remplace dès qu'elle est là
    let bigOf = '';
    function enlarge() {
      if (!now?.title) return $('big').close(); $('bgTitle').textContent = now.title; $('bgBy').textContent = [now.artist, now.album].filter(Boolean).join(' · '); $('big').classList.toggle('on', now.playing); $('bgPlay').setAttribute('aria-label', now.playing ? 'Pause' : 'Lecture'); wordsFor();
      const k = now.title + '|' + now.artist, set = (u) => { $('bgArt').src = u; sky($('bgArt').src); }; if (k !== bigOf) { bigOf = k; $('bgArt').hidden = !now.art; if (now.art) set(pic(now.art)); api.music('cover').then((a) => { if (typeof a === 'string' && a && bigOf === k) { set(pic(a)); $('bgArt').hidden = false; } }, console.error); } else if (now.art && $('bgArt').hidden) { $('bgArt').hidden = false; set(pic(now.art)); }
    }
    // Paroles : la ligne en cours suit la position du titre
    let clock = { pos: 0, at: 0, playing: false }, words = null, wordsOf = '', line = -1, shift = 0, want = true; try { want = localStorage.paroles !== 'non'; } catch { /* sans importance */ }
    // Réglage à la main : retenu pour ce titre, et repris pour les autres titres de la même appli quand il est toujours le même (casque Bluetooth, par exemple)
    let tunes = {}; try { tunes = JSON.parse(localStorage.decalages2 || '{}'); } catch { /* sans importance */ }
    const tuned = (k) => { if (tunes[k]) return tunes[k].s; const l = Object.values(tunes).filter((x) => x.app === now?.name).sort((a, b) => b.at - a.at).slice(0, 5).map((x) => x.s).sort((a, b) => a - b); return l.length > 2 && l.at(-1) - l[0] <= 1 ? l[l.length >> 1] : 0; };
    nudge = (d) => { if (!now?.title || !words?.synced) return false; shift = Math.round((shift + d) * 100) / 100; tunes[now.title + '|' + now.artist] = { s: shift, app: now.name, at: Date.now() }; const l = Object.entries(tunes).sort((a, b) => b[1].at - a[1].at).slice(0, 300); tunes = Object.fromEntries(l); try { localStorage.decalages2 = JSON.stringify(tunes); } catch { /* sans importance */ } line = -2; follow(); return true; };
    whereAt = () => time() - shift;
    const time = () => clock.pos + (clock.playing ? (performance.now() - clock.at) / 1000 : 0) + shift;
    const setClock = (t) => { clock = { pos: t.pos, at: performance.now(), playing: t.playing, end: t.end ?? clock.end ?? 0 }; };
    // La barre : on la suit, ou on la tire pour aller ailleurs dans le titre
    const clockText = (s) => { s = Math.max(0, Math.floor(s)); const m = Math.floor(s / 60), h = Math.floor(m / 60); return `${h ? h + ':' + String(m % 60).padStart(2, '0') : m}:${String(s % 60).padStart(2, '0')}`; };
    let grab = false, drawn = 0; const bar = $('bgBar'), place = (v) => { bar.style.setProperty('--at', `${clock.end ? (v / clock.end) * 100 : 0}%`); $('bgAt').textContent = clockText(v); bar.setAttribute('aria-valuetext', `${clockText(v)} sur ${clockText(clock.end)}`); };
    function drawBar(force) { const t = performance.now(); if (grab || (!force && t - drawn < 200)) return; drawn = t; const on = clock.end > 1; if ($('bgSeek').hidden === on) $('bgSeek').hidden = !on; if (!on) return; const p = Math.min(clock.end, Math.max(0, time() - shift)); bar.max = Math.floor(clock.end); $('bgEnd').textContent = clockText(clock.end); bar.value = Math.floor(p); place(p); }
    jumpTo = async (sec) => { if (!now?.title) return false; const back = { ...clock }, k = now.title; clock = { ...clock, pos: Math.max(0, sec), at: performance.now() }; line = -2; held = 0; drawBar(true); follow(); const ok = await api.music('seek', Math.max(0, sec)).catch(() => false); if (!ok && now?.title === k) { clock = back; line = -2; drawBar(true); follow(); $('bgNote').textContent = $('hint').textContent = 'Cette appli ne me laisse pas avancer dans le titre.'; setTimeout(() => { if (words) $('bgNote').textContent = 'Paroles : LRCLIB'; }, 4000); } return ok; };
    bar.oninput = () => { grab = true; place(+bar.value); }; bar.onchange = () => { grab = false; jumpTo(+bar.value); }; bar.addEventListener('pointercancel', () => { grab = false; });
    $('bgLines').addEventListener('click', (e) => { const p = e.target.closest('p'); if (!p || !words?.synced || String(getSelection())) return; const l = words.lines[[...$('bgLines').children].indexOf(p)]; if (l) jumpTo(Math.max(0, l.t - shift - 0.15)); });
    // Défilement : la liste se place tout de suite, puis chaque ligne glisse jusqu'à sa place, l'une après l'autre. Les glissements s'additionnent, donc deux lignes rapprochées s'enchaînent sans à-coup.
    let held = 0; const GLIDE = 'cubic-bezier(.22,.8,.24,1)';
    function follow() {
      if (!$('big').open || !words?.synced) return; const t = time() + 0.3, L = words.lines; let i = -1; while (i + 1 < L.length && L[i + 1].t <= t) i++;
      if (i === line || (i === line - 1 && L[line].t - t < 0.6)) return; const first = line < -1 || line === -1 && i > 0; line = i; // un petit recalage ne fait pas revenir en arrière
      const l = $('bgLines').children, box = $('bgLines');
      for (let k = 0; k < l.length; k++) { const c = k === i ? 'now' : k < i ? 'past' : '', far = Math.min(5, Math.abs(k - i)); if (l[k].className !== c) l[k].className = c; if (l[k].dataset.far !== String(far)) l[k].dataset.far = far; }
      const c = l[Math.max(0, i)]; if (!c || performance.now() < held) return;
      const was = box.scrollTop, jump = Math.abs(c.offsetTop - was) > box.clientHeight * 2; box.scrollTop = c.offsetTop - box.clientHeight * 0.4 + c.offsetHeight / 2; const by = box.scrollTop - was; if (!by || first || jump) return;
      const top = box.scrollTop - Math.abs(by) - 80, low = box.scrollTop + box.clientHeight + Math.abs(by) + 80;
      for (let k = 0; k < l.length; k++) { const y = l[k].offsetTop; if (y < top || y > low) continue; l[k].animate({ translate: [`0 ${by}px`, '0 0'] }, { duration: 750, delay: Math.max(0, Math.min(7, k - i + 1)) * 38, easing: GLIDE, fill: 'backwards', composite: 'add' }); }
    }
    $('bgLines').addEventListener('wheel', () => { held = performance.now() + 4000; }, { passive: true }); // on lit plus haut ou plus bas : le défilement attend
    const beat = () => { if (!$('big').open) return; follow(); drawBar(); requestAnimationFrame(beat); };
    // Fond : des nappes tirées des couleurs de la pochette, floutées une seule fois, puis simplement déplacées par la carte graphique
    async function sky(url) {
      const img = new Image(); img.src = url; try { await img.decode(); } catch { return; } if ($('bgArt').src !== url) return;
      const old = [...$('bgSky').children], box = document.createElement('div');
      for (let n = 0; n < 5; n++) {
        const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 192; g.filter = `blur(${n ? 16 : 24}px) saturate(1.7) brightness(${n ? 0.72 : 0.45})`;
        // chaque nappe part d'un coin différent de la pochette, pour garder ses couleurs distinctes
        const w = img.naturalWidth, h = img.naturalHeight, q = n ? 0.62 : 1; g.drawImage(img, n === 2 || n === 4 ? w * (1 - q) : 0, n > 2 ? h * (1 - q) : 0, w * q, h * q, -30, -30, 252, 252);
        if (n) { g.filter = 'none'; g.globalCompositeOperation = 'destination-in'; const m = g.createRadialGradient(96, 96, 8, 96, 96, 95); for (const [a, o] of [[0, 1], [0.35, 0.85], [0.7, 0.3], [1, 0]]) m.addColorStop(a, `rgba(0,0,0,${o})`); g.fillStyle = m; g.fillRect(0, 0, 192, 192); }
        box.append(c);
      }
      $('bgSky').append(box); box.animate({ opacity: [0, 1] }, { duration: old.length ? 1400 : 300, easing: 'ease' }).finished.then(() => old.forEach((o) => o.remove()), () => {});
    }
    async function wordsFor() {
      $('big').classList.toggle('words', want); $('bgWords').setAttribute('aria-pressed', want); if (!want || !now?.title) return; const k = now.title + '|' + now.artist; if (k === wordsOf) return; wordsOf = k; words = null; line = -2; shift = tuned(k); $('bgLines').replaceChildren(); $('bgLines').classList.remove('still'); $('bgNote').textContent = 'Je cherche les paroles…';
      await new Promise((r) => setTimeout(r, 1200)); if (wordsOf !== k) return; // le temps que la durée du titre arrive
      const r = await api.music('lyrics').catch((e) => ({ error: String(e.message || e) })); if (wordsOf !== k) return;
      if (!r.lines) { $('bgNote').textContent = r.error || (r.instrumental ? 'Pas de paroles : c’est un instrumental.' : 'Je n’ai pas trouvé les paroles de ce titre.'); if (r.error) wordsOf = ''; return; }
      words = r; $('bgLines').classList.toggle('still', !r.synced); $('bgLines').replaceChildren(...r.lines.map((l) => { const p = document.createElement('p'); p.textContent = l.text || '···'; return p; })); $('bgNote').textContent = r.synced ? 'Paroles : LRCLIB' : 'Paroles : LRCLIB. Elles ne sont pas synchronisées pour ce titre.'; follow();
    }
    const setWords = (v) => { want = v; wordsOf = ''; try { localStorage.paroles = v ? 'oui' : 'non'; } catch { /* sans importance */ } wordsFor(); }; sing = (v) => { if (!now?.title) return false; setWords(v); if (v) show(); return true; };
    $('bgWords').onclick = () => setWords(!want);
    // Espace : lecture ou pause, quel que soit le bouton cliqué juste avant (sinon il rappuierait dessus)
    for (const t of ['keydown', 'keyup']) $('big').addEventListener(t, (e) => { if (e.key !== ' ' || e.target.closest('textarea,input:not([type=range])')) return; e.preventDefault(); e.stopPropagation(); if (t === 'keydown' && !e.repeat) api.music('command', 'toggle'); }, true);
    const show = () => { if (!now?.title || $('big').open) return; bigOf = ''; const from = $('muArt').getBoundingClientRect(); enlarge(); $('big').showModal(); line = -2; beat(); const to = $('bgArt').getBoundingClientRect(); if (from.width && to.width && !matchMedia('(prefers-reduced-motion: reduce)').matches) $('bgArt').animate([{ transformOrigin: '0 0', transform: `translate(${from.left - to.left}px,${from.top - to.top}px) scale(${from.width / to.width})` }, { transformOrigin: '0 0', transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' }); };
    big = (v) => { if (v) show(); else $('big').close(); return !!now?.title; };
    $('muCover').onclick = show; $('bgClose').onclick = () => $('big').close(); $('big').onclick = (e) => { if (e.target === $('big') || e.target === $('bgArt')) $('big').close(); };
    const draw = () => { $('music').hidden = !now?.title; if (!now?.title && $('big').open) $('big').close(); if (!now) return; $('muTitle').textContent = now.title; $('muBy').textContent = [now.artist, now.name].filter(Boolean).join(' · '); $('music').classList.toggle('on', now.playing); $('muPlay').setAttribute('aria-label', now.playing ? 'Pause' : 'Lecture');
      if (now.art !== art) { art = now.art; bigOf = ''; $('muCover').hidden = !art; if (art) $('muArt').src = pic(art); } if ($('big').open) enlarge(); };
    api.onMusic((s) => { if (s?.time) return setClock(s.time); const other = !s || !now || s.title !== now.title || s.artist !== now.artist; if (other) { clock = { pos: 0, at: performance.now(), playing: !!s?.playing, end: 0 }; grab = false; } else if (s.playing !== clock.playing) setClock({ pos: time() - shift, playing: s.playing }); now = s; draw(); });
    for (const [id, c] of [['muPrev', 'prev'], ['muPlay', 'toggle'], ['muNext', 'next'], ['bgPrev', 'prev'], ['bgPlay', 'toggle'], ['bgNext', 'next']]) $(id).onclick = () => api.music('command', c);
    const fill = (s) => { now = s.now; if (s.time) setClock(s.time); draw(); $('muService').replaceChildren(new Option(`Automatique (${s.services.find((x) => x.id === s.auto).name})`, ''), ...s.services.map((x) => new Option(x.name, x.id))); $('muService').value = s.service; $('spOff').hidden = s.spotify; $('spOn').hidden = !s.spotify; $('spBack').textContent = s.back; $('muMac').hidden = !s.mac; $('muNo').hidden = !s.refused; $('muNo').textContent = s.refused ? `macOS a répondu : ${s.refused}` : ''; $('muLog').hidden = !s.report; };
    $('musicOpen').onclick = async () => { $('spMsg').textContent = ''; fill(await api.music('state')); $('tunes').showModal(); }; $('tunesClose').onclick = () => $('tunes').close(); $('muService').onchange = async () => fill(await api.music('service', $('muService').value));
    $('spForm').onsubmit = async (e) => { e.preventDefault(); $('spMsg').textContent = 'Accepte dans la page qui vient de s’ouvrir…'; const r = await api.music('connect', $('spId').value); $('spMsg').textContent = r.error || 'Spotify est connecté.'; if (r.services) fill(r); if (r.ok) $('spId').value = ''; };
    $('spOut').onclick = async () => { fill(await api.music('disconnect')); $('spMsg').textContent = ''; }; $('muLog').onclick = () => api.openLog('applemusic'); $('spDash').onclick = () => window.open('https://developer.spotify.com/dashboard');
    setTimeout(() => api.music('state').then(fill, console.error), 2500);
  }
  return { order, run, mount, get now() { return now; }, set now(v) { now = v; } };
})();
if (typeof module !== 'undefined') module.exports = tune;
