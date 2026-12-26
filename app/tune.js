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
  let now = null, big = null, sing = null;

  function order(text) {
    const n = flat(text); if (!n || n.length > 140) return null; const is = (music) => ({ body: '', music, alone: true });
    if (MUTE.test(n)) return is({ do: 'mute' }); if (WHAT.test(n)) return is({ what: true }); if (UP.test(n)) return is({ do: 'volume 6', say: '' }); if (DOWN.test(n)) return is({ do: 'volume -6', say: '' });
    if (PAUSE.test(n) || now?.playing && /^(?:pause|met[st]? (?:sur )?pause)$/.test(n)) return is({ do: 'pause' }); if (NEXT.test(n)) return is({ do: 'next' }); if (PREV.test(n)) return is({ do: 'prev' });
    if (UNCOVER.test(n)) return is({ big: false }); if (COVER.test(n) && /pochette|photo|grand|ecran/.test(n)) return is({ big: true });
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
    const time = () => clock.pos + (clock.playing ? (performance.now() - clock.at) / 1000 : 0) + shift;
    const setClock = (t) => { clock = { pos: t.pos, at: performance.now(), playing: t.playing }; };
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
    const beat = () => { if (!$('big').open) return; follow(); requestAnimationFrame(beat); };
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
      $('big').classList.toggle('words', want); $('bgWords').setAttribute('aria-pressed', want); if (!want || !now?.title) return; const k = now.title + '|' + now.artist; if (k === wordsOf) return; wordsOf = k; words = null; line = -2; shift = 0; $('bgLines').replaceChildren(); $('bgLines').classList.remove('still'); $('bgNote').textContent = 'Je cherche les paroles…'; $('bgShift').hidden = true;
      await new Promise((r) => setTimeout(r, 1200)); if (wordsOf !== k) return; // le temps que la durée du titre arrive
      const r = await api.music('lyrics').catch((e) => ({ error: String(e.message || e) })); if (wordsOf !== k) return;
      if (!r.lines) { $('bgNote').textContent = r.error || (r.instrumental ? 'Pas de paroles : c’est un instrumental.' : 'Je n’ai pas trouvé les paroles de ce titre.'); if (r.error) wordsOf = ''; return; }
      words = r; $('bgLines').classList.toggle('still', !r.synced); $('bgLines').replaceChildren(...r.lines.map((l) => { const p = document.createElement('p'); p.textContent = l.text || '···'; return p; })); $('bgNote').textContent = r.synced ? 'Paroles : LRCLIB' : 'Paroles : LRCLIB. Elles ne sont pas synchronisées pour ce titre.'; $('bgShift').hidden = !r.synced; follow();
    }
    const setWords = (v) => { want = v; wordsOf = ''; try { localStorage.paroles = v ? 'oui' : 'non'; } catch { /* sans importance */ } wordsFor(); }; sing = (v) => { if (!now?.title) return false; setWords(v); if (v) show(); return true; };
    $('bgWords').onclick = () => setWords(!want); for (const [id, d] of [['bgLess', -0.5], ['bgMore', 0.5]]) $(id).onclick = () => { shift += d; line = -2; follow(); };
    const show = () => { if (!now?.title || $('big').open) return; bigOf = ''; const from = $('muArt').getBoundingClientRect(); enlarge(); $('big').showModal(); line = -2; beat(); const to = $('bgArt').getBoundingClientRect(); if (from.width && to.width && !matchMedia('(prefers-reduced-motion: reduce)').matches) $('bgArt').animate([{ transformOrigin: '0 0', transform: `translate(${from.left - to.left}px,${from.top - to.top}px) scale(${from.width / to.width})` }, { transformOrigin: '0 0', transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' }); };
    big = (v) => { if (v) show(); else $('big').close(); return !!now?.title; };
    $('muCover').onclick = show; $('bgClose').onclick = () => $('big').close(); $('big').onclick = (e) => { if (e.target === $('big') || e.target === $('bgArt')) $('big').close(); };
    const draw = () => { $('music').hidden = !now?.title; if (!now?.title && $('big').open) $('big').close(); if (!now) return; $('muTitle').textContent = now.title; $('muBy').textContent = [now.artist, now.name].filter(Boolean).join(' · '); $('music').classList.toggle('on', now.playing); $('muPlay').setAttribute('aria-label', now.playing ? 'Pause' : 'Lecture');
      if (now.art !== art) { art = now.art; $('muCover').hidden = !art; if (art) $('muArt').src = pic(art); } if ($('big').open) enlarge(); };
    api.onMusic((s) => { if (s?.time) return setClock(s.time); const other = !s || !now || s.title !== now.title || s.artist !== now.artist; if (other) clock = { pos: 0, at: performance.now(), playing: !!s?.playing }; else if (s.playing !== clock.playing) setClock({ pos: time() - shift, playing: s.playing }); now = s; draw(); });
    for (const [id, c] of [['muPrev', 'prev'], ['muPlay', 'toggle'], ['muNext', 'next'], ['bgPrev', 'prev'], ['bgPlay', 'toggle'], ['bgNext', 'next']]) $(id).onclick = () => api.music('command', c);
    const fill = (s) => { now = s.now; if (s.time) setClock(s.time); draw(); $('muService').replaceChildren(new Option(`Automatique (${s.services.find((x) => x.id === s.auto).name})`, ''), ...s.services.map((x) => new Option(x.name, x.id))); $('muService').value = s.service; $('spOff').hidden = s.spotify; $('spOn').hidden = !s.spotify; $('spBack').textContent = s.back; $('muMac').hidden = !s.mac; $('muLog').hidden = !s.report; };
    $('musicOpen').onclick = async () => { $('spMsg').textContent = ''; fill(await api.music('state')); $('tunes').showModal(); }; $('tunesClose').onclick = () => $('tunes').close(); $('muService').onchange = async () => fill(await api.music('service', $('muService').value));
    $('spForm').onsubmit = async (e) => { e.preventDefault(); $('spMsg').textContent = 'Accepte dans la page qui vient de s’ouvrir…'; const r = await api.music('connect', $('spId').value); $('spMsg').textContent = r.error || 'Spotify est connecté.'; if (r.services) fill(r); if (r.ok) $('spId').value = ''; };
    $('spOut').onclick = async () => { fill(await api.music('disconnect')); $('spMsg').textContent = ''; }; $('muLog').onclick = () => api.openLog('applemusic'); $('spDash').onclick = () => window.open('https://developer.spotify.com/dashboard');
    setTimeout(() => api.music('state').then(fill, console.error), 2500);
  }
  return { order, run, mount, get now() { return now; }, set now(v) { now = v; } };
})();
if (typeof module !== 'undefined') module.exports = tune;
