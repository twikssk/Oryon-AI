// Cherche n'importe quelle ville, village ou lieu-dit du monde (GeoNames, par Open-Meteo : gratuit, sans clé). Seul le nom demandé part.
const HOST = process.env.TWIKS_GEO_TEST || 'https://geocoding-api.open-meteo.com';
const flat = (t) => String(t || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\bst\b/g, 'saint').replace(/\bste\b/g, 'sainte').replace(/[^a-z0-9]+/g, ' ').trim();
const gap = (a, b) => { let p = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { const r = [i]; for (let j = 1; j <= b.length; j++) r[j] = Math.min(p[j] + 1, r[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); p = r; } return p[b.length]; };
async function ask(name) {
  const u = `${HOST}/v1/search?count=20&language=fr&format=json&name=${encodeURIComponent(name)}`, r = await fetch(u, { signal: AbortSignal.timeout(8000) }); if (!r.ok) throw new Error('recherche refusée ' + r.status); const d = await r.json(); return Array.isArray(d.results) ? d.results : [];
}
// from : l'endroit qu'on regarde, pour choisir entre deux villages du même nom
function best(list, name, from) {
  const q = flat(name); return list.filter((o) => /^PPL|^ADM[345]|^ISL|^LCTY/.test(o.feature_code || 'PPL') && Number.isFinite(o.latitude) && Number.isFinite(o.longitude)).map((o) => {
    const n = flat(o.name), d = n === q ? 0 : gap(n, q); let s = n === q ? 60 : d <= Math.max(1, q.length * 0.2) ? 35 - d * 3 : n.startsWith(q + ' ') ? 22 : -99; s += Math.min(24, Math.log10((o.population || 0) + 1) * 4);
    if (o.country_code === 'FR') s += 14; if (from) { const km = Math.hypot((o.longitude - from.lon) * Math.cos(from.lat * Math.PI / 180), o.latitude - from.lat) * 111; s += Math.max(0, 16 - km / 60); } return { o, s };
  }).filter((k) => k.s > 0).sort((a, b) => b.s - a.s)[0]?.o || null;
}
async function find(name, from) {
  const q = String(name || '').replace(/[\x00-\x1f]/g, ' ').trim().slice(0, 80); if (q.length < 2) return null; if (from && !(Number.isFinite(from.lat) && Number.isFinite(from.lon))) from = null;
  // Tel quel, puis avec et sans tirets : « Bourg en Bresse », « Saint Dié des Vosges »
  for (const t of [...new Set([q, q.replace(/ /g, '-'), q.replace(/-/g, ' '), q.replace(/\bst[- ]/gi, 'Saint-').replace(/\bste[- ]/gi, 'Sainte-'), q.split(/[- ]/).slice(0, 2).join('-')])]) { if (t.length < 2) continue; const o = best(await ask(t), q, from); if (o) return { n: o.name, y: o.latitude, x: o.longitude, k: o.country_code || '', p: Math.round((o.population || 0) / 1000), where: [o.admin2 || o.admin1, o.country].filter(Boolean).map((v) => String(v).slice(0, 60)).join(', ') }; }
  return null;
}
// Les régions, lacs, montagnes, déserts… que GeoNames ne range pas avec les villes : Wikipédia donne le point et une phrase courte
const WIKI = process.env.TWIKS_WIKI_TEST || 'https://fr.wikipedia.org';
async function land(name) {
  const t = name[0].toUpperCase() + name.slice(1), r = await fetch(`${WIKI}/w/api.php?${new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', titles: t, redirects: '1', prop: 'coordinates|description|pageprops', coprop: 'type|dim', ppprop: 'disambiguation' })}`, { signal: AbortSignal.timeout(8000), headers: { 'User-Agent': 'OryonAI/2 (application de bureau)' } }); if (!r.ok) return null;
  const p = (await r.json()).query?.pages?.[0], c = p?.coordinates?.[0], d = String(p?.description || '').replace(/[\x00-\x1f<>]/g, ' ').slice(0, 160); if (!c || p.pageprops?.disambiguation != null || !Number.isFinite(c.lat) || !Number.isFinite(c.lon)) return null;
  const f = flat(d), wide = /\b(?:ocean|vaste|desert|sous continent|chaine de montagnes?|cordillere)\b/.test(f) ? 18 : /\b(?:mer|golfe|fleuve|peninsule|archipel|etat|province|territoire)\b/.test(f) ? 9 : /\bregion\b/.test(f) ? 7 : 3; return { n: p.title, y: c.lat, x: c.lon, d, wide: Math.max(wide, Math.min(25, (+c.dim || 0) / 111000 * 2.5)) };
}
const place = find; // ask : « c'est où … ? ». Un nom exact d'abord, sinon Wikipédia, sinon le nom le plus proche
module.exports = { best, land, find: async (name, from, ask) => { const p = await place(name, from).catch((e) => { if (!ask) throw e; return null; }); if (p && flat(p.n) === flat(name)) return p; return await land(String(name).slice(0, 80)).catch(() => null) || (ask ? null : p); } };
// Photos aériennes officielles, ouvertes à tous et sans clé : seul le carré de carte regardé est demandé.
const SHOTS = {
  FR: (z, x, y) => `https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=ORTHOIMAGERY.ORTHOPHOTOS&STYLE=normal&FORMAT=image/jpeg&TILEMATRIXSET=PM&TILEMATRIX=${z}&TILEROW=${y}&TILECOL=${x}`,
  CH: (z, x, y) => `https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.swissimage/default/current/3857/${z}/${x}/${y}.jpeg`,
  AT: (z, x, y) => `https://mapsneu.wien.gv.at/basemap/bmaporthofoto30cm/normal/google3857/${z}/${y}/${x}.jpeg`,
  NL: (z, x, y) => `https://service.pdok.nl/hwh/luchtfotorgb/wmts/v1_0/Actueel_orthoHR/EPSG:3857/${z}/${x}/${y}.jpeg`,
  ES: (z, x, y) => `https://www.ign.es/wmts/pnoa-ma?service=WMTS&request=GetTile&version=1.0.0&layer=OI.OrthoimageCoverage&style=default&format=image/jpeg&tilematrixset=GoogleMapsCompatible&tilematrix=${z}&tilerow=${y}&tilecol=${x}`,
  US: (z, x, y) => `https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/${z}/${y}/${x}`,
  JP: (z, x, y) => `https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/${z}/${x}/${y}.jpg`,
};
async function photo(k, z, x, y) {
  if (!Object.hasOwn(SHOTS, k) || ![z, x, y].every(Number.isInteger) || z < 14 || z > 18 || x < 0 || y < 0 || x >= 2 ** z || y >= 2 ** z) return null;
  const r = await fetch(process.env.TWIKS_PHOTO_TEST ? `${process.env.TWIKS_PHOTO_TEST}/${k}/${z}/${x}/${y}` : SHOTS[k](z, x, y), { signal: AbortSignal.timeout(9000) }); if (!r.ok || !/^image\//.test(r.headers.get('content-type') || '')) return null; const b = Buffer.from(await r.arrayBuffer()); return b.length < 2e6 ? b : null;
}
module.exports.photo = photo;
