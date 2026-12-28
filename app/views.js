// Les trois espaces, côte à côte dans les étoiles : Discuter, Coder, Images. Passer de l'un à l'autre fait glisser la scène.
const views = (() => {
  const chat = { parts: '#hud,#top,#stage,#composer,#under,#hint,#credit,#music', enter() { orb.work(null); $('input').focus(); }, leave() {} };
  const ALL = { chat, code: { parts: 'aside,#work,#assist', ...coder.view }, image: { parts: '#paint', ...painter } }, ORDER = Object.keys(ALL), calm = matchMedia('(prefers-reduced-motion: reduce)');
  let at = 'chat', wanted = 'chat', moving = false;
  const glide = (name, from, to, o) => calm.matches || document.querySelectorAll(ALL[name].parts).forEach((n) => n.animate([{ opacity: +!from, translate: from + 'px' }, { opacity: +!to, translate: to + 'px' }], o));
  async function go(name) {
    wanted = name; if (moving || name === at) return; moving = true; const side = Math.sign(ORDER.indexOf(name) - ORDER.indexOf(at));
    talk.stop(); if (name !== 'chat') { if (city.at) city.leave(); }
    try { await ALL[name].before?.(); } catch (e) { console.error(e); }
    drawer(false); glide(at, 0, -side * 90, { duration: 420, easing: 'ease-in', fill: 'forwards' });
    await orb.travel(side, () => {
      const old = at; at = name; ALL[old].leave(); orb.work(null); document.body.classList.toggle('coder', name === 'code'); document.body.classList.toggle('painter', name === 'image'); document.querySelector('main').classList.toggle('coding', name === 'code'); ALL[name].enter(); talk.place(name === 'code' ? coder.salle : null);
      document.querySelectorAll(Object.values(ALL).map((v) => v.parts).join()).forEach((n) => n.getAnimations().forEach((a) => a.effect?.getTiming().fill === 'forwards' && a.cancel()));
      glide(name, side * 90, 0, { duration: 620, delay: 90, easing: 'cubic-bezier(.15,.8,.3,1)', fill: 'backwards' }); refresh();
    });
    moving = false; ALL[at].sphere?.(); if (wanted !== at) go(wanted); // changé d'avis pendant le voyage
  }
  // Prod a sa place à elle : même scène que les images, mais ses propres onglets. En revenant sur Images, on retrouve ce qu'on y faisait
  const fondu = () => { if (at === 'image' && !calm.matches) $('paint').animate([{ opacity: 0.2 }, { opacity: 1 }], { duration: 260, easing: 'ease-out' }); };
  document.querySelectorAll('[data-view]').forEach((b) => { b.onclick = () => { if (b.dataset.view === 'image' && painter.mode === 'prod') { painter.setMode(painter.last); fondu(); } go(b.dataset.view); }; });
  // Dans Coder, les deux séparations se glissent : la liste à gauche, la discussion à droite. Double-clic : taille d'origine
  let wide = {}; try { wide = JSON.parse(localStorage['coder-tailles'] || '{}') || {}; } catch { /* tailles d'origine */ }
  const root = document.documentElement.style, fit = () => { for (const [k, v] of [['r', '--cr'], ['l', '--cl']]) if (wide[k] > 0) root.setProperty(v, `${wide[k]}px`); else root.removeProperty(v); }, hold = () => { try { localStorage['coder-tailles'] = JSON.stringify(wide); } catch { /* jusqu'à la fermeture */ } }; fit();
  for (const [k, box] of [['r', document.querySelector('#assist')], ['l', document.querySelector('aside')]]) {
    const g = document.createElement('div'); g.className = `cgrip ${k}`; g.title = 'Glisse pour changer la taille. Double-clic : taille d’origine'; g.tabIndex = 0; g.setAttribute('role', 'separator'); g.setAttribute('aria-orientation', 'vertical'); g.setAttribute('aria-label', k === 'r' ? 'Largeur de la discussion' : 'Largeur de la liste'); box.append(g);
    const put = (v) => { const other = document.querySelector(k === 'r' ? 'aside' : '#assist').getBoundingClientRect().width; wide[k] = Math.round(Math.max(k === 'r' ? 250 : 190, Math.min(v, innerWidth - other - 280))); fit(); };
    g.addEventListener('pointerdown', (e) => { if (e.button) return; e.preventDefault(); const r = box.getBoundingClientRect(), off = e.clientX - (k === 'r' ? r.left : r.right), mv = (q) => put(k === 'r' ? r.right - q.clientX + off : q.clientX - off - r.left), up = () => { g.removeEventListener('pointermove', mv); g.removeEventListener('pointerup', up); g.removeEventListener('pointercancel', up); g.classList.remove('on'); hold(); }; g.classList.add('on'); g.setPointerCapture(e.pointerId); g.addEventListener('pointermove', mv); g.addEventListener('pointerup', up); g.addEventListener('pointercancel', up); });
    g.addEventListener('dblclick', () => { delete wide[k]; fit(); hold(); }); g.addEventListener('keydown', (e) => { if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return; e.preventDefault(); put(box.getBoundingClientRect().width + (e.key === 'ArrowLeft' ? 1 : -1) * (k === 'r' ? 1 : -1) * 20); hold(); });
  }
  document.querySelectorAll('[data-prod]').forEach((b) => { b.onclick = () => { drawer(false); if (painter.mode !== 'prod') { painter.setMode('prod'); fondu(); } go('image'); }; });
  return { go, get at() { return at; } };
})();
tune.mount();
