// Placé en tête de la page à l'essai : note les erreurs, puis joue au visiteur (touches, clics, saisies).
(() => {
  const list = [], add = (msg, line, file) => { msg = String(msg).slice(0, 300); if (list.length < 8 && !/play\(\)|user (?:gesture|interaction)|AudioContext|NotAllowedError|Failed to fetch|NetworkError|ERR_|Load failed|WebGL|permission|ResizeObserver|Script error/i.test(msg) && !list.some((e) => e.msg === msg)) list.push({ msg, line, file }); };
  addEventListener('error', (e) => { if (e.error || e.message) add(e.message, e.lineno, e.filename); }, true); addEventListener('unhandledrejection', (e) => add(e.reason?.message || e.reason, 0, ''));
  window.alert = () => {}; window.confirm = () => true; window.prompt = (_t, d) => d ?? '3'; window.open = () => null; window.print = () => {};
  const nap = (n) => new Promise((r) => setTimeout(r, n)), key = (k, t) => { const o = { key: k === ' ' ? ' ' : k, code: k === ' ' ? 'Space' : k.length === 1 ? 'Key' + k.toUpperCase() : k, keyCode: { ' ': 32, Enter: 13, ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40 }[k] || 65, bubbles: true, cancelable: true }; (document.activeElement || document.body || document).dispatchEvent(new KeyboardEvent(t, o)); };
  const seen = (n) => { const r = n.getBoundingClientRect(); return r.width > 2 && r.height > 2 && !n.disabled; };
  globalThis.__essai = async () => {
    await nap(500); const full = () => !!document.body && (document.body.innerText.trim().length > 0 || !!document.querySelector('canvas,svg,img,video,input,button,textarea,select') || document.body.children.length > 2);
    for (const n of [...document.querySelectorAll('input:not([type=file]):not([type=hidden]),textarea')].slice(0, 6)) try { if (/checkbox|radio/.test(n.type)) n.click(); else if (!n.value) { n.value = n.type === 'number' || n.type === 'range' ? '3' : n.type === 'date' ? '2026-01-15' : n.type === 'email' ? 'a@b.fr' : 'essai'; n.dispatchEvent(new Event('input', { bubbles: true })); n.dispatchEvent(new Event('change', { bubbles: true })); } } catch { /* champ particulier */ }
    const hit = async () => { for (const n of [...document.querySelectorAll('button,[onclick],[role=button]')].filter(seen).slice(0, 10)) { n.click(); await nap(70); } };
    await hit(); for (let i = 0; i < 2; i++) for (const k of ['Enter', ' ', 'ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp']) { key(k, 'keydown'); key(k, 'keypress'); await nap(60); key(k, 'keyup'); }
    const c = document.querySelector('canvas'); if (c) for (const t of ['pointerdown', 'mousedown', 'mousemove', 'pointerup', 'mouseup', 'click']) { const r = c.getBoundingClientRect(); c.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2 })); }
    await hit(); await nap(900); if (!list.length && !full()) list.push({ msg: 'la page reste vide : rien ne s’affiche', line: 0, file: '' }); return list;
  };
})();
