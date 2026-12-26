// Coller (ou glisser) des images dans la discussion : vignettes au-dessus de la barre, puis envoi avec le message.
const pieces = (() => {
  const MAX = 4, SIDE = 1600, urls = new Map();
  const here = () => !document.body.classList.contains('coder') && !document.body.classList.contains('painter') && !document.querySelector('dialog[open]');
  const url = (id) => { if (!urls.has(id)) urls.set(id, api.pics('read', id).catch(() => '')); return urls.get(id); };
  // Ramenée à une taille raisonnable : assez nette pour lire du texte, assez légère pour le modèle
  async function shrink(file) {
    if (file.size > 60e6) throw new Error('trop lourde'); const b = await createImageBitmap(file), k = Math.min(1, SIDE / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(b.width * k)); c.height = Math.max(1, Math.round(b.height * k));
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high'; g.drawImage(b, 0, 0, c.width, c.height); b.close();
    const out = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.92)); return { bytes: new Uint8Array(await out.arrayBuffer()), w: c.width, h: c.height };
  }
  // Une barre d'images : celle de Discuter, et celle de Coder
  function tray(boxId, inputId, say, warn) {
  let list = [], working = 0;
  function draw() {
    $(boxId).hidden = !list.length && !working;
    $(boxId).replaceChildren(...list.map((p) => {
      const box = el('span'), img = el('img'), x = el('button', '', '×'); img.src = p.url; img.alt = 'Image à envoyer'; x.type = 'button'; x.ariaLabel = x.title = 'Retirer cette image';
      x.onclick = () => { list = list.filter((q) => q !== p); api.pics('remove', p.id); draw(); $(inputId).focus(); }; box.append(img, x); return box;
    }), ...Array.from({ length: working }, () => el('span', 'wait'))); refresh();
  }
  async function add(files) {
    files = [...files]; const room = MAX - list.length - working; if (files.length > room) say(`${MAX} images au maximum par message.`);
    for (const f of files.slice(0, Math.max(0, room))) {
      working++; draw();
      try { const { bytes, w, h } = await shrink(f), id = await api.pics('add', bytes); urls.set(id, api.pics('read', id)); list.push({ id, w, h, url: await url(id) }); } catch (e) { console.error(e); say('Je n’arrive pas à ouvrir cette image. Essaie en PNG ou en JPEG.'); }
      working--; draw();
    }
    $(inputId).focus(); if (!list.length) return;
    const s = await api.models('sees', settings.model).catch(() => null); if (s?.ok === false && list.length) say(warn(s));
  }
  function take() { const l = list.map(({ id, w, h }) => ({ id, w, h })); list = []; draw(); return l; }
  // Remet des images déjà envoyées, pour refaire la demande
  async function put(images) { for (const i of images.slice(0, MAX)) if (!list.some((p) => p.id === i.id)) list.push({ ...i, url: await url(i.id) }); draw(); }
  return { add, take, put, get any() { return list.length > 0; }, get busy() { return working > 0; } };
  }
  const talkTray = tray('pieces', 'input', (t) => { $('hint').textContent = t; }, (s) => (s.other ? `Ce modèle ne voit pas les images : ${picker.label(s.other)} répondra à ce message.` : s.text)), codeTray = tray('askPieces', 'ask', (t) => { $('codeMsg').textContent = t; }, (s) => (s.other ? `Ce modèle ne voit pas les images : ${picker.label(s.other)} répondra à ce message.` : s.text));
  const inCode = () => document.body.classList.contains('coder') && !document.querySelector('dialog[open]');
  addEventListener('paste', (e) => {
    const coding = inCode(), box = $(coding ? 'ask' : 'input'), at = e.target.closest?.('input,textarea,[contenteditable]') || box; if (!(coding || here()) || (at !== box && !(coding && at.isContentEditable))) return;
    const files = [...e.clipboardData.files].filter((f) => f.type.startsWith('image/')); if (!files.length || e.clipboardData.getData('text/plain').trim()) return; // un texte copié de Word arrive aussi en image
    e.preventDefault(); (coding ? codeTray : talkTray).add(files);
  });
  // Dans la discussion : à taille fixe, pour que le texte ne saute pas quand elles arrivent
  function show(images) {
    const box = el('span', 'pics'); box.append(...images.map((i) => {
      const b = el('button'), img = el('img'), k = Math.min(1, 300 / i.w, 220 / i.h); b.type = 'button'; b.ariaLabel = b.title = 'Agrandir'; img.alt = 'Image envoyée'; img.style.width = Math.max(60, Math.round(i.w * k)) + 'px'; img.style.aspectRatio = `${i.w}/${i.h}`;
      url(i.id).then((u) => { if (u) img.src = u; else img.alt = 'Image introuvable'; }); b.onclick = async () => { $('zoomImg').src = await url(i.id); $('zoom').showModal(); }; b.append(img); return b;
    })); return box;
  }
  $('zoom').onclick = () => $('zoom').close();
  // Aucun modèle ne voit les images : au lieu d'un mur, deux façons d'en avoir un, puis « Réessayer » avec la même image
  function blind(again) {
    const box = el('div', 'made blind'), b = (t, f, c = '') => { const x = el('button', c, t); x.type = 'button'; x.onclick = f; return x; }, acts = el('div', 'madeActs');
    const go = async (f) => { await picker.open(); f?.(); };
    box.append(el('b', '', 'Il te faut un modèle qui voit les images'), el('small', '', 'Une seule fois suffit. Si c’est un message d’erreur, tu peux aussi copier son texte et le coller ici.'));
    acts.append(b('Installer qwen3.5:9b (environ 7 Go)', () => go(() => picker.pull('qwen3.5:9b')), 'primary'), b('Clé gratuite, rien à installer', () => go(() => { $('keyList').scrollIntoView({ block: 'start' }); $('orKey').focus({ preventScroll: true }); })), b('Réessayer', async () => { const s = await api.models('sees', settings.model).catch(() => null); if (s?.ok === false && !s.other && picker.keyed) { await picker.choose('auto'); await picker.fill(); } again(); })); box.append(acts); return box;
  }
  return { blind, put: talkTray.put, add: talkTray.add, take: talkTray.take, show, here, inCode, code: codeTray, get any() { return talkTray.any; }, get busy() { return talkTray.busy; } };
})();
