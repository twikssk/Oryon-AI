// Portes sans nom : on les reconnaît à leur forme. Une portière est un panneau de tôle détaché, mince, sur le côté, avec son jumeau en face.
// Repère : x vers l'avant, y vers la gauche, z vers le haut, en mètres environ. Le fichier d'origine n'est jamais modifié.
const autoDoors = (() => {
  const CELL = 0.012; // cache : les morceaux de chaque groupe, déjà trouvés par parts.js
  function find(groups, paint, L, H, cache, wheels = []) {
    const sheet = groups.filter((g) => g.mat === paint.mat), total = groups.reduce((n, g) => n + g.idx.length / 3, 0); if (total > 1.2e6) return [];
    const parts = new Map(cache); let tin = sheet.flatMap((g) => parts.get(g)), seams = false, ring = false; const ax = (f) => { const l = wheels.filter((w) => w.front === f); return l.length ? l.reduce((n, w) => n + w.x, 0) / l.length : L * (f ? 0.29 : -0.29); }, front0 = ax(true), rear0 = ax(false), between = (s) => (!seams && !wheels.length) || (s.lo[0] > rear0 - L * 0.025 && s.hi[0] < front0); // une aile passe au-dessus d'une roue, pas une porte
    const mid = (s, e) => (s.lo[e] + s.hi[e]) / 2;
    const flank = (s) => { const len = s.hi[0] - s.lo[0], x = mid(s, 0); return s.lo[1] * s.hi[1] > 0 && len > L * 0.13 && len < L * 0.36 && s.hi[2] - s.lo[2] > H * 0.33 && s.hi[1] - s.lo[1] < L * (seams ? (s.hi[2] > H * 0.8 ? 0.2 : 0.13) : 0.075) && between(s) && x > -L * 0.33 && x < L * 0.24; };
    const twin = (s, l) => l.some((t) => t !== s && t.lo[1] * s.lo[1] < 0 && [0, 2].every((e) => Math.abs(t.lo[e] - s.lo[e]) < L * 0.02 && Math.abs(t.hi[e] - s.hi[e]) < L * 0.02));
    const doors = [], areaOf = (s) => { if (s.face == null) { const D = s.g.data, I = s.g.idx; s.face = 0; for (const k of s.tris) { const p = I[k] * 14, q = I[k + 1] * 14, r = I[k + 2] * 14; s.face += Math.abs((D[q] - D[p]) * (D[r + 2] - D[p + 2]) - (D[r] - D[p]) * (D[q + 2] - D[p + 2])) / 2; } } return s.face; }; // surface vue de côté : la tôle, pas le joint qui fait le tour
    // Deux morceaux l'un au-dessus de l'autre, de même largeur, séparés par un filet : une seule porte
    const stack = () => { const big = tin.filter((s) => s.lo[1] * s.hi[1] > 0 && s.hi[0] - s.lo[0] > L * 0.13 && s.hi[0] - s.lo[0] < L * 0.36 && s.hi[2] - s.lo[2] > H * 0.1 && mid(s, 0) > -L * 0.33 && mid(s, 0) < L * 0.24); for (const a of big) for (const b of big) { if (a === b || a.g !== b.g || a.lo[1] * b.lo[1] < 0 || !a.tris.length || !b.tris.length || a.lo[2] < b.lo[2] || Math.abs(a.lo[2] - b.hi[2]) > H * 0.04 || Math.abs(a.hi[0] - b.hi[0]) > L * 0.02 || Math.min(a.hi[0], b.hi[0]) - Math.max(a.lo[0], b.lo[0]) < 0.8 * Math.max(a.hi[0] - a.lo[0], b.hi[0] - b.lo[0])) continue; a.tris = [...a.tris, ...b.tris]; for (let e = 0; e < 3; e++) { a.lo[e] = Math.min(a.lo[e], b.lo[e]); a.hi[e] = Math.max(a.hi[e], b.hi[e]); } b.tris = []; } for (const g of sheet) parts.set(g, parts.get(g).filter((s) => s.tris.length)); tin = tin.filter((s) => s.tris.length); };
    const look = () => { const side = tin.filter(flank); return side.filter((s) => twin(s, side) && (!seams || ring || areaOf(s) > 0.4 * (s.hi[0] - s.lo[0]) * (s.hi[2] - s.lo[2]))).sort((a, b) => (seams ? areaOf(b) - areaOf(a) : b.tris.length - a.tris.length)); };
    const cutAt = (angle) => { seams = true; for (const g of sheet) if (g.wheel == null) parts.set(g, carParts.folds(g, angle)); tin = sheet.flatMap((g) => parts.get(g)); stack(); return look(); };
    const count = (l) => (l.some((s) => s.hi[0] > 0) ? new Set(l.map((s) => Math.sign(s.lo[1]) + ':' + Math.round(mid(s, 0) / (L * 0.12)))).size : 0);
    let good = look(); if (count(good) < 4) { // on garde l'angle qui donne le plus de portes, à condition d'avoir celles de devant
      const old = [good, tin, new Map(parts)]; let top = 0, most = count(good); for (const angle of good.length ? [25] : [25, 16, 10, 6]) { const n = count(cutAt(angle)); if (n > most) { most = n; top = angle; } if (n >= 4) break; }
      if (!top && good.length) { [good, tin] = old; for (const [g, l] of old[2]) parts.set(g, l); seams = false; } // les portes étaient déjà des pièces séparées
      else { if (!top) { ring = true; top = 25; } good = cutAt(top); } // porte pas complètement séparée : on suit son joint, et on découpe la tôle à l'intérieur
    }
    for (const s of good) { const y = Math.sign(s.lo[1]); if (!doors.some((d) => d.side === y && Math.min(d.x1, s.hi[0]) - Math.max(d.x0, s.lo[0]) > L * 0.05)) doors.push({ side: y, x0: s.lo[0], x1: s.hi[0], z0: s.lo[2], z1: s.hi[2], skin: s, id: `auto${doors.length}` }); }
    if (!doors.length || doors.length > 4) return [];
    // Silhouette vue de côté : la tôle, puis la vitre au-dessus. Chaque case retient jusqu'où va la surface vers l'extérieur.
    const nx = Math.ceil(L / CELL) + 8, nz = Math.ceil(H / CELL) + 8, cell = (x, z) => { const i = Math.floor((x + L / 2) / CELL) + 4, k = Math.floor(z / CELL) + 4; return i < 0 || k < 0 || i >= nx || k >= nz ? -1 : k * nx + i; };
    const stamp = (m, s) => { const D = s.g.data, I = s.g.idx; for (const k of s.tris) { const [a, b, c] = [I[k] * 14, I[k + 1] * 14, I[k + 2] * 14], n = Math.min(80, 1 + Math.ceil(Math.max(Math.hypot(D[a] - D[b], D[a + 2] - D[b + 2]), Math.hypot(D[a] - D[c], D[a + 2] - D[c + 2]), Math.hypot(D[b] - D[c], D[b + 2] - D[c + 2])) / CELL * 1.5)); for (let u = 0; u <= n; u++) for (let v = 0; v <= n - u; v++) { const p = u / n, q = v / n, r = 1 - p - q, at = cell(D[a] * r + D[b] * p + D[c] * q, D[a + 2] * r + D[b + 2] * p + D[c + 2] * q); if (at >= 0) m[at] = Math.max(m[at], Math.abs(D[a + 1] * r + D[b + 1] * p + D[c + 1] * q)); } } };
    const grow = (m, r) => { for (let t = 0; t < r; t++) { const o = m.slice(); for (let k = 1; k < nz - 1; k++) for (let i = 1; i < nx - 1; i++) { const q = k * nx + i; if (!o[q]) m[q] = Math.max(o[q - 1], o[q + 1], o[q - nx], o[q + nx]); } } return m; };
    const glass = groups.filter((g) => g.blend && g.wheel == null).flatMap((g) => parts.get(g)).filter((s) => s.lo[1] * s.hi[1] > 0);
    for (const d of doors) {
      const m = new Float32Array(nx * nz); stamp(m, d.skin); for (const s of tin) if (s !== d.skin && s.lo[1] * d.side > 0 && s.lo[0] > d.x0 - 0.05 && s.hi[0] < d.x1 + 0.05 && s.lo[2] > d.z0 - 0.05 && s.hi[2] < d.z1 + 0.05) stamp(m, s);
      for (let i = 0; i < nx; i++) { let a = -1, b = -1; for (let k = 0; k < nz; k++) if (m[k * nx + i]) { if (a < 0) a = k; b = k; } let y = 0; for (let k = a; k <= b && a >= 0; k++) { const q = k * nx + i; if (m[q]) y = m[q]; else m[q] = y; } } // la poignée laisse un trou
      const w = new Float32Array(nx * nz); d.top = d.z1; for (const s of glass) if (s.lo[1] * d.side > 0 && mid(s, 0) > d.x0 && mid(s, 0) < d.x1 && s.lo[0] > d.x0 - L * 0.05 && s.hi[0] < d.x1 + L * 0.03 && s.hi[2] > d.z1 && s.hi[2] - s.lo[2] > H * 0.1) { stamp(w, s); d.top = Math.max(d.top, s.hi[2]); }
      grow(w, 3); for (let q = 0; q < m.length; q++) m[q] ||= w[q]; d.tight = m; d.wide = grow(m.slice(), 3); d.core = m.slice(); for (let t = 0; t < 4; t++) { const o = d.core.slice(); for (let k = 1; k < nz - 1; k++) for (let i = 1; i < nx - 1; i++) { const q = k * nx + i; if (!o[q - 1] || !o[q + 1] || !o[q - nx] || !o[q + nx]) d.core[q] = 0; } }
      d.out = Math.max(Math.abs(d.skin.lo[1]), Math.abs(d.skin.hi[1]));
    }
    // À quelle porte va un triangle : dans la silhouette, et à moins d'une épaisseur de portière de la surface
    const DEEP = L * 0.034, holds = (d, x, y, z, m) => { const q = cell(x, z), out = q < 0 ? 0 : m[q]; return out > 0 && y * d.side > out - DEEP; };
    const pick = (D, I, k) => { const a = I[k] * 14, b = I[k + 1] * 14, c = I[k + 2] * 14, x = (D[a] + D[b] + D[c]) / 3, y = (D[a + 1] + D[b + 1] + D[c + 1]) / 3, z = (D[a + 2] + D[b + 2] + D[c + 2]) / 3; for (const d of doors) if (y * d.side > 0 && holds(d, x, y, z, d.tight) && [a, b, c].every((v) => holds(d, D[v], D[v + 1], D[v + 2], d.wide))) return d; return null; };
    // L'intérieur (garniture, poignée, haut-parleur…) : un morceau suit la porte s'il est au cœur de sa silhouette et pas trop loin de la tôle.
    // Montants, joints et seuils bordent l'ouverture : ils restent sur la caisse. Les sièges sont trop au centre.
    const THICK = L * 0.062, near = (d, y) => y * d.side > d.out - THICK;
    function lining(g, s, take, rest) {
      const D = g.data, I = g.idx, one = s.lo[1] * s.hi[1] > 0, d0 = one && doors.find((d) => d.side === Math.sign(s.lo[1]) && s.lo[0] > d.x0 - 0.02 && s.hi[0] < d.x1 + 0.02 && s.lo[2] > d.z0 - 0.02 && s.hi[2] < d.top + 0.04);
      if (d0 && Math.min(Math.abs(s.lo[1]), Math.abs(s.hi[1])) > d0.out - THICK) { let all = 0, inn = 0; for (const k of s.tris) { const a = I[k] * 14, b = I[k + 1] * 14, c = I[k + 2] * 14, w = Math.abs((D[b] - D[a]) * (D[c + 2] - D[a + 2]) - (D[c] - D[a]) * (D[b + 2] - D[a + 2])) + 1e-7, q = cell((D[a] + D[b] + D[c]) / 3, (D[a + 2] + D[b + 2] + D[c + 2]) / 3); all += w; if (q >= 0 && d0.core[q]) inn += w; } if (inn > all * 0.5) { for (const k of s.tris) take.get(d0).push(k); return; } if (s.hi[2] - s.lo[2] > H * 0.25) { rest.push(...s.tris); return; } }
      if (s.hi[0] - s.lo[0] < L * 0.1) { // un petit morceau ne se coupe pas en deux : il suit une porte en entier, ou reste sur la caisse
        const mx = (s.lo[0] + s.hi[0]) / 2, d = one && doors.find((q) => q.side === Math.sign(s.lo[1]) && mx > q.x0 && mx < q.x1), y = Math.min(Math.abs(s.lo[1]), Math.abs(s.hi[1])); let n = 0; if (d) for (const k of s.tris) { const a = I[k] * 14, b = I[k + 1] * 14, c = I[k + 2] * 14, q = cell((D[a] + D[b] + D[c]) / 3, (D[a + 2] + D[b + 2] + D[c + 2]) / 3); if (q >= 0 && d.core[q] && (near(d, (D[a + 1] + D[b + 1] + D[c + 1]) / 3) || pick(D, I, k) === d)) n++; }
        (d && n > s.tris.length * 0.6 && s.lo[0] > d.x0 - 0.03 && s.hi[0] < d.x1 + 0.03 && y > d.out * 0.6 ? take.get(d) : rest).push(...s.tris); return;
      }
      const roof = !g.blend && Math.min(Math.abs(s.lo[1]), Math.abs(s.hi[1])) < reach * 0.3 || !one && !g.blend; // une pièce qui vient du toit ne se casse pas au niveau de la vitre
      for (const k of s.tris) { const a = I[k] * 14, b = I[k + 1] * 14, c = I[k + 2] * 14, x = (D[a] + D[b] + D[c]) / 3, y = (D[a + 1] + D[b + 1] + D[c + 1]) / 3, z = (D[a + 2] + D[b + 2] + D[c + 2]) / 3, q = cell(x, z); let to = null; if (roof && doors.some((d) => y * d.side > 0 && z > d.z1 - H * 0.03)) { rest.push(k); continue; } for (const d of doors) if (y * d.side > 0 && q >= 0 && d.core[q] && [a, b, c].every((v) => { const p = cell(D[v], D[v + 2]); return p >= 0 && d.wide[p] && near(d, D[v + 1]); })) to = d; to ||= /interior|seat|siege|leather|cuir|cockpit|dash/i.test(g.name) ? null : pick(D, I, k); (to ? take.get(to) : rest).push(k); }
    }
    const front = (s) => doors.filter((d) => d.side === Math.sign(s.lo[1])).sort((a, b) => b.x1 - a.x1)[0], reach = Math.max(...doors.map((d) => Math.max(Math.abs(d.skin.lo[1]), Math.abs(d.skin.hi[1]))));
    const made = [];
    const cut = (g, l) => { const o = new Uint32Array(l.length * 3); l.forEach((k, i) => { o[i * 3] = g.idx[k]; o[i * 3 + 1] = g.idx[k + 1]; o[i * 3 + 2] = g.idx[k + 2]; }); return o; };
    const slim = (g, I) => { const map = new Map(), v = []; const idx = I.map((i) => { let n = map.get(i); if (n == null) { map.set(i, n = v.length); v.push(i); } return n; }), data = new Float32Array(v.length * 14); v.forEach((i, n) => data.set(g.data.subarray(i * 14, i * 14 + 14), n * 14)); return { idx, data }; };
    for (const g of [...groups]) {
      if (g.wheel != null) continue; const take = new Map(doors.map((d) => [d, []])), rest = [], loose = []; for (const s of parts.get(g)) {
        const one = s.lo[1] * s.hi[1] > 0, y = Math.max(Math.abs(s.lo[1]), Math.abs(s.hi[1])); let whole = null;
        if (one) { const f = front(s); if (f && y > reach + L * 0.008 && mid(s, 0) > f.x0 && mid(s, 0) < f.x1 + 0.05 && s.lo[2] > f.z0 + (f.z1 - f.z0) * 0.6 && s.hi[2] < f.top + 0.05 && s.hi[0] - s.lo[0] < L * 0.09) whole = f; // rétroviseur
          for (const d of doors) if (!whole && d.side === Math.sign(s.lo[1]) && (s === d.skin || (s.lo[0] > d.x0 - 0.03 && s.hi[0] < d.x1 + 0.03 && s.lo[2] > d.z0 - 0.03 && s.hi[2] < d.top + 0.05 && s.tris.every((k) => holds(d, g.data[g.idx[k] * 14], g.data[g.idx[k] * 14 + 1], g.data[g.idx[k] * 14 + 2], d.wide))))) whole = d; }
        if (whole) { for (const k of s.tris) take.get(whole).push(k); continue; } if (sheet.includes(g)) { for (const k of s.tris) { const d = ring && pick(g.data, g.idx, k); (d ? take.get(d) : rest).push(k); } continue; } // le reste de la carrosserie ne bouge pas
        loose.push(s);
      }
      if (loose.length) { const free = new Set(loose.flatMap((s) => s.tris)); for (const s of carParts.islands(g, false)) { const t = s.tris.filter((k) => free.has(k)); if (t.length) lining(g, t.length === s.tris.length ? s : { ...s, tris: t }, take, rest); } }
      let moved = false; for (const [d, l] of take) if (l.length) { moved = true; made.push({ ...g, ...slim(g, cut(g, l)), door: d.id }); } if (moved) Object.assign(g, slim(g, cut(g, rest)));
    }
    // Portières épaisses : la garniture (accoudoir, cuir, poignée) touche la porte par l'intérieur. De proche en proche, chaque pièce mince, entière, au cœur de la porte et collée à ce qui bouge déjà, la suit. Un siège n'y touche pas.
    const hull = (g) => carParts.islands(g, false), deep = (s, d) => (d.side > 0 ? [s.lo[1], s.hi[1]] : [-s.hi[1], -s.lo[1]]);
    const twins = [...groups, ...made].filter((g) => g.wheel == null && !g.blend).flatMap(hull);
    for (const d of doors) {
      const on = made.filter((g) => g.door === d.id && !g.blend).flatMap((g) => hull(g).filter((s) => s.hi[0] - s.lo[0] > L * 0.03)), wait = []; for (const g of groups) { if (g.wheel != null || g.blend) continue; for (const s of hull(g)) { const [a, b] = deep(s, d); if (a < d.out * 0.5 || b - a > d.out * 0.36 || s.lo[0] < d.x0 - 0.02 || s.hi[0] > d.x1 + 0.02 || s.lo[2] < d.z0 - 0.02 || s.hi[2] > d.z1 + 0.02) continue; const D = g.data, I = g.idx; let all = 0, inn = 0; for (const k of s.tris) { const p = I[k] * 14, q = I[k + 1] * 14, t = I[k + 2] * 14, w = Math.hypot(D[q] - D[p], D[q + 1] - D[p + 1], D[q + 2] - D[p + 2]) * Math.hypot(D[t] - D[p], D[t + 1] - D[p + 1], D[t + 2] - D[p + 2]) + 1e-9, at = cell((D[p] + D[q] + D[t]) / 3, (D[p + 2] + D[q + 2] + D[t + 2]) / 3); all += w; if (at >= 0 && d.core[at]) inn += w; } if (inn > all * 0.85) wait.push({ g, s, a, b }); } }
      for (let i = wait.length - 1; i >= 0; i--) { const { s } = wait[i], y0 = -s.hi[1], y1 = -s.lo[1], e = L * 0.006; if (!twins.some((t) => Math.abs(t.lo[1] - y0) < e && Math.abs(t.hi[1] - y1) < e && [0, 2].every((k) => Math.abs(t.lo[k] - s.lo[k]) < e && Math.abs(t.hi[k] - s.hi[k]) < e))) wait.splice(i, 1); } // une garniture a sa jumelle en face ; un volant ou une pédale, non
      const got = new Map(); for (let go = true; go;) { go = false; for (let i = wait.length - 1; i >= 0; i--) { const c = wait[i]; if (!on.some((o) => { const [a, b] = deep(o, d); return a < c.b + 0.012 && b > c.a - 0.012 && [0, 2].every((e) => Math.min(o.hi[e], c.s.hi[e]) - Math.max(o.lo[e], c.s.lo[e]) > -0.012); })) continue; on.push(c.s); if (!got.has(c.g)) got.set(c.g, []); got.get(c.g).push(...c.s.tris); wait.splice(i, 1); go = true; } }
      for (const [g, l] of got) { const mine = new Set(l), rest = []; for (let k = 0; k < g.idx.length; k += 3) if (!mine.has(k)) rest.push(k); made.push({ ...g, ...slim(g, cut(g, l)), door: d.id }); Object.assign(g, slim(g, cut(g, rest))); }
    }
    groups.push(...made);
    return doors.map((d) => ({ ids: [d.id], side: d.side, x: d.x1, y: d.side * Math.max(Math.abs(d.skin.lo[1]), Math.abs(d.skin.hi[1])) }));
  }
  return (...a) => { try { return find(...a); } catch (e) { console.error('portes', e); return []; } };
})();
