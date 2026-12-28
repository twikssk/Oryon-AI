// « Bonjour » et le prénom en haut de l'accueil. Un clic sur le prénom le change ; il reste sur ce PC, dans les réglages.
globalThis.bonjour = (() => {
  const box = el('div'), word = el('span'), who = el('button'), field = el('input'); let open = false; const tidy = (t) => String(t || '').replace(/\s+/g, ' ').trim().slice(0, 30);
  box.id = 'bonjour'; who.type = 'button'; field.maxLength = 30; field.placeholder = 'Ton prénom'; field.spellcheck = false; field.autocomplete = 'off'; field.setAttribute('aria-label', 'Ton prénom'); box.append(word, who); document.body.append(box);
  const hi = () => { const h = new Date().getHours(); return h >= 18 || h < 5 ? 'Bonsoir' : 'Bonjour'; };
  function draw() {
    if (!settings) return; const n = tidy(settings.user); const h = hi() + (n || open ? '' : ' !'); if (word.textContent !== h) word.textContent = h; box.classList.toggle('away', !!(orb.body || orb.vehicle || orb.place)); if (open) return;
    const t = n || 'Comment tu t’appelles ?'; if (who.textContent !== t) { who.textContent = t; who.classList.toggle('ask', !n); who.title = n ? 'Changer ton prénom' : 'Écrire ton prénom'; who.setAttribute('aria-label', n ? `${n}, changer ton prénom` : 'Écrire ton prénom'); }
  }
  const wide = () => { field.style.width = Math.max(9, field.value.length + 2) + 'ch'; };
  async function end(ok) { if (!open) return; open = false; const n = tidy(field.value); field.replaceWith(who); if (ok && n !== tidy(settings.user)) await set(n); draw(); $('input').focus(); }
  async function set(n) { settings = (await api.saveSettings({ user: tidy(n) })).settings; draw(); }
  who.onclick = () => { open = true; field.value = tidy(settings.user); wide(); who.replaceWith(field); field.focus(); field.select(); };
  field.oninput = wide; field.onblur = () => end(true); field.onkeydown = (e) => { e.stopPropagation(); if (e.isComposing) return; if (e.key === 'Enter') { e.preventDefault(); end(true); } else if (e.key === 'Escape') { e.preventDefault(); end(false); } };
  setInterval(draw, 400); draw(); return { draw, set };
})();
