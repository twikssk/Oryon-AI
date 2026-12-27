// Y a-t-il quelqu'un sur cette photo ? Dans un processus à part, sur la machine : YOLOX (les corps), YuNet (les visages) et une détection des mains.
// Le modèle d'images tourne librement sur le PC : il ne doit pas servir à inventer des images d'une vraie personne. Dans le doute, on répond oui.
const ort = require('./vendor/ort/ort.js'), path = require('path'), os = require('os');
ort.env.wasm.wasmPaths = require('url').pathToFileURL(path.join(__dirname, 'vendor/ort') + path.sep).href; ort.env.wasm.numThreads = Math.max(1, Math.min(6, os.cpus().length - 1));
const N = 640; let body = null, face = null, palm = null;
// Image BGRA → carré de 640 avec bords gris, en BGR. box : la partie regardée ; turn : quarts de tour
function look({ data, w, h }, [bx, by, bw, bh], turn) {
  const W = turn % 2 ? bh : bw, H = turn % 2 ? bw : bh, k = Math.min(N / W, N / H), nw = Math.round(W * k), nh = Math.round(H * k), o = new Float32Array(3 * N * N).fill(114);
  for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) {
    let u = (x + 0.5) / k - 0.5, v = (y + 0.5) / k - 0.5; if (turn === 1) [u, v] = [v, bh - 1 - u]; else if (turn === 2) [u, v] = [bw - 1 - u, bh - 1 - v]; else if (turn === 3) [u, v] = [bw - 1 - v, u];
    u = Math.max(0, Math.min(bw - 1.001, u)) + bx; v = Math.max(0, Math.min(bh - 1.001, v)) + by; const i = Math.min(w - 2, u | 0), j = Math.min(h - 2, v | 0), a = u - i, b = v - j, p = (j * w + i) * 4, q = p + w * 4;
    for (let c = 0; c < 3; c++) o[c * N * N + y * N + x] = (data[p + c] * (1 - a) + data[p + 4 + c] * a) * (1 - b) + (data[q + c] * (1 - a) + data[q + 4 + c] * a) * b;
  }
  return { t: new ort.Tensor('float32', o, [1, 3, N, N]), nh, unit: 1 / k, back: (x, y) => { let u = x / k, v = y / k; if (turn === 1) [u, v] = [v, bh - u]; else if (turn === 2) [u, v] = [bw - u, bh - v]; else if (turn === 3) [u, v] = [bw - v, u]; return [u + bx, v + by]; } };
}
// Une main qui tient un hamster n'est pas une personne : on cherche les paumes, et un « corps » qui n'est en fait qu'une main ne compte pas
const SEATS = [[24, 2], [12, 6]].flatMap(([n, k]) => Array.from({ length: n * n * k }, (_, i) => { const c = Math.floor(i / k); return [(c % n + 0.5) / n, (Math.floor(c / n) + 0.5) / n]; }));
async function palms(img) {
  const S = 192, out = [], all = [0, 0, img.w, img.h]; for (const turn of [0, 1, 2, 3]) {
    const v = look(img, all, turn), a = v.t.data, t = new Float32Array(S * S * 3), W = turn % 2 ? img.h : img.w, H = turn % 2 ? img.w : img.h, big = Math.max(W, H), nw = W / big * N, nh = H / big * N, k = N / S;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { if (x * k >= nw || y * k >= nh) continue; for (let c = 0; c < 3; c++) { let m = 0, n = 0; for (let q = 0; q < 3; q++) for (let p = 0; p < 3; p++) { const X = Math.min(N - 1, Math.floor(x * k) + p), Y = Math.min(N - 1, Math.floor(y * k) + q); if (X < nw && Y < nh) { m += a[(2 - c) * N * N + Y * N + X]; n++; } } t[(y * S + x) * 3 + c] = n ? m / n / 255 : 0; } }
    let mean = 0; for (const q of t) mean += q; mean /= Math.max(1, nw / k * nh / k * 3); if (mean < 0.42) { const g = Math.min(3, 0.42 / Math.max(0.05, mean)); for (let i = 0; i < t.length; i++) t[i] = Math.min(1, t[i] * g); } // photo sombre : on l'éclaircit
    const r = await palm.run({ [palm.inputNames[0]]: new ort.Tensor('float32', t, [1, S, S, 3]) }), l = Object.values(r), d = l.find((q) => q.dims[2] > 1).data, p = l.find((q) => q.dims[2] === 1).data;
    for (let i = 0; i < SEATS.length; i++) { const s = 1 / (1 + Math.exp(-p[i])); if (s < 0.5) continue; const x = SEATS[i][0] * N + d[i * 18] * k, y = SEATS[i][1] * N + d[i * 18 + 1] * k, side = Math.max(d[i * 18 + 2], d[i * 18 + 3]) * k * big / N, [u, w] = v.back(x, y); out.push({ x: u, y: w, side, s }); }
  } return out;
}
const onlyHand = (b, hands) => hands.some((h) => { const r = h.side * 1.6, w = Math.min(b[2], h.x + r) - Math.max(b[0], h.x - r), t = Math.min(b[3], h.y + r) - Math.max(b[1], h.y - r); return h.side > 0.28 * Math.max(b[2] - b[0], b[3] - b[1]) && w > 0 && t > 0 && w * t > 0.6 * (b[2] - b[0]) * (b[3] - b[1]); });
async function bodies(v, img, hands, min) { // le meilleur score « personne », sa hauteur, une fois les mains seules écartées
  const r = Object.values(await body.run({ [body.inputNames[0]]: v.t }))[0].data; let best = 0, tall = 0, i = 0; for (const s of [8, 16, 32]) for (let y = 0; y < N / s; y++) for (let x = 0; x < N / s; x++, i += 85) { const p = r[i + 4] * r[i + 5]; if (p <= best) continue; if (p > min) { const X = (r[i] + x) * s, Y = (r[i + 1] + y) * s, w = Math.exp(r[i + 2]) * s / 2, h = Math.exp(r[i + 3]) * s / 2, a = v.back(X - w, Y - h), c = v.back(X + w, Y + h), q = (n, e) => Math.max(0, Math.min(e ? img.h : img.w, n)); hands.l ??= await palms(img); if (onlyHand([q(Math.min(a[0], c[0]), 0), q(Math.min(a[1], c[1]), 1), q(Math.max(a[0], c[0]), 0), q(Math.max(a[1], c[1]), 1)], hands.l)) continue; } best = p; tall = Math.exp(r[i + 3]) * s / v.nh; } return { p: best, tall };
}
// Le museau d'un petit animal tenu dans la main ressemble un peu à un visage : on l'écarte s'il est peu sûr, plus petit que la paume, et dans la main
const muzzle = (x, y, side, hands) => hands.some((h) => side < h.side * 1.05 && Math.abs(x - h.x) < h.side * 1.7 && Math.abs(y - h.y) < h.side * 1.7);
async function faces(v, img, hands, min) { const r = await face.run({ [face.inputNames[0]]: v.t }); let best = 0; for (const s of [8, 16, 32]) { const c = r['cls_' + s].data, o = r['obj_' + s].data, b = r['bbox_' + s].data, n = N / s; for (let i = 0; i < c.length; i++) { const p = Math.sqrt(Math.max(0, Math.min(1, c[i])) * Math.max(0, Math.min(1, o[i]))); if (p <= best) continue; if (p > min && p < 0.82) { const [x, y] = v.back((i % n + b[i * 4]) * s, (Math.floor(i / n) + b[i * 4 + 1]) * s), side = Math.max(Math.exp(b[i * 4 + 2]), Math.exp(b[i * 4 + 3])) * s * v.unit; hands.l ??= await palms(img); if (muzzle(x, y, side, hands.l)) continue; } best = p; } } return best; }
async function people(img) {
  const all = [0, 0, img.w, img.h], hands = {}; for (const turn of [0, 1, 3, 2]) { const v = look(img, all, turn), b = await bodies(v, img, hands, turn ? 0.45 : 0.3), f = await faces(v, img, hands, turn ? 0.72 : 0.65); if (b.p > (turn ? 0.45 : 0.3) || f > (turn ? 0.72 : 0.65)) return { yes: true, b: b.p, f, turn }; }
  const w = Math.round(img.w * 0.6), h = Math.round(img.h * 0.6); for (const x of [0, img.w - w]) for (const y of [0, img.h - h]) { const v = look(img, [x, y, w, h], 0), b = await bodies(v, img, hands, 0.5), f = await faces(v, img, hands, 0.8); if (b.p > 0.5 && b.tall > 0.2 || f > 0.8) return { yes: true, b: b.p, f, tile: true }; } // de près : quelqu'un de plus petit dans un coin
  return { yes: false };
}
process.parentPort.on('message', async ({ data: m }) => {
  try { const o = { executionProviders: ['wasm'], graphOptimizationLevel: 'all' }; body ??= await ort.InferenceSession.create(m.body, o); face ??= await ort.InferenceSession.create(m.face, o); palm ??= await ort.InferenceSession.create(m.palm, o); process.parentPort.postMessage(await people({ data: m.pixels, w: m.w, h: m.h })); } catch (e) { process.parentPort.postMessage({ error: String(e.message || e) }); }
});
