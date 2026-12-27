// Les mots s'allument pendant qu'Oryon les dit. Les voix ne donnent pas l'instant de chaque mot : on le déduit du son, silences compris, et de la longueur des mots.
globalThis.mots = (() => {
  const flat = (t) => String(t).replace(/œ/g, 'oe').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '');
  // Les syllabes d'un nombre dit en français
  const TEENS = [1, 1, 1, 1, 2, 1, 1, 2, 2, 2], TENS = [0, 0, 1, 1, 2, 2, 2];
  function count(n) {
    if (n < 10) return 1; if (n < 20) return TEENS[n - 10]; if (n < 70) return TENS[Math.floor(n / 10)] + (n % 10 ? 1 : 0); if (n < 80) return 2 + TEENS[n - 70]; if (n < 90) return 2 + (n % 10 ? 1 : 0); if (n < 100) return 2 + TEENS[n - 90];
    for (const u of [1e9, 1e6, 1000, 100]) if (n >= u) { const q = Math.floor(n / u); return (q > 1 || u > 1000 ? count(q) : 0) + (u > 1000 ? 2 : 1) + (n % u ? count(n % u) : 0); } return 1;
  }
  // Combien de temps un mot prend, à peu près : ses syllabes, les nombres et les sigles comptent plus que leurs lettres
  function weight(w) {
    if (/\d/.test(w)) { const h = /^\D*(\d{1,2})\s?h\s?(\d{0,2})/i.exec(w), extra = /[%€$£]/.test(w) ? 2 : 0; if (h) return count(+h[1]) + 1 + (+h[2] ? count(+h[2]) : 0); return (w.match(/\d+/g) || []).reduce((a, d, k) => a + (k ? 1 : 0) + (d.length > 9 ? d.length : count(+d)), extra); }
    if (/^[%€$£]+$/.test(w)) return 2; const l = w.replace(/[^\p{L}]/gu, ''); let v = 0;
    if (/^\p{Lu}{2,5}$/u.test(l)) v += l.length; else if (l) { const f = l.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase(), s = (f.replace(/(?<=..)(?:e|es|ent)$/, '').match(/[aeiouy]+/g) || []).length; v += Math.max(0.55, s) + f.length * 0.05; } return v || 0;
  }
  // Pour chaque mot, le moment où il commence, en secondes
  function times(samples, rate, words) {
    const H = Math.round(rate / 100), N = Math.floor(samples.length / H), e = new Float32Array(N); for (let i = 0; i < N; i++) { let s = 0; for (let k = i * H; k < (i + 1) * H; k++) s += samples[k] * samples[k]; e[i] = Math.sqrt(s / H); }
    const top = [...e].sort((a, b) => b - a)[Math.floor(N * 0.1)] || 0, loud = Array.from(e, (v) => v > top * 0.07); for (let i = 0; i < N;) { if (loud[i]) { i++; continue; } let k = i; while (k < N && !loud[k]) k++; if (i && k < N && k - i < 9) loud.fill(true, i, k); i = k; } // moins de 90 ms : une consonne, pas une pause
    const spoken = []; loud.forEach((v, i) => { if (v) spoken.push(i / 100); }); const all = words.map(weight), sum = all.reduce((a, b) => a + b, 0); if (!spoken.length || !sum) return words.map((_, i) => (i * samples.length) / rate / words.length); let c = 0; return all.map((v) => { const t = spoken[Math.min(spoken.length - 1, Math.floor((c / sum) * spoken.length))]; c += v; return t; });
  }
  let live = null, seen = { node: null, text: '', at: 0 };
  const stop = () => { if (live) cancelAnimationFrame(live.raf); live = null; };
  function dress(node) { // le texte garde exactement les mêmes lettres : le reste de l'appli peut continuer à le comparer
    let box = node.firstElementChild?.classList.contains('mots') && node.firstElementChild; if (box) return [...box.querySelectorAll('i')]; const text = node.textContent; box = document.createElement('span'); box.className = 'mots';
    for (const p of text.split(/(\s+)/)) { if (!p) continue; if (/^\s/.test(p)) { box.append(p); continue; } const i = document.createElement('i'); i.textContent = p; box.append(i); } node.replaceChildren(box); return [...box.querySelectorAll('i')];
  }
  // text : ce que dit le son qui démarre. clock : l'heure du son, qui s'arrête aussi quand on le coupe
  function play(node, text, a, clock) {
    stop(); const shown = node.textContent; if (!shown || !a?.samples?.length) return; const said = text.split(/\s+/).filter((w) => flat(w)), here = shown.split(/\s+/).filter(Boolean), keys = here.map(flat), first = said.map(flat); if (!said.length) return;
    let from = seen.node === node && seen.text === shown ? seen.at : 0, at = -1; for (const s of from ? [from, 0] : [0]) { for (let i = s; i < keys.length && at < 0; i++) if (keys[i] && keys[i] === first[0] && (first.length < 2 || [keys[i + 1], keys[i + 2]].includes(first[1]))) at = i; if (at >= 0) break; } if (at < 0) return; // autre chose est écrit : on n'y touche pas
    const T = times(a.samples, a.rate, said), map = []; let k = at; for (let j = 0; j < said.length; j++) { let hit = -1; for (let q = k; q < Math.min(keys.length, k + 4); q++) if (keys[q] === first[j]) { hit = q; break; } if (hit >= 0) k = hit; map.push(k); k = Math.min(keys.length - 1, k + (hit >= 0 ? 1 : 0)); }
    const spans = dress(node), t0 = clock() + 0.03, end = Math.min(keys.length, map.at(-1) + 1); seen = { node, text: shown, at: end }; let last = -1; spans.forEach((s, i) => { s.className = i < at ? 'dit' : ''; });
    const me = (live = { raf: 0 }), tick = () => { if (live !== me || !spans[0].isConnected) return; const t = clock() - t0; let j = -1; while (j + 1 < T.length && T[j + 1] <= t + 0.04) j++; if (j >= 0 && map[j] !== last) { last = map[j]; for (let i = at; i < end; i++) spans[i].className = i < last ? 'dit' : i === last ? 'dit la' : ''; } me.raf = requestAnimationFrame(tick); }; tick();
    return () => { if (live !== me) return; stop(); for (let i = 0; i < end; i++) if (spans[i].isConnected) spans[i].className = 'dit'; }; // la phrase est finie
  }
  return { play, stop, times, weight };
})();
if (typeof module !== 'undefined') module.exports = globalThis.mots;
