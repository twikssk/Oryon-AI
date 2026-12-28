// Découpe une voiture 3D en pièces : roues, étriers, vitres, intérieur, phares, panneaux de tôle… pour pouvoir changer chacune dans l'atelier.
// Repère : x vers l'avant, y vers la gauche, z vers le haut. Le fichier d'origine n'est jamais modifié.
const carParts = (() => {
  function islands(g, weld = true) { // morceaux reliés, en soudant les points confondus (ou seulement par leurs triangles)
    const D = g.data, I = g.idx, n = D.length / 14, up = new Uint32Array(n), at = new Map(), root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
    for (let i = 0; i < n; i++) { if (!weld) { up[i] = i; continue; } const o = i * 14, k = ((Math.round(D[o] * 1e4) + 60000) * 131072 + Math.round(D[o + 1] * 1e4) + 60000) * 131072 + Math.round(D[o + 2] * 1e4) + 60000, f = at.get(k); if (f == null) at.set(k, up[i] = i); else up[i] = f; }
    for (let k = 0; k < I.length; k += 3) { const a = root(I[k]), b = root(I[k + 1]); if (a !== b) up[b] = a; const c = root(I[k + 2]), d = root(a); if (c !== d) up[c] = d; }
    const all = new Map(); for (let k = 0; k < I.length; k += 3) { const r = root(I[k]); let s = all.get(r); if (!s) all.set(r, s = { g, tris: [], lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9] }); s.tris.push(k); for (let q = 0; q < 3; q++) for (let e = 0; e < 3; e++) { const v = D[I[k + q] * 14 + e]; if (v < s.lo[e]) s.lo[e] = v; if (v > s.hi[e]) s.hi[e] = v; } }
    return [...all.values()];
  }
  // Tôle d'un seul tenant : on la sépare le long des rainures (portes, capot…), là où la surface plie d'un coup.
  function folds(g, angle = 25) {
    const D = g.data, I = g.idx, n = D.length / 14, m = I.length / 3, at = new Map(), w = new Uint32Array(n), N = new Float32Array(m * 3), up = new Uint32Array(m).map((_, i) => i), root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, edge = new Map(), min = Math.cos(angle * Math.PI / 180);
    for (let i = 0; i < n; i++) { const o = i * 14, k = ((Math.round(D[o] * 1e4) + 60000) * 131072 + Math.round(D[o + 1] * 1e4) + 60000) * 131072 + Math.round(D[o + 2] * 1e4) + 60000, f = at.get(k); if (f == null) at.set(k, w[i] = i); else w[i] = f; }
    for (let t = 0; t < m; t++) { const [a, b, c] = [I[t * 3] * 14, I[t * 3 + 1] * 14, I[t * 3 + 2] * 14], u = [0, 1, 2].map((e) => D[b + e] - D[a + e]), v = [0, 1, 2].map((e) => D[c + e] - D[a + e]), x = u[1] * v[2] - u[2] * v[1], y = u[2] * v[0] - u[0] * v[2], z = u[0] * v[1] - u[1] * v[0], h = Math.hypot(x, y, z) || 1; N[t * 3] = x / h; N[t * 3 + 1] = y / h; N[t * 3 + 2] = z / h; }
    for (let t = 0; t < m; t++) for (let q = 0; q < 3; q++) { const a = w[I[t * 3 + q]], b = w[I[t * 3 + (q + 1) % 3]], k = Math.min(a, b) * 4294967296 + Math.max(a, b), o = edge.get(k); if (o == null) { edge.set(k, t); continue; } if (N[o * 3] * N[t * 3] + N[o * 3 + 1] * N[t * 3 + 1] + N[o * 3 + 2] * N[t * 3 + 2] > min) { const r = root(o), s = root(t); if (r !== s) up[s] = r; } }
    const all = new Map(); for (let t = 0; t < m; t++) { const r = root(t); let s = all.get(r); if (!s) all.set(r, s = { g, tris: [], lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9] }); s.tris.push(t * 3); for (let q = 0; q < 3; q++) for (let e = 0; e < 3; e++) { const v = D[I[t * 3 + q] * 14 + e]; if (v < s.lo[e]) s.lo[e] = v; if (v > s.hi[e]) s.hi[e] = v; } }
    return [...all.values()];
  }
  const mid = (s, e) => (s.lo[e] + s.hi[e]) / 2, len = (s, e) => s.hi[e] - s.lo[e];
  function extract(g, tris) { // une copie du groupe avec seulement ces triangles
    const map = new Map(), v = [], idx = new Uint32Array(tris.length * 3); let n = 0; for (const k of tris) for (let q = 0; q < 3; q++) { const i = g.idx[k + q]; let m = map.get(i); if (m == null) { map.set(i, m = v.length); v.push(i); } idx[n++] = m; }
    const data = new Float32Array(v.length * 14); v.forEach((i, m) => data.set(g.data.subarray(i * 14, i * 14 + 14), m * 14)); return { idx, data };
  }
  const areaOf = (s) => { const D = s.g.data, I = s.g.idx; let t = 0; for (const k of s.tris) { const [a, b, c] = [I[k] * 14, I[k + 1] * 14, I[k + 2] * 14], u = [0, 1, 2].map((e) => D[b + e] - D[a + e]), v = [0, 1, 2].map((e) => D[c + e] - D[a + e]); t += Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]); } return t; };

  // ---------- roues ----------
  function wheels(groups, cache, L, H) {
    const ring = []; for (const g of groups) if (g.door == null && !g.blend) for (const s of cache.get(g)) { const d = len(s, 2); if (d > H * 0.3 && d < H * 0.7 && s.lo[2] < H * 0.05 && Math.abs(len(s, 0) / d - 1) < 0.06 && len(s, 1) < d * 0.75 && s.lo[1] * s.hi[1] > 0 && Math.abs(mid(s, 0)) > L * 0.15) ring.push(s); }
    const found = []; for (const a of [1, -1]) for (const b of [1, -1]) { const l = ring.filter((s) => mid(s, 0) * a > 0 && s.lo[1] * b > 0).sort((p, q) => len(q, 2) - len(p, 2) || q.tris.length - p.tris.length); if (l[0]) found.push({ s: l[0], front: a > 0, side: b }); }
    if (found.length !== 4) return [];
    const list = found.map(({ s, front, side }) => { const x = mid(s, 0), z = mid(s, 2), r = len(s, 2) / 2; let inner = r; for (const k of s.tris) for (let q = 0; q < 3; q++) { const o = s.g.idx[k + q] * 14; inner = Math.min(inner, Math.hypot(s.g.data[o] - x, s.g.data[o + 2] - z)); } return { x, y: mid(s, 1), z, r, rim: inner > r * 0.5 && inner < r * 0.92 ? inner * 1.005 : r * 0.745, y0: Math.min(Math.abs(s.lo[1]), Math.abs(s.hi[1])) - 0.09, y1: Math.max(Math.abs(s.lo[1]), Math.abs(s.hi[1])) + 0.07, front, side }; });
    const brakes = list.map(() => []); for (const g of [...groups]) {
      if (g.door != null || g.paint) continue; const keep = [], mine = list.map(() => []);
      for (const s of cache.get(g)) { const i = list.findIndex((w) => s.lo[1] * w.side > 0 && Math.abs(mid(s, 0) - w.x) < w.r && s.lo[0] > w.x - w.r * 1.03 && s.hi[0] < w.x + w.r * 1.03 && s.lo[2] > w.z - w.r * 1.03 && s.hi[2] < w.z + w.r * 1.03 && Math.min(Math.abs(s.lo[1]), Math.abs(s.hi[1])) > w.y0 && Math.max(Math.abs(s.lo[1]), Math.abs(s.hi[1])) < w.y1); (i < 0 ? keep : mine[i]).push(s); }
      if (!mine.some((l) => l.length)) continue; const flat = (l) => l.flatMap((s) => s.tris);
      mine.forEach((l, i) => { if (!l.length) return; const w = list[i];
        // Un étrier est seul d'un côté de l'axe ; rayons, écrous et disques en font le tour.
        const sx = l.reduce((t, s) => t + (mid(s, 0) - w.x) * s.tris.length, 0), sz = l.reduce((t, s) => t + (mid(s, 2) - w.z) * s.tris.length, 0), n = l.reduce((t, s) => t + s.tris.length, 0), off = Math.hypot(sx, sz) / n / w.r, named = BRAKE.test(g.name), disc = !named && DISC.test(g.name);
        if (!disc && (named || (off > 0.28 && n > 40))) { const src = { ...g }; for (const s of l) brakes[i].push({ g: src, s: { ...s, g: src } }); return; } groups.push({ ...g, ...extract(g, flat(l)), wheel: i, cat: disc ? 'trim' : 'rim', ...(disc && { brake: 'disque' }) }); });
      const rest = flat(keep); if (rest.length) { Object.assign(g, extract(g, rest)); cache.set(g, islands(g)); } else { groups.splice(groups.indexOf(g), 1); cache.delete(g); }
    }
    // Dans le frein, chaque chose à sa place : le disque tourne autour de l'axe, l'étrier est posé d'un côté, les plaquettes sont de fines pièces glissées dedans
    brakes.forEach((l, i) => {
      const w = list[i], off = (s) => Math.hypot(mid(s, 0) - w.x, mid(s, 2) - w.z) / w.r, big = (s) => Math.max(len(s, 0), len(s, 2)), ys = (s) => [Math.min(Math.abs(s.lo[1]), Math.abs(s.hi[1])), Math.max(Math.abs(s.lo[1]), Math.abs(s.hi[1]))], side = l.filter(({ s }) => off(s) > 0.2 && off(s) < 0.85).map((o) => ({ ...o, a: areaOf(o.s) })).sort((p, q) => q.a - p.a), top = side[0], sets = new Map();
      for (const { g, s } of l) { const o = off(s), [y0, y1] = ys(s), [m0, m1] = top ? ys(top.s) : [0, 0], inside = top && s !== top.s && s.lo[0] > top.s.lo[0] - 0.03 && s.hi[0] < top.s.hi[0] + 0.03 && s.lo[2] > top.s.lo[2] - 0.03 && s.hi[2] < top.s.hi[2] + 0.03, pad = inside && y1 - y0 < 0.035 && y0 > m0 + 0.004 && y1 < m1 - 0.004 && areaOf(s) > top.a * 0.05 && big(s) > w.r * 0.3, k = o < 0.2 ? 'disque' : o > 0.85 ? '' : pad ? 'plaquette' : 'etrier'; const key = g.mat + '|' + k; if (!sets.has(key)) sets.set(key, { g, k, t: [] }); sets.get(key).t.push(...s.tris); }
      for (const { g, k, t } of sets.values()) groups.push({ ...g, ...extract(g, t), wheel: i, cat: k === 'etrier' ? 'calliper' : k ? 'trim' : 'rim', ...(k && k !== 'etrier' && { brake: k }) });
    });
    return list;
  }
  const BRAKE = /cal+iper|celiper|etrier|étrier|brake(?!.{0,2}(?:light|lamp|dis[ck]|rotor|pad))/i, DISC = /brake.{0,2}(?:dis[ck]|rotor)|(?:^|[^a-z])dis(?:c|k|que)s?(?![a-z])|rotor/i;

  // ---------- noms ----------
  const KIND = [[/cal+iper|etrier|brake(?!.{0,2}(?:light|lamp|dis[ck]|rotor|pad))/i, 'calliper', 'Étriers'], [/tire|tyre|pneu/i, 'trim', 'Pneus'], [/(?:red|rouge).{0,8}(?:glass|verre)|light|lamp|phare|feu|optic|\bled\b/i, 'light', 'Phares et feux'], [/window|glass|vitre|windshield|verre/i, 'glass', 'Vitres'], [/seat.?belt|ceinture/i, 'interior', 'Ceintures'], [/interior|seat|siege|leather|cuir|cockpit|dash|steering|carpet|habitacle/i, 'interior', 'Intérieur'], [/carbon/i, 'trim', 'Carbone'], [/gril+e?|mesh|calandre/i, 'trim', 'Grille'], [/engine|moteur/i, 'trim', 'Moteur'], [/badge|logo|emblem/i, 'trim', 'Logos'], [/plate|plaque/i, 'trim', 'Plaque'], [/chrome/i, 'trim', 'Chromes'], [/base|under|chassis/i, 'trim', 'Dessous'], [/colou?red|plastic|trim|plastique/i, 'trim', 'Garnitures']];
  function panel(s, L, W, H) { // où est ce morceau de tôle
    const x = mid(s, 0) / L, z = mid(s, 2) / H, wide = s.lo[1] < -W * 0.08 && s.hi[1] > W * 0.08;
    if (wide) return z > 0.86 ? 'Toit' : x > 0.33 && z < 0.5 ? 'Pare-chocs avant' : x > 0.08 ? 'Capot' : x < -0.18 ? (z > 0.62 ? 'Aileron' : z > 0.36 ? 'Hayon' : 'Pare-chocs arrière') : 'Carrosserie';
    return Math.max(Math.abs(s.lo[1]), Math.abs(s.hi[1])) > W * 0.455 && len(s, 0) < L * 0.09 && z > 0.55 && Math.abs(x) < 0.3 ? 'Rétroviseurs' : x > 0.17 ? 'Ailes avant' : x < -0.17 ? 'Ailes arrière' : z < 0.3 ? 'Bas de caisse' : 'Côtés';
  }
  function split(groups, doors, L, W, H) { // la tôle, panneau par panneau
    for (const g of [...groups]) {
      if (!g.paint || g.wheel != null) continue; if (g.door != null) { const d = doors.find((q) => q.ids.includes(g.door)), more = d && doors.some((q) => q !== d && q.side === d.side), front = d && !doors.some((q) => q !== d && q.side === d.side && q.x > d.x); g.panel = !d ? 'Portes' : more ? (front ? 'Portes avant' : 'Portes arrière') : 'Portes';
        const mirror = [], rest = []; for (const s of islands(g)) (panel(s, L, W, H) === 'Rétroviseurs' ? mirror : rest).push(...s.tris); if (mirror.length && rest.length) { groups.push({ ...g, ...extract(g, mirror), panel: 'Rétroviseurs' }); Object.assign(g, extract(g, rest)); } continue; }
      const l = islands(g).map((s) => ({ s, a: areaOf(s) })).sort((p, q) => q.a - p.a), total = l.reduce((t, k) => t + k.a, 0), sets = new Map(); l.forEach(({ s, a }, i) => { const n = !i || a < total * 0.006 ? 'Carrosserie' : panel(s, L, W, H); if (!sets.has(n)) sets.set(n, []); sets.get(n).push(...s.tris); });
      if (sets.size < 2) { g.panel = 'Carrosserie'; continue; } groups.splice(groups.indexOf(g), 1); for (const [n, t] of sets) groups.push({ ...g, ...extract(g, t), panel: n });
    }
  }
  // Donne à chaque groupe sa famille (cat), son numéro de pièce (id), et renvoie la liste des pièces à montrer
  function name(groups) {
    const list = new Map(), used = new Map(); for (const g of groups) {
      const k = KIND.find(([r]) => r.test(g.name)); let label;
      if (g.paint) { g.cat = 'paint'; g.id = 'tole:' + g.panel; label = g.panel || 'Carrosserie'; }
      else if (g.brake) { g.id = `${g.brake}:${g.mat}`; label = g.brake === 'disque' ? 'Disques de frein' : 'Plaquettes'; }
      else if (g.wheel != null) { g.id = `${g.cat}:${g.mat}`; label = g.cat === 'calliper' ? 'Étriers' : 'Jantes'; }
      else { const see = g.blend && !(k && k[1] === 'light'); g.cat = see ? 'glass' : k && !(k[1] === 'glass') ? k[1] : 'trim'; g.id = 'mat:' + g.mat + (g.cat === 'glass' ? 'v' : ''); label = see ? 'Vitres' : k && k[1] !== 'glass' ? k[2] : 'Pièce'; }
      if (!list.has(g.id)) { const n = (used.get(label) || 0) + 1; used.set(label, n); list.set(g.id, { id: g.id, cat: g.cat, label, n }); }
    }
    for (const p of list.values()) if (used.get(p.label) > 1 || p.label === 'Pièce') p.label += ' ' + p.n; const order = ['paint', 'rim', 'calliper', 'glass', 'light', 'interior', 'trim']; return [...list.values()].sort((a, b) => order.indexOf(a.cat) - order.indexOf(b.cat));
  }
  return { islands, folds, extract, wheels, split, name };
})();
