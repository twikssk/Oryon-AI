// Conversation vocale : micro -> texte -> réponse -> voix. talk.on = mode mains libres actif.
const talk = (() => {
  const $ = (id) => document.getElementById(id);
  let on = false, listening = false, ctx, stream, mic, node, out, meter, lang = 'fr', other = '', timer;
  // L'endroit où l'on parle : Discuter, ou Coder (code.js) qui donne sa propre ligne de message et répond à sa façon
  let room = null; const H = () => room?.el || $('hint');
  function place(r) { if (r === room) return; if (on) stop(); H().textContent = ''; room = r; if (asleep) hint(HINT); }
  let queue = [], playing = null, seq = 0, waiting = new Map(), epoch = 0;
  const wakes = new Set(); // réveille une lecture en attente de texte quand on la coupe

  // Couper la parole : le micro reste ouvert pendant la réponse. Dès qu'on entend parler, la voix se met en pause ;
  // on décide ensuite d'après les mots : vraie phrase = on y répond, bruit ou écho de sa propre voix = elle reprend.
  let held = false, unhold, echoes = 0, spoken = [], endedAt = 0, talkedAt = 0, fedAt = 0;
  const guarding = () => on && !listening && settings.barge && echoes < 3;
  const words = (t) => t.toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
  function isEcho(text) {
    const mine = new Set(words(spoken.join(' '))), w = words(text);
    return mine.size > 0 && w.filter((x) => mine.has(x)).length / w.length > 0.7;
  }
  const HUSH = /^(st[eo]pp?e?|arr[êe]te(-toi| toi)?|tais-toi|tais toi|chut|silence|attends?|une seconde|c[’']est bon|ok stop|wait|shut up|be quiet|para|basta|cállate)( (stop|arr[êe]te|attends?|s[’']il te pla[iî]t|merci))*$/i;
  const cutHint = () => hint(guarding() ? 'Parle pour me couper.' : 'Clique sur le noyau pour me couper.');
  function hold() {
    held = true; clearTimeout(unhold); out?.suspend(); speechSynthesis.pause();
    orb.set({ mode: 'listen' }); hint('Je t’entends…');
  }
  function release() { // fausse alerte : la réponse reprend là où elle en était
    clearTimeout(unhold); if (!held) return; held = false; out?.resume(); speechSynthesis.resume();
    if (!listening) { orb.set({ mode: playing ? 'speak' : 'think' }); playing ? cutHint() : hint('Je réfléchis…'); }
  }
  async function barge(m) { // une phrase est arrivée pendant qu'il réfléchissait ou parlait
    clearTimeout(nap); if (!m.text && m.called) return interrupt(); // « OK Oryon » pendant qu'il parle
    if (!m.text) return release();
    if (isEcho(m.text) && !room?.order(m.text)) { echoes++; return release(); }
    if (room && busy && !HUSH.test(m.text.replace(/[.!?…,¡]+/g, ' ').replace(/\s+/g, ' ').trim())) { release(); return hint('Je finis d’abord ce code. Dis « arrête » pour couper.'); } // un mot en l'air ne doit pas arrêter le code en cours d'écriture
    echoes = 0; const cut = playing ? spoken.at(-1) : '';
    await interrupt();
    const said = m.text.replace(/[.!?…,¡]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/^(\S+)( \1)+$/i, '$1'); // « Stop stop stop » = « Stop »
    if (!HUSH.test(said)) converse({ ...m, cut });
  }

  let watch = null; // essai de voix en cours dans les réglages
  // Sous-titres, si l'option est activée : ce que tu dis en couleur, ce qu'il dit en blanc.
  const title = (t, mine) => { if (settings.titles && on && !tale) { hint(t); H().className = t ? (mine ? 'mine' : 'said') : ''; } };
  // Une description (« c'est quoi la Joconde ? ») reste écrite sous l'objet tant qu'elle est lue, et un peu après : les petits messages attendent
  let tale = '', later = '', taleEnd = 0; const hint = (t) => { if (tale) { later = t; return watch?.(t); } H().textContent = t; H().className = ''; watch?.(t); };
  function telling(t, after = 0) { clearTimeout(taleEnd); if (after) { taleEnd = setTimeout(telling, after, ''); return; } const was = tale; tale = t || ''; if (tale) { later = ''; H().textContent = tale; H().className = 'tale'; } else if (was) { H().className = ''; if (H().textContent === was) H().textContent = on ? later : ''; } }
  function speaker() {
    if (out) return;
    out = new AudioContext(); meter = out.createAnalyser(); meter.connect(out.destination);
  }
  function level(an) {
    const w = new Float32Array(an.fftSize); an.getFloatTimeDomainData(w);
    return Math.min(1, Math.sqrt(w.reduce((s, v) => s + v * v, 0) / w.length) * 6);
  }
  function listen() {
    if (!on) return;
    if (performance.now() - fedAt > 400) api.voice({ type: 'reset' }); // micro resté ouvert : on garde le début de ta phrase
    clearTimeout(nap); if (woken) nap = setTimeout(sleepAgain, 12000); // réveillé à la voix : il se rendort si tu ne dis plus rien
    listening = true; orb.set({ mode: 'listen' }); hint('Je t’écoute, parle normalement.');
  }

  // Veille : micro ouvert, mais seul « OK Oryon » est cherché, et tout reste sur la machine.
  let asleep = false, earOk = false, woken = null, last = null, nap, retry = 0;
  const HINT = 'Dis « OK Oryon » pour me parler.';
  const BYE = /^(?:(?:ok|non|merci|bon|allez) )*(?:c est tout|ce sera tout|c est bon merci|au revoir|a plus tard|mets toi en veille|rendors toi|stop oryon|that s all|goodbye)(?: (?:merci|oryon|orion|pour le moment|pour l instant))*$/;
  function chime(up) {
    speaker(); if (out.state === 'suspended') out.resume();
    const t = out.currentTime + 0.02;
    (up ? [660, 990] : [520, 390]).forEach((f, i) => {
      const o = out.createOscillator(), g = out.createGain(), a = t + i * 0.09;
      o.frequency.value = f; g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(0.09, a + 0.015); g.gain.exponentialRampToValueAtTime(0.0008, a + 0.22);
      o.connect(g).connect(out.destination); o.start(a); o.stop(a + 0.25);
    });
  }
  // « mmh-mmh » : il a entendu son nom
  function mhm() { speaker(); if (out.state === 'suspended') out.resume(); const x = hum(out.sampleRate), b = out.createBuffer(1, x.length, out.sampleRate), s = out.createBufferSource(), g = out.createGain(); b.copyToChannel(x, 0); s.buffer = b; g.gain.value = 0.32; s.connect(g).connect(out.destination); s.start(); }
  function standby() { // au démarrage et quand le réglage change
    if (!settings.wake) { asleep = false; api.voice({ type: 'sleep', on: false }); if (!on) { closeMic(); if (H().textContent === HINT) hint(''); } return; }
    if (on || asleep) return;
    api.voice({ type: 'load', fr: settings.voiceFr }); if (!earOk) api.voice({ type: 'ear' });
    if (earOk) opened();
  }
  function doze() {
    if (on || !settings.wake || !earOk || !ctx) return false;
    asleep = true; listening = false; api.voice({ type: 'sleep', on: true }); if (!H().textContent) hint(HINT); return true;
  }
  function again() { if (settings.wake && !on && retry++ < 5) setTimeout(standby, 5000 * retry); } // micro débranché ou moteur tombé
  async function wake(m) {
    asleep = false; retry = 0; woken = { home: !current }; api.warm(settings.model);
    if (busy && !room) { hush(); api.stop(busy.id); while (busy) await new Promise((r) => setTimeout(r, 20)); }
    // Rappelé peu après : on reprend la même discussion.
    if (!room && !current && last && Date.now() - last.at < 10 * 60e3 && chats.includes(last.chat)) { current = last.chat; drawAll(); }
    enter(); mhm();
    listen(); if (m.text) converse(m);
  }
  function sleepAgain() { chime(false); stop(); }

  // Réécouter la dernière phrase autrement ; et détourner ce qui est entendu, pour l'apprentissage de la voix
  let more = null, capture = null; const relisten = () => new Promise((done) => { more = done; setTimeout(() => { if (more === done) { more = null; done([]); } }, 9000); api.voice({ type: 'again' }); });
  function teach(f) { capture = f; api.voice({ type: 'teaching', on: !!f }); if (!f) api.voice({ type: 'names', list: ouie.names }); if (f) on ? listen() : start(); else if (on) stop(); }
  async function start() {
    woken = null; asleep = false; api.voice({ type: 'sleep', on: false }); enter(); hint('Préparation…');
    api.voice({ type: 'load', fr: settings.voiceFr }); api.warm(settings.model);
  }
  function enter() {
    on = true; echoes = 0; if (room) return room.state(true); $('stage').classList.add('voice'); document.body.classList.add('voice'); stageLight(); $('talk').ariaLabel = $('talk').title = 'Arrêter'; $('talk').className = 'rec';
  }
  async function opened() { // moteur vocal prêt
    if (ctx) { if (on && !listening && !busy && !playing) listen(); else if (!on) doze(); return; }
    if ((!on && !(settings.wake && earOk)) || opening) return;
    opening = true;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, ...(settings.mic && { deviceId: { ideal: settings.mic } }) } });
      ctx = new AudioContext({ sampleRate: 16000 });
      await ctx.audioWorklet.addModule('capture.js');
    } catch (e) { console.error(e); if (!on) { closeMic(); return again(); } stop(); return hint('Micro inaccessible. Autorise-le dans les réglages de confidentialité.'); }
    finally { opening = false; }
    if (!on && !settings.wake) return closeMic();
    stream.getAudioTracks()[0].onended = () => { closeMic(); if (on) stop('Le micro a été débranché.'); again(); };
    mic = ctx.createMediaStreamSource(stream); node = new AudioWorkletNode(ctx, 'capture');
    const an = ctx.createAnalyser(); mic.connect(an); mic.connect(node);
    node.port.onmessage = (e) => { if (asleep || listening || guarding()) { fedAt = performance.now(); api.voice({ type: 'pcm', samples: e.data }); if (listening || held) orb.set({ level: level(an) }); } };
    on ? listen() : doze();
  }
  let opening = false;
  function closeMic() {
    asleep = false; stream?.getTracks().forEach((t) => t.stop()); ctx?.close(); ctx = stream = null; listening = false; }
  // Choix du micro, et un essai de cinq secondes qui dit si le son arrive bien
  async function mics() {
    const s = $('sMic'), l = (await navigator.mediaDevices.enumerateDevices().catch(() => [])).filter((d) => d.kind === 'audioinput' && !['default', 'communications', ''].includes(d.deviceId));
    s.replaceChildren(new Option('Celui de l’ordinateur', ''), ...l.map((d, i) => new Option(d.label.replace(/ \([0-9a-f]{4}:[0-9a-f]{4}\)$/i, '') || `Micro ${i + 1}`, d.deviceId))); if (settings.mic && !l.some((d) => d.deviceId === settings.mic)) s.add(new Option('Micro débranché', settings.mic)); s.value = settings.mic;
  }
  async function tryMic() {
    const b = $('tryMic'), bar = $('micBar'), say = (t) => { $('micMsg').textContent = t; }; if (b.disabled) return; b.disabled = true; let st, c;
    try {
      st = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, ...($('sMic').value && { deviceId: { exact: $('sMic').value } }) } }); mics2();
      c = new AudioContext(); const an = c.createAnalyser(), w = new Float32Array(an.fftSize); c.createMediaStreamSource(st).connect(an); bar.hidden = false; say('Parle normalement pendant cinq secondes…'); const all = [];
      for (const end = performance.now() + 5000; performance.now() < end;) { await new Promise((r) => setTimeout(r, 50)); an.getFloatTimeDomainData(w); const v = Math.sqrt(w.reduce((s, x) => s + x * x, 0) / w.length); all.push(v); bar.firstChild.style.width = Math.min(100, v * 500) + '%'; }
      all.sort((x, y) => x - y); const loud = all[Math.floor(all.length * 0.9)], calm = all[Math.floor(all.length * 0.1)];
      say(loud < 0.004 ? 'Je n’entends rien. Choisis un autre micro, ou vérifie qu’il n’est pas coupé.' : loud < 0.02 ? 'Je t’entends faiblement. Rapproche-toi, ou monte le volume du micro dans Windows.' : calm > loud / 3 ? 'Je t’entends, mais il y a beaucoup de bruit autour.' : 'Je t’entends bien.');
    } catch (e) { console.error(e); say('Ce micro ne marche pas. Choisis-en un autre.'); } finally { st?.getTracks().forEach((t) => t.stop()); c?.close(); bar.hidden = true; b.disabled = false; }
  }
  const mics2 = async () => { const v = $('sMic').value; await mics(); $('sMic').value = v; }; // les noms n'apparaissent qu'une fois le micro autorisé
  function remic() { if (on) stop(); closeMic(); }
  function stop(text = '') { telling(''); if (on && busy && !room) api.stop(busy.id); on = false; if (room) { room.state(false); woken = null; } $('stage').classList.remove('voice'); document.body.classList.remove('voice'); stageLight(); title(''); hush(); clearTimeout(nap); H().textContent = ''; if (!doze()) closeMic();
    if (woken) { last = { chat: current, at: Date.now() }; if (woken.home) { current = null; drawAll(); } woken = null; }
    $('talk').ariaLabel = $('talk').title = 'Parler'; $('talk').className = ''; orb.set({ mode: 'idle' }); hint(text || (asleep ? HINT : '')); }

  // ---------- lecture ----------
  function plain(md) {
    return md.replace(/```[\s\S]*?(```|$)/g, '\n').replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/https?:\/\/\S+/g, '')
      .replace(/^\s*(#+|[-*+]|>|\d+\.)\s+/gm, '').replace(/^\s*\|?[-:| ]+\|\s*$/gm, '').replace(/[*_`~|]/g, ' ')
      .replace(/[\p{Extended_Pictographic}\u{fe0f}\u{200d}]/gu, '');
  }
  // Lecture au fil de l'eau : push() ajoute du texte, chaque phrase finie part à la voix aussitôt.
  const request = (text, sid, fr, force) => new Promise((done) => { const id = ++seq; waiting.set(id, done); api.voice({ type: 'speak', id, text, lang, other, sid, fr: fr ?? settings.voiceFr, force }); });
  function reader(sid = settings.voice, fr, force) {
    hush(); const me = epoch;
    let raw = '', taken = 0, first = true, ended = false, wake = () => {};
    const clips = [];
    // Position après la prochaine phrase complète, ou -1. La première peut s'arrêter à une virgule pour démarrer plus vite.
    function cut() {
      const rest = raw.slice(taken), fence = rest.indexOf('```');
      if (fence === 0) { const close = rest.indexOf('```', 3); return close < 0 ? (ended ? rest.length : -1) : close + 3; }
      const text = fence > 0 ? rest.slice(0, fence) : rest, min = first ? 12 : 45;
      const re = first ? /[.!?…](?=\s)|[。！？，]|\n|[,;:](?=\s)/g : /[.!?…](?=\s)|[。！？]|\n/g;
      for (let m; (m = re.exec(text));) { const at = m.index + 1; if (at >= (/[,;:，]/.test(m[0]) ? 28 : /[。！？，]/.test(m[0]) ? 5 : min)) return at; }
      return fence > 0 ? fence : ended && text.length ? text.length : -1;
    }
    function feed() {
      for (let n; (n = cut()) > 0;) {
        const t = plain(raw.slice(taken, taken + n)).replace(/\s+/g, ' ').trim(); taken += n;
        if (/[\p{L}\p{N}]/u.test(t)) { clips.push([t, request(t, sid, fr, force)]); first = false; }
      }
      wake();
    }
    const done = (async () => {
      for (let i = 0; ; i++) {
        while (i >= clips.length && !ended && me === epoch) await new Promise((r) => { wake = r; });
        if (i >= clips.length || me !== epoch) break;
        if (!i) { speaker(); if (!held) { await out.resume(); listening = false; if (on && !settings.titles) cutHint(); } listening = false; }
        const a = await clips[i][1];
        if (me !== epoch) break;
        if (!held) { orb.set({ mode: 'speak' }); title(clips[i][0]); } spoken = [...spoken.slice(-1), clips[i][0]];
        if (a.samples) { watch?.(a.why ? `Cette voix n’a pas pu se charger (${a.why}). Tu entends la voix commune.` : 'Lecture…', a.why ? 'bad' : ''); const lit = mots.play(H(), clips[i][0], a, () => out.currentTime); await play(a, me); lit?.(); }
        else if (a.error) { hint(`Voix indisponible : ${a.error}`.slice(0, 110)); break; }
        else if (!(await system(clips[i][0], a.lang))) { hint('Pas de voix pour cette langue, la réponse reste écrite.'); break; }
      }
      endedAt = performance.now(); if (me === epoch) orb.set({ mode: 'idle' });
      return me === epoch; // faux si on a été coupé
    })();
    wakes.add(() => wake());
    return { push(t) { if (me === epoch) { raw += t; feed(); } }, end() { ended = true; if (me === epoch) feed(); return done; } };
  }
  const play = (a, me) => new Promise((done) => {
    const b = out.createBuffer(1, a.samples.length, a.rate); b.copyToChannel(a.samples, 0);
    const s = out.createBufferSource(); s.buffer = b; s.connect(meter);
    clearInterval(timer); timer = setInterval(() => held || orb.set({ level: level(meter) }), 40);
    playing = { stop() { s.onended = null; s.stop(); done(); } };
    s.onended = () => { clearInterval(timer); playing = null; done(); }; s.start();
  });
  // Dernier recours : une voix installée dans Windows pour cette langue.
  const system = (text, l) => new Promise((done) => {
    const v = speechSynthesis.getVoices().find((x) => x.lang.toLowerCase().startsWith(l));
    if (!v) return done(false);
    const u = new SpeechSynthesisUtterance(text); u.voice = v; u.lang = v.lang; u.onend = u.onerror = () => { playing = null; done(true); };
    playing = { stop() { speechSynthesis.cancel(); done(true); } }; speechSynthesis.speak(u);
  });
  function hush() {
    epoch++; clearTimeout(unhold); if (held) { held = false; speechSynthesis.resume(); }
    if (seq) api.voice({ type: 'quiet', before: seq }); // inutile de préparer la suite d'une réponse coupée
    for (const w of wakes) w(); wakes.clear(); mots.stop(); clearInterval(timer); playing?.stop(); playing = null; if (out?.state === 'suspended') out.resume();
  }

  async function converse(m) {
    if (!on || !listening) return;
    clearTimeout(nap);
    if (m.text && m.text.trim().length > 3) telling('');
    if (!m.text || /^(?:[hm]+|hu+m+|mh+m*|mm+-?h*m+)(?:[ .,!?…-]+(?:[hm]+|hu+m+|mh+m*))*[ .!?…]*$/i.test(m.text.trim())) return listen(); // rien, ou son propre « mmh-mmh » repris par le micro
    if (settings.wake && BYE.test(m.text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, ' ').trim())) return sleepAgain();
    if (talkedAt < endedAt + 300 && isEcho(m.text) && !room?.order(m.text)) return listen(); // fin de sa propre phrase
    listening = false; spoken = []; if (m.lang) lang = m.lang; const aloud = async (t) => { const r = reader(settings.voice, undefined, 'fr'); r.push(t); if (await r.end() && on) listen(); };
    if (room) { const where = room; hint('Je réfléchis…'); let a = ''; try { a = await where.turn(m.text); } catch (e) { console.error('voix, code', e); a = 'Je n’ai pas réussi. Réessaie.'; } if (!on || room !== where) return; if (!a) return listen(); const r = reader(); r.push(a); if (await r.end() && on && room === where) listen(); return; }
    if (!busy) { const g = await ouie.hear(m.text, { spoken: true, again: relisten, wait: () => hint('Je cherche ce que tu veux dire…') }).catch((e) => { console.error(e); return { text: m.text }; }); if (!on) return; if (g.say) { hint(g.say); return aloud(g.say); } if (g.guess) { m = { ...m, text: g.text }; hint(`J’ai compris : ${g.guess}`); } }
    if (scene.order(m.text)?.alone) {
      const ord = scene.order(m.text), tales = ord?.any?.about || ord?.ask, { say, spoken: told, none } = await scene.run(m.text); if (!on) return; if (!none) { if (tales) current = null; // la suite de la conversation parle de ce qui vient d'apparaître
      if (!say) return listen();
      const r = reader(settings.voice, undefined, 'fr'); if (told) telling(say); r.push(told || trade.aloud(say)); const heard = await r.end(); if (told) telling(tale, heard ? 15000 : 1); if (heard && on) listen(); return; }
    }
    settings.titles ? title(m.text, true) : hint('Je réfléchis…');
    const r = reader();
    const reply = await sendMessage(m.text, { spoken: true, heard: m.lang || lang, cut: m.cut, onText: r.push });
    const whole = await r.end();
    if (!on || !whole) return;
    listen();
    // Rien ne s'affiche en vocal : on signale seulement ce qui ne peut pas se dire.
    const error = current?.messages.at(-1)?.error;
    if (error) hint(error); else if (/```/.test(reply)) hint('Il y a du code : clique sur le carré pour le voir.');
  }
  // Coupe la voix et la réponse en cours, puis réécoute.
  async function interrupt() {
    hush(); if (busy) { api.stop(busy.id); while (busy) await new Promise((r) => setTimeout(r, 20)); }
    on ? listen() : orb.set({ mode: 'idle' });
  }
  api.onVoice((m) => {
    if (m.type === 'ready') { api.voice({ type: 'names', list: ouie.names }); if (on) opened(); else if (earOk) opened(); }
    else if (m.type === 'ear') { if (m.error) return console.error('OK Oryon :', m.error); earOk = true; if (settings.wake && !on) opened(); }
    else if (m.type === 'called') { if (asleep) { orb.set({ mode: 'listen', level: 0.5 }); api.warm(settings.model); } }
    else if (m.type === 'nocall') { if (asleep) orb.set({ mode: 'idle' }); }
    else if (m.type === 'wake') { if (asleep) wake(m); }
    else if (m.type === 'progress') (on || watch) && hint(m.percent == null ? `${m.label}…` : `${m.label} : ${m.percent} %`);
    else if (m.type === 'talking' && !listening) {
      if (m.on && guarding()) { talkedAt = performance.now(); hold(); }
      else if (!m.on && held) { clearTimeout(unhold); unhold = setTimeout(release, 1500); }
    }
    else if (m.type === 'transcribing' && held) clearTimeout(unhold);
    else if (m.type === 'talking') { if (m.on) clearTimeout(nap); if (m.on) talkedAt = performance.now(); hint(m.on ? 'Je t’entends…' : 'Je t’écoute, parle normalement.'); }
    else if (m.type === 'transcribing' && listening) { orb.set({ mode: 'think' }); hint('Je transcris…'); }
    else if (m.type === 'again') { more?.(m.texts || []); more = null; }
    else if (m.type === 'heard' && capture) { listening = false; capture(m.text || ''); }
    else if (m.type === 'heard') listening ? converse(m) : guarding() ? barge(m) : release();
    else if (m.type === 'audio') { waiting.get(m.id)?.(m); waiting.delete(m.id); }
    else if (m.type === 'error') { console.error(m.message); if (!on && !watch) return again(); stop(`Voix indisponible : ${m.message}`.slice(0, 110)); }
    else if (m.type === 'exit') { for (const d of waiting.values()) d({ error: 'le moteur vocal s’est arrêté' }); waiting.clear(); earOk = false; if (!on) closeMic(); setTimeout(again, 0); if (on) stop('Le moteur vocal s’est arrêté.'); else if (watch) hint('Voix indisponible : le moteur vocal s’est arrêté.'); }
  });
  $('tryMic').onclick = tryMic;
  $('talk').onclick = () => (on ? stop() : start());
  $('stage').onclick = (e) => { if ((playing || (on && busy)) && !e.target.closest('button, a') && getSelection().isCollapsed) interrupt(); };
  // Lit un texte, puis reprend l'écoute si la conversation vocale est active.
  async function read(md, sid, fr, force) { const r = reader(sid, fr, force); r.push(md); if (await r.end()) listen(); }
  // Bouton « Écouter » : dit ce qui se passe, car le premier essai télécharge la voix.
  async function preview(button, text, sid, fr, force) {
    const out = $('voiceMsg'), show = (t, cls = '') => { out.textContent = t; out.className = cls; };
    if (button.dataset.on) { hush(); return; }
    for (const b of [$('try'), $('tryFr')]) { delete b.dataset.on; b.textContent = 'Écouter'; }
    hush(); button.dataset.on = 1; button.textContent = 'Arrêter'; show('Préparation de la voix…');
    let bad = false;
    const mine = watch = (t, cls) => { if (watch === mine && t && !/^(Clique sur|Parle pour|Je t)/.test(t)) { bad = cls === 'bad' || /indisponible|Pas de voix|arrêté/.test(t); show(t, bad ? 'bad' : ''); } };
    api.voice({ type: 'retry' });
    await read(text, sid, fr, force);
    if (watch !== mine) return; // un autre essai a pris la suite
    watch = null; delete button.dataset.on; button.textContent = 'Écouter';
    if (!bad) show('');
    else { const b = el('button', '', 'Voir le détail'); b.type = 'button'; b.onclick = () => api.openLog('voix'); out.append(' ', b); }
  }
  // Langue de la prochaine réponse ; « once » : autre langue qui peut y apparaître (une traduction, par exemple).
  function speakIn(l, once = '') {
    if (l) lang = l; other = once || (lang !== settings.lang ? settings.lang : '');
    api.voice({ type: 'also', lang }); // au micro, cette langue devient normale aussi pour les phrases courtes
  }
  const pause = () => { hush(); clearTimeout(nap); listening = false; };
  setTimeout(standby, 6000); // après l'affichage et le démarrage du modèle
  return { place, toggle: () => (on ? stop() : start()), stop: () => { if (on) stop(); }, get tale() { return tale; }, teach, listen0: () => listen(), mics, remic, get speaking() { return !!playing || !!(on && busy); }, standby, speakIn, preview, read, reader, pause, listen, get on() { return on; } };
})();
