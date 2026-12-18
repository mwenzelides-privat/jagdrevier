// Macht die App ohne Empfang nutzbar. Auf derselben Adresse liegen weitere Apps:
// Es werden nur eigene Speicher (Vorsatz „jagdrevier-“) angefasst.
const VERSION = '0.7.3';
const APP = `jagdrevier-app-${VERSION}`, KARTEN = 'jagdrevier-karten-1', GESEHEN = 'jagdrevier-gesehen-1', MAX_GESEHEN = 1500;
const DATEIEN = ['./', 'index.html', 'manifest.webmanifest', 'css/app.css', 'lib/leaflet.css', 'lib/leaflet.js', 'icons/favicon.png', 'icons/icon-192.png',
  ...['app', 'abgleich', 'auswertung', 'bausteine', 'bewertung', 'daten', 'drive', 'eignung', 'einrichtungen', 'ereignisse', 'flaechen', 'geo', 'hilfen', 'himmel', 'jagdwetter', 'karte', 'konfig', 'kontrolle', 'mehr', 'stamm', 'version', 'wetter', 'wildbret', 'wind'].map(n => `js/${n}.js`)];
const KARTENDIENSTE = /(^|\.)bayernwolke\.de$|^geoservices\.bayern\.de$|^sgx\.geodatenzentrum\.de$/;

self.addEventListener('install', e => e.waitUntil(caches.open(APP).then(c => c.addAll(DATEIEN.map(d => new Request(d, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('jagdrevier-') && ![APP, KARTEN, GESEHEN].includes(n)).map(n => caches.delete(n)))).then(() => self.clients.claim())));

/** Ohne Empfang und ohne passende Kachel: Ausschnitt aus der nächstgröberen gespeicherten Kachel vergrößern */
async function ausGroeberer(k) {
  const m = k.match(/^(.*\/)(\d+)\/(\d+)\/(\d+)(\.png)?$/); if (!m) return null;
  const de = !!m[5], z = +m[2], x = +m[de ? 4 : 3], y = +m[de ? 3 : 4];
  for (let n = 1; n <= 5; n++) {
    const px = x >> n, py = y >> n, u = `${m[1]}${z - n}/${de ? py : px}/${de ? px : py}${m[5] || ''}`;
    const t = await (await caches.open(KARTEN)).match(u) || await (await caches.open(GESEHEN)).match(u); if (!t) continue;
    const b = await createImageBitmap(await t.blob()), g = b.width / 2 ** n, c = new OffscreenCanvas(256, 256);
    c.getContext('2d').drawImage(b, (x - px * 2 ** n) * g, (y - py * 2 ** n) * g, g, g, 0, 0, 256, 256);
    return new Response(await c.convertToBlob({ type: 'image/png' }), { headers: { 'Content-Type': 'image/png', 'Access-Control-Allow-Origin': '*', 'Access-Control-Expose-Headers': 'X-Ersatz', 'X-Ersatz': '1' } });
  }
  return null;
}
async function kachel(anfrage) {
  const k = anfrage.url.replace(/wmtsod\d\./, 'wmtsod.');
  const da = await (await caches.open(KARTEN)).match(k) || await (await caches.open(GESEHEN)).match(k);
  if (da) return da;
  let a; try { a = await fetch(anfrage); } catch { a = null; }
  if (!a?.ok) return (anfrage.cache !== 'no-store' && await ausGroeberer(k)) || a || Response.error();
  if (a.type !== 'opaque' && anfrage.cache !== 'no-store') { // „no-store“: der Download legt die Kachel selbst ab
    const kopie = a.clone();
    caches.open(GESEHEN).then(async c => { await c.put(k, kopie); if (Math.random() < 0.02) { const l = await c.keys(); for (const x of l.slice(0, Math.max(0, l.length - MAX_GESEHEN))) await c.delete(x); } }).catch(() => {});
  }
  return a;
}
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET') return;
  if (KARTENDIENSTE.test(u.hostname)) { e.respondWith(kachel(e.request)); return; }
  if (u.origin !== location.origin || !u.href.startsWith(self.registration.scope)) return;
  e.respondWith(caches.open(APP).then(c => c.match(e.request.mode === 'navigate' ? 'index.html' : e.request, { ignoreSearch: true })).then(a => a || fetch(e.request)));
});
