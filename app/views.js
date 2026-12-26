// Les trois espaces, côte à côte dans les étoiles : Discuter, Coder, Images. Passer de l'un à l'autre fait glisser la scène.
const views = (() => {
  const chat = { parts: '#hud,#top,#stage,#composer,#under,#hint,#credit,#music', enter() { orb.work(null); $('input').focus(); }, leave() {} };
  const ALL = { chat, code: { parts: 'aside,#work,#assist', ...coder.view }, image: { parts: '#paint', ...painter } }, ORDER = Object.keys(ALL), calm = matchMedia('(prefers-reduced-motion: reduce)');
  let at = 'chat', wanted = 'chat', moving = false;
  const glide = (name, from, to, o) => calm.matches || document.querySelectorAll(ALL[name].parts).forEach((n) => n.animate([{ opacity: +!from, translate: from + 'px' }, { opacity: +!to, translate: to + 'px' }], o));
  async function go(name) {
    wanted = name; if (moving || name === at) return; moving = true; const side = Math.sign(ORDER.indexOf(name) - ORDER.indexOf(at));
    if (name !== 'chat') { if (talk.on) talk.stop(); if (city.at) city.leave(); }
    try { await ALL[name].before?.(); } catch (e) { console.error(e); }
    drawer(false); glide(at, 0, -side * 90, { duration: 420, easing: 'ease-in', fill: 'forwards' });
    await orb.travel(side, () => {
      const old = at; at = name; ALL[old].leave(); orb.work(null); document.body.classList.toggle('coder', name === 'code'); document.body.classList.toggle('painter', name === 'image'); document.querySelector('main').classList.toggle('coding', name === 'code'); ALL[name].enter();
      document.querySelectorAll(Object.values(ALL).map((v) => v.parts).join()).forEach((n) => n.getAnimations().forEach((a) => a.effect?.getTiming().fill === 'forwards' && a.cancel()));
      glide(name, side * 90, 0, { duration: 620, delay: 90, easing: 'cubic-bezier(.15,.8,.3,1)', fill: 'backwards' }); refresh();
    });
    moving = false; ALL[at].sphere?.(); if (wanted !== at) go(wanted); // changé d'avis pendant le voyage
  }
  document.querySelectorAll('[data-view]').forEach((b) => { b.onclick = () => go(b.dataset.view); });
  return { go, get at() { return at; } };
})();
tune.mount();
