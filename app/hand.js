// Souris et pavé tactile sur les planètes : glisser pour tourner, molette ou pincement pour zoomer, clic pour choisir.
(() => {
  // Seulement quand une planète est affichée, et hors des boutons, menus, fenêtres et du texte d'une discussion.
  const free = (e) => (orb.body || orb.vehicle) && !city.at && !document.body.classList.contains('coder') && !document.body.classList.contains('painter') && !(current && !document.body.classList.contains('voice'))
    && !e.target.closest?.('button, a, input, textarea, select, label, dialog, aside, form, #menu, #banner, #hud, #top, #corner, #under, #atelier, [popover]');
  let grip = null, dragged = false, asked = false, against = 0;
  const cursor = (c) => { if (document.body.dataset.hand !== c) document.body.dataset.hand = c; };

  addEventListener('pointerdown', (e) => {
    dragged = false; if (e.button || !free(e)) return;
    const hit = orb.pick(e.clientX, e.clientY); if (!hit) return;
    grip = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now(), vx: 0, vy: 0, turn: hit.centre, id: e.pointerId }; e.preventDefault();
  });
  addEventListener('pointermove', (e) => {
    if (grip && e.pointerId === grip.id) {
      if (!dragged && Math.hypot(e.clientX - grip.x0, e.clientY - grip.y0) < 5) return;
      dragged = true; if (!grip.turn) return;
      const now = performance.now(), dt = Math.max(1, now - grip.t) / 1000, dx = e.clientX - grip.x, dy = e.clientY - grip.y, k = Math.min(1, dt * 18);
      orb.drag(dx, dy); grip.vx += (dx / dt - grip.vx) * k; grip.vy += (dy / dt - grip.vy) * k; Object.assign(grip, { x: e.clientX, y: e.clientY, t: now }); cursor('grabbing'); return;
    }
    if (asked || e.pointerType === 'touch') return; asked = true;
    requestAnimationFrame(() => { asked = false; const ok = !grip && free(e), hit = ok && orb.pick(e.clientX, e.clientY); names.hover(hit && !(hit.centre && orb.mark(e.clientX, e.clientY)) ? hit.body : '', e.clientX, e.clientY); if (!grip) cursor(!hit ? '' : hit.centre && !orb.mark(e.clientX, e.clientY) ? 'grab' : 'pointer'); });
  });
  const drop = (e) => {
    if (!grip || e.pointerId !== grip.id) return; const g = grip; grip = null; cursor('');
    if (dragged && g.turn && performance.now() - g.t < 60) orb.fling(Math.max(-2500, Math.min(2500, g.vx)), Math.max(-2500, Math.min(2500, g.vy)));
  };
  addEventListener('pointerup', drop); addEventListener('pointercancel', drop);
  // Un glissé ne doit pas compter comme un clic (qui couperait la parole).
  addEventListener('click', (e) => {
    if (dragged) { dragged = false; e.stopPropagation(); return; }
    if (!free(e) || talk.speaking) return; // pendant qu'il parle, cliquer sert à le couper
    const hit = orb.pick(e.clientX, e.clientY); if (!hit) return;
    const town = hit.centre && orb.mark(e.clientX, e.clientY); if (town) return void scene.dive(town); // clic sur une ville : on y descend
    if (hit.body === 'voiture') { if (atelier.open) { atelier.click(e.clientX, e.clientY); return; } orb.doors(!orb.opened); return; } // clic sur la voiture : ses portes
    if (!hit.centre) scene.go(hit.body); else if (hit.body === 'terre') scene.visit(hit.lat, hit.lon);
  }, true);
  addEventListener('wheel', (e) => {
    if (!free(e)) return; e.preventDefault(); if (city.justLeft) return; // l'élan de la molette ne doit pas éloigner aussi le globe
    const step = e.deltaMode ? e.deltaY * 30 : e.deltaY; // un pincement arrive comme une molette avec Ctrl, en plus petit
    const full = orb.zoom(Math.exp(-Math.max(-160, Math.min(160, step)) * (e.ctrlKey ? 0.012 : 0.0022)), e.clientX, e.clientY);
    // Au plus près du globe, continuer à zoomer fait entrer dans la ville la plus proche
    against = full ? against + Math.min(160, Math.abs(step)) * (e.ctrlKey ? 6 : 1) : 0;
    if (against > 260) { against = 0; const hit = orb.pick(e.clientX, e.clientY); if (hit?.centre) scene.dive(scene.closest(hit.lat, hit.lon)); }
  }, { passive: false });
})();
