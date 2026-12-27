// La fenêtre de l'aide partout : on choisit, on lit, on remplace.
(() => {
  const $ = (id) => document.getElementById(id), ACTS = [['corriger', 'Corriger'], ['ameliorer', 'Améliorer'], ['traduire', 'Traduire'], ['resumer', 'Résumer'], ['expliquer', 'Expliquer'], ['repondre', 'Répondre']], HEX = /^#[0-9a-f]{6}$/i;
  let last = null, out = '', busy = false, tall = 0, lang = 'anglais'; const NAME = Object.fromEntries(ACTS);
  const size = () => { const h = $('box').offsetHeight + 12; if (h !== tall) { tall = h; aide.act('size', h); } };
  let odd = 0; setInterval(() => { const h = $('box').offsetHeight + 12; if (!document.hidden && h < 655 && innerHeight < h - 1) aide.act('size', h + (odd ^= 1)); }, 250); // la fenêtre n'a pas suivi : on redemande
  const view = (r) => { $('pick').hidden = r; $('result').hidden = !r; };
  function menu() { view(false); busy = false; document.body.classList.remove('busy'); $('title').textContent = 'Que faire de ce texte ?'; $('where').textContent = ''; ($('own').hidden ? $('extra') : $('own')).focus(); size(); }
  function go(act) {
    const own = $('own').hidden ? undefined : $('own').value, extra = $('extra').value.trim(); if (own !== undefined && !own.trim()) return $('own').focus(); if (act === 'libre' && !extra) return; last = { act, extra: act === 'libre' || act === 'repondre' ? extra : '', lang, own };
    out = ''; view(true); busy = true; document.body.classList.add('busy'); $('title').textContent = act === 'libre' ? extra : act === 'traduire' ? `Traduire en ${lang}` : NAME[act]; $('out').className = 'wait'; $('out').textContent = 'Je m’en occupe…'; $('note').hidden = true; $('ends').hidden = false; ends(false); size(); aide.act('work', last);
  }
  function ends(ready, swap, first) { $('swap').hidden = !ready || !swap; $('copy').hidden = $('again').hidden = !ready; $('swap').className = first ? 'main' : ''; $('copy').className = first && swap ? '' : 'main'; $('back').textContent = busy ? 'Arrêter' : 'Retour'; if (ready) (swap && first ? $('swap') : $('copy')).focus(); }
  // Les mots changés sont surlignés : on voit ce qui a été corrigé
  function marked(a, b) {
    const x = a.match(/\s+|[^\s]+/g) || [], y = b.match(/\s+|[^\s]+/g) || []; if (x.length * y.length > 4e6) return [document.createTextNode(b)]; const n = x.length, m = y.length, t = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1)); for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) t[i][j] = x[i] === y[j] ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]);
    const l = []; let i = 0, j = 0; while (j < m) { if (i < n && x[i] === y[j]) { l.push(document.createTextNode(y[j])); i++; j++; } else if (i < n && t[i + 1][j] >= t[i][j + 1]) i++; else { if (/^\s+$/.test(y[j])) l.push(document.createTextNode(y[j])); else { const k = document.createElement('mark'); k.textContent = y[j]; l.push(k); } j++; } } return l;
  }
  aide.on((s) => {
    if (s.open) {
      for (const [k, v] of [['--accent', s.accent], ['--warm', s.warm]]) if (HEX.test(v || '')) document.documentElement.style.setProperty(k, v); lang = s.lang; tall = 0; $('extra').value = $('own').value = ''; const none = !s.size; $('own').hidden = !none; const q = $('quote'); q.className = none ? 'why' : ''; q.textContent = none ? s.why || 'Je ne vois pas de texte sélectionné. Sélectionnes-en un puis refais le raccourci, ou colle-le ici.' : s.text.replace(/\s+/g, ' ').trim();
      $('acts').replaceChildren(...ACTS.map(([k, n], i) => { const b = document.createElement('button'), d = document.createElement('kbd'); d.textContent = i + 1; b.type = 'button'; b.append(d, n); b.onclick = () => go(k); if (k !== 'traduire') return b; const w = document.createElement('div'), c = document.createElement('select'); w.className = 'tr'; c.setAttribute('aria-label', 'Langue de la traduction'); for (const x of s.langs) c.add(new Option(x, x, false, x === lang)); c.onchange = () => { lang = c.value; go('traduire'); }; w.append(b, c); return w; })); return menu();
    }
    if (s.blur) { if ($('result').hidden && !$('own').value) aide.act('hide'); return; }
    if (s.busy) { $('where').textContent = s.where; $('note').hidden = !s.note; $('note').textContent = s.note || ''; return size(); }
    if (s.failed) { $('note').hidden = false; $('note').textContent = `Je n’ai pas pu le mettre à la place. Le texte est copié : fais ${/Mac/.test(navigator.platform) ? 'Cmd' : 'Ctrl'} + V où tu veux.`; return size(); }
    if (s.part != null) { if (!busy) return; out = s.part; const b = $('out'), low = b.scrollHeight - b.scrollTop - b.clientHeight < 30; if (out) { b.className = ''; b.textContent = out; } if (low) b.scrollTop = b.scrollHeight; return size(); }
    busy = false; document.body.classList.remove('busy'); if (s.error) { $('out').className = 'bad'; $('out').textContent = s.error; ends(false); $('again').hidden = false; return size(); }
    if (s.done != null) { out = s.done; const b = $('out'); b.className = ''; if (s.before && s.before === out) { b.textContent = 'Aucune faute trouvée, ton texte est bon.'; ends(false); $('back').focus(); return size(); } b.replaceChildren(...(s.before ? marked(s.before, out) : [document.createTextNode(out)])); if (s.cut) { $('note').hidden = false; $('note').textContent = 'La réponse a été coupée, elle était trop longue.'; } b.scrollTop = 0; ends(true, s.swap, s.first); size(); }
  });
  $('form').onsubmit = (e) => { e.preventDefault(); go('libre'); }; $('own').oninput = size; $('shut').onclick = () => aide.act('hide'); $('copy').onclick = () => aide.act('copy', out); $('swap').onclick = () => aide.act('swap', out); $('again').onclick = () => { if (last) { const x = $('extra').value; $('extra').value = last.extra; go(last.act); $('extra').value = x; } }; $('back').onclick = () => { aide.act('stop'); menu(); };
  addEventListener('keydown', (e) => { if (e.key === 'Escape') return aide.act('hide'); if ($('pick').hidden || e.ctrlKey || e.altKey || e.metaKey || e.target === $('own') || $('extra').value) return; const i = +e.key; if (i >= 1 && i <= ACTS.length) { e.preventDefault(); go(ACTS[i - 1][0]); } });
})();
