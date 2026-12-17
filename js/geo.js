// Geometrie und Austauschformate (KML/KMZ, GPX, GeoJSON). Punkte immer als [Breite, Länge].
const R = 6371008.8, rad = g => g * Math.PI / 180;
export function abstand(a, b) {
  const dl = rad(b[0] - a[0]), dg = rad(b[1] - a[1]);
  const x = Math.sin(dl / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dg / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(x)));
}
const eben = (p, o) => [rad(p[1] - o[1]) * Math.cos(rad(o[0])) * R, rad(p[0] - o[0]) * R];
export const laenge = (p, zu) => p.reduce((s, x, i) => s + (i ? abstand(p[i - 1], x) : zu && p.length > 2 ? abstand(p.at(-1), x) : 0), 0);
/** Fläche in m² */
export function flaeche(p) {
  if (p.length < 3) return 0;
  const q = p.map(x => eben(x, p[0])); let s = 0;
  for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length]; s += a[0] * b[1] - b[0] * a[1]; }
  return Math.abs(s / 2);
}
export function innen(pkt, p) {
  let drin = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [yi, xi] = p[i], [yj, xj] = p[j];
    if ((yi > pkt[0]) !== (yj > pkt[0]) && pkt[1] < (xj - xi) * (pkt[0] - yi) / (yj - yi) + xi) drin = !drin;
  }
  return drin;
}
/** Kürzester Abstand zum Rand in m */
export function randabstand(pkt, p) {
  let min = Infinity;
  for (let i = 0; i < p.length; i++) {
    const a = eben(p[i], pkt), b = eben(p[(i + 1) % p.length], pkt);
    const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy;
    const t = l ? Math.max(0, Math.min(1, -(a[0] * dx + a[1] * dy) / l)) : 0;
    min = Math.min(min, Math.hypot(a[0] + t * dx, a[1] + t * dy));
  }
  return min;
}
export const schwerpunkt = p => [p.reduce((s, x) => s + x[0], 0) / p.length, p.reduce((s, x) => s + x[1], 0) / p.length];
/** Kreuzt sich der Linienzug selbst? Dann wäre die Fläche falsch. */
export function kreuztSich(p) {
  const n = p.length, o = (a, b, c) => Math.sign((b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]));
  for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) {
    if (i === 0 && j === n - 1) continue;
    const a = p[i], b = p[i + 1], c = p[j], d = p[(j + 1) % n];
    if (o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0) return true;
  }
  return false;
}

// ---------- Einlesen ----------
const gueltig = p => p.length >= 2 && Number.isFinite(p[0]) && Number.isFinite(p[1]) && Math.abs(p[0]) <= 90 && Math.abs(p[1]) <= 180;
const ohneEnde = p => p.length > 1 && abstand(p[0], p.at(-1)) < 0.05 ? p.slice(0, -1) : p;

