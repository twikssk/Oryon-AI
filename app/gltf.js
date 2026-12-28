// Lecture et dessin des modèles glTF (GLB). Le modèle est posé au sol, centré et ramené à une taille commune.
const gltf = (() => {
  const TYPES = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }, FULL = { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 };
  const mul = (a, b) => { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
  const ONE = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  const local = (n) => { if (n.matrix) return n.matrix; const [x, y, z, w] = n.rotation || [0, 0, 0, 1], [a, b, c] = n.scale || [1, 1, 1], t = n.translation || [0, 0, 0]; return [(1 - 2 * (y * y + z * z)) * a, 2 * (x * y + z * w) * a, 2 * (x * z - y * w) * a, 0, 2 * (x * y - z * w) * b, (1 - 2 * (x * x + z * z)) * b, 2 * (y * z + x * w) * b, 0, 2 * (x * z + y * w) * c, 2 * (y * z - x * w) * c, (1 - 2 * (x * x + y * y)) * c, 0, ...t, 1]; };
  const HARD = { KHR_draco_mesh_compression: 'Draco', EXT_meshopt_compression: 'Meshopt', KHR_texture_basisu: 'KTX2' };

  // Octets -> { L, W, H, groups: [{ m, data, idx }], images, tint, painted }
  async function parse(bytes, { tilt = 0, any = false } = {}) {
    const u8 = new Uint8Array(bytes), dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength), n = dv.getUint32(12, true), j = JSON.parse(new TextDecoder().decode(u8.subarray(20, 20 + n))), at = 20 + n + 8, bin = u8.subarray(at, at + (at <= u8.length ? dv.getUint32(20 + n, true) : 0));
    const hard = (j.extensionsRequired || []).find((e) => HARD[e]); if (hard) throw new Error(`Ce modèle est compressé (${HARD[hard]}), je ne sais pas l’ouvrir. Prends une version GLB sans compression.`);
    function read(i) {
      const a = j.accessors[i], w = SIZE[a.type], out = new Float32Array(a.count * w); if (a.bufferView == null) return out;
      const v = j.bufferViews[a.bufferView], T = TYPES[a.componentType], step = v.byteStride || w * T.BYTES_PER_ELEMENT, from = (v.byteOffset || 0) + (a.byteOffset || 0), k = a.normalized ? 1 / FULL[a.componentType] : 1;
      if (from + step * (a.count - 1) + w * T.BYTES_PER_ELEMENT > bin.length) throw new Error('Ce fichier est abîmé.');
      const d = new DataView(bin.buffer, bin.byteOffset, bin.byteLength), g = { 5120: 'getInt8', 5121: 'getUint8', 5122: 'getInt16', 5123: 'getUint16', 5125: 'getUint32', 5126: 'getFloat32' }[a.componentType], z = T.BYTES_PER_ELEMENT;
      for (let q = 0; q < a.count; q++) for (let c = 0; c < w; c++) out[q * w + c] = d[g](from + q * step + c * z, true) * k; return out;
    }
    // Position de chaque nœud, puis de chaque maillage
    // et porte dont il fait partie : la plus haute pièce de l'arbre qui en porte le nom
    const isDoor = (n) => { const t = String(n || '').normalize('NFD').replace(/\p{M}/gu, '').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase(); return /(?:^|[^a-z])(?:doors?|portes?|portieres?|tur|puerta|porta)(?![a-z])|(?:^|[^a-z])door/.test(t) && !/sill|frame|jamb|seuil|cadre|doors(?![a-z])|portes(?![a-z])|portieres(?![a-z])/.test(t); };
    const world = {}, order = [], part = {}, walk = (i, up, door) => { if (world[i]) return; world[i] = mul(up, local(j.nodes[i])); order.push(i); door ??= isDoor(j.nodes[i].name) ? i : null; part[i] = door; for (const c of j.nodes[i].children || []) walk(c, world[i], door); };
    const roots = j.scenes?.[j.scene || 0]?.nodes || (j.nodes || []).map((_, i) => i); for (const r of roots) walk(r, ONE, null);
    const groups = new Map(), box = [1e30, 1e30, 1e30, -1e30, -1e30, -1e30]; let tris = 0; const all = [];
    for (const i of order) {
      const node = j.nodes[i]; if (node.mesh == null) continue; const skin = node.skin != null && j.skins[node.skin], bind = skin && (skin.inverseBindMatrices != null ? read(skin.inverseBindMatrices) : null), joints = skin && skin.joints.map((k, q) => mul(world[k] || ONE, bind ? [...bind.subarray(q * 16, q * 16 + 16)] : ONE));
      for (const p of j.meshes[node.mesh].primitives) {
        const mode = p.mode ?? 4, A = p.attributes; if (mode < 4 || A.POSITION == null) continue;
        const P = read(A.POSITION), count = P.length / 3, N = A.NORMAL != null ? read(A.NORMAL) : null, uvs = [A.TEXCOORD_0, A.TEXCOORD_1].map((k) => (k != null ? read(k) : null)), C = A.COLOR_0 != null ? read(A.COLOR_0) : null, cw = C ? C.length / count : 0, J = joints && A.JOINTS_0 != null && read(A.JOINTS_0), Wt = J && read(A.WEIGHTS_0);
        let I = p.indices != null ? Uint32Array.from(read(p.indices)) : Uint32Array.from({ length: count }, (_, k) => k);
        if (mode > 4) { const s = []; for (let k = 2; k < I.length; k++) mode === 6 ? s.push(I[0], I[k - 1], I[k]) : k & 1 ? s.push(I[k - 1], I[k - 2], I[k]) : s.push(I[k - 2], I[k - 1], I[k]); I = Uint32Array.from(s); }
        tris += I.length / 3; if (tris > 3e6) throw new Error('Ce modèle est trop détaillé (3 millions de triangles au maximum).');
        const id = (p.material ?? -1) + (part[i] != null ? '|' + part[i] : ''); if (!groups.has(id)) groups.set(id, { mat: p.material ?? -1, door: part[i], parts: [], verts: 0, inds: 0 }); const g = groups.get(id), V = new Float32Array(count * 14);
        for (let k = 0; k < count; k++) {
          let M = world[i]; if (J) { M = new Array(16).fill(0); for (let q = 0; q < 4; q++) { const s = Wt[k * 4 + q], B = s && joints[J[k * 4 + q]]; if (B) for (let e = 0; e < 16; e++) M[e] += B[e] * s; } }
          const x = P[k * 3], y = P[k * 3 + 1], z = P[k * 3 + 2], o = k * 14, q = [M[0] * x + M[4] * y + M[8] * z + M[12], M[1] * x + M[5] * y + M[9] * z + M[13], M[2] * x + M[6] * y + M[10] * z + M[14]];
          let nn = [0, 0, 0]; if (N) { const a = N[k * 3], b = N[k * 3 + 1], c = N[k * 3 + 2], c0 = [M[5] * M[10] - M[6] * M[9], M[6] * M[8] - M[4] * M[10], M[4] * M[9] - M[5] * M[8]], c1 = [M[2] * M[9] - M[1] * M[10], M[0] * M[10] - M[2] * M[8], M[1] * M[8] - M[0] * M[9]], c2 = [M[1] * M[6] - M[2] * M[5], M[2] * M[4] - M[0] * M[6], M[0] * M[5] - M[1] * M[4]]; nn = [0, 1, 2].map((e) => c0[e] * a + c1[e] * b + c2[e] * c); }
          for (let r = 0; r < tilt; r++) { [q[1], q[2]] = [q[2], -q[1]]; [nn[1], nn[2]] = [nn[2], -nn[1]]; }
          // Repère glTF (haut = y, avant = z) -> le nôtre (haut = z, avant = x)
          V[o] = q[2]; V[o + 1] = q[0]; V[o + 2] = q[1]; const h = Math.hypot(...nn) || 1; V[o + 3] = nn[2] / h; V[o + 4] = nn[0] / h; V[o + 5] = nn[1] / h;
          for (let e = 0; e < 3; e++) { box[e] = Math.min(box[e], V[o + e]); box[e + 3] = Math.max(box[e + 3], V[o + e]); }
          if (uvs[0]) { V[o + 6] = uvs[0][k * 2]; V[o + 7] = uvs[0][k * 2 + 1]; } if (uvs[1]) { V[o + 8] = uvs[1][k * 2]; V[o + 9] = uvs[1][k * 2 + 1]; }
          for (let e = 0; e < 4; e++) V[o + 10 + e] = C && e < cw ? C[k * cw + e] : 1;
        }
        if (!N) { for (let k = 0; k < I.length; k += 3) { const [a, b, c] = [I[k] * 14, I[k + 1] * 14, I[k + 2] * 14], u = [0, 1, 2].map((e) => V[b + e] - V[a + e]), v = [0, 1, 2].map((e) => V[c + e] - V[a + e]), m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; for (const s of [a, b, c]) for (let e = 0; e < 3; e++) V[s + 3 + e] += m[e]; } }
        const b = [1e30, 1e30, 1e30, -1e30, -1e30, -1e30]; for (let k = 0; k < V.length; k += 14) for (let e = 0; e < 3; e++) { b[e] = Math.min(b[e], V[k + e]); b[e + 3] = Math.max(b[e + 3], V[k + e]); }
        g.parts.push([V, I]); all.push({ g, part: g.parts.at(-1), b, name: `${node.name || ''} ${j.meshes[node.mesh].name || ''} ${j.materials?.[p.material]?.name || ''}` });
      }
    }
    // Le décor posé avec la voiture (sol, tapis, fausse ombre) fausserait sa taille : on l'enlève.
    const span = (l) => l.reduce((o, { b }) => o.map((v, e) => (e < 3 ? Math.min(v, b[e]) : Math.max(v, b[e]))), [1e30, 1e30, 1e30, -1e30, -1e30, -1e30]);
    const low = (q) => q.b[5] - q.b[2] < Math.min(q.b[3] - q.b[0], q.b[4] - q.b[1]) * 0.03 && q.b[2] - box[2] < (box[5] - box[2]) * 0.12, solidBox = span(all.filter((q) => !low(q))), over = ({ b }) => { const x = (solidBox[3] - solidBox[0]) * 0.04, y = (solidBox[4] - solidBox[1]) * 0.04; return b[0] < solidBox[0] - x || b[3] > solidBox[3] + x || b[1] < solidBox[1] - y || b[4] > solidBox[4] + y; };
    const ground = all.filter((q) => low(q) && ((!any && over(q)) || /floor|ground|carpet|shadow|stage|podium|(?:^|[^a-z])(?:sol|tapis|ombre)(?![a-z])/i.test(q.name)));
    if (ground.length && ground.length < all.length) { const rest = all.filter((q) => !ground.includes(q)), k = span(rest); if (k[5] - k[2] > (k[3] - k[0]) * 0.1) { box.splice(0, 6, ...k); for (const { g, part } of ground) { g.parts.splice(g.parts.indexOf(part), 1); tris -= part[1].length / 3; } } }
    for (const [id, g] of groups) { if (!g.parts.length) { groups.delete(id); continue; } g.verts = g.parts.reduce((n, q) => n + q[0].length, 0); g.inds = g.parts.reduce((n, q) => n + q[1].length, 0); }
    if (!tris) throw new Error('Il n’y a rien à afficher dans ce fichier.');
    const size = [0, 1, 2].map((e) => box[e + 3] - box[e]), s = 4.6 / Math.max(size[0], size[1], size[2] * 1.75, 1e-9), mid = [(box[0] + box[3]) / 2, (box[1] + box[4]) / 2, box[2]], used = new Map(), out = [];
    const tex = (t, srgb) => { if (!t) return null; const q = j.textures[t.index], src = q.source ?? q.extensions?.EXT_texture_webp?.source; if (src == null) return null; const key = src + (srgb ? 's' : 'l'), xf = t.extensions?.KHR_texture_transform || {}; if (!used.has(key)) used.set(key, { src, srgb, wrap: j.samplers?.[q.sampler] || {} }); return { key, uv: xf.texCoord ?? t.texCoord ?? 0, off: xf.offset || [0, 0], scale: xf.scale || [1, 1], rot: xf.rotation || 0 }; };
    for (const [id, g] of groups) {
      const data = new Float32Array(g.verts), idx = new Uint32Array(g.inds); let o = 0, q = 0, area = 0;
      for (const [V, I] of g.parts) { for (let k = 0; k < V.length; k += 14) for (let e = 0; e < 3; e++) V[k + e] = (V[k + e] - mid[e]) * s; data.set(V, o); for (const v of I) idx[q++] = v + o / 14; o += V.length; }
      for (let k = 0; k < idx.length; k += 3) { const [a, b, c] = [idx[k] * 14, idx[k + 1] * 14, idx[k + 2] * 14], u = [0, 1, 2].map((e) => data[b + e] - data[a + e]), v = [0, 1, 2].map((e) => data[c + e] - data[a + e]); area += Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]); }
      const M = j.materials?.[g.mat] || {}, E = M.extensions || {}, old = E.KHR_materials_pbrSpecularGlossiness, r = M.pbrMetallicRoughness || {}, clear = E.KHR_materials_transmission?.transmissionFactor || 0, color = [...(old ? old.diffuseFactor : r.baseColorFactor) || [1, 1, 1, 1]];
      out.push({ mat: g.mat, door: g.door, data, idx, area, name: M.name || '', color, metal: old ? 0 : r.metallicFactor ?? 1, rough: old ? 1 - (old.glossinessFactor ?? 1) : r.roughnessFactor ?? 1, coat: E.KHR_materials_clearcoat?.clearcoatFactor || 0, glow: (M.emissiveFactor || [0, 0, 0]).map((v) => v * (E.KHR_materials_emissive_strength?.emissiveStrength || 1)),
        base: tex(old ? old.diffuseTexture : r.baseColorTexture, true), mr: tex(r.metallicRoughnessTexture), bump: tex(M.normalTexture), deep: M.normalTexture?.scale ?? 1, lit: tex(M.emissiveTexture, true), ao: tex(M.occlusionTexture), blend: M.alphaMode === 'BLEND' || clear > 0.05, cut: M.alphaMode === 'MASK' ? M.alphaCutoff ?? 0.5 : 0, clear, unlit: !!E.KHR_materials_unlit });
    }
    // Voiture posée à l'envers : les rétroviseurs sont toujours à l'avant de l'habitacle. S'ils sont derrière, on retourne tout.
    if (!any && size[0] >= size[1]) { const H = size[2] * s, side = [0, 0]; let far = 0, up = [1e9, -1e9]; for (const g of out) for (let k = 0; k < g.data.length; k += 14) { const x = g.data[k], y = Math.abs(g.data[k + 1]), z = g.data[k + 2]; if (z > H * 0.88 && z < H * 0.985) up = [Math.min(up[0], x), Math.max(up[1], x)]; if (z > H * 0.52 && z < H * 0.82 && y > far) far = y; }
      for (const g of out) for (let k = 0; k < g.data.length; k += 14) if (g.data[k + 2] > H * 0.52 && g.data[k + 2] < H * 0.82 && Math.abs(g.data[k + 1]) > far - 0.05) { side[0] += g.data[k]; side[1]++; }
      if (side[1] && side[0] / side[1] < up[0]) for (const g of out) for (let k = 0; k < g.data.length; k += 14) for (const e of [0, 1, 3, 4]) g.data[k + e] = -g.data[k + e]; }
    // Charnières : bord avant de chaque porte. Les morceaux d'une même porte (poignée, vitre…) sont réunis.
    let doors = []; for (const g of out) if (g.door != null) { let d = doors.find((q) => q.ids.includes(g.door)); if (!d) doors.push(d = { ids: [g.door], x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9 }); for (let k = 0; k < g.data.length; k += 14) { d.x0 = Math.min(d.x0, g.data[k]); d.x1 = Math.max(d.x1, g.data[k]); d.y0 = Math.min(d.y0, g.data[k + 1]); d.y1 = Math.max(d.y1, g.data[k + 1]); } }
    doors = doors.filter((d) => d.y0 * d.y1 > 0 || Math.abs(d.y0 + d.y1) > size[1] * s * 0.3).sort((a, b) => (b.x1 - b.x0) - (a.x1 - a.x0)); // une pièce qui traverse la voiture n'est pas une porte
    const whole = []; for (const d of doors) { d.side = d.y0 + d.y1 > 0 ? 1 : -1; const w = whole.find((q) => q.side === d.side && (d.x0 + d.x1) / 2 < q.x1 && (d.x0 + d.x1) / 2 > q.x0); if (w) w.ids.push(...d.ids); else if (d.x1 - d.x0 > size[0] * s * 0.12 && d.x1 - d.x0 < size[0] * s * 0.6) whole.push(d); }
    const images = {}, mean = {};
    for (const [key, t] of used) {
      try { const im = j.images[t.src], v = j.bufferViews[im.bufferView], blob = new Blob([bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength)], { type: im.mimeType }), o = { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }; let b = await createImageBitmap(blob, o); const big = Math.max(b.width, b.height); if (big > 2048) { b.close(); b = await createImageBitmap(blob, { ...o, resizeWidth: Math.max(1, Math.round(b.width * 2048 / big)) || 2048, resizeHeight: Math.max(1, Math.round(b.height * 2048 / big)) || 2048 }); }
        images[key] = { ...t, bmp: b }; if (t.srgb) { const c = new OffscreenCanvas(8, 8).getContext('2d'); c.drawImage(b, 0, 0, 8, 8); const d = c.getImageData(0, 0, 8, 8).data; mean[key] = [0, 1, 2].map((e) => { let q = 0; for (let k = e; k < 256; k += 4) q += (d[k] / 255) ** 2.2; return q / 64; }); }
      } catch (e) { console.error('texture', e); }
    }
    // La peinture : la matière qui en porte le nom, sinon la grande surface unie la plus colorée. Elle donne aussi la couleur de l'aura.
    const shade = (g) => g.color.slice(0, 3).map((v, e) => v * (mean[g.base?.key]?.[e] ?? 1)), sat = (c) => (Math.max(...c) - Math.min(...c)) / (Math.max(...c) + 0.02), solid = out.filter((g) => !g.blend);
    // Sans nom clair : la matière qu'on voit le plus de côté et de dessus, hors roues et vitres
    const seen = () => {
      const B = 96, top = new Map(), hit = (key, d, g) => { const o = top.get(key); if (!o || d > o[0]) top.set(key, [d, g]); }; for (const g of out) { const D = g.data; for (let k = 0; k < g.idx.length; k += 3) { const [a, b, c] = [g.idx[k] * 14, g.idx[k + 1] * 14, g.idx[k + 2] * 14], n = Math.min(12, 1 + Math.ceil(Math.max(Math.hypot(D[a] - D[b], D[a + 1] - D[b + 1], D[a + 2] - D[b + 2]), Math.hypot(D[a] - D[c], D[a + 1] - D[c + 1], D[a + 2] - D[c + 2])) * B / 4.6)); for (let u = 0; u <= n; u++) for (let v = 0; v <= n - u; v++) { const p = u / n, q = v / n, r = 1 - p - q, x = D[a] * r + D[b] * p + D[c] * q, y = D[a + 1] * r + D[b + 1] * p + D[c + 1] * q, z = D[a + 2] * r + D[b + 2] * p + D[c + 2] * q, X = Math.round(x * B / 4.6), Z = Math.round(z * B / 4.6); hit((y > 0 ? 'g' : 'd') + X + ',' + Z, Math.abs(y), g); hit('h' + X + ',' + Math.round(y * B / 4.6), z, g); } } }
      const sum = new Map(); for (const [, g] of top.values()) if (!g.blend && !/rim|wheel|tire|tyre|jante|pneu|glass|interior|seat|chassis_?b/i.test(g.name)) sum.set(g, (sum.get(g) || 0) + 1); return [...sum].sort((a, b) => b[1] * (0.6 + sat(shade(b[0]))) - a[1] * (0.6 + sat(shade(a[0]))))[0]?.[0];
    };
    const paint = solid.filter((g) => /p+a+i+n+t|peinture|carroser|(?:^|[^b])lack|body.?colou?r/i.test(g.name) && !/rim|wheel|cal+iper|interior/i.test(g.name)).sort((a, b) => b.area - a.area)[0] || (tris < 1.2e6 && seen()) || solid.filter((g) => !g.base).sort((a, b) => b.area * (0.15 + sat(shade(b))) - a.area * (0.15 + sat(shade(a))))[0];
    const main = paint || solid.sort((a, b) => b.area * (0.15 + sat(shade(b))) - a.area * (0.15 + sat(shade(a))))[0] || out[0], c = shade(main), top = Math.max(...c, 0.001), tint = sat(c) > 0.25 && top > 0.004 ? '#' + c.map((v) => Math.round(Math.sqrt(v / top) * 240).toString(16).padStart(2, '0')).join('') : '#86a3c4';
    if (paint) for (const g of out) if (g.mat === paint.mat) g.paint = true; const [cL, cW, cH] = size.map((v) => v * s); let found = null, wheels = [], pieces = [], rear = [];
    for (const g of out) { const c = g.color.slice(0, 3).map((v, e) => v * (mean[g.base?.key]?.[e] ?? 1)); g.ref = Math.max(0.012, c[0] * 0.3 + c[1] * 0.6 + c[2] * 0.1); }
    if (tris < 1.2e6 && !any) try { const cache = new Map(out.map((g) => [g, carParts.islands(g)])); if (Math.max(...size) === size[0]) wheels = carParts.wheels(out, cache, cL, cH); for (const g of out) if (!cache.has(g)) cache.set(g, []); if (paint && !whole.length) found = autoDoors(out, paint, cL, cH, cache, wheels);
      // Une seule porte de chaque côté, trop courte pour un coupé : c'est une quatre-portes dont l'arrière est soudé à la caisse
      const span2 = (ids) => { let a = 1e9, b = -1e9; for (const g of out) if (ids.includes(g.door)) for (let k = 0; k < g.data.length; k += 14) { a = Math.min(a, g.data[k]); b = Math.max(b, g.data[k]); } return [a, b]; }, had = found?.length ? found : whole; if (paint && wheels.length && had.length === 2 && had[0].side !== had[1].side) { const fronts = had.map((d) => { const [x0, x1] = span2(d.ids); return { side: d.side, x0, x1 }; }); if (fronts.every((f) => f.x1 - f.x0 < cL * 0.272 && f.x1 > 0)) rear = autoDoors(out, paint, cL, cH, new Map(out.map((g) => [g, g.door != null || g.wheel != null ? [] : carParts.islands(g)])), wheels, fronts); } } catch (e) { console.error('pièces', e); }
    const gates = found?.length ? found : whole.map((d) => ({ ids: d.ids, side: d.side, x: d.x1, y: d.side > 0 ? d.y1 : d.y0 })); gates.push(...rear); if (tris < 1.2e6) carParts.split(out, gates, cL, cW, cH); pieces = carParts.name(out); out.sort((a, b) => a.blend - b.blend);
    return { c: { L: size[0] * s, W: size[1] * s, H: size[2] * s, color: null }, model: true, groups: out, images, tint, paintable: !!paint, doors: gates, wheels, pieces, tris };
  }

  const VS = `#version 300 es
layout(location=0) in vec3 p;layout(location=1) in vec3 n;layout(location=2) in vec4 u;layout(location=3) in vec4 c;uniform mat4 view,proj;uniform vec4 pose,whl,whl2;uniform float drop;out vec3 w,nn,p0;out vec4 uv,vc;void main(){vec3 d=p-vec3(pose.xy,0);w=vec3(pose.xy,0)+vec3(pose.z*d.x+pose.w*d.y,pose.z*d.y-pose.w*d.x,d.z);nn=vec3(pose.z*n.x+pose.w*n.y,pose.z*n.y-pose.w*n.x,n.z);uv=u;vc=c;p0=p;w.z-=drop;
// Roue : taille, écartement (whl2.x, y), carrossage et braquage (z, w), autour de son moyeu
if(whl.w>.5){vec3 e=p-whl.xyz,k=n;e.xz*=whl2.x;float a=whl2.z,C=cos(a),S=sin(a);e.yz=vec2(C*e.y-S*e.z,S*e.y+C*e.z);k.yz=vec2(C*k.y-S*k.z,S*k.y+C*k.z);C=cos(whl2.w);S=sin(whl2.w);e.xy=vec2(C*e.x-S*e.y,S*e.x+C*e.y);k.xy=vec2(C*k.x-S*k.y,S*k.x+C*k.y);w=vec3(whl.x,whl.y+whl2.y,whl.z*whl2.x)+e;nn=k;}
gl_Position=proj*view*vec4(w,1);}`;
  const FS = `#version 300 es
precision highp float;in vec3 w,nn,p0;in vec4 uv,vc;out vec4 o;uniform vec3 glow,eye,shine;uniform vec4 color,dims,mrc,flags;uniform float show,floor_,power,deep,cutoff;uniform sampler2D tBase,tMr,tBump,tLit,tAo;uniform mat3 m0,m1,m2,m3,m4;
uniform vec4 has;uniform float hasAo;uniform float set_[5];
// Atelier : couleur choisie, finition (métal, rugosité, vernis, effet), toit, bandes, phares, néon
uniform vec4 ov,fin,roof,band,lampC,whl;uniform vec3 neon;uniform float ref,rimR,roofZ,veil,flash,ident;
${cars.GLSL}
vec2 at(mat3 m,float k){return (m*vec3(k>.5?uv.zw:uv.xy,1)).xy;}
void main(){
  if(floor_>.5&&w.z<0.)discard;
  vec4 b=color*vc;if(has.x>.5)b*=texture(tBase,at(m0,set_[0]));if(cutoff>0.&&b.a<cutoff)discard;if(ident>-.5){o=vec4(ident/255.,0,0,1);return;}
  float olum=dot(b.rgb,vec3(.3,.6,.1)),mine=whl.w<.5||length(p0.xz-whl.xz)<rimR?1.:0.,dye=ov.a*mine;vec3 pick=ov.rgb;
  if(roof.a>.5){float k=smoothstep(roofZ-.004,roofZ+.004,p0.z);pick=mix(dye>.5?pick:b.rgb,roof.rgb,k);dye=max(dye,k);}
  if(band.a>.5&&nn.z>.12){float k=smoothstep(.125,.12,abs(abs(p0.y)-.2));pick=mix(dye>.5?pick:b.rgb,band.rgb,k);dye=max(dye,k);}
  if(dye>.01)b.rgb=mix(b.rgb,pick*clamp(mix(1.,olum/ref,.8),.15,1.7),dye);
  vec3 n=normalize(nn+vec3(0,0,1e-6)),v=normalize(eye-w);if(dot(n,v)<0.)n=-n;
  if(has.z>.5){vec2 t=at(m2,set_[2]);vec3 q=texture(tBump,t).xyz*2.-1.;q.xy*=deep;vec3 a=dFdx(w),d=dFdy(w);vec2 s=dFdx(t),k=dFdy(t);vec3 A=cross(d,n),B=cross(n,a),X=A*s.x+B*k.x,Y=A*s.y+B*k.y;float m=max(dot(X,X),dot(Y,Y));if(m>0.){float i=inversesqrt(m);n=normalize(X*i*q.x+Y*i*q.y+n*q.z);}}
  float metal=mrc.x,rough=mrc.y;if(has.y>.5){vec3 q=texture(tMr,at(m1,set_[1])).rgb;rough*=q.g;metal*=q.b;}float coat=mrc.z;if(fin.w>-.5&&mine>.5){metal=fin.x;rough=fin.y;coat=fin.z;
    if(fin.w>2.5){if(dye<.01)b.rgb=vec3(.035);vec2 k=(abs(n.z)>.6?p0.xy:abs(n.y)>.6?p0.xz:p0.yz)*110.;float a=step(.5,fract((floor(k.x)+floor(k.y))*.25)),s=a>.5?abs(fract(k.x)-.5):abs(fract(k.y)-.5),far=clamp(max(fwidth(k.x),fwidth(k.y))*.8,0.,1.);b.rgb=mix(b.rgb*.25+vec3(.012),b.rgb*.7+vec3(.05),mix(a*.7+(.5-s)*.5,.45,far));}
    else if(fin.w>1.5){float e=pow(1.-max(0.,dot(n,v)),1.4);b.rgb=mix(b.rgb,b.brg*1.15+vec3(.03),e*.75);}
    else if(fin.w>.5)b.rgb*=.82+.36*noise(p0*330.);}rough=clamp(rough,.03,1.);
  float ao=hasAo>.5?texture(tAo,at(m4,set_[4])).r:1.;
  vec3 amb=env(vec3(n.xy*.5,abs(n.z)*.6+.4))*.55+vec3(.05,.06,.08),r=reflect(-v,n);float nv=max(0.,dot(n,v)),f5=pow(1.-nv,5.);
  vec3 refl=mix(env(r),amb*1.25,smoothstep(.0,.75,rough));
  float key=max(0.,dot(n,normalize(vec3(.35,.55,.75))))+.45*max(0.,dot(n,normalize(vec3(-.6,-.6,.5))));
  vec3 F0=mix(vec3(.045),b.rgb,metal),F=F0+(max(vec3(1.-rough),F0)-F0)*f5;
  vec3 diff=b.rgb*(1.-metal)*(amb+key*.72)*ao,spec=refl*F*1.2*mix(1.,ao,.6);
  if(coat>0.){float k=coat*(.045+.9*f5);spec=spec*(1.-k)+env(r)*k;}
  vec3 em=shine;if(has.w>.5)em*=texture(tLit,at(m3,set_[3])).rgb;if(lampC.a>0.)em+=(p0.x>0.?lampC.rgb*1.5:vec3(1.7,.05,.03))*(smoothstep(.03,.30,olum)*.9+smoothstep(.25,.7,olum))*lampC.a;
  float al=1.;vec3 c;
  if(flags.x>.5){al=clamp(b.a*(1.-.7*mrc.w),.04,1.);if(veil>-.5)al=clamp(veil,.03,1.);c=diff*al+spec;al=clamp(al+max(F.r,max(F.g,F.b)),0.,1.);}else c=diff+spec;
  if(flags.y>.5)c=b.rgb*al;
  c+=em*power+neon*exp(-max(w.z,0.)*4.5)*(.18+.8*max(0.,-n.z));c=mix(c,glow*1.6+vec3(.25),flash);
  float k=(dims.x-w.x)/(2.*dims.x)*.8+noise(w*7.)*.2,cut=show*1.12-.06;if(k>cut)discard;c+=glow*smoothstep(.045,0.,cut-k)*step(show,.995)*1.6;
  if(floor_>.5){float d=.34*exp(-w.z*2.1)*show;c*=d;al*=d;}
  o=vec4(c,al);
}`;
  let prog = null, progGl = null;
  // Envoie le modèle à la carte graphique. Renvoie { draw(set), free() }.
  function upload(gl, model) {
    if (progGl !== gl) { prog = cars.program(gl, VS, FS); progGl = gl; }
    const U = prog.u, texs = {}, an = gl.getExtension('EXT_texture_filter_anisotropic'); gl.activeTexture(gl.TEXTURE6);
    for (const [key, t] of Object.entries(model.images)) {
      const x = texs[key] = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.texImage2D(gl.TEXTURE_2D, 0, t.srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, t.bmp); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, t.wrap.wrapS || gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, t.wrap.wrapT || gl.REPEAT); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    }
    const parts = model.groups.map((g) => { const vao = gl.createVertexArray(), b = [gl.createBuffer(), gl.createBuffer()]; gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, b[0]); gl.bufferData(gl.ARRAY_BUFFER, g.data, gl.STATIC_DRAW); [[3, 0], [3, 12], [4, 24], [4, 40]].forEach(([n, o], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 56, o); }); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b[1]); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, g.idx, gl.STATIC_DRAW); gl.bindVertexArray(null); return { g, vao, b }; });
    const matrix = (t) => { const c = Math.cos(t.rot), s = Math.sin(t.rot); return [c * t.scale[0], -s * t.scale[0], 0, s * t.scale[1], c * t.scale[1], 0, t.off[0], t.off[1], 1]; };
    return {
      begin({ view, proj, eye, floor, show, glow, power }) { gl.useProgram(prog.p); gl.uniformMatrix4fv(U.view, false, view); gl.uniformMatrix4fv(U.proj, false, proj); gl.uniform3fv(U.eye, eye); gl.uniform1f(U.floor_, floor); gl.uniform1f(U.show, show); gl.uniform3fv(U.glow, glow); gl.uniform1f(U.power, power); gl.uniform4f(U.dims, model.c.L / 2, model.c.W / 2, model.c.H, 0); ['tBase', 'tMr', 'tBump', 'tLit', 'tAo'].forEach((n, i) => U[n] && gl.uniform1i(U[n], 6 + i)); },
      // look : les réglages de l'atelier ; open : ouverture de chaque porte ; ident : vrai pour savoir quelle pièce est sous la souris
      draw(paint, open = [], look = {}, { flash = '', glare = 0, ident = false } = {}) {
        const ease = (v) => v * v * (3 - 2 * v) * 1.08, P = look.parts || {}, hex = (h) => (h ? [...cars.rgb(h), 1] : [0, 0, 0, 0]), size = look.wheel || 1; gl.uniform1f(U.roofZ, model.c.H * 0.86); gl.uniform3fv(U.neon, look.neon ? cars.rgb(look.neon) : [0, 0, 0]);
        parts.forEach(({ g, vao }, at) => {
          const s = { ...P[g.cat], ...P[g.id] }; if (s.hide) return; const f = cars.FINISH[s.finish], w = g.wheel != null && model.wheels[g.wheel], glass = g.cat === 'glass', main = g.paint && paint ? [...paint, 1] : g.color;
          const slots = [g.base, g.mr, g.bump, g.lit, g.ao].map((t) => (t && texs[t.key] ? t : null)); slots.forEach((t, i) => { gl.activeTexture(gl.TEXTURE6 + i); gl.bindTexture(gl.TEXTURE_2D, t ? texs[t.key] : null); if (U['m' + i]) gl.uniformMatrix3fv(U['m' + i], false, t ? matrix(t) : [1, 0, 0, 0, 1, 0, 0, 0, 1]); });
          gl.uniform1fv(U['set_[0]'], slots.map((t) => t?.uv || 0)); gl.uniform4fv(U.has, slots.slice(0, 4).map((t) => (t ? 1 : 0))); gl.uniform1f(U.hasAo, slots[4] ? 1 : 0); gl.uniform4fv(U.color, main); gl.uniform4f(U.mrc, g.metal, g.rough, g.coat, g.clear); gl.uniform3fv(U.shine, g.glow); gl.uniform1f(U.deep, g.deep); gl.uniform1f(U.cutoff, g.cut); gl.uniform4f(U.flags, g.blend ? 1 : 0, g.unlit ? 1 : 0, 0, 0);
          gl.uniform4fv(U.ov, s.color ? hex(s.color) : glass && s.tint != null ? [0.004, 0.005, 0.007, 1] : [0, 0, 0, 0]); gl.uniform4fv(U.fin, f || [0, 0, 0, -1]); gl.uniform1f(U.ref, g.paint && paint ? Math.max(0.012, paint[0] * 0.3 + paint[1] * 0.6 + paint[2] * 0.1) : g.ref); gl.uniform4fv(U.roof, g.paint && !P[g.id]?.color ? hex(look.roof) : [0, 0, 0, 0]); gl.uniform4fv(U.band, g.paint && !P[g.id]?.color ? hex(look.band) : [0, 0, 0, 0]);
          gl.uniform1f(U.veil, glass && s.tint != null ? s.tint : -1); gl.uniform4fv(U.lampC, g.cat === 'light' && look.lamps ? [...cars.rgb(look.lampColor || '#eaf2ff'), 1] : [0, 0, 0, 0]); gl.uniform1f(U.flash, flash && (flash === g.id || flash === g.cat) ? glare : 0); gl.uniform1f(U.ident, ident ? at + 1 : -1);
          gl.uniform4f(U.whl, w ? w.x : 0, w ? w.y : 0, w ? w.z : 0, w ? 1 : 0); gl.uniform1f(U.rimR, w && g.cat === 'rim' ? w.rim : 99); if (w) gl.uniform4f(U.whl2, size, (look.track || 0) * w.side, (look.camber || 0) * w.side, w.front ? look.steer || 0 : 0); gl.uniform1f(U.drop, w ? 0 : -(look.height || 0));
          const n = g.door != null ? model.doors.findIndex((q) => q.ids.includes(g.door)) : -1, d = model.doors[n], e = d ? ease(open[n] || 0) : 0; d ? gl.uniform4f(U.pose, d.x, d.y, Math.cos(e), Math.sin(e) * d.side) : gl.uniform4f(U.pose, 0, 0, 1, 0);
          gl.depthMask(!g.blend || ident); gl.bindVertexArray(vao); gl.drawElements(gl.TRIANGLES, g.idx.length, gl.UNSIGNED_INT, 0);
        });
        gl.depthMask(true);
      },
      piece: (n) => parts[n - 1]?.g,
      free() { for (const p of parts) { gl.deleteVertexArray(p.vao); p.b.forEach((b) => gl.deleteBuffer(b)); } Object.values(texs).forEach((t) => gl.deleteTexture(t)); },
    };
  }
  return { parse, upload };
})();
