// Les bâtiments aux couleurs de la vraie vie. Toits : relevés un par un sur les photos aériennes officielles, dans les pays qui les ouvrent à tous.
// Murs : la couleur notée dans OpenStreetMap, sinon les teintes habituelles du pays (une photo prise d'en haut ne montre pas les façades).
globalThis.batiments = (() => {
  const RAD = Math.PI / 180, NEAR = 2300, MOST = 14000;
  const WALL = { creme: ['#e2d6bd', '#d9c9a8', '#e8e0cf', '#cfc0a2', '#dccdb4', '#efe9dc', '#d3c5ad'], brique: ['#9c5a43', '#8c4c39', '#a9694f', '#b98a6c', '#d8cdbb', '#7f4738', '#c9b79c'], sud: ['#e6cfa3', '#e0b98a', '#ecdcc0', '#d9a679', '#f0e6d2', '#d8b48c'], blanc: ['#efece4', '#e6e2d8', '#f3f0ea', '#ddd8cc', '#e9e3d5'], nord: ['#d9b45c', '#a8493a', '#e6dfcd', '#c98d5a', '#8f9a9c', '#efe6cf'], bois: ['#e9e6df', '#cfd3d2', '#b9a88c', '#d8cfbd', '#a6adb0', '#c2664e', '#eae0c8'], sable: ['#dcc39a', '#cfb287', '#e5d3b0', '#c9a878', '#ead9bc'], beton: ['#c9c6bf', '#b8b4ac', '#d6d3cb', '#a9a7a1', '#dedbd3'] };
  const TALL = ['#8fa3b0', '#a9b4ba', '#c3c4c0', '#7b8f9e', '#b7aea0', '#d2d0c9', '#93a0a6'];
  const ROOF = { tuile: ['#a85a42', '#9a5240', '#b46a4e', '#8c4a3a', '#ad6f55'], ardoise: ['#4f555c', '#5d6168', '#474c54', '#6a6a6c', '#7c4b3e'], melange: ['#a1604a', '#8a5344', '#6f6660', '#5a5d62', '#ab7259'], plat: ['#9d9a93', '#8b8983', '#b3b0a8', '#77766f', '#a8a39a'], bardeau: ['#6c655c', '#59554f', '#7d7468', '#4d4c4a', '#8a7f70'], sable: ['#c6ae86', '#b59c74', '#d2bd98', '#a99069'] };
  const LAND = { FR: ['creme', 'melange'], BE: ['brique', 'melange'], NL: ['brique', 'melange'], GB: ['brique', 'ardoise'], IE: ['blanc', 'ardoise'], DE: ['creme', 'tuile'], AT: ['creme', 'tuile'], CH: ['creme', 'melange'], LU: ['creme', 'ardoise'], CZ: ['creme', 'tuile'], PL: ['creme', 'tuile'], ES: ['sud', 'tuile'], IT: ['sud', 'tuile'], PT: ['blanc', 'tuile'], GR: ['blanc', 'plat'], HR: ['blanc', 'tuile'], MC: ['sud', 'tuile'], DK: ['brique', 'tuile'], SE: ['nord', 'melange'], NO: ['nord', 'ardoise'], FI: ['nord', 'ardoise'], IS: ['nord', 'melange'], US: ['bois', 'bardeau'], CA: ['bois', 'bardeau'], AU: ['bois', 'melange'], NZ: ['bois', 'ardoise'], JP: ['beton', 'ardoise'], KR: ['beton', 'plat'], CN: ['beton', 'plat'], MA: ['sable', 'sable'], DZ: ['sable', 'sable'], TN: ['blanc', 'plat'], EG: ['sable', 'sable'], SA: ['sable', 'sable'], AE: ['sable', 'plat'], TR: ['sud', 'tuile'], BR: ['sud', 'tuile'], MX: ['sud', 'plat'] };
  const PHOTO = { FR: ['© IGN', 17], CH: ['© swisstopo', 17], AT: ['© basemap.at', 17], NL: ['© PDOK, CC BY 4.0', 17], ES: ['PNOA © IGN España, CC BY 4.0', 17], US: ['USGS', 16], JP: ['© GSI Japan', 17] };
  const homes = new Map(), tiles = new Map(), busy = new Set(); let map = null, land = '', credit = () => {}, shown = '', wait = 0, run = 0;
  const pen = typeof document !== 'undefined' && document.createElement('canvas').getContext('2d'), named = new Map();
  const css = (c) => { if (!c) return ''; if (named.has(c)) return named.get(c); let v = ''; if (pen && typeof c === 'string' && c.length < 30 && CSS.supports('color', c)) { pen.fillStyle = '#000'; pen.fillStyle = c; v = /^#[0-9a-f]{6}$/i.test(pen.fillStyle) ? pen.fillStyle : ''; } named.set(c, v); return v; };
  const hash = (x, y) => { let h = (Math.round(x * 1e5) * 73856093) ^ (Math.round(y * 1e5) * 19349663); h = Math.imul(h ^ (h >>> 13), 1274126177); return (h ^ (h >>> 16)) >>> 0; }, of = (l, h) => l[h % l.length];
  const inside = (x, y, r) => { let on = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) on = !on; return on; };
  const hex = (v) => '#' + v.map((k) => Math.max(0, Math.min(255, Math.round(k))).toString(16).padStart(2, '0')).join('');

  // Un bâtiment, avec des couleurs plausibles en attendant la photo
  function home(poly, p) {
    const r = poly[0]; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of r) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const x = (x0 + x1) / 2, y = (y0 + y1) / 2, h = p.render_height ?? 6, q = hash(x, y), [w, t] = LAND[land] || ['beton', 'melange'], size = (x1 - x0) * 111320 * Math.cos(y * RAD) * (y1 - y0) * 111320, flat = h > 22 || size > 2500;
    return { poly, x, y, box: [x0, y0, x1, y1], h, b: p.render_min_height || 0, wall: css(p.colour) || of(h > 38 ? TALL : WALL[w], q), roof: of(flat ? ROOF.plat : ROOF[t], q >>> 4), real: false };
  }
  function gather(c) { // ce que les tuiles contiennent autour du point regardé
    const kx = 111320 * Math.cos(c.lat * RAD), marks = monuments.near(c.lng, c.lat, 6).map((m) => monuments.ground(m)[0]); let fresh = 0;
    for (const f of map.querySourceFeatures('v', { sourceLayer: 'building' })) {
      const p = f.properties; if (p.hide_3d === true) continue; const list = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : [];
      for (const poly of list) { const a = poly[0]?.[0]; if (!a || Math.hypot((a[0] - c.lng) * kx, (a[1] - c.lat) * 111320) > NEAR) continue; const id = `${a[0].toFixed(6)},${a[1].toFixed(6)},${poly[0].length},${p.render_height || 0},${p.render_min_height || 0}`; if (homes.has(id)) continue; const o = home(poly, p); o.gone = marks.some((g) => inside(o.x, o.y, g) || poly[0].some(([x, y]) => inside(x, y, g))); homes.set(id, o); fresh++; }
    }
    if (homes.size > MOST) for (const [id] of [...homes].map(([id, o]) => [id, Math.hypot((o.x - c.lng) * kx, (o.y - c.lat) * 111320)]).sort((a, b) => b[1] - a[1]).slice(0, homes.size - MOST)) homes.delete(id);
    return fresh;
  }
  // ---------- la photo ----------
  const at = (lon, lat, z) => { const n = 2 ** z * 256, s = Math.sin(lat * RAD); return [(lon + 180) / 360 * n, (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n]; };
  async function tile(z, x, y, key) {
    busy.add(key); try { const b = await api.photo(land, z, x, y); if (!b) throw new Error('vide'); const im = await createImageBitmap(new Blob([b])), g = new OffscreenCanvas(256, 256).getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, 256, 256); im.close(); tiles.set(key, g.getImageData(0, 0, 256, 256).data); } catch { tiles.set(key, null); } finally { busy.delete(key); }
    while (tiles.size > 260) tiles.delete(tiles.keys().next().value);
  }
  function look(o, z) { // la couleur du toit, sans l'ombre ni les arbres qui le recouvrent. null : photo pas encore là
    const [ax, ay] = at(o.box[0], o.box[3], z), [bx, by] = at(o.box[2], o.box[1], z), n = Math.max(3, Math.min(9, Math.ceil(Math.max(bx - ax, by - ay)))), got = []; let need = 0, miss = 0;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const u = (i + 0.5) / n, v = (j + 0.5) / n, lon = o.box[0] + (o.box[2] - o.box[0]) * u, lat = o.box[3] + (o.box[1] - o.box[3]) * v; if (!inside(lon, lat, o.poly[0])) continue; need++; const X = Math.floor(ax + (bx - ax) * u), Y = Math.floor(ay + (by - ay) * v), key = `${land}/${z}/${X >> 8}/${Y >> 8}`; if (!tiles.has(key)) { miss++; continue; } const d = tiles.get(key); if (!d) continue; const k = ((Y & 255) * 256 + (X & 255)) * 4; got.push([d[k], d[k + 1], d[k + 2]]); }
    if (miss > need * 0.3) return null; if (!got.length) return ''; if (got.every((c) => c[0] > 250 && c[1] > 250 && c[2] > 250) || got.every((c) => c[0] + c[1] + c[2] < 9)) return ''; // hors de la zone photographiée
    const bare = got.filter(([r, g, b]) => !(g > r * 1.06 && g > b * 1.08)); let l = (bare.length > got.length * 0.3 ? bare : got).sort((a, b) => a[0] + a[1] + a[2] - b[0] - b[1] - b[2]); l = l.slice(Math.floor(l.length * 0.35), Math.max(Math.floor(l.length * 0.35) + 1, Math.ceil(l.length * 0.92)));
    const m = [0, 1, 2].map((e) => l.reduce((t, c) => t + c[e], 0) / l.length), g = (m[0] + m[1] + m[2]) / 3; return hex(m.map((v) => (g + (v - g) * 1.1) * 1.06));
  }
  async function colour(c) {
    const src = PHOTO[land], mine = ++run; if (!src || !api.photo) return; const kx = Math.cos(c.lat * RAD), close = map.getZoom() > 15, fine = (o) => Math.min(src[1], close && Math.hypot((o.x - c.lng) * kx, o.y - c.lat) < 0.008 ? 17 : 16), want = new Map();
    for (const o of homes.values()) { const z = fine(o); if (!o.real || o.real < z) for (const [lon, lat] of [[o.box[0], o.box[1]], [o.box[2], o.box[3]], [o.box[0], o.box[3]], [o.box[2], o.box[1]]]) { const [X, Y] = at(lon, lat, z), x = X >> 8, y = Y >> 8, key = `${land}/${z}/${x}/${y}`; if (!tiles.has(key) && !busy.has(key) && !want.has(key)) want.set(key, [x, y, Math.hypot((lon - c.lng) * kx, lat - c.lat), z]); } }
    const line = [...want].sort((a, b) => a[1][2] - b[1][2]).slice(0, 220); let last = performance.now();
    const apply = () => { let n = 0; for (const o of homes.values()) { const z = fine(o); if (o.real && o.real >= z) continue; const v = look(o, z); if (v == null) continue; o.real = z; if (v) { o.roof = v; n++; } } if (n) { credit(src[0]); draw(); } }; apply();
    await Promise.all(Array.from({ length: 6 }, async () => { while (line.length && mine === run && map) { const [key, [x, y, , z]] = line.shift(); await tile(z, x, y, key); if (performance.now() - last > 700) { last = performance.now(); apply(); } } })); if (mine === run && map) apply();
  }
  function draw() {
    const s = map?.getSource('bati'); if (!s) return; const features = []; for (const o of homes.values()) if (!o.gone) features.push({ type: 'Feature', properties: { h: o.h, b: o.b, m: o.wall, t: o.roof }, geometry: { type: 'Polygon', coordinates: o.poly } }); s.setData({ type: 'FeatureCollection', features });
  }
  // Appelé dès que des tuiles arrivent ou que la caméra s'arrête
  function update(m, k, say, again) {
    if (m !== map || k !== land) { homes.clear(); tiles.clear(); run++; map = m; land = k; } credit = (t) => { if (t !== shown) { shown = t; say(t); } }; if (!PHOTO[land]) credit(''); if (m.getZoom() < 13.6) return; clearTimeout(wait);
    if (again) homes.clear(); wait = setTimeout(() => { if (m !== map || !m.getSource('bati')) return; const c = m.getCenter(); if (gather(c)) draw(); colour(c); }, 60);
  }
  const forget = () => { run++; clearTimeout(wait); homes.clear(); tiles.clear(); map = null; shown = ''; };
  // Les murs montent du sol pendant la descente, et le toit est posé dessus
  const rise = (v) => ['interpolate', ['linear'], ['zoom'], 13.6, 0, 15.2, v];
  const layers = [
    { id: 'murs', source: 'bati', type: 'fill-extrusion', minzoom: 14, paint: { 'fill-extrusion-color': ['to-color', ['get', 'm'], '#d9c9a8'], 'fill-extrusion-height': rise(['get', 'h']), 'fill-extrusion-base': rise(['get', 'b']), 'fill-extrusion-vertical-gradient': true } },
    { id: 'toits', source: 'bati', type: 'fill-extrusion', minzoom: 14, paint: { 'fill-extrusion-color': ['to-color', ['get', 't'], '#8a5344'], 'fill-extrusion-height': rise(['+', ['get', 'h'], 0.5]), 'fill-extrusion-base': rise(['get', 'h']), 'fill-extrusion-vertical-gradient': false } },
  ];
  return { update, forget, layers, source: { type: 'geojson', data: { type: 'FeatureCollection', features: [] }, maxzoom: 15, tolerance: 0.15, buffer: 64 }, get count() { return { tous: homes.size, photo: [...homes.values()].filter((o) => o.real).length }; }, get sample() { return [...homes.values()].slice(0, 5).map((o) => o.roof); } };
})();
