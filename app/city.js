// Villes en 3D : vrais immeubles d'OpenStreetMap, servis gratuitement par OpenFreeMap, dessinés par MapLibre. Demande Internet.
const city = (() => {
  const HOST = 'https://tiles.openfreemap.org', box = document.getElementById('city');
  let lib = null, base = null, map = null, now = null, turn = false, shut = null, ticket = 0, last = 0, left = -1e9, fitting = null;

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
  // Style sombre, aux couleurs de l'appli : immeubles lumineux, d'autant plus clairs qu'ils sont hauts.
  const solid = (p) => { // immeubles, sauf ceux que remplace un monument modélisé
    const all = monuments.near(p.x, p.y).map((m) => monuments.ground(m)); const keep = ['!=', ['get', 'hide_3d'], true];
    return all.length ? ['all', keep, ['>', ['distance', { type: 'MultiPolygon', coordinates: all }], 0.5]] : keep;
  };
  // Point de vue : de haut sur une ville, face au monument sinon
  const shot = (p) => { const m = p.mon; if (!m) return { center: [p.x, p.y], zoom: 15.3, pitch: 62, bearing: -18, padding: { top: 0, bottom: 0, left: 0, right: 0 } }; const f = m.fit || m, size = Math.max(m.h, m.w * 0.9, m.d > 500 ? 560 : m.d * 0.75, 28); return { center: [f.x, f.y], zoom: Math.max(14.3, Math.min(18.5, 18.15 - Math.log2(size / 62))), pitch: 66, bearing: f.face + 180 + 28, padding: { top: Math.min(300, innerHeight * 0.32), bottom: 0, left: 0, right: 0 } }; }; // la marge place le monument sous le centre, et la caméra tourne autour de lui
  function settle(m) { // une fois sur place : caler les monuments sur les vrais contours
    if (m !== map || m.getZoom() < 13.5) return; const c = m.getCenter(), list = monuments.near(c.lng, c.lat, 6).filter((k) => !k.fit && !k.loose); if (!list.length) return;
    const rings = m.querySourceFeatures('v', { sourceLayer: 'building' }).flatMap((f) => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates[0]] : f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates.map((q) => q[0]) : [])); let moved = false; for (const k of list) if (monuments.align(k, rings)) moved = true;
    if (moved) { m.setFilter('immeubles', solid(now || { x: c.lng, y: c.lat })); m.triggerRepaint(); }
  }
  function style(from, p) {
    const id = Object.keys(from.sources).find((k) => from.sources[k].type === 'vector'), accent = settings.accent, S = { source: 'v' };
    const font = from.layers?.map((l) => l.layout?.['text-font']?.[0]).filter((f) => typeof f === 'string').sort((a, b) => /bold/i.test(b) - /bold/i.test(a))[0] || 'Noto Sans Bold';
    const name = ['coalesce', ['get', 'name:fr'], ['get', 'name:latin'], ['get', 'name']], road = (id, classes, color, sizes, min, more) => ({ id, ...S, type: 'line', 'source-layer': 'transportation', minzoom: min, filter: ['in', ['get', 'class'], ['literal', classes]], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': color, 'line-width': ['interpolate', ['exponential', 1.6], ['zoom'], ...sizes], ...more } });
    const text = (id, layer, min, filter, size, color, more) => ({ id, ...S, type: 'symbol', 'source-layer': layer, minzoom: min, filter, layout: { 'text-field': name, 'text-font': [font], 'text-size': size, 'text-max-width': 8, ...more }, paint: { 'text-color': color, 'text-halo-color': '#02060c', 'text-halo-width': 1.4 } });
    const tall = ['coalesce', ['get', 'render_height'], 6], foot = ['coalesce', ['get', 'render_min_height'], 0];
    return {
      version: 8, glyphs: from.glyphs || HOST + '/fonts/{fontstack}/{range}.pbf', sources: { v: from.sources[id] },
      sky: { 'sky-color': '#04070d', 'horizon-color': '#123a5e', 'fog-color': '#07101c', 'fog-ground-blend': 0.55, 'horizon-fog-blend': 0.7, 'sky-horizon-blend': 0.6, 'atmosphere-blend': 0 },
      light: { anchor: 'viewport', position: [1.4, 215, 38], color: '#d8efff', intensity: 0.42 },
      layers: [
        { id: 'sol', type: 'background', paint: { 'background-color': '#070d16' } },
        { id: 'vert', ...S, type: 'fill', 'source-layer': 'landcover', filter: ['in', ['get', 'class'], ['literal', ['wood', 'grass']]], paint: { 'fill-color': '#0c2620', 'fill-opacity': 0.75 } },
        { id: 'parc', ...S, type: 'fill', 'source-layer': 'park', paint: { 'fill-color': '#0d2b22', 'fill-opacity': 0.6 } },
        { id: 'eau', ...S, type: 'fill', 'source-layer': 'water', paint: { 'fill-color': '#0b3154' } },
        { id: 'riviere', ...S, type: 'line', 'source-layer': 'waterway', paint: { 'line-color': '#0b3154', 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 0.6, 16, 5] } },
        road('rail', ['rail', 'transit'], '#2c4a63', [11, 0.4, 17, 2], 11, { 'line-dasharray': [3, 2] }),
        road('rue', ['minor', 'service', 'track', 'path', 'pedestrian'], '#1c3a55', [12, 0.3, 16, 3, 19, 14], 12),
        road('avenue', ['secondary', 'tertiary'], '#2b638f', [10, 0.4, 16, 5.5, 19, 22], 10),
        road('halo', ['motorway', 'trunk', 'primary'], '#ff9d3a', [8, 2, 16, 20, 19, 60], 8, { 'line-blur': ['interpolate', ['linear'], ['zoom'], 8, 2, 16, 14], 'line-opacity': 0.22 }),
        road('axe', ['motorway', 'trunk', 'primary'], '#ffc27a', [8, 0.6, 16, 5, 19, 22], 8, { 'line-opacity': 0.85 }),
        // Les immeubles sortent du sol pendant la descente
        { id: 'immeubles', ...S, type: 'fill-extrusion', 'source-layer': 'building', minzoom: 13, filter: solid(p), paint: {
          'fill-extrusion-color': ['interpolate', ['linear'], tall, 0, '#0e2438', 14, '#163a58', 40, ['interpolate', ['linear'], 0.45, 0, '#0b1c2c', 1, accent], 90, accent, 220, '#cdeeff'], 'fill-extrusion-opacity': 0.95, 'fill-extrusion-vertical-gradient': true,
          'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 13.6, 0, 15.2, tall], 'fill-extrusion-base': ['interpolate', ['linear'], ['zoom'], 13.6, 0, 15.2, foot] } },
        text('rues', 'transportation_name', 15.5, ['in', ['get', 'class'], ['literal', ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'minor']]], 11, '#9fc6e2', { 'symbol-placement': 'line' }),
        text('lieux', 'poi', 14.5, ['in', ['get', 'class'], ['literal', ['attraction', 'museum', 'castle', 'stadium', 'monument', 'place_of_worship', 'railway', 'town_hall']]], 12, '#ffd99a', { 'symbol-sort-key': ['coalesce', ['get', 'rank'], 99] }),
        text('quartiers', 'place', 11, ['in', ['get', 'class'], ['literal', ['suburb', 'quarter', 'neighbourhood', 'village', 'town']]], 13, '#cfe9fb', { 'text-letter-spacing': 0.06 }),
        { ...text('villes', 'place', 5, ['==', ['get', 'class'], 'city'], ['interpolate', ['linear'], ['zoom'], 6, 13, 13, 22], '#ffffff'), maxzoom: 14.2 },
      ],
    };
  }

  function orbit(t) { // la caméra tourne doucement autour, jusqu'à ce qu'on prenne la main
    if (!turn || !map) return; requestAnimationFrame(orbit);
    const dt = Math.min(100, t - last); if (dt < (document.hasFocus() ? 15 : 60)) return; last = t;
    if (!document.hidden && !map.isEasing()) map.setBearing(map.getBearing() + dt * 0.0028);
  }
  const calm = () => { turn = false; };

  // p = { n, x: longitude, y: latitude }. Renvoie faux sans Internet.
  async function enter(p) {
    const mine = ++ticket; clearTimeout(shut); let from;
    try { from = await prepare(); } catch (e) { console.error('ville 3D :', e.message); return false; }
    if (mine !== ticket) return true;
    if (map && now) { // déjà dans une ville : on y va directement
      const f = JSON.stringify(solid(p)); if (f !== JSON.stringify(solid(now))) map.setFilter('immeubles', JSON.parse(f)); now = p; calm(); map.flyTo({ ...shot(p), duration: 6500, essential: true }); const m = map; m.once('moveend', () => { if (mine === ticket) spin(); m.once('idle', () => settle(m)); }); return true;
    }
    map?.remove(); box.replaceChildren(); now = p;
    map = new maplibregl.Map({ container: box, style: style(from, p), center: [p.x, p.y], zoom: 9.6, pitch: 0, maxPitch: 78, minZoom: 5, maxZoom: 19, attributionControl: false, fadeDuration: 200, canvasContextAttributes: { antialias: true } });
    map.addControl(new maplibregl.AttributionControl({ compact: false, customAttribution: 'OpenFreeMap © OpenMapTiles, données © OpenStreetMap' }), 'bottom-right');
    const m = map; m.on('error', (e) => {
      const why = `${e.error?.message} ${e.error?.url || ''}`; console.warn('carte :', why);
      if (/font|glyph/i.test(why)) for (const l of m.getStyle()?.layers || []) if (l.type === 'symbol') m.removeLayer(l.id); // sans les polices, on garde au moins les immeubles
    });
    const good = await new Promise((ok) => { m.once('load', () => ok(true)); setTimeout(() => ok(m.isStyleLoaded()), 12000); });
    if (mine !== ticket || m !== map) return true; if (!good) { close(true); return false; }
    document.body.classList.add('city'); setTimeout(() => { if (mine === ticket) orb.pause(true); }, 900);
    m.addLayer(monuments.layer(), 'rues'); m.flyTo({ ...shot(p), duration: 6500, curve: 1.1, essential: true });
    m.once('moveend', () => { if (mine === ticket) spin(); });
    m.on('sourcedata', (e) => { if (e.isSourceLoaded) { clearTimeout(fitting); fitting = setTimeout(() => settle(m), 250); } });
    for (const t of ['mousedown', 'wheel', 'touchstart']) box.addEventListener(t, calm, { passive: true });
    m.on('zoom', (e) => { if (e.originalEvent && m.getZoom() < 9.2) leave(); }); // assez reculé : retour au globe
    m.on('click', () => { if (talk.speaking) $('stage').click(); });
    return true;
  }
  function spin() { if (matchMedia('(prefers-reduced-motion: reduce)').matches) return; turn = true; last = performance.now(); requestAnimationFrame(orbit); }
  function close(at) { calm(); map?.remove(); map = null; now = null; box.replaceChildren(); if (at) document.body.classList.remove('city'); }
  function leave() {
    if (!now) return; left = performance.now(); ticket++; calm(); now = null; orb.pause(false); document.body.classList.remove('city');
    clearTimeout(shut); shut = setTimeout(() => close(), 900); // le temps du fondu
  }
  function move(what) {
    if (!map) return; calm(); const go = { duration: 1300, essential: true };
    if (what === 'in') map.easeTo({ zoom: map.getZoom() + 1, ...go }); else if (what === 'out') map.getZoom() < 11 ? leave() : map.easeTo({ zoom: map.getZoom() - 1.2, ...go });
    else if (what[0]) map.easeTo({ bearing: map.getBearing() - what[0] * 50, ...go }); else map.panBy([0, -what[1] * innerHeight * 0.45], go);
  }
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && now && !document.querySelector('dialog[open]') && !document.body.classList.contains('drawer')) leave(); });
  return { enter, leave, move, get at() { return now; }, get justLeft() { return performance.now() - left < 1100; }, warm: () => prepare().catch(() => {}) };
})();
