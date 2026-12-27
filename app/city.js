// Du globe jusqu'aux rues, sans coupure : vraies villes et villages d'OpenStreetMap, servis gratuitement par OpenFreeMap, dessinés par MapLibre. Demande Internet.
// Quand on s'approche de la Terre, la carte se prépare derrière, exactement au même endroit et à la même taille. Elle remplace le globe au fil du zoom.
const city = (() => {
  const HOST = 'https://tiles.openfreemap.org', box = document.getElementById('city');
  let lib = null, base = null, map = null, now = null, turn = false, ticket = 0, last = 0, fitting = null, ready = false, making = null, failed = -1e9, op = 0, hand = false, flying = false;
  const FROM = 7, TAKE = 12.2; // taille du globe où la carte commence à apparaître, puis prend le relais
  const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, RAD = Math.PI / 180;

  const script = (src) => new Promise((ok, ko) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => ko(new Error('moteur de carte introuvable')); document.head.append(s); });
  async function prepare() {
    lib ||= (async () => {
      const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'vendor/maplibre-gl.css'; document.head.append(css);
      await script('vendor/maplibre-gl-csp.js'); maplibregl.setWorkerUrl(new URL('vendor/maplibre-gl-csp-worker.js', location.href).href);
    })();
    base ||= fetch(HOST + '/styles/liberty', { signal: AbortSignal.timeout(9000) }).then((r) => { if (!r.ok) throw new Error('carte refusée ' + r.status); return r.json(); });
    base.catch(() => {});
    try { await lib; return await base; } catch (e) { base = null; throw e; }
  }
  // Carte sombre, bâtiments aux couleurs réelles (batiments.js).
  const solid = () => ['!=', ['get', 'hide_3d'], true];
  // Point de vue : de haut sur une ville, face au monument sinon
  const shot = (p) => { const m = p.mon; if (!m) return { center: [p.x, p.y], zoom: 15.3, pitch: 62, bearing: -18, padding: { top: 0, bottom: 0, left: 0, right: 0 } }; const f = m.fit || m, size = Math.max(m.h, m.w * 0.9, m.d > 500 ? 560 : m.d * 0.75, 28); return { center: [f.x, f.y], zoom: Math.max(14.3, Math.min(18.5, 18.15 - Math.log2(size / 62))), pitch: 66, bearing: f.face + 180 + 28, padding: { top: Math.min(300, innerHeight * 0.32), bottom: 0, left: 0, right: 0 } }; }; // la marge place le monument sous le centre, et la caméra tourne autour de lui
  let credit = null; const sign = (m, photo) => { if (credit) try { m.removeControl(credit); } catch { /* carte remplacée */ } credit = new maplibregl.AttributionControl({ compact: false, customAttribution: `OpenFreeMap © OpenMapTiles, données © OpenStreetMap, lieux © GeoNames${photo ? `, photos ${photo}` : ''}` }); m.addControl(credit, 'bottom-right'); };
  const paint = (m, again) => { if (m !== map || !ready) return; const c = m.getCenter(); batiments.update(m, scene.landAt(c.lng, c.lat), (t) => sign(m, t), again); };
  function settle(m) { // une fois sur place : caler les monuments sur les vrais contours
    if (m !== map || !now || m.getZoom() < 13.5) return; const c = m.getCenter(), list = monuments.near(c.lng, c.lat, 6).filter((k) => !k.fit && !k.loose); if (!list.length) return;
    const rings = m.querySourceFeatures('v', { sourceLayer: 'building' }).flatMap((f) => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates[0]] : f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates.map((q) => q[0]) : [])); let moved = false; for (const k of list) if (monuments.align(k, rings)) moved = true;
    if (moved) { paint(m, true); m.triggerRepaint(); }
  }
  function style(from) {
    const id = Object.keys(from.sources).find((k) => from.sources[k].type === 'vector'), S = { source: 'v' };
    const font = from.layers?.map((l) => l.layout?.['text-font']?.[0]).filter((f) => typeof f === 'string').sort((a, b) => /bold/i.test(b) - /bold/i.test(a))[0] || 'Noto Sans Bold';
    const name = ['coalesce', ['get', 'name:fr'], ['get', 'name:latin'], ['get', 'name']], road = (id, classes, color, sizes, min, more) => ({ id, ...S, type: 'line', 'source-layer': 'transportation', minzoom: min, filter: ['in', ['get', 'class'], ['literal', classes]], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': color, 'line-width': ['interpolate', ['exponential', 1.6], ['zoom'], ...sizes], ...more } });
    const text = (id, layer, min, filter, size, color, more) => ({ id, ...S, type: 'symbol', 'source-layer': layer, minzoom: min, filter, layout: { 'text-field': name, 'text-font': [font], 'text-size': size, 'text-max-width': 8, ...more }, paint: { 'text-color': color, 'text-halo-color': '#02060c', 'text-halo-width': 1.4 } });
    const tall = ['coalesce', ['get', 'render_height'], 6], foot = ['coalesce', ['get', 'render_min_height'], 0];
    return {
      version: 8, projection: { type: 'globe' }, glyphs: from.glyphs || HOST + '/fonts/{fontstack}/{range}.pbf', sources: { v: from.sources[id], terre: { type: 'raster', tiles: ['terre://{z}/{x}/{y}'], tileSize: 256, maxzoom: 5 }, bati: batiments.source },
      sky: { 'sky-color': '#04070d', 'horizon-color': '#123a5e', 'fog-color': '#07101c', 'fog-ground-blend': 0.55, 'horizon-fog-blend': 0.7, 'sky-horizon-blend': 0.6, 'atmosphere-blend': 0 },
      light: { anchor: 'map', position: [1.3, 215, 35], color: '#fffaf0', intensity: 0.4 },
      layers: [
        { id: 'sol', type: 'background', paint: { 'background-color': '#070d16' } },
        { id: 'vert', ...S, type: 'fill', 'source-layer': 'landcover', filter: ['in', ['get', 'class'], ['literal', ['wood', 'grass']]], paint: { 'fill-color': '#0c2620', 'fill-opacity': 0.75 } },
        { id: 'parc', ...S, type: 'fill', 'source-layer': 'park', paint: { 'fill-color': '#0d2b22', 'fill-opacity': 0.6 } },
        { id: 'habite', ...S, type: 'fill', 'source-layer': 'landuse', filter: ['in', ['get', 'class'], ['literal', ['residential', 'suburb', 'quarter', 'neighbourhood', 'commercial', 'industrial', 'retail']]], paint: { 'fill-color': '#1d4262', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 6, 0.85, 13, 0.55, 15.5, 0.15] } }, // les villes et villages, vus de loin
        { id: 'eau', ...S, type: 'fill', 'source-layer': 'water', paint: { 'fill-color': '#0b3154' } },
        { id: 'riviere', ...S, type: 'line', 'source-layer': 'waterway', paint: { 'line-color': '#0b3154', 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 0.6, 16, 5] } },
        { id: 'globe', source: 'terre', type: 'raster', maxzoom: 9.5, paint: { 'raster-fade-duration': 0, 'raster-opacity': ['interpolate', ['linear'], ['zoom'], 5.2, 1, 9, 0], 'raster-contrast': 0.08, 'raster-saturation': 0.05 } },
        { id: 'regions', ...S, type: 'line', 'source-layer': 'boundary', minzoom: 5.5, filter: ['all', ['==', ['get', 'admin_level'], 4], ['!=', ['get', 'maritime'], 1]], paint: { 'line-color': '#7fb4dc', 'line-width': 0.7, 'line-dasharray': [3, 2], 'line-opacity': ['interpolate', ['linear'], ['zoom'], 5.5, 0, 7, 0.4, 13, 0.15] } },
        { id: 'frontieres', ...S, type: 'line', 'source-layer': 'boundary', filter: ['all', ['==', ['get', 'admin_level'], 2], ['!=', ['get', 'maritime'], 1]], paint: { 'line-color': '#cfe9fb', 'line-width': ['interpolate', ['linear'], ['zoom'], 3, 0.8, 9, 1.8], 'line-opacity': 0.65 } },
        road('rail', ['rail', 'transit'], '#2c4a63', [11, 0.4, 17, 2], 11, { 'line-dasharray': [3, 2] }),
        road('rue', ['minor', 'service', 'track', 'path', 'pedestrian'], '#1c3a55', [12, 0.3, 16, 3, 19, 14], 12),
        road('avenue', ['secondary', 'tertiary'], '#2b638f', [10, 0.4, 16, 5.5, 19, 22], 10),
        road('halo', ['motorway', 'trunk', 'primary'], '#ff9d3a', [8, 2, 16, 20, 19, 60], 8, { 'line-blur': ['interpolate', ['linear'], ['zoom'], 8, 2, 16, 14], 'line-opacity': 0.22 }),
        road('axe', ['motorway', 'trunk', 'primary'], '#ffc27a', [5, 0.35, 8, 0.8, 16, 5, 19, 22], 5, { 'line-opacity': 0.85 }),
        // De loin, des blocs d'une teinte neutre ; de près, chaque bâtiment a ses couleurs
        { id: 'immeubles', ...S, type: 'fill-extrusion', 'source-layer': 'building', minzoom: 13, maxzoom: 14, filter: solid(), paint: { 'fill-extrusion-color': '#a88f7c', 'fill-extrusion-opacity': 1, 'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 13.6, 0, 15.2, tall], 'fill-extrusion-base': ['interpolate', ['linear'], ['zoom'], 13.6, 0, 15.2, foot] } },
        ...batiments.layers,
        text('rues', 'transportation_name', 15.5, ['in', ['get', 'class'], ['literal', ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'minor']]], 11, '#9fc6e2', { 'symbol-placement': 'line' }),
        text('lieux', 'poi', 14.5, ['in', ['get', 'class'], ['literal', ['attraction', 'museum', 'castle', 'stadium', 'monument', 'place_of_worship', 'railway', 'town_hall']]], 12, '#ffd99a', { 'symbol-sort-key': ['coalesce', ['get', 'rank'], 99] }),
        text('quartiers', 'place', 12.5, ['in', ['get', 'class'], ['literal', ['suburb', 'quarter', 'neighbourhood', 'hamlet', 'isolated_dwelling']]], 12.5, '#bcd9ee', { 'text-letter-spacing': 0.06 }),
        text('villages', 'place', 9, ['==', ['get', 'class'], 'village'], ['interpolate', ['linear'], ['zoom'], 9, 11, 14, 16], '#dcefff', { 'symbol-sort-key': ['coalesce', ['get', 'rank'], 99] }),
        text('bourgs', 'place', 6.5, ['==', ['get', 'class'], 'town'], ['interpolate', ['linear'], ['zoom'], 7, 11.5, 13, 18], '#eef8ff', { 'symbol-sort-key': ['coalesce', ['get', 'rank'], 99] }),
        { ...text('villes', 'place', 3.5, ['==', ['get', 'class'], 'city'], ['interpolate', ['linear'], ['zoom'], 4, 12.5, 13, 22], '#ffffff', { 'symbol-sort-key': ['coalesce', ['get', 'rank'], 99] }), maxzoom: 14.2 },
        { ...text('pays', 'place', 2, ['==', ['get', 'class'], 'country'], 14, '#cfe9fb', { 'text-letter-spacing': 0.12, 'text-transform': 'uppercase' }), maxzoom: 5.6 },
      ],
    };
  }

  function orbit(t) { // la caméra tourne doucement autour, jusqu'à ce qu'on prenne la main
    if (!turn || !map) return; requestAnimationFrame(orbit);
    const dt = Math.min(100, t - last); if (dt < (document.hasFocus() ? 15 : 60)) return; last = t;
    if (!document.hidden && !map.isEasing()) map.setBearing(map.getBearing() + dt * 0.0028);
  }
  const calm = () => { turn = false; };

  // ---------- le fond : la même image de la Terre que le globe, découpée en tuiles ----------
  let earth = null; const picture = () => (earth ||= api.texture('terre').then((b) => createImageBitmap(new Blob([b], { type: 'image/jpeg' }))));
  function protocol() {
    maplibregl.addProtocol('terre', async ({ url }) => {
      const [z, x, y] = url.slice(8).split('/').map(Number), im = await picture(), c = new OffscreenCanvas(256, 256), g = c.getContext('2d'), n = 2 ** z, lat = (v) => Math.atan(Math.sinh(Math.PI * (1 - 2 * v / n))) / RAD, sx = x / n * im.width, sw = im.width / n; g.imageSmoothingQuality = 'high';
      for (let r = 0; r < 256; r += 2) { const a = (90 - lat(y + r / 256)) / 180 * im.height, b = (90 - lat(y + (r + 2) / 256)) / 180 * im.height; g.drawImage(im, sx, a, sw, Math.max(0.5, b - a), 0, r, 256, 2); } // la planète est rangée autrement dans l'image du globe
      return { data: await (await c.convertToBlob({ type: 'image/png' })).arrayBuffer() };
    });
  }
  // ---------- la carte, toujours prête derrière le globe ----------
  function build(p) { // renvoie vrai quand elle est prête à se montrer
    if (ready && map) return Promise.resolve(true); if (making) return making; if (performance.now() - failed < 8000 && !p) return Promise.resolve(false);
    return making = (async () => {
      let from; try { from = await prepare(); await picture(); } catch (e) { console.error('ville 3D :', e.message); failed = performance.now(); return false; }
      if (!maplibregl.terre) { maplibregl.terre = true; protocol(); }
      batiments.forget(); credit = null; map?.remove(); box.replaceChildren(); const v = orb.view, at = v || { lon: p?.x || 0, lat: p?.y || 0 };
      const m = map = new maplibregl.Map({ container: box, style: style(from), center: [at.lon, at.lat], zoom: 3.6, pitch: 0, maxPitch: 78, minZoom: 1.5, maxZoom: 19, attributionControl: false, fadeDuration: 200, canvasContextAttributes: { antialias: true },
        // La caméra s'incline toute seule en arrivant au-dessus des toits, et se redresse en repartant
        transformCameraUpdate: ({ zoom, pitch, bearing }) => { if (flying || !now) return {}; const o = {}; if (!hand) o.pitch = 62 * smooth(12.2, 15.6, zoom); else if (zoom < 11.5) { hand = false; o.pitch = 0; } if (zoom < 9 && Math.abs(bearing) > 0.01) o.bearing = bearing * smooth(5, 9, zoom); return o; } });
      sign(m, '');
      m.on('error', (e) => {
        const why = `${e.error?.message} ${e.error?.url || ''}`; console.warn('carte :', why);
        if (/font|glyph/i.test(why)) for (const l of m.getStyle()?.layers || []) if (l.type === 'symbol') m.removeLayer(l.id); // sans les polices, on garde au moins les immeubles
      });
      const good = await new Promise((ok) => { m.once('load', () => ok(true)); setTimeout(() => ok(!!m.isStyleLoaded()), 12000); });
      if (m !== map) return false; if (!good) { failed = performance.now(); close(true); return false; }
      m.addLayer(monuments.layer(), 'rues'); m.scrollZoom.setWheelZoomRate(1 / 300);
      m.on('sourcedata', (e) => { if (e.isSourceLoaded) { clearTimeout(fitting); fitting = setTimeout(() => { settle(m); paint(m); }, 250); } });
      for (const t of ['mousedown', 'wheel', 'touchstart']) box.addEventListener(t, () => { calm(); if (now) flying = false; }, { passive: true });
      m.on('pitchstart', (e) => { if (e.originalEvent?.type?.startsWith('mouse')) hand = true; });
      m.on('zoom', () => { if (now && !flying && m.getZoom() < limit()) give(); }); // assez reculé : le globe reprend, au même endroit
      m.on('moveend', () => { if (!now || m.getZoom() < 11) return; const c = m.getCenter(); if (!flying && Math.hypot((c.lng - now.x) * Math.cos(c.lat * RAD), c.lat - now.y) > 0.03) now = { n: 'cet endroit', x: c.lng, y: c.lat }; paint(m); });
      m.on('click', () => { if (talk.speaking) $('stage').click(); });
      return ready = true;
    })().finally(() => { making = null; });
  }
  // Même endroit, même taille : ce que montre le globe, traduit pour la carte, et l'inverse
  const zoomOf = (r, lat) => Math.log2(2 * Math.PI * r * Math.cos(lat * RAD) / 512), limit = () => { const g = orb.at?.('terre'), v = orb.view; return g && v ? zoomOf(g.r / v.size * (TAKE - 0.5), map.getCenter().lat) : 4; };
  function sync(v = orb.view, g = orb.at?.('terre')) {
    if (!v || !g || !map) return false; const x = 2 * g.x - innerWidth, y = 2 * g.y - innerHeight;
    map.jumpTo({ center: [v.lon, v.lat], zoom: zoomOf(g.r, v.lat), pitch: 0, bearing: 0, padding: { left: Math.max(0, x), right: Math.max(0, -x), top: Math.max(0, y), bottom: Math.max(0, -y) } }); return true;
  }
  const show = (v) => { op = v; box.style.transition = 'none'; box.style.opacity = v; box.style.visibility = v > 0.001 ? 'visible' : 'hidden'; const names = document.getElementById('map'); names.style.filter = v > 0.001 ? `opacity(${1 - v})` : ''; };
  function take(p) { const c = map.getCenter(); now = p || { n: 'cet endroit', x: c.lng, y: c.lat }; hand = false; show(1); document.body.classList.add('city'); orb.pause(true); }
  function give() { // la carte rend la main au globe
    if (!now) return; const g = orb.at?.('terre'), v = orb.view, m = map; calm(); m.stop(); now = null; flying = false; ticket++;
    if (g && v) { const c = m.unproject([g.x, g.y]), z = m.getZoom(), size = 2 ** z * 512 / (2 * Math.PI * Math.cos(c.lat * RAD)) / (g.r / v.size); orb.aim(c.lat, c.lng, Math.max(1.2, Math.min(TAKE - 0.4, size))); }
    orb.pause(false); document.body.classList.remove('city');
  }
  let tick = 0; function follow(t) { // pendant qu'on s'approche : la carte suit le globe et apparaît avec le zoom
    requestAnimationFrame(follow); const dt = Math.min(100, t - tick) / 1000; tick = t; if (now || document.hidden) return; const v = orb.view;
    if (!v || v.size < 4.5 || document.body.classList.contains('coder') || document.body.classList.contains('painter')) { if (op) show(Math.max(0, op - dt * 3)); return; }
    if (!ready) { build(); return; } const want = smooth(FROM, TAKE, v.size); if (want <= 0 && op <= 0) { if (v.size > 6) sync(); return; }
    sync(); show(op + Math.max(-dt * 4, Math.min(dt * 2.5, want - op))); if (v.size >= TAKE && op > 0.995 && !v.busy && !diving) take();
  }
  requestAnimationFrame(follow);

  // p = { n, x: longitude, y: latitude }. Renvoie faux sans Internet.
  let diving = false;
  async function enter(p) {
    const mine = ++ticket; diving = true; try { if (!(await build(p))) return false; } finally { diving = false; }
    if (mine !== ticket) return true; const far = now ? Math.hypot(p.x - map.getCenter().lng, p.y - map.getCenter().lat) : 0;
    if (!now) { sync(); const t0 = performance.now(); await new Promise((ok) => { const step = () => { if (mine !== ticket) return ok(); const k = Math.min(1, (performance.now() - t0) / 450); sync(); show(Math.max(op, k)); if (k < 1) requestAnimationFrame(step); else ok(); }; step(); }); if (mine !== ticket) return true; take(p); }
    now = p; calm(); hand = false; flying = true; const m = map;
    m.flyTo({ ...shot(p), duration: far > 5 ? 8000 : 6500, curve: 1.15, essential: true });
    m.once('moveend', () => { if (mine !== ticket) return; if (flying) { flying = false; hand = true; spin(); } m.once('idle', () => settle(m)); }); return true;
  }
  function spin() { if (matchMedia('(prefers-reduced-motion: reduce)').matches) return; turn = true; last = performance.now(); requestAnimationFrame(orbit); }
  function close(at) { calm(); batiments.forget(); credit = null; map?.remove(); map = null; now = null; ready = false; box.replaceChildren(); show(0); if (at) { document.body.classList.remove('city'); orb.pause(false); } }
  function leave() { // on affiche tout de suite autre chose
    if (!now) return; ticket++; calm(); map.stop(); flying = false; now = null; orb.pause(false); document.body.classList.remove('city'); box.style.transition = '';
  }
  function rise() { // on remonte jusqu'au globe, d'un seul mouvement
    if (!now) return; calm(); hand = false; flying = true; const m = map, mine = ++ticket, c = m.getCenter(); m.flyTo({ center: c, zoom: limit() - 0.05, pitch: 0, bearing: 0, duration: 3200, curve: 1.1, essential: true });
    m.once('moveend', () => { if (mine !== ticket) return; flying = false; give(); orb.glide(5); });
  }
  function move(what) {
    if (!map || !now) return; calm(); flying = false; const go = { duration: 1300, essential: true }, z = map.getZoom(), far = z < 12 ? 2.4 : 1;
    if (what === 'in') map.easeTo({ zoom: z + far, ...go }); else if (what === 'out') map.easeTo({ zoom: Math.max(limit() - 0.1, z - far * 1.2), ...go });
    else if (what[0]) { hand = true; map.easeTo({ bearing: map.getBearing() - what[0] * 50, ...go }); } else map.panBy([0, -what[1] * innerHeight * 0.45], go);
  }
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && now && !document.querySelector('dialog[open]') && !document.body.classList.contains('drawer')) rise(); });
  return { enter, leave, rise, move, get at() { return now; }, get ready() { return ready; }, get zoom() { return map?.getZoom(); }, get opacity() { return op; }, warm: () => prepare().catch(() => {}) };
})();