function ausGeojson(o, erg, name = '') {
  if (!o) return;
  if (o.type === 'FeatureCollection') return o.features.forEach(f => ausGeojson(f, erg, name));
  if (o.type === 'Feature') return ausGeojson(o.geometry, erg, String(o.properties?.name || o.properties?.Name || o.properties?.title || name || ''));
  if (o.type === 'GeometryCollection') return o.geometries.forEach(g => ausGeojson(g, erg, name));
  const um = r => r.map(c => [Number(c[1]), Number(c[0])]).filter(gueltig);
  const poly = r => r.forEach((ring, i) => { const p = ohneEnde(um(ring)); if (p.length > 2) erg.push({ typ: 'polygon', name: i ? `${name} (Aussparung)`.trim() : name, punkte: p, loch: i > 0 }); });
  if (o.type === 'Polygon') poly(o.coordinates);
  else if (o.type === 'MultiPolygon') o.coordinates.forEach(poly);
  else if (o.type === 'LineString') erg.push({ typ: 'linie', name, punkte: um(o.coordinates) });
  else if (o.type === 'MultiLineString') o.coordinates.forEach(l => erg.push({ typ: 'linie', name, punkte: um(l) }));
  else if (o.type === 'Point') um([o.coordinates]).forEach(p => erg.push({ typ: 'punkt', name, punkte: [p] }));
  else if (o.type === 'MultiPoint') um(o.coordinates).forEach(p => erg.push({ typ: 'punkt', name, punkte: [p] }));
}
const kinder = (e, n) => [...e.getElementsByTagNameNS('*', n)];
function ausKml(x, erg) {
  const koord = e => (kinder(e, 'coordinates')[0]?.textContent || '').trim().split(/\s+/).map(t => t.split(',').map(Number)).map(c => [c[1], c[0]]).filter(gueltig);
  for (const pm of kinder(x, 'Placemark')) {
    const name = [...pm.children].find(c => c.localName === 'name')?.textContent.trim() || '';
    for (const g of kinder(pm, 'Polygon')) {
      for (const r of kinder(g, 'outerBoundaryIs')) { const p = ohneEnde(koord(r)); if (p.length > 2) erg.push({ typ: 'polygon', name, punkte: p }); }
      for (const r of kinder(g, 'innerBoundaryIs')) { const p = ohneEnde(koord(r)); if (p.length > 2) erg.push({ typ: 'polygon', name: `${name} (Aussparung)`.trim(), punkte: p, loch: true }); }
    }
    for (const g of kinder(pm, 'LineString')) erg.push({ typ: 'linie', name, punkte: koord(g) });
    for (const g of kinder(pm, 'Point')) { const p = koord(g); if (p.length) erg.push({ typ: 'punkt', name, punkte: [p[0]] }); }
  }
}
function ausGpx(x, erg) {
  const pkt = e => [Number(e.getAttribute('lat')), Number(e.getAttribute('lon'))];
  const nm = e => [...e.children].find(c => c.localName === 'name')?.textContent.trim() || '';
  for (const w of kinder(x, 'wpt')) erg.push({ typ: 'punkt', name: nm(w), punkte: [pkt(w)] });
  for (const t of kinder(x, 'trk')) for (const s of kinder(t, 'trkseg')) erg.push({ typ: 'linie', name: nm(t), punkte: kinder(s, 'trkpt').map(pkt) });
  for (const r of kinder(x, 'rte')) erg.push({ typ: 'linie', name: nm(r), punkte: kinder(r, 'rtept').map(pkt) });
}
async function kmlAusKmz(puffer) {
  const v = new DataView(puffer), u = new Uint8Array(puffer); let e = u.length - 22;
  while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('Die KMZ-Datei ist beschädigt.');
  let p = v.getUint32(e + 16, true);
  for (let i = v.getUint16(e + 10, true); i > 0; i--) {
    const art = v.getUint16(p + 10, true), gr = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), kl = v.getUint16(p + 32, true), ort = v.getUint32(p + 42, true);
    if (new TextDecoder().decode(u.subarray(p + 46, p + 46 + nl)).toLowerCase().endsWith('.kml')) {
      const a = ort + 30 + v.getUint16(ort + 26, true) + v.getUint16(ort + 28, true), roh = u.slice(a, a + gr);
      return art === 0 ? new TextDecoder().decode(roh) : new Response(new Blob([roh]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
    }
    p += 46 + nl + xl + kl;
  }
  throw new Error('In der KMZ-Datei ist keine Karte enthalten.');
}
/** Liest eine Kartendatei → [{typ:'polygon'|'linie'|'punkt', name, punkte, loch?}] */
export async function kartendateiLesen(datei) {
  const puffer = await datei.arrayBuffer(); const k = new Uint8Array(puffer, 0, Math.min(4, puffer.byteLength)); const erg = [];
  const inhalt = k[0] === 0x50 && k[1] === 0x4b ? await kmlAusKmz(puffer) : new TextDecoder().decode(puffer).replace(/^\ufeff/, '').trim();
  if (inhalt.startsWith('{') || inhalt.startsWith('[')) {
    let o; try { o = JSON.parse(inhalt); } catch { throw new Error('Die GeoJSON-Datei ist beschädigt.'); }
    if (o.crs && !/CRS84|4326/.test(JSON.stringify(o.crs))) throw new Error('Diese Datei nutzt ein anderes Koordinatensystem. Bitte als WGS84 (Längen-/Breitengrad) ausgeben.');
    ausGeojson(o, erg);
  } else {
    const x = new DOMParser().parseFromString(inhalt, 'text/xml');
    if (x.getElementsByTagName('parsererror').length) throw new Error('Die Datei konnte nicht gelesen werden.');
    const w = x.documentElement.localName.toLowerCase(); if (w === 'gpx') ausGpx(x, erg); else if (w === 'kml') ausKml(x, erg); else throw new Error('Unbekanntes Format. Möglich sind KML, KMZ, GPX und GeoJSON.');
  }
  const brauchbar = erg.filter(g => g.punkte.length >= (g.typ === 'polygon' ? 3 : g.typ === 'linie' ? 2 : 1) && g.punkte.every(gueltig));
  if (!brauchbar.length) throw new Error('In der Datei wurden keine Flächen, Linien oder Punkte mit gültigen Koordinaten gefunden.');
  return brauchbar;
}
