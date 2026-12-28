// Où en est la chanson ? Chaque appli de musique le dit à sa façon à Windows : une mesure datée, parfois ancienne, arrondie ou en retard.
// On garde une seule valeur : le décalage entre l'heure de la machine et la position dans le titre.
// Apple Music pour Windows : une mesure toutes les 1,025 s environ, arrondie à la seconde du dessous, et qui donne la position qu'il avait à la mesure PRÉCÉDENTE. Prise telle quelle, elle a une seconde de retard.
// Seules les mesures dues à un événement (début d'un titre, reprise) disent la position du moment. Relevés du projet afterglow (oweber3, licence MIT), vérifiés avec le son lui-même.
const TICK = 1.025, START = 0.04;
const SEEN = 225; // on regarde deux fois par seconde : le changement date en moyenne d'un quart de seconde
const APPLE = /applemusic/i;
module.exports = () => {
  let song = '', off = null, held = 0, playing = false, last = null, end = 0, win = [], whole = 0, back = 0, sent = null, born = 0, odd = [], gone = null, aim = null, hold = null;
  const at = (now) => { const p = playing && off != null ? off + now / 1000 : held; return Math.max(0, end > 0 ? Math.min(end, p) : p); };
  // r : { song, app, pos, end, upd, now, playing } ; upd = quand l'appli a donné cette position, now = quand on l'a lue (en ms)
  // Fourchette du décalage que permet une mesure d'Apple Music ; [] si elle n'apprend rien
  function apple(r, prev, when) {
    const t = when / 1000, before = prev && prev.song === r.song && prev.upd > 9e11 ? prev.upd / 1000 : 0, gap = before ? t - before : 9; if (gap < 0.3) return [r.pos - t - 0.2, r.pos + 1 - t - 0.2]; // la barre qu'on fait glisser dans Apple Music : position du moment, le son repart 0,2 s après
    return gap < 1.3 ? [r.pos - before, r.pos + 1 - before] : [r.pos - t, r.pos + 1 - t + TICK];
  }
  const cross = (l) => [Math.max(...l.map((x) => x[0])), Math.min(...l.map((x) => x[1]))], far = (a, b) => Math.max(a[0] - b[1], b[0] - a[1], 0);
  function pushApple(r, prev, when, now) {
    const t = when / 1000; if (r.end > 0) end = r.end;
    if (!r.playing) { const p = playing && off != null ? off + (r.upd !== prev?.upd ? t : (now - SEEN) / 1000) : held; held = off != null && Math.abs(p - r.pos) < 2.2 ? p : r.pos + 0.5; playing = false; win = []; odd = []; return say(now); }
    if (!playing) { playing = true; const at0 = prev && r.upd !== prev.upd ? t : (now - SEEN) / 1000; if (off != null || held > 0 || r.pos === 0) { if (r.pos === 0 && held < 1.5) { off = START - t; born = t; win = [[off - 0.12, off + 0.12]]; } else { off = (Math.abs(held - r.pos) < 2.2 ? held : r.pos + 0.5) - at0; win = [[off - 0.3, off + 0.3]]; } } else { win = [[r.pos - t, r.pos + 1 - t + TICK]]; off = (win[0][0] + win[0][1]) / 2; } odd = []; return say(now); }
    const w = apple(r, prev, when);
    if (gone && now < gone.until && far(w, [gone.off, gone.off]) < 0.6 && far(w, [off, off]) > 0.4) return say(now); // encore l'ancienne position, juste après un saut ou un changement de titre
    if (born && r.pos === 0 && t - born > 1.7 && t - born < 6 && prev && prev.upd / 1000 - born > 1.05) { off = 0.08 - prev.upd / 1000; win = [[off - 0.15, off + 0.15]]; born = prev.upd / 1000; return say(now); } // le son est parti en retard
    const all = cross(win), d = win.length ? far(w, all[0] <= all[1] ? all : [(all[0] + all[1]) / 2, (all[0] + all[1]) / 2]) : 0;
    if (d > 0.12) { odd.push(w); if (odd.length > 1 && far(odd.at(-1), odd.at(-2)) > 0.15) odd = [w]; const early = born && t - born < 5; if (odd.length < (early && d < 2 ? 4 : d > 3 ? 1 : 2)) return say(now); win = odd.slice(); odd = []; const c = cross(win); off = (c[0] + c[1]) / 2; return say(now); }
    odd = []; win.push(w); if (win.length > 45) win.shift(); const c = cross(win); if (c[0] <= c[1]) { const mid = (c[0] + c[1]) / 2; off = born || aim ? Math.min(c[1], Math.max(c[0], off)) : mid; } return say(now);
  }
  // On vient de demander à l'appli d'aller à cet endroit : c'est la mesure la plus sûre qui soit
  function jump(pos, now, at0 = now) { gone = playing && off != null ? { off, until: now + 3000 } : null; hold = { off: pos - (at0 + 200) / 1000, until: at0 + 3500, playing }; if (playing) { off = hold.off; win = [[off - 0.35, off + 0.35]]; aim = true; } else held = pos; born = 0; odd = []; whole = 0; return say(now); }
  function push(r) {
    const now = r.now, dated = r.upd > 9e11 && r.upd <= now + 1500, when = dated ? Math.min(r.upd, now) : now, prev = last, old = prev && r.pos === prev.pos && r.upd === prev.upd && r.end === prev.end; last = r;
    // Juste après un saut, l'appli mélange l'ancienne position, la nouvelle, et une courte pause : on garde l'endroit demandé
    if (hold && now < hold.until && hold.playing && r.song === song) { const t = when / 1000; if (!r.playing || r.pos - t < hold.off - 1.9 || r.pos - t > hold.off + 1.9) { last = prev; return null; } } else if (hold && now >= hold.until) hold = null;
    if (r.song !== song) { hold = null; gone = playing && off != null ? { off, until: now + 3000 } : null; const was = off; born = 0; aim = null; odd = []; song = r.song; win = []; whole = 0; back = 0; end = 0; const p = r.pos + (r.playing ? (now - when) / 1000 : 0);
      if (old && !(p < 6)) { off = 0.3 - now / 1000; held = 0; playing = r.playing; return say(now); } // le titre a changé, mais c'est encore la position du précédent
      if (APPLE.test(r.app || '') && r.playing) { if (r.end > 0) end = r.end; const t = when / 1000; playing = true; if (r.pos < 1 || (gone && far([r.pos - t, r.pos + 1 - t + TICK], [was, was]) < 0.6)) { const t0 = r.pos < 1 ? t : now / 1000 - SEEN / 1000; off = START - t0; born = t0; win = [[off - 0.12, off + 0.12]]; if (r.pos >= 1) win = [[off - 0.6, off + 0.6]]; } else { win = [[r.pos - t, r.pos + 1 - t + TICK]]; off = (win[0][0] + win[0][1]) / 2; } return say(now); } // le titre démarre : la position 0 est celle du moment
      off = null; playing = false; held = r.pos; }
    else if (old) { if (r.playing !== playing) { if (playing) held = at(now - SEEN); else off = held - (now - SEEN) / 1000; playing = r.playing; win = []; } return say(now); } // rien de neuf, sauf peut-être pause ou lecture : l'appli ne redate pas toujours sa position
    if (APPLE.test(r.app || '')) return pushApple(r, prev, when, now);
    if (gone && now < gone.until && r.playing && Math.abs(r.pos - when / 1000 - gone.off) < 0.6 && Math.abs(r.pos - when / 1000 - off) > 0.6) return say(now);
    if (r.end > 0) end = r.end; whole = Math.abs(r.pos - Math.round(r.pos)) < 0.015 ? whole + 1 : 0; const coarse = whole > 7;
    if (!r.playing) { const p = at(now); held = coarse && off != null && playing && Math.abs(p - r.pos) < 1.9 ? p : r.pos; playing = false; win = []; return say(now); }
    const again = !playing; if (!again && prev && r.pos === prev.pos && r.song === prev.song) return say(now); // même position redatée : l'appli bégaie, le titre avance quand même
    if (again) { playing = true; win = []; if (coarse && off != null) off = held - when / 1000; }
    const m = (dated && prev && r.upd === prev.upd && r.pos !== prev.pos && r.song === prev.song ? r.pos - now / 1000 : r.pos - when / 1000);
    if (!coarse) { off = m; return say(now); }
    // Position arrondie vers le bas : la vraie est toujours au-dessus, donc la mesure la plus haute est la plus juste
    const d = off == null ? 9 : m - off; if (off != null && d < -1.9 && d > -3.2 && !back) { back = 1; return say(now); } if (Math.abs(d) > 1.9) { win = []; off = null; } back = 0;
    win.push(m); if (win.length > 14) win.shift(); const top = Math.max(...win); if (off == null) off = top + (win.length < 3 ? 0.3 : 0); else if (win.length > 2 || top > off) off = top; return say(now);
  }
  function say(now) { const pos = at(now), g = sent && sent.pos + (sent.playing ? (now - sent.now) / 1000 : 0); if (sent && sent.song === song && sent.end === end && sent.playing === playing && Math.abs(g - pos) < 0.05) return null; sent = { song, end, playing, pos, now }; return { pos, end, playing, now }; }
  return { push, at, jump, get end() { return end; } };
};
