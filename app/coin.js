// La mini-sphère, côté appli : reçoit ce qu'on lui demande, répond avec la même discussion et la même voix, et raconte à la petite fenêtre ce qui se passe.
globalThis.coin = (() => {
  let up = false, keep = null, since = 0, mine = null, timer = 0, said = '', answer = '', ours = false, sent = '', hidden = false, old = '';
  const scenery = () => (bourse.open ? 'graphique' : orb.vehicle ? `${orb.vehicle.kind}|${orb.vehicle.seed}|${orb.vehicle.color}` : [orb.body, orb.place?.n].filter(Boolean).join('|')); // ce qui est affiché dans l'appli : un bouton y mène si ça vient de changer
  const tell = (s) => { const k = JSON.stringify(s); if (k === sent) return; sent = k; api.mini('state', s); };
  function look() {
    if (!up) return; const l = current?.messages || [], m = l.at(-1), q = l.at(-2), live = m?.role === 'assistant' && q?.role === 'user' && q.at >= since, code = live && /```/.test(m.content || '');
    tell({ mode: orb.mode, level: Math.round((orb.level || 0) * 20) / 20, on: talk.on, busy: !!busy || ours, speaking: talk.speaking, line: $('hint').textContent, ask: live ? q.content : said, reply: live ? (m.content || '').replace(/```[\s\S]*?(?:```|$)/g, ' ').trim() : answer || (talk.on ? talk.tale : ''), note: live ? m.note || '' : '', error: live ? m.error || '' : '', code, show: !!scenery() && scenery() !== old });
  }
  function start(o) {
    up = true; old = scenery(); since = Date.now(); said = answer = sent = ''; hidden = !o.seen; if (hidden) orb.pause(true); // la grande sphère ne tourne pas pour rien
    if (!talk.on) { keep = { chat: current }; if (!busy) { current = mine && Date.now() - mine.at < 10 * 60e3 && chats.includes(mine.chat) ? mine.chat : null; drawAll(); } if (o.ear) $('talk').click(); } else keep = null;
    clearInterval(timer); timer = setInterval(look, 90); look();
  }
  function end(stay) {
    if (!up) return; up = false; clearInterval(timer); if (hidden && !city.at) orb.pause(false); const was = current; if (talk.on) $('talk').click(); else talk.pause();
    if (was && was.messages.some((m) => m.at >= since)) mine = { chat: was, at: Date.now() }; if (keep) { if (stay) { if (was) { current = was; drawAll(); } } else { current = keep.chat && chats.includes(keep.chat) ? keep.chat : null; drawAll(); } } keep = null;
  }
  async function ask(text) {
    text = text.trim(); if (!text || !up) return; if (talk.on) $('talk').click(); if (busy || ours) { answer = 'Je finis déjà une réponse. Redemande-moi dans un instant.'; return look(); }
    said = text; answer = ''; old = scenery(); since = Date.now(); ours = true; look(); const h = $('hint'), before = h.textContent, i = $('input'), draft = i.value;
    try {
      i.value = text; await send(); const l = current?.messages || []; if (!(l.at(-1)?.role === 'assistant' && l.at(-2)?.at >= since)) answer = h.textContent && h.textContent !== before ? h.textContent : canSend() ? 'C’est fait.' : 'Il me manque un modèle pour répondre. Ouvre Oryon pour en choisir un.';
    } catch (e) { console.error(e); answer = 'Ça n’a pas marché. Réessaie.'; } finally { ours = false; i.value = draft; grow(); look(); }
  }
  api.onMini((m) => {
    if (m.type === 'open') start(m); else if (m.type === 'close') end(m.keep); else if (m.type === 'ask') ask(m.text); else if (m.type === 'write') { if (talk.on && !busy) $('talk').click(); }
    else if (m.type === 'mic') { if (!busy || talk.on) $('talk').click(); } else if (m.type === 'stop') { talk.pause(); if (busy) api.stop(busy.id); }
  });
  // « OK Oryon » pendant que l'appli est cachée : la mini-sphère montre qu'il a entendu
  new MutationObserver(() => { if (!up && document.body.classList.contains('voice')) api.mini('wake'); }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  return { get up() { return up; } };
})();
