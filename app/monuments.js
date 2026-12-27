// Monuments modélisés à la main (en mètres), posés à la place des blocs grossiers de la carte 3D.
// Repère : x à droite, y vers le fond, z vers le haut ; la façade regarde vers -y. « face » : direction que regarde la façade (0 = nord, 90 = est).
const monuments = (() => {
  const STONE = [0.86, 0.78, 0.63], LIGHT = [0.93, 0.88, 0.77], DARK = [0.24, 0.20, 0.17], ROOF = [0.42, 0.47, 0.52], GOLD = [0.87, 0.67, 0.24], IRON = [0.56, 0.43, 0.31], WHITE = [0.95, 0.94, 0.90], GREEN = [0.47, 0.66, 0.57], RED = [0.76, 0.30, 0.20], SAND = [0.86, 0.73, 0.53];
  const { sin, cos, PI, hypot, max, min, abs } = Math, TAU = PI * 2;

  function builder() {
    const out = [];
    // Triangle dont la normale s'éloigne du point « from »
    const tri = (a, b, c, col, from) => {
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = hypot(...n); if (l < 1e-9) return; n = n.map((k) => k / l);
      if (from && n[0] * (a[0] - from[0]) + n[1] * (a[1] - from[1]) + n[2] * (a[2] - from[2]) < 0) n = n.map((k) => -k);
      for (const p of [a, b, c]) out.push(...p, ...n, ...col);
    };
    const quad = (a, b, c, d, col, from) => { tri(a, b, c, col, from); tri(a, c, d, col, from); };
    const g = {
      out, tri, quad,
      // Volume entre deux contours de même taille (bas, haut)
      loft(lo, hi, col, top = true) {
        const n = lo.length, all = [...lo, ...hi], mid = [0, 1, 2].map((k) => all.reduce((s, p) => s + p[k], 0) / all.length);
        for (let i = 0; i < n; i++) { const j = (i + 1) % n; quad(lo[i], lo[j], hi[j], hi[i], col, mid); }
        if (top) for (let i = 1; i < n - 1; i++) tri(hi[0], hi[i], hi[i + 1], col, mid);
      },
      box(x, y, z, w, d, h, col = STONE, k = 1) { // centre au sol ; k : rétrécissement en haut
        const r = (s, t) => [[x - w / 2 * s, y - d / 2 * s, t], [x + w / 2 * s, y - d / 2 * s, t], [x + w / 2 * s, y + d / 2 * s, t], [x - w / 2 * s, y + d / 2 * s, t]]; g.loft(r(1, z), r(k, z + h), col);
      },
      ring: (x, y, z, r, n, a = 0, sy = 1) => Array.from({ length: n }, (_, i) => [x + cos(a + i / n * TAU) * r, y + sin(a + i / n * TAU) * r * sy, z]),
      tube(x, y, z, r0, r1, h, col = STONE, n = 12, a = 0) { g.loft(g.ring(x, y, z, r0, n, a), g.ring(x, y, z + h, max(r1, 0.001), n, a), col); },
      lathe(x, y, z, prof, col = STONE, n = 24, a = 0) { for (let i = 1; i < prof.length; i++) { const [r0, z0] = prof[i - 1], [r1, z1] = prof[i], lo = g.ring(x, y, z + z0, max(r0, 0.001), n, a), hi = g.ring(x, y, z + z1, max(r1, 0.001), n, a), c = Array.isArray(col[0]) ? col[(i - 1) % col.length] : col; for (let k = 0; k < n; k++) { const j = (k + 1) % n; const flat = abs(z1 - z0) < 1e-6; quad(lo[k], lo[j], hi[j], hi[k], c, flat ? [x, y, z + z0 + (r1 < r0 ? -9 : 9)] : [x, y, z + (z0 + z1) / 2 + (r1 - r0) * (r0 + r1) / 2 / (z1 - z0)]); } } },
      dome(x, y, z, r, h, col = ROOF, n = 24, point = 0) { const p = []; for (let i = 0; i <= 10; i++) { const t = i / 10 * PI / 2; p.push([r * cos(t), h * (sin(t) + point * (i / 10) ** 6)]); } g.lathe(x, y, z, p, col, n); },
      onion(x, y, z, r, h, col, n = 18) { g.lathe(x, y, z, [[r * 0.72, 0], [r * 0.95, h * 0.14], [r, h * 0.28], [r * 0.9, h * 0.44], [r * 0.6, h * 0.62], [r * 0.25, h * 0.8], [r * 0.08, h * 0.92], [0, h]], col, n); },
      beam(a, b, w, col = IRON) { // poutre carrée d'un point à l'autre
        const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = hypot(...d); if (l < 0.01) return; const u = d.map((k) => k / l), s = abs(u[2]) > 0.95 ? [1, 0, 0] : [0, 0, 1];
        let p = [u[1] * s[2] - u[2] * s[1], u[2] * s[0] - u[0] * s[2], u[0] * s[1] - u[1] * s[0]]; const q0 = hypot(...p); p = p.map((k) => k / q0 * w / 2); const q = [u[1] * p[2] - u[2] * p[1], u[2] * p[0] - u[0] * p[2], u[0] * p[1] - u[1] * p[0]];
        const end = (o) => [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([i, j]) => o.map((k, m) => k + p[m] * i + q[m] * j)); g.loft(end(a), end(b), col);
      },
      gable(x, y, z, w, d, h, col = ROOF, along = 'y') { // toit à deux pentes, faîte selon « along »
        const X = w / 2, Y = d / 2, m = [x, y, z], P = along === 'y' ? [[x - X, y - Y, z], [x + X, y - Y, z], [x, y - Y, z + h], [x - X, y + Y, z], [x + X, y + Y, z], [x, y + Y, z + h]] : [[x - X, y - Y, z], [x - X, y + Y, z], [x - X, y, z + h], [x + X, y - Y, z], [x + X, y + Y, z], [x + X, y, z + h]];
        tri(P[0], P[1], P[2], col, m); tri(P[3], P[4], P[5], col, m); quad(P[0], P[3], P[5], P[2], col, m); quad(P[1], P[4], P[5], P[2], col, m);
      },
      // Mur percé d'une arche en plein cintre : passage selon y (ou x si across)
      arch(x, y, z, w, d, h, hole, spring, col = STONE, across = false) {
        const T = (a, b, c) => (across ? [x + b, y + a, z + c] : [x + a, y + b, z + c]), R = hole / 2, side = (w - hole) / 2, B = (a0, a1, z0, z1, z2 = z1, z3 = z0) => g.loft([T(a0, -d / 2, z0), T(a1, -d / 2, z3), T(a1, d / 2, z3), T(a0, d / 2, z0)], [T(a0, -d / 2, z1), T(a1, -d / 2, z2), T(a1, d / 2, z2), T(a0, d / 2, z1)], col);
        void side; B(-w / 2, -R, 0, h); B(R, w / 2, 0, h); const n = 14, c = (a) => spring + Math.sqrt(max(0, R * R - a * a)), mid = T(0, 0, h);
        for (let i = 0; i < n; i++) { const a0 = -R + i / n * hole, a1 = -R + (i + 1) / n * hole; for (const s of [-1, 1]) quad(T(a0, s * d / 2, c(a0)), T(a1, s * d / 2, c(a1)), T(a1, s * d / 2, h), T(a0, s * d / 2, h), col, mid); quad(T(a0, -d / 2, c(a0)), T(a1, -d / 2, c(a1)), T(a1, d / 2, c(a1)), T(a0, d / 2, c(a0)), col, T(0, 0, h + R * 3)); }
        quad(T(-R, -d / 2, h), T(R, -d / 2, h), T(R, d / 2, h), T(-R, d / 2, h), col, T(0, 0, 0));
      },
      cols(x0, y0, x1, y1, n, r, z, h, col = LIGHT) { for (let i = 0; i < n; i++) { const t = n > 1 ? i / (n - 1) : 0.5; g.tube(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, z, r, r * 0.86, h, col, 8); } },
      window(x, y, z, w, h, col = DARK, side = -1) { g.box(x, y + side * 0.15, z, w, 0.5, h * 0.8, col); g.tube(x, y + side * 0.15, z + h * 0.8, w * 0.5, 0.01, h * 0.2, col, 4, PI / 4); },
      windowX(x, y, z, w, h, col = DARK) { g.box(x, y, z, 0.6, w, h, col); },
    };
    return g;
  }

  // ---------- modèles ----------
  // Cathédrale gothique : L longueur, W largeur, N hauteur de nef, tours, flèches
  function gothic({ L, W, N = 33, tw = 13, T = 65, spires = 0, left = null, right = null, fleche = 0, trans = 0.55, out = 1.25, roof = ROOF, stone = LIGHT, central = 0 }) {
    return (g) => {
      const y0 = -L / 2, nave = W * 0.40, wall = N * 0.72, aisle = N * 0.42, body = L * 0.86, yc = y0 + body / 2, apse = y0 + body, bays = Math.round(L / 9);
      g.box(0, yc, 0, nave, body, wall, stone); g.gable(0, yc, wall, nave + 1, body, N * 0.42, roof);
      g.box(0, yc, 0, W * 0.92, body, aisle, stone); for (const s of [-1, 1]) g.loft([[s * W * 0.46, y0, aisle], [s * W * 0.46, apse, aisle], [s * nave / 2, apse, aisle], [s * nave / 2, y0, aisle]], [[s * nave / 2 * 1.02, y0, aisle + 4], [s * nave / 2 * 1.02, apse, aisle + 4], [s * nave / 2, apse, aisle + 4], [s * nave / 2, y0, aisle + 4]], roof);
      // Chœur arrondi
      const half = (r, z) => Array.from({ length: 9 }, (_, i) => [cos(i / 8 * PI) * r, apse + sin(i / 8 * PI) * r, z]);
      g.loft(half(nave / 2, 0), half(nave / 2, wall), stone); g.loft(half(nave / 2 + 0.5, wall), half(0.3, wall + N * 0.42), roof); g.loft(half(W * 0.44, 0), half(W * 0.44, aisle * 0.85), stone); g.loft(half(W * 0.44, aisle * 0.85), half(nave / 2, aisle + 4), roof);
      // Transept
      const yt = y0 + L * trans, tl = W * out; g.box(0, yt, 0, tl, nave, wall, stone); g.gable(0, yt, wall, tl, nave + 1, N * 0.42, roof, 'x');
      for (const s of [-1, 1]) { g.tube(s * tl / 2, yt, wall * 0.62, 0.1, 0.1, 0.1, DARK, 6); g.windowX(s * (tl / 2 + 0.1), yt, wall * 0.35, nave * 0.55, wall * 0.5); }
      // Contreforts, arcs-boutants et fenêtres
      for (let i = 1; i < bays; i++) { const y = y0 + tw + (body - tw) * i / bays; if (abs(y - yt) < nave / 2 + 1.5) continue; for (const s of [-1, 1]) {
        g.box(s * W * 0.5, y, 0, 2.6, 1.7, aisle + 3, stone); g.tube(s * W * 0.5, y, aisle + 3, 1.3, 0.05, 6, stone, 4, PI / 4); g.beam([s * W * 0.5, y, aisle + 2], [s * nave / 2, y, wall * 0.9], 1.1, stone);
        const yy = y + (body - tw) / bays / 2; if (abs(yy - yt) > nave / 2 + 2 && yy < apse - 1) { g.windowX(s * (nave / 2 + 0.1), yy, aisle + 5, 3, wall - aisle - 7); g.windowX(s * (W * 0.46 + 0.1), yy, 4, 3.2, aisle * 0.6); } } }
      for (let i = 1; i < 8; i++) { const a = i / 8 * PI, c = cos(a), s = sin(a); g.beam([c * W * 0.5, apse + s * W * 0.5, 0], [c * W * 0.5, apse + s * W * 0.5, aisle + 4], 1.8, stone); g.beam([c * W * 0.5, apse + s * W * 0.5, aisle + 3], [c * nave / 2, apse + s * nave / 2, wall * 0.85], 1, stone); }
      // Façade : portails, rosace, galerie
      const fy = y0 - 0.6, fh = min(T, wall + 6); g.box(0, y0 + 2, 0, nave, 5, fh, stone); g.box(0, y0 + 1, fh * 0.42, W, 3.5, 2, stone); g.box(0, y0 + 1, fh * 0.83, W, 3, 2.4, stone);
      for (const x of [-W * 0.33, 0, W * 0.33]) { g.window(x, fy, 0, x ? 6 : 8, x ? 13 : 16); }
      disc(g, 0, y0 - 0.9, fh * 0.63, nave * 0.36, DARK, stone);
      // Tours : une par côté, chacune avec sa hauteur et sa flèche
      for (const s of [-1, 1]) {
        const own = (s < 0 ? left : right) || {}, h = own.T ?? T, sp = own.spire ?? spires, x = s * (W / 2 - tw / 2), y = y0 + tw / 2; if (h <= 0) continue;
        g.box(x, y, 0, tw, tw, h * 0.62, stone); g.box(x, y, h * 0.62, tw * 0.92, tw * 0.92, h * 0.36, stone); g.box(x, y, h * 0.97, tw, tw, h * 0.03, stone);
        for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { g.box(x + a * tw * 0.47, y + b * tw * 0.47, 0, 2.2, 2.2, h, stone); g.tube(x + a * tw * 0.45, y + b * tw * 0.45, h, 1.2, 0.05, sp ? 9 : 4, stone, 4, PI / 4); }
        for (const o of [-1, 1]) { g.window(x + o * tw * 0.2, y - tw * 0.46, h * 0.65, tw * 0.2, h * 0.28); g.window(x + o * tw * 0.2, y + tw * 0.46, h * 0.65, tw * 0.2, h * 0.28, DARK, 1); for (const q of [-1, 1]) g.windowX(x + q * tw * 0.465, y + o * tw * 0.2, h * 0.66, tw * 0.2, h * 0.26); }
        if (sp) { g.tube(x, y, h, tw * 0.40, tw * 0.36, sp * 0.18, stone, 8, PI / 8); g.tube(x, y, h + sp * 0.18, tw * 0.38, 0.15, sp * 0.82, own.col || stone, 8, PI / 8); for (let i = 0; i < 8; i++) { const a = PI / 8 + i / 8 * TAU; g.beam([x + cos(a) * tw * 0.39, y + sin(a) * tw * 0.39, h + sp * 0.18], [x, y, h + sp], 0.7, stone); } }
      }
      if (central) { g.tube(0, yt, wall, nave * 0.42, nave * 0.38, central * 0.4, stone, 8, PI / 8); g.tube(0, yt, wall + central * 0.4, nave * 0.4, 0.1, central * 0.6, roof, 8, PI / 8); }
      if (fleche) { const z = wall + N * 0.3; g.tube(0, yt, z, 3.2, 2.6, (fleche - z) * 0.25, roof, 8); g.tube(0, yt, z + (fleche - z) * 0.25, 2.8, 0.08, (fleche - z) * 0.75, roof, 8); }
    };
  }
  function disc(g, x, y, z, r, col, rim) { const n = 24, P = (q, i) => [x + cos(i / n * TAU) * q, y, z + sin(i / n * TAU) * q], back = [x, y + 9, z]; for (let i = 0; i < n; i++) { g.tri([x, y, z], P(r, i), P(r, i + 1), col, back); if (rim) { g.beam(P(r * 1.05, i), P(r * 1.05, i + 1), r * 0.12, rim); if (i % 2 === 0) g.beam([x, y - 0.2, z], P(r, i).map((k, j) => (j === 1 ? k - 0.2 : k)), r * 0.05, rim); } } if (rim) for (let i = 0; i < n; i++) g.beam(P(r * 0.5, i).map((k, j) => (j === 1 ? k - 0.2 : k)), P(r * 0.5, i + 1).map((k, j) => (j === 1 ? k - 0.2 : k)), r * 0.06, rim); }
  function portico(g, y, w, h, n, r, z = 0, deep = 7) { // colonnade et fronton devant une façade
    g.box(0, y - deep / 2, 0, w + 4, deep + 6, 2 + z * 0.02, LIGHT); g.cols(-w / 2 + r * 1.5, y - deep, w / 2 - r * 1.5, y - deep, n, r, 2, h - 2); g.box(0, y - deep / 2, h, w, deep + 2, h * 0.13, LIGHT); g.gable(0, y - deep / 2, h * 1.13, w + 1, deep + 3, h * 0.26, LIGHT, 'y');
  }
  function drum(g, x, y, z, r, h, n, col = LIGHT) { g.tube(x, y, z, r * 0.88, r * 0.88, h, col, 32); for (let i = 0; i < n; i++) { const a = i / n * TAU; g.tube(x + cos(a) * r, y + sin(a) * r, z, r * 0.035 + 0.25, r * 0.03 + 0.22, h * 0.88, LIGHT, 6); g.beam([x + cos(a + PI / n) * r * 0.89, y + sin(a + PI / n) * r * 0.89, z + h * 0.15], [x + cos(a + PI / n) * r * 0.89, y + sin(a + PI / n) * r * 0.89, z + h * 0.7], r * 0.09, DARK); } g.tube(x, y, z + h * 0.88, r * 1.06, r * 1.06, h * 0.12, LIGHT, 32); }
  function lantern(g, x, y, z, r, h, col = LIGHT, top = GOLD) { g.tube(x, y, z, r, r * 0.9, h * 0.45, col, 8); g.dome(x, y, z + h * 0.45, r * 1.05, h * 0.2, top, 10); g.tube(x, y, z + h * 0.62, r * 0.15, 0.03, h * 0.38, top, 6); }
  function ribs(g, x, y, z, r, h, n, w, col) { for (let i = 0; i < n; i++) { const a = i / n * TAU; let p = null; for (let k = 0; k <= 8; k++) { const t = k / 8 * PI / 2 * 0.95, q = [x + cos(a) * r * 1.01 * cos(t), y + sin(a) * r * 1.01 * cos(t), z + h * 1.01 * sin(t)]; if (p) g.beam(p, q, w, col); p = q; } } }

  const MODELS = {
    eiffel(g) {
      const shape = [[0, 62.5], [14, 52], [30, 43], [45, 37], [57, 33], [75, 27], [95, 22], [115, 18.6], [140, 14], [170, 10.6], [205, 8], [240, 6.2], [276, 5]], at = (h) => { for (let i = 1; i < shape.length; i++) if (h <= shape[i][0]) { const [a, b] = shape[i - 1], [c, d] = shape[i]; return b + (d - b) * (h - a) / (c - a); } return 5; };
      const legs = [0, 9, 18, 27, 36, 45, 53, 57, 66, 76, 86, 96, 106, 115], leg = (h) => (h <= 57 ? 25 - h * 0.17 : 15.3 - (h - 57) * 0.075);
      for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const C = (h) => { const o = at(h), i = o - leg(h); return [[sx * o, sy * o, h], [sx * i, sy * o, h], [sx * i, sy * i, h], [sx * o, sy * i, h]]; };
        for (let k = 1; k < legs.length; k++) { const a = C(legs[k - 1]), b = C(legs[k]), w = legs[k] < 58 ? 1.5 : 1.1; for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; g.beam(a[i], b[i], w * 1.35); g.beam(a[i], b[j], w * 0.62); g.beam(a[j], b[i], w * 0.62); g.beam(b[i], b[j], w * 0.75); } }
        g.box(sx * 50, sy * 50, 0, 27, 27, 4, STONE);
      }
      for (const [z, w, h] of [[56, 71, 3.6], [60, 66, 3], [114.5, 41, 3], [117.5, 38, 3], [276, 16, 3], [279, 13, 4]]) g.box(0, 0, z, w, w, h, IRON);
      for (let q = 0; q < 4; q++) { // grands arcs du premier étage
        const R = (x, y, z) => [[x, y, z], [-y, x, z], [-x, -y, z], [y, -x, z]][q]; let p = null, o = null; for (let i = 0; i <= 18; i++) { const a = PI * i / 18, x = cos(a) * 37, z = 13 + sin(a) * 39, y = -at(z) + 1, m = R(x, y, z), n = R(cos(a) * 33.5, y, 12 + sin(a) * 36); if (p) { g.beam(p, m, 1.3); g.beam(o, n, 1); g.beam(p, n, 0.6); } p = m; o = n; }
      }
      const up = [120]; while (up.at(-1) < 270) up.push(up.at(-1) + max(6, at(up.at(-1)) * 0.95)); up.push(276);
      for (let k = 1; k < up.length; k++) { const c = (h) => { const o = at(h); return [[o, o, h], [-o, o, h], [-o, -o, h], [o, -o, h]]; }, a = c(up[k - 1]), b = c(up[k]); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; g.beam(a[i], b[i], 1.3); g.beam(a[i], b[j], 0.65); g.beam(a[j], b[i], 0.65); g.beam(b[i], b[j], 0.6); } }
      g.dome(0, 0, 283, 5, 6, IRON, 10); g.tube(0, 0, 288, 2, 1.4, 14, IRON, 8); g.tube(0, 0, 302, 0.9, 0.3, 28, GOLD, 6);
    },
    arc(g) {
      for (const s of [-1, 1]) g.arch(s * 14.9, 0, 0, 22.2, 15.1, 37, 8.4, 14.5, STONE, true);
      for (const s of [-1, 1]) g.arch(0, s * 9, 0, 45, 4.2, 37, 14.6, 22, STONE); g.box(0, 0, 36.6, 45, 22.2, 1, LIGHT); g.box(0, 0, 37.4, 47.5, 24.7, 2, LIGHT); g.box(0, 0, 39.4, 44, 21.2, 8.6, STONE); g.box(0, 0, 48, 46, 23, 1.6, LIGHT);
      for (const s of [-1, 1]) { g.box(0, s * 11.2, 34, 45, 0.8, 3, LIGHT); for (const x of [-15, 15]) { g.box(x, s * 11.9, 4, 7.5, 2.6, 5, LIGHT); g.box(x, s * 11.8, 9, 5, 2.2, 5.5, LIGHT, 0.5); g.box(x, s * 11.3, 21, 9, 0.7, 6, LIGHT); } for (let i = -9; i <= 9; i++) g.box(i * 2.3, s * 10.8, 41, 1.1, 0.5, 4.5, LIGHT); }
    },
    sacre(g) {
      g.box(0, 6, 0, 36, 66, 22, WHITE); g.box(0, 6, 22, 24, 60, 8, WHITE, 0.92); g.box(0, 4, 0, 50, 26, 26, WHITE);
      for (const x of [-9.5, 0, 9.5]) g.arch(x, -30, 3, 9.5, 9, 13, 6, 6, WHITE); g.box(0, -30, 0, 34, 14, 3, WHITE); g.box(0, -30, 16, 30, 9, 1.5, WHITE); g.box(0, -25, 17, 16, 5, 14, WHITE); g.gable(0, -25, 31, 16, 5, 6, WHITE); g.window(0, -27.7, 20, 5, 9);
      drum(g, 0, 4, 30, 10.5, 15, 20, WHITE); g.lathe(0, 4, 45, [[10.8, 0], [10.6, 6], [9.4, 13], [7, 20], [4, 26], [2.4, 29]], WHITE, 28); ribs(g, 0, 4, 45, 10.6, 29, 16, 0.5, LIGHT); g.tube(0, 4, 73.5, 2.6, 2.4, 6, WHITE, 8); g.lathe(0, 4, 79.5, [[2.7, 0], [2, 2.6], [0.4, 5], [0.05, 9]], WHITE, 10);
      for (const [x, y] of [[-15, -12], [15, -12], [-15, 20], [15, 20]]) { g.tube(x, y, 22, 5, 5, 11, WHITE, 16); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; g.beam([x + cos(a) * 4.8, y + sin(a) * 4.8, 25], [x + cos(a) * 4.8, y + sin(a) * 4.8, 30], 1.5, DARK); } g.lathe(x, y, 33, [[5.3, 0], [5.1, 3.5], [4, 7.5], [2, 11], [1, 12.5]], WHITE, 18); g.tube(x, y, 45, 1.2, 1, 3, WHITE, 8); g.dome(x, y, 48, 1.3, 2.6, WHITE, 8); }
      g.box(0, 43, 0, 13, 13, 62, WHITE); g.box(0, 43, 62, 11, 11, 12, WHITE); for (const s of [-1, 1]) { g.window(s * 2.4, 37.4, 63, 2.6, 9); g.window(s * 2.4, 48.6, 63, 2.6, 9, DARK, 1); } g.lathe(0, 43, 74, [[6, 0], [5.6, 4], [3.6, 9], [1, 13], [0.1, 17]], WHITE, 16);
    },
    invalides(g) {
      g.box(0, 0, 0, 56, 56, 30, STONE); for (const z of [14, 29]) g.box(0, 0, z, 58, 58, 1.4, LIGHT); g.cols(-9, -29.5, 9, -29.5, 6, 0.9, 1, 13); g.cols(-9, -29.5, 9, -29.5, 6, 0.8, 16, 12); g.gable(0, -29, 30.4, 22, 5, 6, LIGHT); g.window(0, -28.2, 1, 5, 11); for (const x of [-20, -13, 13, 20]) for (const z of [4, 18]) g.window(x, -28.2, z, 3, 7);
      drum(g, 0, 0, 30, 15.5, 20, 40); g.tube(0, 0, 50, 14, 13.6, 8, STONE, 32); g.dome(0, 0, 58, 14, 24, GOLD, 36); ribs(g, 0, 0, 58, 14, 24, 12, 1, LIGHT); lantern(g, 0, 0, 81, 3, 26, GOLD);
    },
    pantheon(g) {
      g.box(0, 0, 0, 84, 32, 24, STONE); g.box(0, 6, 0, 32, 96, 24, STONE); g.box(0, 0, 23, 86, 34, 2, LIGHT); g.box(0, 6, 23, 34, 98, 2, LIGHT); portico(g, -42, 36, 19.5, 6, 1, 0, 14); g.cols(-15, -49, 15, -49, 5, 1, 2, 17.5);
      drum(g, 0, 0, 25, 16.5, 22, 32); g.tube(0, 0, 47, 13.5, 13, 8, STONE, 32); g.dome(0, 0, 55, 13.2, 18, ROOF, 32); ribs(g, 0, 0, 55, 13.2, 18, 16, 0.6, LIGHT); lantern(g, 0, 0, 72, 3, 12, LIGHT, ROOF);
    },
    obelisk: (g) => { g.box(0, 0, 0, 7, 7, 4, STONE); g.box(0, 0, 4, 4, 4, 4, STONE); g.box(0, 0, 8, 2.6, 2.6, 20, SAND, 0.7); g.box(0, 0, 28, 1.8, 1.8, 3, GOLD, 0.02); },
    bigben(g) {
      g.box(0, 0, 0, 14, 14, 3, STONE); g.box(0, 0, 0, 12, 12, 54, STONE); for (let i = -3; i <= 3; i++) for (const s of [-1, 1]) { g.box(i * 1.75, s * 6.1, 4, 0.5, 0.5, 50, LIGHT); g.box(s * 6.1, i * 1.75, 4, 0.5, 0.5, 50, LIGHT); } for (const z of [14, 24, 34, 44]) g.box(0, 0, z, 12.8, 12.8, 0.8, LIGHT);
      g.box(0, 0, 54, 13.6, 13.6, 11, GOLD); for (let q = 0; q < 4; q++) { const n = 28, R = (a, r, o) => { const x = cos(a) * r, z = 59.5 + sin(a) * r, y = -6.9 - o; return [[x, y, z], [-y, x, z], [-x, -y, z], [y, -x, z]][q]; }; for (let i = 0; i < n; i++) g.tri(R(0, 0, 0.1), R(i / n * TAU, 4.4, 0.1), R((i + 1) / n * TAU, 4.4, 0.1), [1.5, 1.45, 1.2], [0, 0, 59.5]); g.beam(R(0, 0, 0.4), R(1.9, 2.6, 0.4), 0.5, DARK); g.beam(R(0, 0, 0.4), R(0.5, 3.8, 0.4), 0.32, DARK); }
      g.box(0, 0, 65, 14.4, 14.4, 1.4, GOLD); g.box(0, 0, 66.4, 11, 11, 6, STONE); for (let i = -2; i <= 2; i++) for (const s of [-1, 1]) { g.window(i * 2, s * 5.5, 66.8, 1.2, 5, DARK, s); g.windowX(s * 5.55, i * 2, 66.8, 1.2, 4.6); } g.box(0, 0, 72.4, 12.4, 12.4, 9, ROOF, 0.5); g.box(0, 0, 81.4, 6, 6, 3.5, GOLD); g.box(0, 0, 84.9, 6, 6, 9, ROOF, 0.04); g.tube(0, 0, 93, 0.2, 0.05, 4, GOLD, 5); for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) g.tube(a * 6.3, b * 6.3, 65, 0.9, 0.03, 9, GOLD, 4);
    },
    towerbridge(g) {
      const B = [0.45, 0.78, 0.98]; for (const s of [-1, 1]) {
        g.box(0, s * 40, -2, 32, 22, 9, STONE); g.arch(0, s * 40, 7, 21, 18, 27, 9, 8, STONE); g.box(0, s * 40, 34, 21, 18, 16, STONE); for (const z of [20, 33, 48]) g.box(0, s * 40, z, 22, 19, 1, LIGHT); for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { g.tube(a * 10.5, s * 40 + b * 9, 7, 2.4, 2.4, 47, STONE, 8); g.tube(a * 10.5, s * 40 + b * 9, 54, 2.6, 0.05, 11, ROOF, 8); } g.box(0, s * 40, 50, 17, 14, 14, ROOF, 0.18); g.tube(0, s * 40, 64, 1, 0.05, 5, GOLD, 6);
        for (const x of [-6, 0, 6]) for (const z of [23, 37]) { g.window(x, s * 40 - 9, z, 2.4, 8); g.window(x, s * 40 + 9, z, 2.4, 8, DARK, 1); }
        g.arch(0, s * 126, 0, 18, 9, 22, 8, 12, STONE); for (const x of [-7.5, 7.5]) { g.tube(x, s * 126, 22, 2, 0.05, 8, ROOF, 4, PI / 4); let p = null; for (let i = 0; i <= 12; i++) { const t = i / 12, y = s * (49 + t * 72), z = 44 * (1 - t) ** 2 + 11 + t * 9, q = [x * 1.1, y, z]; if (p) { g.beam(p, q, 1.4, B); g.beam([q[0], q[1], 9], q, 0.45, B); } p = q; } }
        g.box(0, s * 86, 7.4, 17, 74, 1.8, B); g.box(0, s * 15.5, 7.4, 16, 31, 1.8, B);
      }
      for (const x of [-5.5, 5.5]) { g.box(x, 0, 41, 3.4, 63, 4.2, B); for (let i = -7; i < 7; i++) { g.beam([x * 1.33, i * 4.4, 41], [x * 1.33, (i + 1) * 4.4, 45], 0.4, WHITE); } }
    },
    stpaul(g) {
      g.box(0, 0, 0, 37, 150, 33, STONE); g.box(0, 6, 0, 75, 34, 33, STONE); g.box(0, 0, 16, 39, 152, 1.2, LIGHT); g.box(0, 0, 32, 39, 152, 1.6, LIGHT); portico(g, -76, 34, 15, 6, 1, 0, 6); g.cols(-13, -80, 13, -80, 4, 0.9, 18, 12); g.gable(0, -78, 31, 32, 7, 6, LIGHT);
      for (const s of [-1, 1]) { g.box(s * 21, -72, 0, 13, 13, 38, STONE); g.tube(s * 21, -72, 38, 5.4, 5, 14, LIGHT, 12); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; g.tube(s * 21 + cos(a) * 5.6, -72 + sin(a) * 5.6, 38, 0.5, 0.5, 12, LIGHT, 6); } g.lathe(s * 21, -72, 52, [[5, 0], [3.4, 4], [2, 8], [0.6, 11], [0.1, 15]], ROOF, 12); }
      for (let i = -7; i <= 7; i++) for (const s of [-1, 1]) if (abs(i * 9 - 6) > 19) g.windowX(s * 18.7, i * 9, 5, 3.2, 9); drum(g, 0, 6, 33, 20, 24, 32); g.tube(0, 6, 57, 16.5, 16, 7, STONE, 32); g.dome(0, 6, 64, 16.2, 22, ROOF, 36); ribs(g, 0, 6, 64, 16.2, 22, 32, 0.5, LIGHT); lantern(g, 0, 6, 85, 3.4, 26, LIGHT);
    },
    colosseum(g) {
      const A = 94, B = 78, n = 80, P = (i, k, z) => { const a = i / n * TAU; return [cos(a) * A * k, sin(a) * B * k, z]; }; const wall = (i0, i1, k0, k1, z0, z1, c) => { const lo = [P(i0, k0, z0), P(i1, k0, z0), P(i1, k1, z0), P(i0, k1, z0)]; g.loft(lo, lo.map(([x, y]) => [x, y, z1]), c); };
      for (let i = 0; i < n; i++) {
        const tall = i > 6 && i < 47, levels = tall ? 3 : 2, k = tall ? 1 : 0.92; // l'anneau extérieur n'a survécu que d'un côté
        for (let l = 0; l < levels; l++) { const z = l * 12; wall(i, i + 0.32, k - 0.035, k, z, z + 12, STONE); wall(i + 0.32, i + 1, k - 0.03, k - 0.002, z + 9.2, z + 12, STONE); wall(i + 0.32, i + 1, k - 0.07, k - 0.06, z, z + 10, DARK); wall(i, i + 1, k - 0.03, k + 0.006, z + 11.3, z + 12.1, LIGHT); wall(i + 0.1, i + 0.22, k, k + 0.008, z, z + 11, LIGHT); }
        if (tall) { wall(i, i + 1, 0.965, 1, 36, 48.5, STONE); if (i % 2) wall(i + 0.4, i + 0.7, 1, 1.002, 40, 43, DARK); wall(i, i + 1, 0.96, 1.008, 47.6, 48.8, LIGHT); }
        for (let s = 0; s < 7; s++) { const k1 = 0.89 - s * 0.063; wall(i, i + 1, k1 - 0.063, k1, 0, 25 - s * 3.5 + (hash(i * 7 + s) - 0.5) * 2.2, s % 2 ? SAND : STONE); }
      }
      for (let y = -4; y <= 4; y++) { const w = Math.sqrt(1 - (y * 5 / 32) ** 2) * 80; if (w > 0) g.box(0, y * 5.6, 0, w * 0.95, 1.4, 4, SAND); }
    },
    pisa(g) {
      const h = builder(); h.tube(0, 0, 0, 7.8, 7.8, 11, WHITE, 30); for (let i = 0; i < 15; i++) { const a = i / 15 * TAU; h.tube(cos(a) * 7.9, sin(a) * 7.9, 0, 0.5, 0.45, 9.6, LIGHT, 6); } h.tube(0, 0, 10.6, 8.6, 8.6, 0.8, LIGHT, 30);
      for (let l = 0; l < 6; l++) { const z = 11.4 + l * 6; h.tube(0, 0, z, 6.2, 6.2, 6, STONE, 30); for (let i = 0; i < 30; i++) { const a = i / 30 * TAU; h.tube(cos(a) * 7.6, sin(a) * 7.6, z, 0.3, 0.27, 4.4, WHITE, 6); } h.tube(0, 0, z + 4.4, 7.9, 7.9, 1.6, WHITE, 30); }
      h.tube(0, 0, 47.4, 5.5, 5.5, 7.6, WHITE, 24); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; h.beam([cos(a) * 5.3, sin(a) * 5.3, 48.5], [cos(a) * 5.3, sin(a) * 5.3, 53], 1.7, DARK); } h.tube(0, 0, 55, 5.9, 5.9, 1, LIGHT, 24);
      const t = 0.0695, c = cos(t), s = sin(t); for (let i = 0; i < h.out.length; i += 9) { const [x, y, z, a, b, d, ...k] = h.out.slice(i, i + 9); g.out.push(x, y * c - z * s, y * s + z * c, a, b * c - d * s, b * s + d * c, ...k); } // penchée de 4° vers le sud
    },
    stpeter(g) {
      g.box(0, 6, 0, 60, 180, 44, STONE); g.box(0, 40, 0, 137, 48, 44, STONE); g.box(0, -86, 0, 114, 16, 45, LIGHT); for (let i = 0; i < 8; i++) g.tube(-32 + i * 9.1 + (i > 3 ? 0.2 : 0), -95, 2, 1.4, 1.2, 27, LIGHT, 10); g.box(0, -94, 29, 116, 4, 5, LIGHT); g.gable(0, -95, 34, 38, 4, 7, LIGHT); for (let i = -6; i <= 6; i++) g.box(i * 8.6, -94, 45, 1.6, 1.6, 6, LIGHT, 0.5); for (const x of [-46, -24, -12, 0, 12, 24, 46]) { g.window(x, -94.2, 3, 5, 13); g.window(x, -94.2, 20, 4, 7); }
      drum(g, 0, 40, 46, 25.5, 26, 32); g.tube(0, 40, 72, 22.5, 22, 5, STONE, 32); g.dome(0, 40, 77, 22, 31, ROOF, 40); ribs(g, 0, 40, 77, 22, 31, 16, 1.2, LIGHT); lantern(g, 0, 40, 107, 4.5, 30); for (const [x, y] of [[-32, 4], [32, 4]]) { drum(g, x, y, 44, 8, 8, 12); g.dome(x, y, 52, 7.4, 9, ROOF, 20); lantern(g, x, y, 60, 1.6, 7); }
    },
    florence(g) {
      const M = [1, 0.93, 0.82], T = [0.93, 0.42, 0.24]; g.box(0, -28, 0, 40, 96, 24, M); g.box(0, -28, 24, 20, 96, 14, M); g.gable(0, -28, 38, 21, 96, 6, T); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { g.windowX(s * 20.1, -64 + i * 24, 6, 3, 13); }
      const o = (r, z, y = 44) => g.ring(0, y, z, r, 8, PI / 8); g.loft(o(29, 0), o(28, 40), M); for (const [a, b] of [[-1, 0], [1, 0], [0, 1]]) { g.tube(a * 32, 44 + b * 32, 0, 17, 17, 26, M, 8, PI / 8); g.tube(a * 32, 44 + b * 32, 26, 17, 0.1, 13, T, 8, PI / 8); } g.loft(o(27, 40), o(27, 53), M); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; g.beam([cos(a) * 25, 44 + sin(a) * 25, 46], [cos(a) * 25.3, 44 + sin(a) * 25.3, 46.1], 7, DARK); }
      g.lathe(0, 44, 53, [[27, 0], [26.4, 8], [24, 17], [19.5, 26], [12.5, 33], [4.5, 37]], T, 8, PI / 8); for (let i = 0; i < 8; i++) { const a = PI / 8 + i / 8 * TAU; let p = null; for (const [r, z] of [[27, 0], [26.4, 8], [24, 17], [19.5, 26], [12.5, 33], [4.5, 37]]) { const q = [cos(a) * r, 44 + sin(a) * r, 53 + z]; if (p) g.beam(p, q, 1.3, WHITE); p = q; } } g.tube(0, 44, 90, 4, 3.6, 12, WHITE, 8); g.tube(0, 44, 102, 4, 0.1, 8, WHITE, 8); g.dome(0, 44, 109, 1.2, 2.4, GOLD, 10);
      g.box(0, -76, 0, 42, 3, 34, M); g.box(0, -76, 34, 22, 3, 12, M, 0.85); disc(g, 0, -77.8, 37, 4, DARK, WHITE); for (const x of [-14, 0, 14]) { g.window(x, -77.6, 0, 6, 14); if (x) disc(g, x, -77.8, 25, 2.6, DARK, WHITE); } g.box(28, -66, 0, 14.5, 14.5, 80, M); for (const z of [12, 24, 40, 56, 79]) g.box(28, -66, z, 15.6, 15.6, 1.3, GREEN); for (const z of [28, 44, 60]) { g.window(28, -73.3, z, 4, z === 60 ? 16 : 10); g.windowX(20.7, -66, z, 4, 10); g.windowX(35.3, -66, z, 4, 10); } g.box(28, -66, 80, 16, 16, 4.5, M);
    },
    sagrada(g) {
      const S = [1, 0.78, 0.52], tow = (x, y, r, h, tip = GOLD) => { g.lathe(x, y, 0, [[r, 0], [r * 0.98, h * 0.35], [r * 0.85, h * 0.6], [r * 0.6, h * 0.8], [r * 0.32, h * 0.93], [r * 0.2, h * 0.97]], S, 12); for (let k = 0; k < 9; k++) for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, z = h * (0.3 + k * 0.065), q = r * (k < 4 ? 0.95 - k * 0.03 : 0.83 - (k - 4) * 0.115); g.beam([x + cos(a) * q, y + sin(a) * q, z], [x + cos(a) * q, y + sin(a) * q, z + h * 0.035], r * 0.24, DARK); } g.tube(x, y, h * 0.97, r * 0.3, r * 0.1, h * 0.02, tip, 6); g.dome(x, y, h * 0.985, r * 0.28, h * 0.015, tip, 8); };
      g.box(0, 0, 0, 45, 90, 34, S); g.box(0, 0, 34, 16, 88, 12, S); g.gable(0, 0, 46, 17, 88, 6, S); g.box(0, 12, 0, 62, 28, 42, S); for (const s of [-1, 1]) for (let i = 0; i < 8; i++) { const y = -40 + i * 11; if (abs(y - 12) < 15) continue; g.windowX(s * 22.6, y, 8, 4, 18); g.tube(s * 22, y + 5, 34, 1.6, 0.1, 9, S, 6); }
      for (const s of [-1, 1]) for (const [y, h] of [[2, 98], [9, 107], [16, 107], [23, 98]]) tow(s * 34, y, 3.7, h); for (const s of [-1, 1]) { g.box(s * 33, 12.5, 0, 9, 24, 30, S, 0.55); for (const y of [5, 12.5, 20]) g.windowX(s * 38, y, 0, 4, y === 12.5 ? 17 : 12); }
      for (const [x, y] of [[-9, 3], [9, 3], [-9, 21], [9, 21]]) tow(x, y, 5.2, 135, WHITE); tow(0, 12, 8.2, 163); g.beam([0, 12, 162], [0, 12, 172], 1.8, WHITE); g.beam([-4, 12, 168], [4, 12, 168], 1.8, WHITE); g.beam([0, 8, 168], [0, 16, 168], 1.8, WHITE); tow(0, 38, 7, 138, WHITE);
    },
    taj(g) {
      const M = [1, 0.97, 0.93]; g.box(0, 0, 0, 95, 95, 6, M); const cut = (s, z) => { const a = 28.5 * s, b = 20.5 * s; return [[-b, -a, z], [b, -a, z], [a, -b, z], [a, b, z], [b, a, z], [-b, a, z], [-a, b, z], [-a, -b, z]]; }; g.loft(cut(1, 6), cut(1, 27), M);
      for (let q = 0; q < 4; q++) { const R = (x, y, z) => [[x, y, z], [-y, x, z], [-x, -y, z], [y, -x, z]][q], B = (x, y, z, w, d, h, c) => { const e = (t) => [R(x - w / 2, y - d / 2, t), R(x + w / 2, y - d / 2, t), R(x + w / 2, y + d / 2, t), R(x - w / 2, y + d / 2, t)]; g.loft(e(z), e(z + h), c); }, niche = (x, z, w, h) => { const y = -30.3, n = 8; const pt = []; for (let i = 0; i <= n; i++) { const a = -1 + 2 * i / n; pt.push([x + a * w / 2, z + h * (0.62 + 0.38 * (1 - abs(a) ** 1.7))]); } for (let i = 0; i < n; i++) g.quad(R(pt[i][0], y, z), R(pt[i + 1][0], y, z), R(pt[i + 1][0], y, pt[i + 1][1]), R(pt[i][0], y, pt[i][1]), [0.55, 0.47, 0.40], [0, 0, z]); };
        B(0, -28.6, 6, 21, 3, 27, M); niche(0, 7, 12.5, 21); for (const x of [-15.6, 15.6]) for (const z of [7, 17.5]) { const y = -28.7; g.quad(R(x - 2.6, y, z), R(x + 2.6, y, z), R(x + 2.6, y, z + 6), R(x - 2.6, y, z + 6), [0.55, 0.47, 0.40], [0, 0, z]); g.tri(R(x - 2.6, y, z + 6), R(x + 2.6, y, z + 6), R(x, y, z + 8.4), [0.55, 0.47, 0.40], [0, 0, z]); } for (const x of [-10.5, 10.5]) { const [a, b] = R(x, -30, 0); g.tube(a, b, 6, 0.7, 0.6, 31, M, 8); g.dome(a, b, 37, 0.9, 1.6, GOLD, 8); } }
      g.tube(0, 0, 27, 14, 14, 9, M, 32); g.lathe(0, 0, 36, [[14, 0], [15.2, 5], [15, 11], [12.6, 17.5], [8, 22.5], [3, 26], [1.2, 28]], M, 36); g.tube(0, 0, 63.5, 1.4, 0.05, 9.5, GOLD, 8); for (const [x, y] of [[-14, -14], [14, -14], [-14, 14], [14, 14]]) { for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; g.tube(x + cos(a) * 4, y + sin(a) * 4, 27, 0.45, 0.45, 6, M, 6); } g.tube(x, y, 33, 5, 5, 0.8, M, 16); g.lathe(x, y, 33.8, [[4.2, 0], [4.6, 2], [3.8, 5], [1.6, 7.5], [0.1, 10.5]], M, 16); }
      for (const [x, y] of [[-44, -44], [44, -44], [-44, 44], [44, 44]]) { g.tube(x, y, 0, 3.4, 2.1, 36, M, 14); for (const z of [14, 25, 35]) g.tube(x, y, z, 3.7 - z * 0.02, 3.7 - z * 0.02, 0.8, M, 14); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; g.tube(x + cos(a) * 1.9, y + sin(a) * 1.9, 36, 0.25, 0.25, 3.6, M, 5); } g.dome(x, y, 39.6, 2.4, 3.2, M, 12, 0.3); }
    },
    pyramid: (side, h, cap) => (g) => { const n = 24; for (let i = 0; i < n; i++) { const a = side * (1 - i / n), z = h / n; g.box(0, 0, i * z, a, a, z, cap && i > n * 0.78 ? WHITE : i % 2 ? SAND : [0.88, 0.69, 0.40], (1 - (i + 0.75) / n) / (1 - i / n)); } },
    brandenburg(g) {
      for (const y of [-5, 5]) g.cols(-15.5, y, 15.5, y, 6, 0.95, 0, 14, LIGHT); for (let i = 0; i < 6; i++) g.box(-15.5 + i * 6.2, 0, 0, 1.4, 8.5, 14, STONE); g.box(0, 0, 14, 37, 13, 4, LIGHT); g.box(0, 0, 18, 33, 11, 3, STONE); for (let i = 1; i < 4; i++) g.box(0, 0, 18 + i, 24 - i * 3, 10.5, 1, STONE); for (const s of [-1, 1]) { g.box(s * 25, 1, 0, 10, 17, 9, STONE); g.gable(s * 25, 1, 9, 11, 18, 3, ROOF); g.cols(s * 25 - 4, -9, s * 25 + 4, -9, 4, 0.5, 0, 8); g.box(s * 25, -9, 8, 11, 2, 1.4, LIGHT); }
      for (let i = 0; i < 4; i++) { const x = -3 + i * 2; g.box(x, -2.5, 23.2, 0.7, 2.6, 1.3, GREEN); g.beam([x, -3.6, 24.3], [x, -4.6, 25.8], 0.6, GREEN); for (const y of [-3.5, -1.5]) g.box(x, y, 22, 0.6, 0.35, 1.3, GREEN); } g.box(0, 1, 22, 3, 2.6, 1.8, GREEN); g.tube(0, 1, 23.8, 0.8, 0.35, 3, GREEN, 8); g.beam([0.9, 1, 23.8], [0.9, 1, 29], 0.2, GREEN); for (const s of [-1, 1]) g.beam([0, 1.3, 25.8], [s * 2, 1.8, 27], 0.5, GREEN);
    },
    parthenon(g) {
      for (let i = 0; i < 3; i++) g.box(0, 0, i * 0.55, 34 - i * 1.4, 72.5 - i * 1.4, 0.55, STONE); const z = 1.65, X = 14.4, Y = 33.8; for (let i = 0; i < 8; i++) for (const s of [-1, 1]) g.tube(-X + i * X * 2 / 7, s * Y, z, 0.95, 0.74, 10.4, LIGHT, 10); for (let i = 1; i < 16; i++) for (const s of [-1, 1]) g.tube(s * X, -Y + i * Y * 2 / 16, z, 0.95, 0.74, s > 0 && i > 6 && i < 11 ? 3 + hash(i) * 5 : 10.4, LIGHT, 10);
      for (const s of [-1, 1]) g.box(0, s * Y, z + 10.4, 30.8, 2, 3.3, STONE); g.box(-X, 0, z + 10.4, 2, 69, 3.3, STONE); for (const [y, d] of [[-21, 26], [24, 20]]) g.box(X, y, z + 10.4, 2, d, 3.3, STONE); g.gable(0, -Y, z + 13.7, 31, 2, 4, LIGHT); g.loft([[-15.4, Y - 1, z + 13.7], [-6, Y - 1, z + 13.7], [-6, Y + 1, z + 13.7], [-15.4, Y + 1, z + 13.7]], [[-15.3, Y - 1, z + 13.8], [-6, Y - 1, z + 16.1], [-6, Y + 1, z + 16.1], [-15.3, Y + 1, z + 13.8]], LIGHT); for (const s of [-1, 1]) { g.box(s * 10.2, -12, z, 1.2, 26, 8, STONE); g.box(s * 10.2, 20, z, 1.2, 16, 5, STONE); }
    },
    basil(g) {
      const R = [0.92, 0.38, 0.26], t = (x, y, r, h, d, c) => { g.tube(x, y, 0, r * 1.25, r * 1.2, h * 0.45, R, 8, PI / 8); g.tube(x, y, h * 0.45, r * 1.05, r, h * 0.35, WHITE, 8, PI / 8); g.tube(x, y, h * 0.8, r * 0.78, r * 0.78, h * 0.2, R, 16); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; g.beam([x + cos(a) * r * 0.78, y + sin(a) * r * 0.78, h * 0.84], [x + cos(a) * r * 0.78, y + sin(a) * r * 0.78, h * 0.96], r * 0.2, DARK); } g.onion(x, y, h, r * 1.15, d, c, 20); g.tube(x, y, h + d * 0.93, 0.25, 0.08, 5, GOLD, 5); g.beam([x - 0.9, y, h + d + 2.4], [x + 0.9, y, h + d + 2.4], 0.25, GOLD); };
      g.box(0, 0, 0, 40, 36, 7, R); g.box(0, 0, 7, 41, 37, 0.8, WHITE); for (let i = -4; i <= 4; i++) for (const s of [-1, 1]) g.window(i * 4.2, s * 18, 1, 2.4, 5, WHITE, s);
      const B = [0.32, 0.62, 0.95], G = [0.35, 0.78, 0.48], Y = [1, 0.80, 0.28]; t(0, -14, 4.2, 25, 9, [B, WHITE, B, WHITE]); t(0, 14, 4.2, 25, 9, [R, WHITE, R, Y]); t(-15, 0, 4.2, 25, 9, [G, Y, G, Y]); t(15, 0, 4.2, 25, 9, [Y, G, Y, G]); t(-10.5, -10, 3, 18, 7.5, [R, G, R, G]); t(10.5, -10, 3, 18, 7.5, [G, WHITE, B, WHITE]); t(-10.5, 10, 3, 18, 7.5, [Y, B, Y, B]); t(10.5, 10, 3, 18, 7.5, [WHITE, R, WHITE, R]);
      g.tube(0, 0, 0, 7, 6.4, 28, R, 8, PI / 8); g.tube(0, 0, 28, 6.6, 6.2, 3, WHITE, 8, PI / 8); g.tube(0, 0, 31, 6, 1.7, 20, R, 8, PI / 8); for (let i = 0; i < 8; i++) { const a = PI / 8 + i / 8 * TAU; g.beam([cos(a) * 6, sin(a) * 6, 31], [cos(a) * 1.7, sin(a) * 1.7, 51], 0.5, WHITE); } g.tube(0, 0, 51, 1.6, 1.6, 3, WHITE, 8); g.onion(0, 0, 54, 2.5, 5, GOLD); g.tube(0, 0, 58.6, 0.2, 0.05, 5, GOLD, 5); g.box(-22, 14, 0, 6, 6, 16, WHITE); g.tube(-22, 14, 16, 3.6, 0.1, 13, G, 8);
    },
    liberty(g) {
      const V = [0.46, 0.86, 0.74], star = []; for (let i = 0; i < 22; i++) { const a = i / 22 * TAU, r = i % 2 ? 34 : 46; star.push([cos(a) * r, sin(a) * r]); } const lv = (k, z) => star.map(([x, y]) => [x * k, y * k, z]); g.loft(lv(1, 0), lv(0.97, 9), STONE); g.box(0, 0, 9, 28, 28, 6, STONE, 0.9); g.box(0, 0, 15, 19, 19, 27, STONE, 0.72); g.box(0, 0, 26, 18, 18, 1.4, LIGHT); for (const x of [-4, 0, 4]) { g.window(x, -8.6, 29, 2.2, 8); g.window(x, 8.6, 29, 2.2, 8, DARK, 1); } g.box(0, 0, 41, 16.5, 16.5, 2, LIGHT); g.box(0, 0, 43, 13, 13, 4, STONE);
      const el = (prof, y = 0) => { for (let i = 1; i < prof.length; i++) { const [a, b, z, dx = 0, dy = 0] = prof[i - 1], [c, d, w, ex = 0, ey = 0] = prof[i], r = (p, q, t, x, yy) => Array.from({ length: 20 }, (_, k) => { const v = k / 20 * TAU, f = 1 + (z < 72 ? 0.07 * (k % 2 ? 1 : -1) : 0); return [x + cos(v) * p * f, y + yy + sin(v) * q * f, t]; }); g.loft(r(a, b, z, dx, dy), r(c, d, w, ex, ey), V); } };
      el([[5.6, 4.8, 47], [5.4, 4.6, 52], [4.6, 3.9, 60], [4.1, 3.4, 67], [3.6, 2.9, 71], [4.1, 2.9, 75], [4.3, 2.7, 78], [3, 2, 80], [1.3, 1.3, 81], [1.2, 1.2, 82]]); el([[1.2, 1.3, 82], [1.75, 1.9, 83.5], [1.8, 2, 85], [1.5, 1.7, 86.6], [0.6, 0.7, 87.6]], -0.2); g.tube(0, -0.2, 85.6, 2.2, 2.3, 1, V, 14); for (let i = 0; i < 7; i++) { const a = PI + (i / 6) * PI; const u = [cos(a), sin(a) * 0.35, 0.75 + 0.55 * sin((i / 6) * PI)]; g.beam([cos(a) * 2, -0.2 + sin(a) * 0.7, 86.4], [u[0] * 5.2, -0.4 + u[1] * 3, 86.4 + u[2] * 3], 0.45, V); }
      g.beam([-3.6, 0, 77], [-5.3, -0.4, 83], 2.1, V); g.beam([-5.3, -0.4, 83], [-5.6, -0.6, 89], 1.6, V); g.tube(-5.6, -0.6, 88.6, 0.7, 1.5, 1.6, V, 10); g.tube(-5.6, -0.6, 90.2, 1.6, 1.6, 0.4, V, 10); g.onion(-5.6, -0.6, 90.6, 1.2, 3, [1.6, 1.15, 0.4], 12); g.beam([3.7, 0, 77], [4.4, -1.6, 71.5], 2, V); g.beam([4.4, -1.6, 71.5], [3.4, -3.8, 73], 1.6, V); g.loft([[2, -4.2, 69.8], [4.9, -3.4, 69.4], [4.8, -2.8, 69.4], [1.9, -3.6, 69.8]], [[2.6, -4.6, 75.4], [5.4, -3.8, 75], [5.3, -3.2, 75], [2.5, -4, 75.4]], V);
    },
    washington: (g) => { g.box(0, 0, 0, 16.8, 16.8, 152, WHITE, 0.625); g.box(0, 0, 152, 10.5, 10.5, 17, WHITE, 0.01); for (const s of [-1, 1]) { g.window(s * 1.6, -5.2, 154, 0.8, 2); g.window(s * 1.6, 5.2, 154, 0.8, 2, DARK, 1); } },
    capitol(g) {
      g.box(0, 0, 0, 100, 40, 21, WHITE); for (const s of [-1, 1]) { g.box(s * 88, 0, 0, 44, 72, 21, WHITE); g.box(s * 58, 0, 0, 20, 26, 19, WHITE); for (const f of [-1, 1]) { g.cols(s * 88 - 16, f * 39, s * 88 + 16, f * 39, 8, 0.9, 5, 12); g.box(s * 88, f * 38, 17, 38, 6, 2.6, WHITE); g.gable(s * 88, f * 38, 19.6, 38, 6, 5, WHITE); g.box(s * 88, f * 39, 0, 42, 9, 5, WHITE); } } for (const f of [-1, 1]) { g.cols(-24, f * 23, 24, f * 23, 12, 0.9, 5, 12); g.box(0, f * 22, 17, 52, 6, 2.6, WHITE); g.gable(0, f * 22, 19.6, 26, 6, 5, WHITE); g.box(0, f * 24, 0, 56, 10, 5, WHITE); for (let i = -10; i <= 10; i++) if (abs(i) > 5) g.window(i * 4.6, f * 20, 7, 1.8, 6, DARK, f); }
      g.tube(0, 0, 21, 21, 20, 9, WHITE, 8, PI / 8); drum(g, 0, 0, 30, 18, 15, 36, WHITE); g.tube(0, 0, 45, 15.6, 15, 9, WHITE, 36); for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; g.beam([cos(a) * 15.5, sin(a) * 15.5, 46.5], [cos(a) * 15.3, sin(a) * 15.3, 51], 1.5, DARK); } g.dome(0, 0, 54, 14.6, 19, WHITE, 36); ribs(g, 0, 0, 54, 14.6, 19, 24, 0.5, LIGHT); g.tube(0, 0, 72, 3.2, 2.8, 8, WHITE, 12); g.dome(0, 0, 80, 3, 2.4, WHITE, 12); g.tube(0, 0, 82, 0.9, 0.4, 6, GREEN, 8);
    },
    goldengate(g) {
      const O = [1, 0.42, 0.22], half = 640, z = 67; for (const s of [-1, 1]) { const y = s * half; g.box(0, y, 0, 42, 26, 12, STONE); for (const x of [-13.7, 13.7]) { g.box(x, y, 12, 10, 16, 55, O); g.box(x, y, 67, 8.4, 13, 52, O); g.box(x, y, 119, 7, 11, 45, O); g.box(x, y, 164, 6, 9.5, 38, O); g.box(x, y, 202, 5, 8, 25, O); } for (const [h, k] of [[108, 11], [155, 10], [196, 9], [221, 6]]) g.box(0, y, h, 24, 7, k, O); for (const [a, b] of [[14, 38], [38, 62]]) { g.beam([-13, y, a], [13, y, b], 3, O); g.beam([13, y, a], [-13, y, b], 3, O); } }
      g.box(0, 0, z, 27, half * 2 + 686, 2, [0.35, 0.42, 0.48]); for (const x of [-13.5, 13.5]) { g.box(x, 0, z - 6, 1.4, half * 2 + 686, 7.6, O); for (let i = -65; i < 65; i++) g.beam([x, i * 15, z - 6], [x, (i + 1) * 15, z + 1], 0.7, O); let p = null; for (let i = -40; i <= 40; i++) { const y = i / 40 * half, q = [x, y, z + 6 + 154 * (i / 40) ** 2]; if (p) g.beam(p, q, 1.6, O); g.beam([x, y, z], q, 0.45, O); p = q; } for (const s of [-1, 1]) { p = null; for (let i = 0; i <= 14; i++) { const t = i / 14, q = [x, s * (half + t * 343), 227 - (227 - z) * t - 30 * sin(t * PI)]; if (p) g.beam(p, q, 1.6, O); if (i % 1 === 0) g.beam([x, q[1], z], q, 0.45, O); p = q; } } }
    },
    craffe(g) { g.arch(0, 0, 0, 14, 14, 18, 4.6, 5, STONE); g.gable(0, 0, 18, 14, 14, 6, ROOF); for (const s of [-1, 1]) { g.tube(s * 11.5, 0, 0, 7.4, 7, 24, STONE, 24); g.tube(s * 11.5, 0, 23, 8, 8, 2.4, LIGHT, 24); g.tube(s * 11.5, 0, 25.4, 7.4, 0.2, 13, ROOF, 24); for (const z of [6, 14]) g.window(s * 11.5, -7.1, z, 1, 3.4); } g.box(0, 0, 24, 3, 3, 5, STONE); g.tube(0, 0, 29, 2, 0.05, 7, ROOF, 8); },
  };
  function hash(n) { const x = sin(n * 127.1) * 43758.5453; return x - Math.floor(x); }

  // Nom, lat, lon, façade, emprise au sol (largeur, profondeur), hauteur, modèle, autres noms
  const M = (n, y, x, face, w, d, h, make, k = '', s = '') => ({ n, y, x, face, w, d, h, make, k, s });
  const LIST = [
    M('Tour Eiffel', 48.85837, 2.29448, 136, 125, 125, 330, MODELS.eiffel, 'eiffel tower|eiffel', 'la tour Eiffel'),
    M('Arc de Triomphe', 48.87379, 2.29503, 116, 45, 22, 50, MODELS.arc, 'arc de triomphe de l etoile', 'l’Arc de Triomphe'),
    M('Notre-Dame de Paris', 48.85296, 2.3499, 297, 48, 128, 96, gothic({ L: 128, W: 46, N: 42, T: 69, tw: 15, fleche: 96, out: 1.08 }), 'notre dame|cathedrale notre dame|cathedrale notre dame de paris|cathedrale de paris'),
    M('Sacré-Cœur', 48.88672, 2.34306, 172, 50, 85, 91, MODELS.sacre, 'sacre coeur|basilique du sacre coeur|sacre coeur de montmartre', 'le Sacré-Cœur'),
    M('Dôme des Invalides', 48.85503, 2.3125, 179, 58, 58, 107, MODELS.invalides, 'invalides|les invalides', 'le dôme des Invalides'),
    M('Panthéon', 48.84622, 2.3464, 290, 84, 110, 83, MODELS.pantheon, 'pantheon de paris', 'le Panthéon'),
    M('Obélisque de Louxor', 48.86547, 2.32113, 110, 7, 7, 31, MODELS.obelisk, 'obelisque|obelisque de la concorde', 'l’obélisque de la Concorde'),
    M('Cathédrale de Reims', 49.25385, 4.0341, 235, 50, 149, 81, gothic({ L: 149, W: 46, N: 48, T: 81, tw: 15, out: 1.32, fleche: 87 }), 'notre dame de reims', 'la cathédrale de Reims'),
    M('Cathédrale de Strasbourg', 48.58189, 7.75103, 240, 52, 112, 142, gothic({ L: 112, W: 50, N: 40, tw: 16, T: 66, right: { T: 66, spire: 0 }, left: { T: 100, spire: 42 }, stone: [1, 0.62, 0.46], out: 1.1, central: 26 }), 'notre dame de strasbourg', 'la cathédrale de Strasbourg'),
    M('Cathédrale de Metz', 49.1202, 6.1757, 215, 46, 136, 93, gothic({ L: 136, W: 40, N: 50, tw: 11, T: 60, right: { T: 68, spire: 25 }, stone: [1, 0.80, 0.42], trans: 0.68, out: 1.2 }), 'saint etienne de metz', 'la cathédrale de Metz'),
    M('Cathédrale d’Amiens', 49.89472, 2.30222, 290, 48, 145, 112, gothic({ L: 145, W: 46, N: 54, tw: 13, T: 65, fleche: 112, out: 1.4 }), 'notre dame d amiens|cathedrale d amiens', 'la cathédrale d’Amiens'),
    M('Basilique Saint-Epvre', 48.6959, 6.1799, 160, 32, 85, 87, gothic({ L: 85, W: 30, N: 32, tw: 11, T: 34, left: { T: -1 }, right: { T: -1 }, out: 1.1, fleche: 45 }), 'saint epvre|basilique saint epvre de nancy', 'la basilique Saint-Epvre'),
    M('Porte de la Craffe', 48.6987, 6.1777, 340, 38, 15, 38, MODELS.craffe, 'la craffe|craffe', 'la porte de la Craffe'),
    M('Basilique de Saint-Nicolas-de-Port', 48.6313, 6.3031, 280, 38, 87, 87, gothic({ L: 87, W: 36, N: 42, tw: 12, T: 62, left: { T: 62, spire: 25, col: ROOF }, right: { T: 60, spire: 23, col: ROOF }, out: 1.05 }), 'basilique saint nicolas|saint nicolas de port basilique', 'la basilique de Saint-Nicolas-de-Port'),
    M('Big Ben', 51.5007, -0.12457, 180, 14, 14, 96, MODELS.bigben, 'tour elizabeth|elizabeth tower'),
    M('Tower Bridge', 51.50546, -0.07538, 159, 30, 262, 65, MODELS.towerbridge, 'pont de la tour'),
    M('Cathédrale Saint-Paul', 51.51384, -0.0984, 258, 75, 158, 111, MODELS.stpaul, 'saint paul|cathedrale saint paul de londres|st paul s cathedral', 'la cathédrale Saint-Paul'),
    M('Colisée', 41.89021, 12.49223, 200, 188, 156, 48, MODELS.colosseum, 'colosseum|colisee de rome', 'le Colisée'),
    M('Basilique Saint-Pierre', 41.90219, 12.4536, 91, 137, 210, 136, MODELS.stpeter, 'saint pierre de rome|basilique saint pierre de rome', 'la basilique Saint-Pierre'),
    M('Tour de Pise', 43.72297, 10.3966, 0, 17, 17, 56, MODELS.pisa, 'leaning tower of pisa|tour penchee|tour de pise', 'la tour de Pise'),
    M('Cathédrale de Florence', 43.77312, 11.2564, 283, 90, 155, 114, MODELS.florence, 'duomo de florence|duomo|santa maria del fiore', 'la cathédrale de Florence'),
    M('Sagrada Família', 41.40363, 2.17436, 135, 62, 92, 172, MODELS.sagrada, 'sagrada familia', 'la Sagrada Família'),
    M('Taj Mahal', 27.17501, 78.0421, 180, 95, 95, 73, MODELS.taj, '', 'le Taj Mahal'),
    M('Pyramide de Khéops', 29.97915, 31.13421, 180, 230, 230, 139, MODELS.pyramid(230, 139), 'pyramides de gizeh|pyramides|pyramides d egypte|kheops|grande pyramide|pyramids', 'la pyramide de Khéops'),
    M('Pyramide de Khéphren', 29.976, 31.13078, 180, 215, 215, 136, MODELS.pyramid(215, 136, true), 'khephren', 'la pyramide de Khéphren'),
    M('Pyramide de Mykérinos', 29.97256, 31.12828, 180, 105, 105, 62, MODELS.pyramid(105, 62), 'mykerinos', 'la pyramide de Mykérinos'),
    M('Porte de Brandebourg', 52.51628, 13.3777, 84, 62, 14, 26, MODELS.brandenburg, 'brandenburg gate|porte de brandebourg', 'la porte de Brandebourg'),
    M('Parthénon', 37.97153, 23.72667, 258, 31, 70, 18, MODELS.parthenon, 'acropole|l acropole|parthenon d athenes', 'le Parthénon'),
    M('Basilique Saint-Basile', 55.75252, 37.62309, 235, 48, 44, 64, MODELS.basil, 'saint basile|saint basile le bienheureux|cathedrale saint basile', 'la cathédrale Saint-Basile'),
    M('Statue de la Liberté', 40.68925, -74.0445, 145, 92, 92, 93, MODELS.liberty, 'statue of liberty', 'la statue de la Liberté'),
    M('Washington Monument', 38.88948, -77.03524, 180, 17, 17, 169, MODELS.washington, 'obelisque de washington', 'l’obélisque de Washington'),
    M('Capitole', 38.88981, -77.0091, 90, 220, 90, 88, MODELS.capitol, 'capitole de washington|us capitol|capitol', 'le Capitole'),
    M('Golden Gate Bridge', 37.81994, -122.47846, 174, 42, 1966, 227, MODELS.goldengate, 'golden gate|pont du golden gate', 'le Golden Gate'),
    M('Cathédrale de Cologne', 50.94129, 6.95817, 277, 62, 144, 157, gothic({ L: 144, W: 58, N: 52, tw: 21, T: 98, spires: 59, out: 1.4, fleche: 109 }), 'dom de cologne', 'la cathédrale de Cologne'),
  ];
  const cache = new Map();
  function mesh(m) { if (!cache.has(m)) { const g = builder(); m.make(g); if (m.n === 'Basilique Saint-Epvre') { g.box(0, -40, 0, 12, 12, 46, LIGHT); g.tube(0, -40, 46, 5.8, 5, 8, LIGHT, 8, PI / 8); g.tube(0, -40, 54, 5.4, 0.1, 33, ROOF, 8, PI / 8); for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) g.tube(a * 5.4, -40 + b * 5.4, 46, 1, 0.05, 10, LIGHT, 4); g.window(0, -46.1, 0, 4, 10); g.window(0, -46.1, 30, 4, 12); } cache.set(m, new Float32Array(g.out)); } return cache.get(m); }
  // ---------- dessin ----------
  const VS = `#version 300 es
layout(location=0) in vec3 p;layout(location=1) in vec3 n;layout(location=2) in vec3 k;uniform mat4 m;uniform float grow,spin;uniform float tall;out vec3 vk;
void main(){float c=cos(spin),s=sin(spin);vec3 w=vec3(c*n.x-s*n.y,s*n.x+c*n.y,n.z);
float sun=max(0.,dot(w,normalize(vec3(-.45,-.62,.64)))),sky=.5+.5*w.z,back=max(0.,dot(w,normalize(vec3(.7,.5,.1))));
vk=k*(.27+.70*sun+.20*sky)+vec3(.20,.21,.24)*back*.4+k*.16*clamp(p.z/tall,0.,1.);gl_Position=m*vec4(p.xy,p.z*grow,1);}`;
  const FS = `#version 300 es
precision mediump float;in vec3 vk;out vec4 o;void main(){o=vec4(min(vk,vec3(1)),1);}`;
  function shader(gl) {
    const p = gl.createProgram(); for (const [t, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const h = gl.createShader(t); gl.shaderSource(h, src); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.linkProgram(p);
    return { p, m: gl.getUniformLocation(p, 'm'), grow: gl.getUniformLocation(p, 'grow'), spin: gl.getUniformLocation(p, 'spin'), tall: gl.getUniformLocation(p, 'tall') };
  }
  function upload(gl, data) {
    const vao = gl.createVertexArray(), buf = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 36, i * 12); } gl.bindVertexArray(null); return { vao, n: data.length / 9 };
  }
  // Emprise au sol, en longitudes et latitudes (k : marge), pour masquer les blocs de la carte
  const place = (m) => m.fit || m;
  function ground(m, k = 0.8) {
    const f = place(m), a = -(f.face - 180) * PI / 180, c = cos(a), s = sin(a), kx = 1 / (111320 * cos(f.y * PI / 180)), ky = 1 / 111320, pts = [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]].map(([i, j]) => { const x = i * m.w / 2 * k, y = j * m.d / 2 * k; return [f.x + (c * x - s * y) * kx, f.y + (s * x + c * y) * ky]; }); return [pts];
  }
  // Cale le modèle sur le vrai contour du bâtiment, si celui de la carte a bien la taille attendue
  function align(m, polygons) {
    if (m.fit || m.loose) return false; const kx = 111320 * cos(m.y * PI / 180), ky = 111320; let best = null;
    for (const ring of polygons) {
      const p = ring.map(([x, y]) => [(x - m.x) * kx, (y - m.y) * ky]); let inside = false, area = 0; for (let i = 1; i < p.length; i++) { const [ax, ay] = p[i - 1], [bx, by] = p[i]; area += ax * by - bx * ay; if ((ay > 0) !== (by > 0) && 0 < (bx - ax) * (0 - ay) / (by - ay) + ax) inside = !inside; } area = abs(area / 2);
      if (!inside || area < m.w * m.d * 0.3) continue;
      for (let i = 1; i < p.length; i++) { // plus petit rectangle englobant, côté par côté
        const dx = p[i][0] - p[i - 1][0], dy = p[i][1] - p[i - 1][1], l = hypot(dx, dy); if (l < 3) continue; const u = dx / l, v = dy / l; let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (const [x, y] of p) { const a = x * u + y * v, b = -x * v + y * u; a0 = min(a0, a); a1 = max(a1, a); b0 = min(b0, b); b1 = max(b1, b); }
        for (const [w, d, ang] of [[a1 - a0, b1 - b0, Math.atan2(v, u)], [b1 - b0, a1 - a0, Math.atan2(v, u) + PI / 2]]) {
          const off = abs(w / m.w - 1) + abs(d / m.d - 1); if (abs(w / m.w - 1) > 0.25 || abs(d / m.d - 1) > 0.2) continue; let face = 180 - ang * 180 / PI, turn = ((face - m.face) % 360 + 540) % 360 - 180; if (abs(turn) > 90) { face += 180; turn = ((face - m.face) % 360 + 540) % 360 - 180; } if (abs(turn) > 40) continue;
          const ca = (a0 + a1) / 2, cb = (b0 + b1) / 2, cx = ca * u - cb * v, cy = ca * v + cb * u, score = off + (a1 - a0) * (b1 - b0) / (m.w * m.d) * 0.3; if (!best || score < best.score) best = { score, face, x: m.x + cx / kx, y: m.y + cy / ky };
        }
      }
    }
    if (best) m.fit = best; return !!best;
  }
  // Calque MapLibre qui dessine les monuments proches, avec la même profondeur que les immeubles
  function layer() {
    let map, sh; const done = new Map();
    return {
      id: 'monuments', type: 'custom', renderingMode: '3d', onAdd(m, gl) { map = m; sh = shader(gl); }, onRemove(m, gl) { for (const u of done.values()) gl.deleteVertexArray(u.vao); done.clear(); },
      render(gl, args) {
        const z = map.getZoom(); if (z < 12.5) return; const grow = min(1, max(0.02, (z - 13.4) / 1.7)), c = map.getCenter(), M = args.defaultProjectionData?.mainMatrix || args.modelViewProjectionMatrix; let started = false;
        for (const m of near(c.lng, c.lat, 14)) {
          if (!started) { started = true; gl.useProgram(sh.p); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.disable(gl.STENCIL_TEST); }
          if (!done.has(m)) done.set(m, upload(gl, mesh(m))); const u = done.get(m), f = place(m), mc = maplibregl.MercatorCoordinate.fromLngLat([f.x, f.y], 0), k = mc.meterInMercatorCoordinateUnits(), a = -(f.face - 180) * PI / 180, co = cos(a) * k, si = sin(a) * k;
          // Position calculée en double précision ici, pour éviter les tremblements de près
          const L = [co, -si, 0, 0, -si, -co, 0, 0, 0, 0, k, 0, mc.x, mc.y, 0, 1], R = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let q = 0; q < 4; q++) s += M[q * 4 + i] * L[j * 4 + q]; R[j * 4 + i] = s; }
          gl.uniformMatrix4fv(sh.m, false, R); gl.uniform1f(sh.grow, grow); gl.uniform1f(sh.spin, a); gl.uniform1f(sh.tall, m.h); gl.bindVertexArray(u.vao); gl.drawArrays(gl.TRIANGLES, 0, u.n);
        }
        if (started) gl.bindVertexArray(null);
      },
    };
  }
  const near = (x, y, km = 40) => LIST.filter((m) => hypot((m.x - x) * cos(y * PI / 180), m.y - y) * 111.32 < km);
  for (const m of LIST) if (/^(?:Tour Eiffel|Statue|Pyramide|Golden|Tower Bridge|Obél|Washington|Colisée|Tour de Pise)/.test(m.n)) m.loose = true; // déjà bien placés, ou contour trompeur
  return { list: LIST, mesh, near, shader, upload, ground, align, layer };
})();
if (typeof module !== 'undefined') module.exports = monuments;
