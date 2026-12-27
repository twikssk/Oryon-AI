// Ce que montre la petite fenêtre. Elle s'en va toute seule quand c'est fini, sauf si la souris est dessus ou si on écrit.
(() => {
  const $ = (id) => document.getElementById(id), text = $('text'), root = document.documentElement; let s = {}, over = false, quiet = 0, wait = 9000, key = '', ear = true, heard = false, tall = 0;
  const HEX = /^#[0-9a-f]{6}$/i, name = (k) => String(k || '').replace(/Control|CommandOrControl/i, 'Ctrl').replace(/Alt/i, /Mac/.test(navigator.platform) ? 'Option' : 'Alt').replace(/Shift/i, 'Maj').replace(/Space/i, 'Espace').replace(/\+/g, ' + ');
  const plain = (t) => String(t || '').replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/^\s*#+\s+/gm, '').replace(/^\s*[-*+]\s+/gm, '• ').replace(/\*\*|__|`/g, '').replace(/\n\s*\n/g, '\n').trim();
  const rest = () => { quiet = performance.now(); $('left').style.transform = 'scaleX(0)'; };
  function size() { const h = $('box').offsetHeight + 12; if (h !== tall) { tall = h; mini.act('size', h); } }
  let odd = 0; setInterval(() => { const h = $('box').offsetHeight + 12; if (!document.hidden && h < 615 && innerHeight < h - 1) mini.act('size', h + (odd ^= 1)); }, 250); // la fenêtre n'a pas suivi : on redemande
  function draw() {
    const r = plain(s.reply), busy = s.busy || s.speaking, done = !!(r || s.error || s.code) && !s.busy; document.body.dataset.mode = s.mode || 'idle'; root.style.setProperty('--lv', s.level || 0);
    const line = s.error || r || (s.busy ? s.note || (s.ask ? 'Je réfléchis…' : '') : ''), box = $('reply'), low = box.scrollHeight - box.scrollTop - box.clientHeight < 30; $('ask').hidden = !s.ask; $('ask').textContent = s.ask || ''; const full = s.code && !s.error ? `${line}${line ? '\n' : ''}Le code est dans Oryon.` : line; box.hidden = !full; if (box.textContent !== full) { box.textContent = full; if (low) box.scrollTop = box.scrollHeight; } box.className = s.error ? 'bad' : !r && s.busy ? 'wait' : ''; $('more').hidden = !(done && (s.code || s.show));
    text.placeholder = s.on ? (/^(?:Dis « OK|$)/.test(s.line || '') ? (heard || !key ? 'Je t’écoute…' : `Parle, ou ${name(key)} pour écrire`) : s.mode === 'speak' ? 'Je te réponds…' : /^Je t’écoute/.test(s.line) && !heard && key ? `Parle, ou ${name(key)} pour écrire` : s.line.replace(', parle normalement.', '…')) : !s.ask && s.line && /micro|voix/i.test(s.line) ? s.line : 'Écris ta question'; $('ball').setAttribute('aria-label', s.on ? 'Arrêter d’écouter' : 'Parler');
    if (s.ask) heard = true; wait = heard ? Math.min(30000, 7000 + (s.on ? 0 : r.length * 45)) : 12000; if (busy || (s.on && s.mode !== 'listen')) rest(); size();
  }
  mini.onState((n) => {
    if (n.fresh) { s = {}; heard = false; key = n.key; ear = n.ear; text.value = ''; for (const [k, v] of [['--accent', n.accent], ['--warm', n.warm]]) if (HEX.test(v || '')) root.style.setProperty(k, v); const b = $('box'); b.style.animation = 'none'; void b.offsetWidth; b.style.animation = ''; rest(); tall = 0; return draw(); }
    if (n.focus) { text.focus(); return rest(); } const was = JSON.stringify([s.line, s.reply, s.ask]); s = n; if (was !== JSON.stringify([n.line, n.reply, n.ask])) rest(); draw();
  });
  setInterval(() => { // le temps qui reste avant de s'en aller
    if (document.hidden) return; if (over || (document.hasFocus() && (text.value || !heard))) return rest(); const t = performance.now() - quiet; $('left').style.transform = heard && t > 1500 ? `scaleX(${Math.max(0, 1 - t / wait)})` : 'scaleX(0)'; if (t > wait) { quiet = Infinity; mini.act('hide'); }
  }, 120);
  $('form').onsubmit = (e) => { e.preventDefault(); const t = text.value.trim(); if (!t) return; text.value = ''; heard = true; rest(); mini.act('ask', t); };
  text.oninput = () => { rest(); if (s.on && text.value) mini.act('write'); }; text.onfocus = () => { if (s.on && s.mode === 'listen') mini.act('write'); };
  $('ball').onclick = () => { rest(); mini.act(s.busy && !s.on ? 'stop' : 'mic'); }; $('open').onclick = $('see').onclick = () => mini.act('open'); $('shut').onclick = () => mini.act('hide');
  addEventListener('keydown', (e) => { if (e.key === 'Escape') mini.act('hide'); }); document.addEventListener('mouseenter', () => { over = true; }); document.addEventListener('mouseleave', () => { over = false; rest(); });
})();
