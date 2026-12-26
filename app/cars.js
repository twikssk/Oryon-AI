// Voitures originales, dessinées par formules : aucune ne copie un modèle existant. x : longueur (avant en +x), y : largeur, z : hauteur, en mètres.
const cars = (() => {
  const { sin, cos, PI, max, min, abs, hypot, sqrt } = Math, TAU = PI * 2, mix = (a, b, t) => a + (b - a) * t, clamp = (x, a, b) => max(a, min(b, x));
  // Courbe douce passant par des points [x, z] rangés par x croissant (sans dépassement)
  function curve(pts) {
    const n = pts.length, d = [], m = []; for (let i = 0; i < n - 1; i++) d.push((pts[i + 1][1] - pts[i][1]) / (pts[i + 1][0] - pts[i][0]));
    for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 / (1 / d[i - 1] + 1 / d[i]));
    return (x) => { if (x <= pts[0][0]) return pts[0][1]; if (x >= pts[n - 1][0]) return pts[n - 1][1]; let i = 0; while (x > pts[i + 1][0]) i++; const h = pts[i + 1][0] - pts[i][0], t = (x - pts[i][0]) / h, u = t * t, v = u * t; return (2 * v - 3 * u + 1) * pts[i][1] + (v - 2 * u + t) * h * m[i] + (3 * u - 2 * v) * pts[i + 1][1] + (v - u) * h * m[i + 1]; };
  }

  // ---------- catalogue ----------
  // L W H : dimensions ; wb : empattement ; fo : porte-à-faux avant ; R : roue ; g : garde au sol ; hood : [nez, capot, base du pare-brise] ; belt, deck : ceinture, arrière
  // cab : positions (0 = arrière, 1 = avant) de la base du pare-brise, début et fin du toit, bas de la lunette ; post : montants ; blind : partie pleine à l'arrière du vitrage
  const base = { nose: 3.4, tail: 3.6, plan: 3.2, tuck: 0.70, crown: 0.045, post: [0.47], blind: 0.24, spokes: 5, rim: 0.70, lamp: [0.66, 0.10, 0.34, 0.10], rear: [0.78, 0.09, 0.30, 0.02], grille: [0.36, 0.20, 0.55], flare: 0.02, color: 'gris', bow: 0.2 };
  const KINDS = {
    citadine: { L: 3.65, W: 1.66, H: 1.50, wb: 2.40, fo: 0.68, R: 0.30, g: 0.17, hood: [0.70, 0.92, 1.0], belt: 0.98, deck: 0.98, cab: [0.77, 0.56, 0.13, 0.015], post: [0.42], blind: 0.17, tuck: 0.74, lamp: [0.70, 0.17, 0.42, 0.04], rear: [0.86, 0.22, 0.52, 0], grille: [0.42, 0.12, 0.42], color: 'jaune', spokes: 6 },
    compacte: { L: 4.28, W: 1.80, H: 1.46, wb: 2.63, fo: 0.84, R: 0.33, g: 0.15, hood: [0.66, 0.88, 0.98], belt: 0.96, deck: 1.0, cab: [0.72, 0.53, 0.14, 0.015], post: [0.43], blind: 0.20, lamp: [0.67, 0.11, 0.38, 0.08], rear: [0.88, 0.13, 0.42, 0], grille: [0.38, 0.16, 0.5], color: 'bleu', spokes: 5 },
    berline: { L: 4.75, W: 1.84, H: 1.43, wb: 2.86, fo: 0.86, R: 0.34, g: 0.14, hood: [0.64, 0.86, 0.96], belt: 0.95, deck: 1.02, cab: [0.70, 0.53, 0.27, 0.11], post: [0.455], blind: 0.29, lamp: [0.65, 0.09, 0.38, 0.07], rear: [0.84, 0.10, 0.36, 0.05], grille: [0.40, 0.20, 0.46], color: 'gris', spokes: 10 },
    break: { L: 4.78, W: 1.85, H: 1.47, wb: 2.86, fo: 0.88, R: 0.34, g: 0.15, hood: [0.65, 0.87, 0.97], belt: 0.96, deck: 1.0, cab: [0.71, 0.54, 0.08, 0.012], post: [0.46, 0.27], blind: 0.09, rails: true, lamp: [0.66, 0.10, 0.38, 0.07], rear: [0.88, 0.14, 0.40, 0], color: 'vert', spokes: 10 },
    suv: { L: 4.68, W: 1.92, H: 1.69, wb: 2.75, fo: 0.88, R: 0.38, g: 0.21, hood: [0.80, 1.04, 1.14], belt: 1.12, deck: 1.14, cab: [0.72, 0.55, 0.09, 0.012], post: [0.45, 0.24], blind: 0.13, clad: true, rails: true, lamp: [0.86, 0.08, 0.42, 0.05], rear: [1.02, 0.10, 0.50, 0], grille: [0.52, 0.26, 0.55], color: 'blanc', spokes: 5, flare: 0.03 },
    '4x4': { L: 4.35, W: 1.90, H: 1.90, wb: 2.60, fo: 0.72, R: 0.42, g: 0.28, hood: [1.02, 1.12, 1.16], belt: 1.16, deck: 1.18, cab: [0.69, 0.63, 0.03, 0.012], post: [0.47, 0.25], blind: 0.08, tuck: 0.86, nose: 7, tail: 8, plan: 8, clad: true, rails: true, spare: true, bow: 0.04, crown: 0.02, lamp: [0.92, 0.20, 0.52, 0], rear: [0.92, 0.22, 0.60, 0], grille: [0.80, 0.22, 0.42], color: 'sable', spokes: 6, rim: 0.60, flare: 0.05 },
    coupe: { L: 4.50, W: 1.86, H: 1.32, wb: 2.68, fo: 0.88, R: 0.35, g: 0.12, hood: [0.58, 0.79, 0.90], belt: 0.90, deck: 0.96, cab: [0.66, 0.49, 0.31, 0.06], post: [], blind: 0.31, tuck: 0.66, lamp: [0.61, 0.07, 0.40, 0.10], rear: [0.78, 0.07, 0.60, 0.02], grille: [0.36, 0.17, 0.42], color: 'rouge', spokes: 10, flare: 0.035 },
    sportive: { L: 4.42, W: 1.90, H: 1.25, wb: 2.52, fo: 0.92, R: 0.355, g: 0.105, hood: [0.54, 0.76, 0.86], belt: 0.86, deck: 0.94, cab: [0.63, 0.46, 0.31, 0.03], post: [], blind: 0.34, tuck: 0.62, wing: 0.16, lamp: [0.60, 0.07, 0.42, 0.14], rear: [0.76, 0.05, 0.62, 0], grille: [0.31, 0.13, 0.52], color: 'orange', spokes: 5, flare: 0.05, vents: true },
    supercar: { L: 4.58, W: 2.02, H: 1.14, wb: 2.66, fo: 1.06, R: 0.36, g: 0.10, hood: [0.46, 0.66, 0.78], belt: 0.82, deck: 0.92, cab: [0.735, 0.49, 0.40, 0.09], post: [], blind: 0.42, tuck: 0.56, nose: 2.5, wing: 0.24, lift: true, bow: 0.34, lamp: [0.54, 0.05, 0.50, 0.17], rear: [0.74, 0.04, 0.74, 0], grille: [0.27, 0.12, 0.70], color: 'violet', spokes: 5, flare: 0.05, vents: true, intake: true },
    muscle: { L: 4.85, W: 1.93, H: 1.36, wb: 2.78, fo: 0.92, R: 0.37, g: 0.14, hood: [0.80, 0.93, 0.98], belt: 0.97, deck: 1.0, cab: [0.60, 0.44, 0.27, 0.07], post: [], blind: 0.28, tuck: 0.70, nose: 6, tail: 5.5, plan: 6, bow: 0.12, lamp: [0.72, 0.13, 0.52, 0], rear: [0.80, 0.12, 0.34, 0], grille: [0.70, 0.17, 0.52], stripes: true, color: 'noir', spokes: 5, flare: 0.04, scoop: true },
    cabriolet: { L: 4.20, W: 1.78, H: 1.27, wb: 2.46, fo: 0.82, R: 0.33, g: 0.13, hood: [0.60, 0.80, 0.90], belt: 0.90, deck: 0.93, cab: [0.66, 0.50, 0.32, 0.18], post: [], blind: 0.36, open: true, tuck: 0.72, lamp: [0.63, 0.12, 0.42, 0.06], rear: [0.76, 0.10, 0.46, 0], grille: [0.36, 0.13, 0.42], color: 'rouge', spokes: 6 },
    pickup: { L: 5.35, W: 1.95, H: 1.82, wb: 3.25, fo: 0.92, R: 0.41, g: 0.25, hood: [1.00, 1.14, 1.18], belt: 1.18, deck: 1.17, cab: [0.70, 0.58, 0.37, 0.335], post: [0.515], blind: 0.365, tuck: 0.80, nose: 6, tail: 9, plan: 7, bed: [0.02, 0.325], clad: true, bow: 0.08, lamp: [0.94, 0.16, 0.50, 0], rear: [0.98, 0.26, 0.74, 0], grille: [0.78, 0.30, 0.50], color: 'bleu', spokes: 6, rim: 0.62, flare: 0.05 },
    monospace: { L: 4.72, W: 1.86, H: 1.70, wb: 2.86, fo: 0.92, R: 0.34, g: 0.16, hood: [0.72, 0.96, 1.08], belt: 1.02, deck: 1.05, cab: [0.815, 0.58, 0.08, 0.012], post: [0.52, 0.29], blind: 0.08, lamp: [0.74, 0.14, 0.42, 0.10], rear: [1.05, 0.24, 0.62, 0], grille: [0.42, 0.18, 0.48], color: 'argent', spokes: 8 },
    van: { L: 5.30, W: 2.00, H: 2.35, wb: 3.40, fo: 0.95, R: 0.36, g: 0.19, hood: [0.92, 1.12, 1.24], belt: 1.22, deck: 1.24, cab: [0.875, 0.72, 0.02, 0.008], post: [], blind: 0.60, tuck: 0.88, tail: 9, plan: 7, bow: 0.12, crown: 0.02, lamp: [0.86, 0.18, 0.46, 0.05], rear: [1.05, 0.34, 0.76, 0], grille: [0.56, 0.26, 0.50], color: 'blanc', spokes: 8, rim: 0.60 },
    limousine: { L: 7.60, W: 1.94, H: 1.48, wb: 5.60, fo: 0.92, R: 0.36, g: 0.15, hood: [0.70, 0.92, 1.0], belt: 0.98, deck: 1.02, cab: [0.80, 0.70, 0.14, 0.06], post: [0.66, 0.54, 0.42, 0.29], blind: 0.17, lamp: [0.68, 0.10, 0.40, 0.04], rear: [0.84, 0.10, 0.40, 0], grille: [0.50, 0.28, 0.42], color: 'noir', spokes: 12 },
    retro: { L: 4.35, W: 1.70, H: 1.55, wb: 2.62, fo: 0.68, R: 0.34, g: 0.19, hood: [0.70, 1.0, 1.08], belt: 1.0, deck: 0.96, cab: [0.62, 0.53, 0.30, 0.10], post: [0.42], blind: 0.24, tuck: 0.72, nose: 2.5, tail: 2.2, plan: 2.6, crown: 0.14, chrome: true, lamp: [0.76, 0.20, 0.60, 0], rear: [0.70, 0.10, 0.66, 0], grille: [0.62, 0.30, 0.30], color: 'turquoise', spokes: 0, rim: 0.60, flare: 0.09, round: true },
    futuriste: { L: 4.70, W: 1.98, H: 1.30, wb: 3.05, fo: 0.78, R: 0.38, g: 0.12, hood: [0.56, 0.78, 0.90], belt: 0.86, deck: 0.92, cab: [0.84, 0.52, 0.36, 0.02], post: [0.50], blind: 0.20, tuck: 0.58, bow: 0.3, bar: true, lamp: [0.66, 0.025, 0.02, 0], rear: [0.80, 0.025, 0.02, 0], grille: [0.3, 0.0, 0.0], color: 'argent', spokes: 9, glassroof: true },
    monoplace: { race: true, L: 5.30, W: 1.95, H: 1.02, wb: 3.45, fo: 0.95, R: 0.35, g: 0.05, color: 'rouge', spokes: 10, rim: 0.66 },
  };
  const COLORS = { rouge: '#d3101c', orange: '#f26a0c', jaune: '#f5bd0a', vert: '#0d6b3f', bleu: '#0f4fc4', turquoise: '#1fa7a0', violet: '#5a1fb8', rose: '#e64c92', noir: '#0b0c10', blanc: '#e9ecee', gris: '#53595f', argent: '#a9b1b8', or: '#c79a3a', marron: '#5a3420', sable: '#b39b74' };

  // ---------- carrosserie ----------
  function build(kind, spec) {
    const c = { ...base, ...spec }, l = c.L / 2, data = [], idx = [], doors = [], tub = [-99, -99], X = (f) => (f - 0.5) * c.L, front = l - c.fo, rear = front - c.wb, arch = c.R * 1.13 + 0.015;
    const push = (p, n, a) => { data.push(...p, ...n, ...a); return data.length / 9 - 1; };
    // Grille de points -> surface lisse ; P(i, j) = [x, y, z, attributs…]
    function sheet(ni, nj, P, mat, flip = false) {
      const at = (i, j) => P(clamp(i, 0, ni), clamp(j, 0, nj)), start = data.length / 9, sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
      const G = []; for (let i = 0; i <= ni; i++) for (let j = 0; j <= nj; j++) G.push(at(i, j)); const q = (i, j) => G[clamp(i, 0, ni) * (nj + 1) + clamp(j, 0, nj)];
      for (let i = 0; i <= ni; i++) for (let j = 0; j <= nj; j++) { const p = q(i, j); let u = sub(q(i + 1, j), q(i - 1, j)), v = sub(q(i, j + 1), q(i, j - 1)); let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const h = hypot(...n) || 1; n = n.map((k) => (flip ? -k : k) / h); push(p.slice(0, 3), n, [mat, p[3] ?? 0, p[4] ?? 0]); }
      for (let i = 0; i < ni; i++) for (let j = 0; j < nj; j++) { const a = start + i * (nj + 1) + j, b = a + nj + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    }
    const both = (ni, nj, P, mat, flip) => { sheet(ni, nj, P, mat, flip); sheet(ni, nj, (i, j) => { const p = P(i, j); return [p[0], -p[1], p[2], p[3], p[4]]; }, mat, !flip); };
    const lathe = (cx, cy, cz, prof, mat, axis = 'y', n = 28) => sheet(n, prof.length - 1, (i, j) => { const a = i / n * TAU, [r, h] = prof[j]; return axis === 'y' ? [cx + cos(a) * r, cy + h, cz + sin(a) * r] : axis === 'x' ? [cx + h, cy + cos(a) * r, cz + sin(a) * r] : [cx + cos(a) * r, cy + sin(a) * r, cz + h]; }, mat, axis === 'y');
    const pod = (cx, cy, cz, rx, ry, rz, mat, p = 1, tag = 0) => sheet(18, 12, (i, j) => { const a = i / 18 * TAU, b = (j / 12 - 0.5) * PI, s = (v) => Math.sign(v) * abs(v) ** p; return [cx + rx * s(cos(b)) * s(cos(a)), cy + ry * s(cos(b)) * s(sin(a)), cz + rz * s(sin(b)), tag]; }, mat);
    const slab = (x, y, z, dx, dy, dz, mat, tag) => pod(x, y, z, dx / 2, dy / 2, dz / 2, mat, 0.22, tag);

    if (c.race) race(); else road();
    function road() {
      const [nz, hz, cz] = c.hood, [xc, r0, r1, xe] = c.cab.map(X), high = c.H - 0.02;
      const top = curve([[-l, c.deck * 0.93], [-l + 0.25, c.deck], [min(xe + 0.02, r1 - 0.1), c.deck + 0.005], [(r0 + r1) / 2, c.belt], [xc - 0.1, cz], [mix(xc, l, 0.45), mix(hz, cz, 0.45)], [l - 0.32, hz * 0.955], [l, nz]]);
      const mid = 0.50 * (c.g + nz) + 0.04, end = 0.62; // les extrémités s'arrondissent jusqu'au milieu du pare-chocs
      const round = (t, n) => (t >= 1 ? 1 : (1 - (1 - max(0, t)) ** n) ** (1 / n));
      const section = [[0.93, 0], [0.985, 0.22], [1, 0.48], [0.985, 0.74], [0.945, 0.90], [0.86, 0.975], [0.62, 1], [0.3, 1.0], [0, 1.0]], sy = curve(section.map((p, i) => [i / 8, p[0]])), sz = curve(section.map((p, i) => [i / 8, p[1]]));
      const ni = 210, xs = []; for (let i = 0; i <= ni; i++) { const u = i / ni * 2 - 1, k = Math.sign(u) * (1 - (1 - abs(u)) ** 1.9); xs.push(k * l * (1 - 1e-5)); }
      both(ni, 34, (i, j) => {
        const x = xs[i], v = j / 34, dF = (l - x) / end, dR = (x + l) / end, kw = i === 0 || i === ni ? 0 : min(round(dF, c.plan), round(dR, c.plan * 1.1)), kz = min(round(dF, c.nose), round(dR, c.tail));
        const waist = 1 - 0.035 * (1 - cos(clamp((x - rear) / (front - rear), 0, 1) * TAU)) / 2, bump = (o) => Math.exp(-(((x - o) / (arch * 1.05)) ** 4)), fl = bump(front) + bump(rear);
        const w = c.W / 2 * kw * waist * (1 - c.flare + c.flare * fl), zt = mid + (top(x) - mid) * kz, low = mid + (c.g - mid) * min(round(dF, 14), round(dR, 14)), ring = (o) => (abs(x - o) < arch ? c.R + sqrt(arch * arch - (x - o) ** 2) : 0), zl = min(max(low, ring(front), ring(rear)), zt - 0.05), cut = zl > low + 0.01 ? 1 : 0;
        const fend = c.flare * 1.6 * fl * Math.exp(-(((v - 0.52) / 0.2) ** 2)) * (1 - v), y = w * mix(sy(v), max(sy(v), v < 0.4 ? 1 : 0), cut), crown = c.crown * (1 - (y / (c.W / 2)) ** 2) * kz * (v > 0.5 ? 1 : 0) * clamp((v - 0.5) * 4, 0, 1);
        return [x, y, mix(zl, zt, sz(v)) + crown + fend, v, 0];
      }, 0, true);
      // Dessous et passages de roue
      slab((front + rear) / 2, 0, c.g + 0.09, c.wb + 0.9, c.W * 0.72, 0.12, 3); for (const o of [front, rear]) for (const s of [-1, 1]) lathe(o, s * (c.W / 2 - 0.36), c.R, [[0, -0.02], [arch * 1.0, 0], [arch * 1.0, 0.30]].map(([r, h]) => [r, h * s]), 3);
      // Pavillon : vitres et montants sont dessinés par le matériau, selon la position
      const roof = curve([[xe, top(xe) - 0.02], [mix(xe, r1, 0.55), mix(top(xe), high, 0.60)], [r1, high - 0.035], [mix(r1, r0, 0.6), high], [r0, high - 0.035], [mix(r0, xc, 0.5), mix(high, top(xc), 0.44)], [xc, top(xc) - 0.015]].sort((a, b) => a[0] - b[0]));
      const cs = [[1, 0], [0.985, 0.25], [0.955, 0.55], [0.90, 0.82], [0.80, 0.945], [0.55, 0.985], [0.28, 1], [0, 1]], cy = curve(cs.map((p, i) => [i / 7, p[0]])), czf = curve(cs.map((p, i) => [i / 7, p[1]]));
      const nc = 90; both(nc, 28, (i, j) => {
        const u = i / nc, k = u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) ** 2, x = mix(xe, xc, k), v = j / 28, zb = top(x) - 0.03, h = max(0.002, roof(x) - zb), edge = min(1, 0.90 + 0.10 * min((x - xe) / 0.5, (xc - x) / 0.6)), lean = clamp(h / (c.H - c.belt), 0, 1);
        const wb = c.W / 2 * 0.925 * min(edge, min(round((l - x) / end, c.plan), round((x + l) / end, c.plan * 1.1))), yb = wb * mix(1, mix(1, c.tuck / 0.925, 0.92), lean * czf(v)) * cy(v); const y = yb;
        const bow = c.bow * (1 - (y / wb) ** 2) * (x > r0 ? min(1, (x - r0) / 0.2) : x < r1 ? -0.45 * min(1, (r1 - x) / 0.2) : 0) * lean ** 0.3; return [x + bow, y, zb + h * czf(v), v, x];
      }, 1, true);
      // Portes : de l'avant vers l'arrière, [bord avant, bord arrière]. L'habitacle ne se voit que portes ouvertes.
      const ja = X(c.cab[0] - 0.035), jb = c.post.length ? X(c.post[0]) : X(c.blind + 0.02), jc = kind === 'limousine' ? X(0.29) : c.post.length > 1 || (c.L < 4.9 && c.post.length) ? X(c.blind + 0.03) : null; doors.push([ja, jb]); if (jc != null) doors.push([kind === 'limousine' ? X(0.42) : jb, jc]);
      tub[0] = c.open ? (jc ?? jb) - 0.42 : xe + 0.12; tub[1] = xc - 0.13;
      const low = c.g + 0.13, back = (jc ?? jb) - (jc != null ? 0.1 : 0.45), beltIn = c.belt - 0.09, fa = front - arch - 0.02, ra = rear + arch + 0.02; slab((fa + ra) / 2, 0, low, fa - ra, c.W * 0.93, 0.07, 3);
      {
        slab(min(ja + 0.05, xc - 0.02), 0, (low + beltIn) / 2, 0.05, c.W * 0.80, beltIn - low, 3); slab(back, 0, (low + beltIn) / 2, 0.06, c.W * 0.80, beltIn - low, 3); slab(ja - 0.12, 0, beltIn - 0.10, 0.34, c.W * 0.78, 0.20, 3);
        const rowOf = (x, bench) => { const seatZ = low + (c.H > 1.6 ? 0.30 : 0.20), headZ = min(c.H - 0.20, seatZ + 0.78), backH = headZ - seatZ - 0.10; for (const s of [-1, 1]) { const y = s * c.W * 0.20, half = c.W * (bench ? 0.195 : 0.135); pod(x, y, seatZ, 0.27, half, 0.10, 6, 0.55); pod(x - 0.27, y, seatZ + backH / 2, 0.075, half * 0.94, backH / 2 + 0.04, 6, 0.55); pod(x - 0.29, y, headZ - 0.03, 0.05, 0.12, 0.075, 6, 0.6); } };
        rowOf(mix(ja, jb, 0.74), false); if (jc != null) for (let x = doors[1][0] - 0.62; x > back + 0.25; x -= 1.6) { rowOf(x, true); break; } if (kind === 'limousine') for (const x of [0.55, -0.55]) rowOf(x, true);
        slab(mix(ja, jb, 0.55), 0, low + 0.17, 0.9, 0.17, 0.20, 3); lathe(ja - 0.42, c.W * 0.20, beltIn - 0.03, [[0.155, -0.012], [0.18, 0], [0.155, 0.012]], 4, 'x', 24); lathe(ja - 0.40, c.W * 0.20, beltIn - 0.03, [[0, 0], [0.06, 0.01]], 3, 'x', 14); for (const a of [0.5, 2.64, 4.71]) slab(ja - 0.41, c.W * 0.20 + cos(a) * 0.09, beltIn - 0.03 + sin(a) * 0.09, 0.02, 0.03 + 0.13 * abs(cos(a)), 0.03 + 0.13 * abs(sin(a)), 3);
      }
      // Accessoires
      for (const s of [-1, 1]) { pod(xc - 0.18, s * (c.W / 2 * 0.98 + 0.07), top(xc) + 0.09, 0.07, 0.11, 0.075, 0, 0.7, -1); slab(xc - 0.17, s * (c.W / 2 * 0.93), top(xc) + 0.045, 0.05, 0.14, 0.03, 3, -1); for (const [x, tag] of [[jb + 0.15, -1], ...(jc != null ? [[max(jc + 0.2, rear + arch + 0.1), -2]] : [])]) slab(x, s * (c.W / 2 * 0.972), min(top(x), c.belt) - 0.17, 0.17, 0.035, 0.025, c.chrome ? 4 : 0, tag); }
      if (c.rails) for (const s of [-1, 1]) slab((r0 + r1) / 2, s * c.W / 2 * c.tuck * 0.88, c.H - 0.06, (r0 - r1) * 0.8, 0.03, 0.03, 4);
      if (c.wing) { const wx = -l + 0.20, wz = c.deck + c.wing; slab(wx, 0, wz, 0.30, c.W * 0.86, 0.035, c.intake ? 3 : 0); for (const s of [-1, 1]) { slab(wx, s * c.W * 0.43, wz, 0.32, 0.025, 0.13, 3); slab(wx + 0.03, s * c.W * 0.25, c.deck + c.wing / 2 - 0.02, 0.12, 0.03, c.wing + 0.04, 3); } }
      if (c.spare) { lathe(-l - 0.02, 0, 0.98, [[0, -0.20], [0.24, -0.20], [0.34, -0.19], [0.39, -0.13], [0.39, 0]], 5, 'x'); lathe(-l - 0.03, 0, 0.98, [[0, -0.2], [0.2, -0.2]], 4, 'x'); }
      if (c.scoop) slab(mix(xc, l, 0.42), 0, top(mix(xc, l, 0.42)) + 0.06, 0.75, 0.55, 0.13, 0); if (c.round) for (const s of [-1, 1]) { lathe(l - 0.30, s * 0.62, c.lamp[0] + 0.02, [[0, 0.17], [0.09, 0.16], [0.12, 0.13]], 7, 'x'); lathe(l - 0.30, s * 0.62, c.lamp[0] + 0.02, [[0.12, 0.13], [0.145, 0.10], [0.15, 0], [0.10, -0.25], [0.01, -0.34]], 4, 'x'); }
      if (c.chrome) for (const [x, z] of [[l + 0.03, 0.40], [-l - 0.03, 0.42]]) slab(x, 0, z, 0.10, c.W * 0.92, 0.13, 4);
      if (!c.bar && !c.clad) for (const s of [-1, 1]) lathe(-l + 0.06, s * c.W * (c.intake ? 0.09 : 0.32), c.g + (c.intake ? 0.34 : 0.10), [[0.045, 0.1], [0.05, -0.05], [0.04, -0.05], [0.036, 0.08]], 4, 'x', 16); slab(-l + 0.34, 0, c.g + 0.04, 0.44, c.W * 0.62, 0.09, 3); if (c.vents) slab(l - 0.30, 0, c.g + 0.015, 0.50, c.W * 0.72, 0.022, 3);
    }
    function race() { // monoplace : fuselage fin, ailerons, roues découvertes
      const r = curve([[-l + 0.35, 0.10], [-1.4, 0.24], [-0.4, 0.36], [0.5, 0.34], [1.3, 0.22], [l - 0.1, 0.09], [l, 0.05]]), z = curve([[-l + 0.35, 0.36], [-1.2, 0.42], [0, 0.42], [1.2, 0.40], [l, 0.22]]), h = curve([[-l + 0.35, 0.10], [-1.2, 0.26], [-0.1, 0.27], [0.8, 0.24], [1.6, 0.15], [l, 0.04]]);
      sheet(70, 26, (i, j) => { const x = mix(-l + 0.35, l, i / 70), a = j / 26 * TAU, s = (v) => Math.sign(v) * abs(v) ** 0.75; return [x, cos(a) >= 0 ? r(x) * s(cos(a)) : r(x) * s(cos(a)), z(x) + h(x) * s(sin(a)), 0.5, 0]; }, 0, true);
      for (const s of [-1, 1]) { sheet(40, 20, (i, j) => { const u = i / 40, x = mix(-1.55, 0.55, u), k = sqrt(sin(clamp(u * 1.02, 0, 1) * PI) + 0.02), a = j / 20 * TAU, q = (v) => Math.sign(v) * abs(v) ** 0.6; return [x, s * 0.52 + 0.27 * k * q(cos(a)), 0.33 + 0.20 * k * q(sin(a)) * mix(0.55, 1, u), 0.5, 0]; }, 0, true); slab(0.52, s * 0.55, 0.38, 0.06, 0.34, 0.24, 3); }
      const air = curve([[-1.75, 0.05], [-1.0, 0.15], [-0.42, 0.17]]); sheet(26, 16, (i, j) => { const x = mix(-1.75, -0.42, i / 26), a = j / 16 * TAU; return [x, air(x) * cos(a), mix(0.55, 0.80, i / 26) + 0.19 * mix(0.5, 1, i / 26) * sin(a), 0.5, 0]; }, 0, true); pod(-0.42, 0, 0.82, 0.04, 0.12, 0.13, 3);
      slab(0.18, 0, 0.67, 0.86, 0.46, 0.10, 3); pod(0.0, 0, 0.78, 0.17, 0.14, 0.16, 8); pod(0.09, 0, 0.79, 0.10, 0.125, 0.06, 2); for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const a = i / 8 * PI * 0.5; slab(0.62 - 1.0 * sin(a) * 0.95 + 0.0, s * 0.27 * sin(a), 0.74 + 0.19 * sin(min(PI / 2, a * 1.7)), 0.16, 0.06, 0.05, 3); }
      slab(0.05, 0, 0.09, 3.6, 1.42, 0.05, 3); slab(l - 0.18, 0, 0.13, 0.42, 1.86, 0.03, 0); slab(l - 0.36, 0, 0.20, 0.22, 1.80, 0.025, 3); slab(l - 0.46, 0, 0.27, 0.18, 1.76, 0.025, 0); for (const s of [-1, 1]) slab(l - 0.30, s * 0.93, 0.19, 0.62, 0.03, 0.24, 3);
      slab(-l + 0.22, 0, 0.90, 0.34, 1.0, 0.035, 0); slab(-l + 0.08, 0, 0.98, 0.18, 1.0, 0.03, 3); slab(-l + 0.24, 0, 0.42, 0.22, 0.95, 0.03, 3); for (const s of [-1, 1]) slab(-l + 0.20, s * 0.51, 0.70, 0.58, 0.025, 0.64, 0); slab(-l + 0.02, 0, 0.36, 0.05, 0.10, 0.12, 9);
      for (const o of [front, rear]) for (const s of [-1, 1]) for (const [dx, dz] of [[0.18, 0.10], [-0.18, 0.10], [0.16, -0.10], [-0.16, -0.10]]) sheet(1, 8, (i, j) => { const a = j / 8 * TAU, t = i; return [mix(o + dx * 1.4, o + dx * 0.2, t) + cos(a) * 0.018, s * mix(r(o) * 0.8, 0.70, t), mix(z(o) + dz, c.R + dz * 0.8, t) + sin(a) * 0.018]; }, 3);
    }
    const body = { data: new Float32Array(data), idx: new Uint32Array(idx) };
    // Roue : pneu, jante, rayons, disque de frein
    data.length = 0; idx.length = 0; const w = c.race ? 0.19 : clamp(c.R * 0.36, 0.105, 0.15), R = c.R, q = R * c.rim;
    lathe(0, 0, 0, [[q * 0.98, w * 0.92], [q * 1.03, w], [R * 0.93, w], [R * 0.985, w * 0.86], [R, w * 0.55], [R, -w * 0.55], [R * 0.985, -w * 0.86], [R * 0.93, -w], [q, -w]], 5, 'y', 44); lathe(0, 0, 0, [[q * 0.99, w * 0.93], [q * 0.95, w * 0.95], [q * 0.90, w * 0.80], [q * 0.88, -w * 0.3]], 4, 'y', 44); lathe(0, 0, 0, [[q * 0.90, -w * 0.1], [0, -w * 0.1]], 3, 'y', 30); lathe(0, 0, 0, [[q * 0.68, w * 0.12], [q * 0.30, w * 0.14]], 10, 'y', 30);
    if (!c.spokes) lathe(0, 0, 0, [[q * 0.93, w * 0.62], [q * 0.7, w * 0.72], [q * 0.55, w * 0.95], [q * 0.3, w * 1.05], [0, w * 1.08]], 4, 'y', 36); else for (let k = 0; k < c.spokes; k++) { const a = k / c.spokes * TAU, half = (c.spokes > 7 ? 0.045 : 0.10) * q, ca = cos(a), sa = sin(a); sheet(6, 6, (i, j) => { const t = i / 6, d = mix(q * 0.10, q * 0.95, t), e = (j / 6 - 0.5) * 2, wd = half * mix(1.25, 0.85, t) * (1 + 0.5 * t ** 4), y = w * (mix(0.62, 0.90, t) - 0.35 * abs(e) ** 3); return [ca * d - sa * wd * e, y, sa * d + ca * wd * e]; }, 4, true); }
    lathe(0, 0, 0, [[q * 0.20, w * 0.50], [q * 0.19, w * 0.72], [q * 0.10, w * 0.78], [0, w * 0.78]], 4, 'y', 20);
    return { c, body, wheel: { data: new Float32Array(data), idx: new Uint32Array(idx) }, doors, tub, axles: [front, rear], track: c.W / 2 - w - (c.race ? 0 : 0.035) };
  }

  // ---------- rendu ----------
  const VS = `#version 300 es
layout(location=0) in vec3 p;layout(location=1) in vec3 n;layout(location=2) in vec3 a;uniform mat4 view,proj;uniform vec4 at,hinge,swing;uniform vec3 whl;uniform float flip;out vec3 w,q,m;out vec3 nn;out vec3 ey;
void main(){float c=cos(at.w),s=sin(at.w);vec3 r=vec3(c*p.x-s*p.z,p.y,s*p.x+c*p.z),k=vec3(c*n.x-s*n.z,n.y,s*n.x+c*n.z);if(whl.x>0.){r.xz*=whl.x;float a=whl.y,A=cos(a),B=sin(a);r.yz=vec2(A*r.y-B*r.z,B*r.y+A*r.z);k.yz=vec2(A*k.y-B*k.z,B*k.y+A*k.z);}r.y*=flip;k.y*=flip;if(whl.x>0.){float A=cos(whl.z),B=sin(whl.z);r.xy=vec2(A*r.x-B*r.y,B*r.x+A*r.y);k.xy=vec2(A*k.x-B*k.y,B*k.x+A*k.y);}r+=at.xyz;q=r;
// Porte : tourne autour de sa charnière, vers l'extérieur (1) ou vers le haut (2). swing = sens, côté, décalage vers l'intérieur
if(swing.x>.5){r.y-=swing.y*swing.z;vec3 h=vec3(hinge.x,swing.y*hinge.y,hinge.z),d=r-h;float C=cos(hinge.w),S=sin(hinge.w);if(swing.x<1.5){float t=S*swing.y;d=vec3(C*d.x+t*d.y,C*d.y-t*d.x,d.z);k=vec3(C*k.x+t*k.y,C*k.y-t*k.x,k.z);}else{d=vec3(C*d.x+S*d.z,d.y+swing.y*.30*S,C*d.z-S*d.x);k=vec3(C*k.x+S*k.z,k.y,C*k.z-S*k.x);}r=h+d;}
w=r;nn=k;m=a;vec4 e=view*vec4(r,1);ey=e.xyz;gl_Position=proj*e;}`;
  // Bruit et studio d'éclairage, partagés avec les objets importés
  const GLSL = `float hash(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
float noise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
// Studio imaginaire : grande boîte à lumière au-dessus, bandes sur les côtés, horizon à la couleur de l'aura
vec3 env(vec3 d){float up=d.z;vec3 c=mix(vec3(.010,.013,.020),vec3(.05,.065,.09),smoothstep(-.1,.9,up));
float box_=smoothstep(.62,.74,up)*smoothstep(.85,.55,abs(d.x)*.9+abs(d.y)*.2);c+=vec3(1.,1.02,1.06)*box_*1.5;
float side=smoothstep(.16,.20,up)*smoothstep(.40,.33,up)*smoothstep(.15,.5,abs(d.y));c+=vec3(.85,.93,1.)*side*.85;
c+=glow*(exp(-abs(up-.02)*16.)*.8+exp(-abs(up)*5.)*.14);return c*mix(1.,.35,smoothstep(0.,-.3,up));}
`;
  const FS = `#version 300 es
precision highp float;in vec3 w,q,m,nn,ey;out vec4 o;uniform mat4 view;uniform vec3 paint,glow,eye;uniform vec4 lampF,lampR,cab,dims;uniform vec4 posts;uniform vec3 grille;uniform vec4 opt,opt2,gaps,part;uniform vec2 tub;uniform float joint2;uniform float show,floor_,T,power;
uniform vec4 fin,roof,band,rimC,seatC,glassC,lampC;uniform vec3 neon;uniform float roofZ,wheel_,ownC;
${GLSL}
float inn(float v,float a,float b){float f=fwidth(v)+.0008;return smoothstep(a-f,a+f,v)*smoothstep(b+f,b-f,v);}
void main(){
  if(floor_>.5&&q.z<0.)discard;
  float kind=floor(m.x+.5),l=dims.x,W=dims.y,ay=abs(q.y);
  // part : 0 tout, 1 la caisse sans ses portes, 2 une seule porte (numéro, côté, doublure)
  if(part.x>.5){float d=-1.;if(m.y<-1.5)d=1.;else if(m.y<-.5)d=0.;else if(q.z>dims.w+.17&&(kind<.5?m.y<.62&&ay>W*.5:kind<1.5&&m.y<.505)){if(q.x<gaps.x&&q.x>gaps.y)d=0.;else if(q.x<gaps.z&&q.x>gaps.w)d=1.;}
    if(part.x<1.5){if(d>-.5&&!(d>.5&&gaps.z<-50.))discard;}else if(d!=part.y||q.y*part.z<0.||(part.w>.5&&(kind>.5||m.y<-.5)))discard;}
  if((part.x>.5||opt2.x>.5)&&kind<.5&&m.y>.62&&q.x>tub.x&&q.x<tub.y)discard; // l'habitacle est creux
  vec3 n=normalize(nn),v=normalize(eye-w);bool inner=dot(n,v)<0.;if(inner)n=-n;vec3 r=reflect(-v,n),c;float fr=pow(1.-max(0.,dot(n,v)),5.);
  float paintK=0.,glassK=0.,dark=0.,emit=0.;vec3 em=vec3(0);
  if(kind<.5){paintK=1.;if(opt2.w<.5){
    float front=smoothstep(l-.62,l-.56,q.x),back=smoothstep(-l+.42,-l+.36,q.x);
    // phares et feux : position, hauteur, largeur, inclinaison
    float z=q.z-lampF.w*(ay-W*.5),lf=front*inn(z,lampF.x-lampF.y*.5,lampF.x+lampF.y*.5)*inn(ay,W*lampF.z,W*.97);
    float e=min(min(z-(lampF.x-lampF.y*.5),lampF.x+lampF.y*.5-z)/max(lampF.y,.01),.5);
    if(opt.x<.5){dark=max(dark,lf);float lu=(ay-W*lampF.z)/(W*(.95-lampF.z)),lv2=(z-lampF.x)/max(lampF.y,.01);float drl=smoothstep(-.30,-.36,lv2)+smoothstep(.07,.05,lu)*step(lampF.y,.3);
      vec2 pr=vec2((fract(lu*3.)-.5)*W*(.95-lampF.z)/3.,z-lampF.x-.06*lampF.y);float rr=lampF.y*.27,ball=smoothstep(rr,rr*.55,length(pr))*step(.10,lu)*step(lu,.98);em+=lf*mix(vec3(.92,.97,1.1),lampC.rgb*1.1,step(.5,lampC.a))*(1.+step(.5,lampC.a)*1.2)*(clamp(drl,0.,1.)*2.2+ball*1.25+.05);}
    float zr=q.z-lampR.w*(ay-W*.5),lr=back*inn(zr,lampR.x-lampR.y*.5,lampR.x+lampR.y*.5)*inn(ay,W*lampR.z,W*.98);em+=vec3(1.7,.05,.03)*lr*(.55+.45*smoothstep(.2,.35,abs(fract(zr*24.)-.5)));dark=max(dark,lr*.9);
    // calandre, prises d'air, bas de caisse
    float face=smoothstep(l-.30,l-.24,q.x);float gr=grille.y>0.?face*inn(q.z,grille.x-grille.y*.5,grille.x+grille.y*.5)*inn(ay,-1.,W*grille.z*(1.+.25*(q.z-grille.x))):0.;dark=max(dark,gr);float mesh=gr*smoothstep(.32,.42,abs(fract(q.z*26.)-.5));
    float lowr=smoothstep(dims.w+.13,dims.w+.115,q.z);dark=max(dark,lowr*(1.-smoothstep(.6,.7,opt.y)*0.));if(opt.y>.5)dark=max(dark,smoothstep(dims.w+.24,dims.w+.225,q.z)*(1.-face*0.));
    float bump=back*inn(q.z,0.,dims.w+.24)*inn(ay,-1.,W*.72);dark=max(dark,bump);
    if(opt.z>.5)dark=max(dark,step(ay,.42)*smoothstep(.015,.0,abs(ay-.24)-.10)*step(.86,m.y)*step(cab.x-.05,q.x)*.0);
    // joints de portes et capot
    float side=smoothstep(.62,.55,m.y)*smoothstep(dims.w+.16,dims.w+.18,q.z),jx=min(abs(q.x-posts.y),min(abs(q.x-posts.x),posts.z>-50.?abs(q.x-posts.z):9.));jx=min(jx,abs(q.x-joint2));dark=max(dark,side*smoothstep(.007,.003,jx)*.85);
    float hood=smoothstep(.60,.66,m.y);dark=max(dark,hood*step(cab.x,q.x)*smoothstep(.007,.003,abs(ay-W*.80))*step(q.x,l-.34)*.8);dark=max(dark,step(.6,m.y)*smoothstep(.007,.003,abs(q.x-(l-.34)))*step(ay,W*.80)*.8);
    if(opt.w>.5)paintK=mix(paintK,2.,step(.60,m.y)*smoothstep(.005,-.005,abs(ay-.27)-.13)); // bandes de course
    if(posts.w>-50.)dark=max(dark,step(.62,m.y)*inn(q.x,-l+.10,posts.w)*inn(ay,-1.,W*.84)); // benne
  }}
  else if(kind<1.5){float x=m.z,v2=m.y;
    float shield=smoothstep(.560,.575,v2),rail=1.-smoothstep(.505,.52,v2)*(1.-shield),roofz=step(cab.z,x)*step(x,cab.y);
    if(opt2.x>.5&&x<cab.y-.02)discard; // cabriolet : seul le pare-brise reste
    float sideG=inn(v2,.075,.505)*step(posts2x(),x);
    float g=0.;g=max(g,shield*(1.-roofz));g=max(g,sideG);if(opt2.y>.5)g=max(g,shield);
    float post=0.;for(int i=0;i<4;i++){float b=i==0?opt3().x:i==1?opt3().y:i==2?opt3().z:opt3().w;post=max(post,smoothstep(.042,.036,abs(x-b)));}g*=1.-post*(1.-shield);
    glassK=g;paintK=1.;dark=max(dark,(1.-g)*post*(1.-shield)*step(v2,.51));dark=max(dark,inn(v2,.0,.075)*.0);}
  else if(kind<2.5)glassK=1.;else if(kind<3.5)dark=1.;
  if((part.x>.5||opt2.x>.5)&&kind<1.5&&(part.w>.5||(inner&&m.y>.001))){dark=glassK>.5&&part.w<.5?0.:1.;em*=0.;}
  vec3 base_=paint;if(roof.a>.5&&paintK>.5)base_=mix(base_,roof.rgb,smoothstep(roofZ-.004,roofZ+.004,q.z));if(paintK>1.)base_=mix(base_,band.a>.5?band.rgb:vec3(.86),clamp(paintK-1.,0.,1.));
  float flake=noise(q*900.);vec3 refl=env(r),amb=env(vec3(n.xy*.5,abs(n.z)*.6+.4))*.55+vec3(.05,.06,.08);
  float key=max(0.,dot(n,normalize(vec3(.35,.55,.75))))+.45*max(0.,dot(n,normalize(vec3(-.6,-.6,.5))));
  if(fin.w<-.5)c=base_*(amb+key*.62)*(.93+.14*flake)+refl*(.07+.93*fr)*1.15+base_*refl*.28;
  else{ // finition choisie dans l'atelier
    if(fin.w>2.5){if(ownC<.5)base_=vec3(.035);vec2 k=(abs(n.z)>.6?q.xy:abs(n.y)>.6?q.xz:q.yz)*110.;float a=step(.5,fract((floor(k.x)+floor(k.y))*.25)),s=a>.5?abs(fract(k.x)-.5):abs(fract(k.y)-.5),far=clamp(max(fwidth(k.x),fwidth(k.y))*.8,0.,1.);base_=mix(base_*.25+vec3(.012),base_*.7+vec3(.05),mix(a*.7+(.5-s)*.5,.45,far));}
    else if(fin.w>1.5)base_=mix(base_,base_.brg*1.15+vec3(.03),pow(1.-max(0.,dot(n,v)),1.4)*.75);else if(fin.w>.5)base_*=.82+.36*noise(q*330.);
    vec3 R=mix(refl,amb*1.25,smoothstep(0.,.75,fin.y)),F0=mix(vec3(.045),base_,fin.x),F=F0+(max(vec3(1.-fin.y),F0)-F0)*fr;c=base_*(1.-fin.x)*(amb+key*.72)+R*F*1.2;float k=fin.z*(.045+.9*fr);c=mix(c,c*(1.-k)+refl*k,step(.001,fin.z));}
  vec3 vit=(glassC.a>.5?glassC.rgb*(amb*2.+key*.4):vec3(.006,.010,.016))+refl*(.10+.90*fr)*1.1;c=mix(c,vit,glassK);
  c=mix(c,vec3(.012,.013,.016)*(1.+key*2.)+refl*(.025+.25*fr),dark);
  if(kind>3.5&&kind<4.5)c=wheel_>.5&&rimC.a>.5?rimC.rgb*(amb+key*.75)+refl*(.10+.5*fr):vec3(.42,.45,.48)*(amb+key*.35)+refl*.85;else if(kind>4.5&&kind<5.5)c=vec3(.018)*(1.+key*2.4)+vec3(.10,.12,.15)*fr;else if(kind>5.5&&kind<6.5)c=(seatC.a>.5?seatC.rgb:vec3(.30,.13,.06))*(amb+key*.9);
  else if(kind>6.5&&kind<7.5)em+=vec3(1.,.96,.86)*1.7;else if(kind>7.5&&kind<8.5)c=vec3(.75,.75,.78)*(amb+key*.6)+refl*.25;else if(kind>8.5&&kind<9.5)em+=vec3(1.8,.05,.03);else if(kind>9.5)c=vec3(.25,.26,.28)*(amb+key)+refl*.3;
  c+=em*power+neon*exp(-max(q.z,0.)*4.5)*(.18+.8*max(0.,-n.z));
  // Transformation : la carrosserie se dévoile de l'avant vers l'arrière, avec un front lumineux
  float k=(l-q.x)/(2.*l)*.8+noise(q*7.)*.2,cut=show*1.12-.06,edge_=smoothstep(.045,0.,cut-k);if(k>cut)discard;c+=glow*edge_*step(show,.995)*1.6;
  float al=1.;if(floor_>.5){al=.34*exp(-q.z*2.1)*show;}
  o=vec4(c*al,al);
}`.replaceAll('posts2x()', 'extra').replaceAll('opt3()', 'pil').replace('uniform vec3 grille;', 'uniform vec3 grille;uniform vec4 pil;uniform float extra;');
  // Sol : lueur sous la voiture
  const GV = `#version 300 es
out vec2 u;uniform mat4 view,proj;uniform vec2 size;void main(){u=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;gl_Position=proj*view*vec4(u*size,-.002,1);}`, GF = `#version 300 es
precision highp float;in vec2 u;out vec4 o;uniform vec3 glow,neon;uniform float show;uniform vec2 inner;void main(){vec2 q=max(abs(u)-inner,0.)/(1.-inner);float d=length(q),s=smoothstep(1.,0.,d);float under=smoothstep(.35,0.,d);o=vec4(glow*(s*s*.34*(1.-under*.75)+smoothstep(.03,0.,abs(d-.80))*.10)*show+neon*(exp(-d*5.5)*1.15+exp(-d*2.)*.12)*smoothstep(1.,.7,d)*show,under*.55*show);}`;
  const program = (gl, vs, fs) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.linkProgram(p); const u = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); } return { p, u }; };
  // Finitions : métal, rugosité, vernis, effet (1 paillettes, 2 nacre, 3 carbone)
  const FINISH = { brillant: [0, 0.22, 1, 0], satine: [0.15, 0.42, 0.25, 0], mat: [0, 0.92, 0, 0], metal: [0.65, 0.34, 1, 1], nacre: [0.35, 0.28, 1, 2], chrome: [1, 0.04, 0, 0], carbone: [0.1, 0.35, 1, 3] };
  const rgb = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255].map((v) => (v / 255) ** 2); };

  // Un atelier par contexte WebGL : draw() rend la voiture dans une texture lissée
  function studio(gl, half) {
    const P = program(gl, VS, FS), G = program(gl, GV, GF), tex = gl.createTexture(), out = gl.createFramebuffer(), ms = gl.createFramebuffer(), color = gl.createRenderbuffer(), depth = gl.createRenderbuffer(), empty = gl.createVertexArray(); let W = 0, H = 0, now = null;
    const mesh = ({ data, idx }) => { const vao = gl.createVertexArray(), b = [gl.createBuffer(), gl.createBuffer()]; gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, b[0]); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 36, i * 12); } gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b[1]); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW); gl.bindVertexArray(null); return { vao, b, n: idx.length }; };
    const free = (m) => { gl.deleteVertexArray(m.vao); m.b.forEach((k) => gl.deleteBuffer(k)); };
    function fit(w, h) {
      if (W === w && H === h) return; W = w; H = h; const F = half ? gl.RGBA16F : gl.RGBA8, S = min(4, gl.getParameter(gl.MAX_SAMPLES));
      gl.bindRenderbuffer(gl.RENDERBUFFER, color); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, S, F, w, h); gl.bindRenderbuffer(gl.RENDERBUFFER, depth); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, S, gl.DEPTH_COMPONENT24, w, h);
      gl.bindFramebuffer(gl.FRAMEBUFFER, ms); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, color); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
      gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, F, w, h, 0, gl.RGBA, half ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, out); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    }
    // v : { yaw, pitch, size (pixels pour 1 m), cx, cy, show, wheel, glow, power, t }
    function draw(car, w, h, v) {
      if (now?.car !== car) { now?.model ? now.model.free() : now && (free(now.body), free(now.wheel)); now = null; now = car.model ? { car, model: gltf.upload(gl, car) } : { car, body: mesh(car.body), wheel: mesh(car.wheel) }; }
      gl.activeTexture(gl.TEXTURE5); fit(w, h); const c = car.c, l = c.L / 2, X = (f) => (f - 0.5) * c.L, cy = cos(v.yaw), sy = sin(v.yaw), cp = cos(v.pitch), sp = sin(v.pitch), D = max(9, c.L * 2), mid = c.H * 0.42;
      const f = [cy * cp, sy * cp, sp], r = [-sy, cy, 0], u = [-cy * sp, -sy * sp, cp], eye = f.map((k, i) => k * D + (i === 2 ? mid : 0)), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
      const view = [r[0], u[0], f[0], 0, r[1], u[1], f[1], 0, r[2], u[2], f[2], 0, -dot(r, eye), -dot(u, eye), -dot(f, eye), 1], N = 1, Fz = D * 3, sx = 2 * v.size * D / w, szz = 2 * v.size * D / h, proj = [sx, 0, 0, 0, 0, szz, 0, 0, -(2 * v.cx / w - 1), -(2 * v.cy / h - 1), -(Fz + N) / (Fz - N), -1, 0, 0, -2 * Fz * N / (Fz - N), 0];
      gl.bindFramebuffer(gl.FRAMEBUFFER, ms); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.CULL_FACE);
      gl.disable(gl.DEPTH_TEST); gl.useProgram(G.p); gl.bindVertexArray(empty); gl.uniformMatrix4fv(G.u.view, false, view); gl.uniformMatrix4fv(G.u.proj, false, proj); const gx = l + 1.1, gy = c.W / 2 + 1.1; gl.uniform2f(G.u.size, gx, gy); gl.uniform2f(G.u.inner, max(0, l - 0.4) / gx, max(0, c.W / 2 - 0.4) / gy); gl.uniform3fv(G.u.glow, v.glow); gl.uniform1f(G.u.show, v.show); gl.uniform3fv(G.u.neon, v.look?.neon ? rgb(v.look.neon) : [0, 0, 0]); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      const mirror = [...view]; for (const i of [8, 9, 10]) mirror[i] = -mirror[i]; gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL);
      if (now.model) { // objet importé : d'abord son reflet, puis lui
        const all = { proj, show: v.show, glow: v.glow, power: v.power ?? 1 }, paint = c.color && rgb(COLORS[c.color]); now.seen = { proj, view, eye, v }; now.model.begin({ ...all, view: mirror, eye: [eye[0], eye[1], -eye[2]], floor: 1 }); now.model.draw(paint, v.gates, v.look, v); gl.clear(gl.DEPTH_BUFFER_BIT); now.model.begin({ ...all, view, eye, floor: 0 }); now.model.draw(paint, v.gates, v.look, v); return finish();
      }
      gl.useProgram(P.p); const U = P.u, set = (n, ...a) => U[n] && gl[`uniform${a.length}f`](U[n], ...a);
      gl.uniformMatrix4fv(U.proj, false, proj); set('dims', l, c.W / 2, c.H, c.g); if (!c.race) { set('lampF', c.lamp[0], c.lamp[1], c.lamp[2], c.lamp[3]); set('lampR', c.rear[0], c.rear[1], c.rear[2], c.rear[3]); set('cab', ...c.cab.map(X)); const p = [...c.post, ...[-99, -99, -99, -99]].slice(0, 4).map((k) => (k < -50 ? -99 : X(k))); set('pil', ...p); set('extra', X(c.blind)); set('posts', X(c.cab[0] - 0.035), c.post.length ? p[0] : X(c.blind + 0.02), c.post.length > 1 || c.L < 4.9 && c.post.length ? (car.doors[1] || [0, -99])[1] : -99, c.bed ? X(c.bed[1]) : -99); set('grille', ...c.grille); }
      set('opt', c.round ? 1 : 0, c.clad ? 1 : 0, 0, c.stripes ? 1 : 0); set('opt2', c.open ? 1 : 0, c.glassroof ? 1 : 0, 0, c.race ? 1 : 0); const K = v.look || {}, S = K.parts || {}, on = (h) => (h ? [...rgb(h), 1] : [0, 0, 0, 0]); if (K.band) set('opt', c.round ? 1 : 0, c.clad ? 1 : 0, 0, 1);
      gl.uniform4fv(U.fin, FINISH[S.paint?.finish] || [0, 0, 0, -1]); gl.uniform4fv(U.roof, on(K.roof)); set('roofZ', c.H * 0.86); set('ownC', S.paint?.color ? 1 : 0); gl.uniform4fv(U.band, on(K.band)); gl.uniform4fv(U.rimC, on(S.rim?.color)); gl.uniform4fv(U.seatC, on(S.interior?.color)); gl.uniform4fv(U.glassC, on(S.glass?.color)); gl.uniform4fv(U.lampC, K.lamps ? on(K.lampColor || '#eaf2ff') : [0, 0, 0, 0]); gl.uniform3fv(U.neon, K.neon ? rgb(K.neon) : [0, 0, 0]);
      gl.uniform3fv(U.paint, S.paint?.color ? rgb(S.paint.color) : rgb(c.hex || COLORS[c.color])); gl.uniform3fv(U.glow, v.glow); gl.uniform3fv(U.eye, eye); set('show', v.show); set('T', v.t); set('power', v.power ?? 1);
      gl.uniform2fv(U.tub, car.tub); const D2 = car.doors, open = D2.length ? v.door || 0 : 0, ease = open * open * (3 - 2 * open), up = c.lift; set('gaps', ...(D2[0] || [-99, -99]), ...(D2[1] || [-99, -99])); set('joint2', D2[1] && D2[1][0] !== D2[0][1] ? D2[1][0] : -99);
      const parts = (mirrored) => {
        const base_ = mirrored ? mirror : view, h = K.height || 0; gl.uniformMatrix4fv(U.view, false, h ? base_.map((k, i) => (i > 11 && i < 15 ? k + base_[i - 4] * h : k)) : base_); set('whl', 0, 0, 0); set('wheel_', 0);
        gl.bindVertexArray(now.body.vao); set('at', 0, 0, 0, 0); set('flip', 1); set('swing', 0, 0, 0, 0); set('part', open ? 1 : 0, 0, 0, 0); gl.drawElements(gl.TRIANGLES, now.body.n, gl.UNSIGNED_INT, 0);
        if (open) { D2.forEach(([a], i) => { for (const s of [1, -1]) { set('hinge', a, c.W / 2 * 0.95, up ? 0.62 : 0, ease * (up ? 1.0 : i ? 1.0 : 1.08)); for (const deep of mirrored ? [0, 0.07] : [0, 0.018, 0.036, 0.054, 0.072]) { set('swing', up ? 2 : 1, s, deep, 0); set('part', 2, i, s, deep ? 1 : 0); gl.drawElements(gl.TRIANGLES, now.body.n, gl.UNSIGNED_INT, 0); } } }); set('swing', 0, 0, 0, 0); set('part', 0, 0, 0, 0); }
        gl.uniformMatrix4fv(U.view, false, base_); set('wheel_', 1); const ws = K.wheel || 1; gl.bindVertexArray(now.wheel.vao); for (const x of car.axles) for (const s of [1, -1]) { set('at', x, s * (car.track + (K.track || 0)), c.R * ws, -v.wheel); set('whl', ws, K.camber || 0, x > 0 ? K.steer || 0 : 0); set('flip', s); gl.drawElements(gl.TRIANGLES, now.wheel.n, gl.UNSIGNED_INT, 0); } };
      // Reflet dans le sol : la même voiture, retournée et estompée
      gl.uniformMatrix4fv(U.view, false, mirror); gl.uniform1f(U.floor_, 1); gl.uniform3f(U.eye, eye[0], eye[1], -eye[2]); parts(true); gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.uniformMatrix4fv(U.view, false, view); gl.uniform1f(U.floor_, 0); gl.uniform3fv(U.eye, eye); parts(); return finish();
      function finish() { gl.bindVertexArray(null); gl.disable(gl.DEPTH_TEST);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, out); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return tex; }
    }
    // La pièce sous un point de l'écran : on redessine la voiture avec un numéro par pièce, et on lit un seul pixel
    let ids = null; function pick(x, y) {
      if (!now?.model || !now.seen) return null; const { proj, view, eye, v } = now.seen; if (!ids || ids.w !== W || ids.h !== H) { if (ids) { gl.deleteRenderbuffer(ids.c); gl.deleteRenderbuffer(ids.d); gl.deleteFramebuffer(ids.f); } ids = { w: W, h: H, f: gl.createFramebuffer(), c: gl.createRenderbuffer(), d: gl.createRenderbuffer() }; gl.bindRenderbuffer(gl.RENDERBUFFER, ids.c); gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA8, W, H); gl.bindRenderbuffer(gl.RENDERBUFFER, ids.d); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, W, H); gl.bindFramebuffer(gl.FRAMEBUFFER, ids.f); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, ids.c); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, ids.d); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, ids.f); gl.viewport(0, 0, W, H); gl.enable(gl.SCISSOR_TEST); gl.scissor(x, y, 1, 1); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.activeTexture(gl.TEXTURE5);
      now.model.begin({ proj, view, eye, show: 1, glow: [0, 0, 0], power: 0, floor: 0 }); now.model.draw(null, v.gates, v.look, { ident: true }); const px = new Uint8Array(4); gl.readPixels(x, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      gl.disable(gl.SCISSOR_TEST); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.bindVertexArray(null); gl.bindFramebuffer(gl.FRAMEBUFFER, null); const g = px[0] && now.model.piece(px[0]); return g ? { id: g.id, cat: g.cat } : null;
    }
    return { draw, pick };
  }

  // Une voiture du catalogue ; seed : variante originale (proportions et détails légèrement changés, toujours différente)
  function make(kind, { color, seed = 0 } = {}) {
    const k = { ...base, ...KINDS[kind] }; if (color) k.color = color; let s = seed * 9301 + 49297; const R = (a) => { s = (s * 9301 + 49297) % 233280; return (s / 233280 - 0.5) * 2 * a; };
    if (seed && !k.race) { for (let i = 0; i < 3; i++) R(1); const h = 1 + R(0.035); k.L *= 1 + R(0.045); k.wb *= 1 + R(0.03); k.W *= 1 + R(0.02); k.H *= h; k.hood = k.hood.map((v) => v * (1 + R(0.05))); k.belt *= 1 + R(0.03); k.cab = [k.cab[0] + R(0.02), k.cab[1] + R(0.02), k.cab[2] + R(0.02), k.cab[3]]; k.nose *= 1 + R(0.3); k.plan *= 1 + R(0.3); k.lamp = [k.lamp[0] + R(0.03), k.lamp[1] * (1 + R(0.4)), k.lamp[2] + R(0.12), k.lamp[3] + R(0.06)]; k.rear = [k.rear[0] + R(0.03), k.rear[1] * (1 + R(0.4)), clamp(k.rear[2] + R(0.2), 0.02, 0.8), 0]; k.grille = [k.grille[0], k.grille[1] * (1 + R(0.5)), clamp(k.grille[2] + R(0.15), 0.25, 0.8)]; if (k.spokes) k.spokes = 5 + floorAbs(R(7)); k.tuck += R(0.03); }
    return build(kind, k);
  }
  const floorAbs = (x) => Math.floor(abs(x));
  return { KINDS, COLORS, FINISH, GLSL, rgb, program, make, studio };
})();
if (typeof module !== 'undefined') module.exports = cars;
