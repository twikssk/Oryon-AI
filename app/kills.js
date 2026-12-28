// Reconnaître tes kills dans une partie de Valorant : en haut à droite, chaque kill s'affiche sur une ligne verte (le tueur) puis rouge (la victime), et les tiennes ont un liseré et un portrait à fond jaune.
globalThis.kills = (() => {
  const W = 720, H = 320, LIGNE = 34;
  // La zone à lire dans l'image, ramenée à la taille d'un écran 1080p : l'affichage est collé à droite, quel que soit le format
  const zone = (w, h) => { const u = h / 1080; return [w - 740 * u, 52 * u, W * u, H * u]; };
  const vert = (r, g, b) => g > 80 && g >= r && g >= b && b > r && (g - r) / g > 0.2 && (b - r) / (g - r) > 0.42, rouge = (r, g, b) => r > 140 && r - g > 70 && r - b > 45 && g < 150;
  // d : les pixels de la zone (RGBA). Rend les lignes où c'est toi qui tues, avec l'empreinte de la victime
  function lire(d, min = 0.45) { // min : l'exigence, plus basse quand on sait déjà quoi chercher

    const T = new Uint8Array(W * H); for (let i = 0, k = 0; k < T.length; i += 4, k++) { const r = d[i], g = d[i + 1], b = d[i + 2]; T[k] = vert(r, g, b) ? 1 : rouge(r, g, b) ? 2 : r > 125 && g > 125 && Math.min(r, g) - b > 45 && Math.abs(r - g) < 42 ? 3 : 0; }
    const somme = (y0, c, a, b, s) => { const A = new Float32Array(W + 1), n = Math.ceil((b - a) / s); for (let x = 0; x < W; x++) { let q = 0; for (let y = y0 + a; y < y0 + b; y += s) if (T[y * W + x] === c) q++; A[x + 1] = A[x] + q / n; } return A; }, moy = (A, a, b) => (A[Math.min(W, b)] - A[Math.max(0, a)]) / (b - a), jaune = (x, y) => { const i = (y * W + x) * 4; return Math.min(d[i], d[i + 1]) - d[i + 2]; }, l = [];
    const plein = new Uint8Array(H); for (let y = 0; y < H; y++) { let v = 0, r = 0; for (let x = 200; x < W; x += 3) { const t = T[y * W + x]; if (t === 1) v++; else if (t === 2) r++; } plein[y] = v > 12 && r > 7 ? 1 : 0; }
    for (let y0 = 0; y0 + LIGNE <= H; y0++) {
      let n = 0; for (let y = y0 + 4; y < y0 + 30; y++) n += plein[y]; if (n < 11) continue; const V = somme(y0, 1, 6, 28, 3), R = somme(y0, 2, 6, 28, 3); let bord = 0, top = 0; for (let x = 190; x < W - 70; x++) { const s = Math.min(moy(V, x - 22, x - 2), moy(R, x + 12, x + 30)); if (s > top) { top = s; bord = x; } } if (top < 0.5 || moy(V, W - 70, W) > 0.5) continue;
      let q = 0, c = 0; for (let x = bord - 150; x < bord - 8; x += 2) { const e = Math.max(jaune(x, y0), jaune(x, y0 + 1)), f = Math.max(jaune(x, y0 + 32), jaune(x, y0 + 33)), z = (jaune(x, y0 + 7) + jaune(x, y0 + 9) + jaune(x, y0 + 25) + jaune(x, y0 + 27)) / 4; c++; if (e - z > 15 && f - z > 15) q++; }
      const J = somme(y0, 3, 4, 30, 2); let fond = 0, tete = 0; for (let x = Math.max(4, bord - 440); x < bord - 170; x++) { const v = moy(J, x, x + 30); if (v < 0.75 && v > fond) { fond = v; tete = x; } } const lisere = q / c, note = lisere + 1.6 * Math.min(0.4, fond); if (fond < (min < 0.4 ? 0.03 : 0.08) || note < min) continue; let net = bord; for (let x = bord - 24; x < bord + 34; x++) if (moy(R, x, x + 5) >= 0.6) { net = x; break; } l.push({ y: y0, bord: net, tete, note: note + top * 0.2, lisere, fond });
    }
    const out = []; for (const x of l.sort((a, b) => b.note - a.note)) { if (out.some((o) => Math.abs(o.y - x.y) < 30)) continue; const p = []; for (let y = x.y + 5; y < x.y + 29; y += 2) for (let a = W - 112; a < W - 4; a += 3) { let s = 0; for (let u = 0; u < 2; u++) for (let v = 0; v < 3; v++) { const i = ((y + u) * W + a + v) * 4; s += d[i] + d[i + 1] + d[i + 2]; } p.push(s); } const m = p.reduce((a, b) => a + b, 0) / p.length, e = Math.sqrt(p.reduce((a, b) => a + (b - m) ** 2, 0) / p.length) || 1; out.push({ ...x, p: p.map((v) => (v - m) / e), nom: nom(d, x) }); }
    return out.sort((a, b) => a.y - b.y);
  }
  // Le nom du tueur, en noir et blanc : les lettres sont blanches, le reste dépend du décor. Lu depuis l'arme vers la gauche, et recalé sur sa première lettre
  function nom(d, x) { const A = new Uint8Array(150 * 14), clair = (a, y) => { const i = (y * W + a) * 4; return Math.min(d[i], d[i + 1], d[i + 2]) > 172; }; let x0 = 0; for (let a = x.tete + 34; a < x.tete + 110 && !x0; a++) { let n = 0; for (let y = x.y + 10; y < x.y + 24; y++) if (clair(a, y)) n++; if (n >= 3 && n < 14) x0 = a; } if (!x0) return null; for (let y = 0; y < 14; y++) for (let a = 0; a < 150; a++) if (x0 + a < W && clair(x0 + a, x.y + 10 + y)) A[y * 150 + a] = 1; return A; }
  function memeNom(a, b) { if (!a || !b) return 0; let best = 0; for (let dy = -2; dy <= 2; dy++) for (let dx = -16; dx <= 16; dx++) { let et = 0, ou = 0; for (let y = 2; y < 12; y++) for (let x = 16; x < 74; x++) { const u = a[y * 150 + x], v = b[(y + dy) * 150 + x + dx]; if (u && v) et++; if (u || v) ou++; } if (ou && et / ou > best) best = et / ou; } return best; }
  // Tes morts : la victime, à droite, a le portrait sur fond jaune et le liseré
  function morts(d) {
    const l = [], jaune = (x, y) => { const i = (y * W + x) * 4; return Math.min(d[i], d[i + 1]) - d[i + 2]; }, J = new Uint8Array(H); for (let y = 0; y < H; y++) for (let x = W - 58; x < W - 2; x++) { const i = (y * W + x) * 4, r = d[i], g = d[i + 1], b = d[i + 2]; if (r > 125 && g > 125 && Math.min(r, g) - b > 45 && Math.abs(r - g) < 42) J[y]++; }
    for (let y0 = 0; y0 + LIGNE <= H; y0++) { let n = 0, dehors = 0; for (let y = y0 + 3; y < y0 + 31; y++) n += J[y]; const fond = n / 28 / 56; if (fond < 0.1 || fond > 0.8) continue; for (const y of [y0 - 5, y0 - 4, y0 + 37, y0 + 38]) if (y >= 0 && y < H && J[y] > 24) dehors++; if (dehors) continue; let q = 0, c = 0; for (let x = W - 160; x < W - 64; x += 2) { const e = Math.max(jaune(x, y0), jaune(x, y0 + 1)), f = Math.max(jaune(x, y0 + 32), jaune(x, y0 + 33)), z = (jaune(x, y0 + 6) + jaune(x, y0 + 8) + jaune(x, y0 + 26) + jaune(x, y0 + 28)) / 4; c++; if (e - z > 15 && f - z > 15) q++; } if (q / c >= 0.5) l.push({ y: y0, note: q / c }); }
    return l.sort((a, b) => b.note - a.note).slice(0, 1);
  }
  const pareil = (a, b) => { let s = 0; for (let i = 0; i < a.p.length; i++) s += a.p[i] * b.p[i]; return Math.abs(a.bord - b.bord) > 5 ? -1 : s / a.p.length; }; // même victime : même longueur de nom, même portrait
  // Quand tu es mort, tu regardes un allié et le jeu met SES kills en jaune. On garde le joueur qui revient le plus quand tu es en vie ; un autre nom, après une de tes morts, est écarté
  function trier(l, morts) {
    const sim = (a, b) => { let v = 0; for (const x of a.noms) for (const y of b.noms) v = Math.max(v, memeNom(x, y)); return v; }, mort = (k) => morts.some((t) => k.t > t + 0.3 && k.t - t < 110), G = []; for (const k of l) { if (!k.noms.length) continue; const g = G.filter((q) => q.some((x) => sim(x, k) >= 0.5)); const n = [k, ...g.flat()]; for (const q of g) G.splice(G.indexOf(q), 1); G.push(n); }
    const poids = (g) => g.reduce((n, k) => n + (mort(k) ? 0.4 : 1), 0), moi = G.sort((a, b) => poids(b) - poids(a))[0]; if (!moi) return l; return l.filter((k) => !k.noms.length || moi.includes(k) || !mort(k) || moi.some((x) => sim(x, k) >= 0.42));
  }
  // Une même ligne reste plusieurs secondes et remonte quand les anciennes partent : on ne la compte qu'une fois
  function suivi() { let vus = [], avant = null; return { voir(t, l) { const neufs = [], pris = new Set(); for (const x of l) { let best = 0.55, qui = null; for (const v of vus) { if (pris.has(v) || v.y < x.y - 8 || t - v.t > 9) continue; const s = pareil(v, x); if (s > best) { best = s; qui = v; } } if (qui) { qui.y = x.y; qui.t = t; qui.p = x.p; qui.o.n++; pris.add(qui); } else { const o = { a: avant ?? Math.max(0, t - 1), b: t, p: x.p, bord: x.bord, nom: x.nom, n: 1, note: x.note }; vus.push({ y: x.y, p: x.p, bord: x.bord, t, o }); pris.add(vus.at(-1)); neufs.push(o); } } vus = vus.filter((v) => t - v.t < 9); avant = t; return neufs; } }; }
  return { W, H, zone, lire, morts, memeNom, trier, suivi, pareil };
})();
if (typeof module !== 'undefined') module.exports = globalThis.kills;
