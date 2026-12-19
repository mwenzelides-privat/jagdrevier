// Revierkarte (Leaflet, liegt lokal in lib/). Amtliche Karten der Bayerischen Vermessungsverwaltung.
import { $, $$, h, sym, melde, blatt, ebene, frage, wahl, chips, zahl, datum, tageSeit, jagdjahr, heute, lokal, kartenblattZu } from './hilfen.js';
import { D, alle, hole, imRevier, aktivesRevier, reviere, einst, setzeEinst, speichere } from './daten.js';
import { EINRICHTUNGEN, EREIGNISSE, FLAECHEN, EINRICHTUNG_GRUPPEN, gruppeVon } from './stamm.js';
import { abstand, flaeche, laenge, innen, randabstand, kreuztSich } from './geo.js';
import { wetter, stunde } from './wetter.js';
import { eignung, ZEICHEN } from './eignung.js';
import { revierKnoepfe } from './bausteine.js';

const L = window.L;
const bvv = l => (z, x, y) => `https://wmtsod${(x + y) % 9 + 1}.bayernwolke.de/wmts/${l}/smerc/${z}/${x}/${y}`;
const W = 20037508.342789244;
const wms = (dienst, ebeneName) => (z, x, y) => {
  const g = 2 * W / 2 ** z, b = [-W + x * g, W - (y + 1) * g, -W + (x + 1) * g, W - y * g].map(n => n.toFixed(3));
  return `https://geoservices.bayern.de/od/wms/alkis/v1/${dienst}?SERVICE=WMS&VERSION=1.1.1&REQUEST=GetMap&LAYERS=${ebeneName}&STYLES=&SRS=EPSG:3857&BBOX=${b}&WIDTH=256&HEIGHT=256&FORMAT=image/png&TRANSPARENT=TRUE`;
};
const Q = '© Bayerische Vermessungsverwaltung', QB = 'GeoBasis-DE / BKG 2023 – Daten verändert';
export const KARTEN = {
  luft: { n: 'Luftbild', url: bvv('by_dop'), quelle: Q, max: 19 },
  topo: { n: 'Topographisch', url: bvv('by_amtl_karte'), quelle: Q + ', ' + QB, max: 19 },
  web: { n: 'Webkarte', url: bvv('by_webkarte'), quelle: Q + ', ' + QB, max: 19 },
  de: { n: 'Deutschland', url: (z, x, y) => `https://sgx.geodatenzentrum.de/wmts_basemapde/tile/1.0.0/de_basemapde_web_raster_farbe/default/GLOBAL_WEBMERCATOR/${z}/${y}/${x}.png`, quelle: '© basemap.de / BKG', max: 18 },
};
export const ZUSATZ = {
  namen: { n: 'Ortsnamen im Luftbild', url: bvv('by_label'), max: 19, quelle: QB },
  flurGelb: { url: wms('parzellarkarte', 'by_alkis_parzellarkarte_umr_gelb'), max: 20, min: 15, quelle: Q },
  flurSchwarz: { url: wms('parzellarkarte', 'by_alkis_parzellarkarte_umr_schwarz'), max: 20, min: 15, quelle: Q },
  gemarkung: { url: wms('verwaltungsgrenzen', 'by_alkis_gmkg_grenze'), max: 20, min: 11, quelle: Q },
};
const Kachel = L.TileLayer.extend({ getTileUrl(c) { return this.options.adresse(c.z, c.x, c.y); } });
const kachel = (k, z = 1) => new Kachel('', { adresse: k.url, maxNativeZoom: k.max, maxZoom: 21, minZoom: k.min || 5, attribution: k.quelle, crossOrigin: 'anonymous', zIndex: z, keepBuffer: 3 });

const STANDARD = { karte: 'luft', flur: false, gemarkung: false, wege: true, einrichtungen: true, zeigen: ['ansitz'], ereignisse: true, wind: false, zeitraum: '365', wild: '' };
export const ansicht = () => {
  const g = einst('ansicht', {}), a = { ...STANDARD, ...g };
  if (!g.zeigen && g.einrichtungen === false) a.zeigen = []; // wer vor 0.7.3 alle Einrichtungen ausgeblendet hatte
  return a;
};
/** Wird diese Einrichtung auf der Karte gezeigt? */
export const sichtbar = (e, a = ansicht()) => !!e && a.zeigen.includes(gruppeVon(e.art));
/** Blendet die Gruppe einer Einrichtung ein, wenn sie gerade ausgeblendet ist (nach Anlegen oder „Auf der Karte“). */
export async function zeigeArt(art) {
  const a = ansicht(), g = gruppeVon(art); if (a.zeigen.includes(g)) return;
  await setzeEinst('ansicht', { ...einst('ansicht', {}), zeigen: [...a.zeigen, g], einrichtungen: true }); zeichne();
  melde(`Auf der Karte werden jetzt auch ${EINRICHTUNG_GRUPPEN[g].n} gezeigt.`);
}

let karte, grund = [], gruppe = {}, aktionen = {}, zeigtRevier = null;
let ortung = null, folgen = false, standort = null, ortMarke = null, ortKreis = null, modus = null;
export const letzterStandort = () => standort && Date.now() - standort.zeit < 60e3 ? standort : null;

export function starten(a) {
  aktionen = a;
  karte = L.map('karte', { zoomControl: false, attributionControl: true, maxZoom: 21, minZoom: 5, tapHold: true, zoomSnap: 0.5 });
  karte.attributionControl.setPrefix(''); L.control.scale({ imperial: false, position: 'bottomleft' }).addTo(karte);
  karte.createPane('maske').style.zIndex = 350;
  for (const g of ['flaechen', 'wind', 'ereignisse', 'einrichtungen', 'zeichnung']) gruppe[g] = L.layerGroup().addTo(karte);
  karte.setView([48.9, 11.5], 7);
  karte.on('contextmenu', e => { if (!modus) aktionen.ortsmenue([e.latlng.lat, e.latlng.lng]); });
  karte.on('dragstart', () => { folgen = false; ortungsKnopf(); });
  karte.on('click', e => modus?.klick?.([e.latlng.lat, e.latlng.lng]));
  const klein = () => karte.getContainer().classList.toggle('klein', karte.getZoom() < 15.5);
  karte.on('zoomend', klein); klein();
  $('#k-ebenen').onclick = ebenenBlatt; $('#k-ort').onclick = ortungUmschalten; $('#k-messen').onclick = messen;
  $('#k-ganz').innerHTML = sym('ganz', 24); $('#k-ganz').onclick = () => { folgen = false; ortungsKnopf(); zeigeRevier(); };
  addEventListener('kartenplatz', () => requestAnimationFrame(() => karte.invalidateSize({ pan: false })));
  $('#k-reviere').onclick = e => { const k = e.target.closest('[data-revier]'); if (k) aktionen.revier(k.dataset.revier); }; $('#k-wind').onclick = () => aktionen.wind();
  grundkarte(); zeichne();
}
export const groesse = () => karte?.invalidateSize();
export const mitte = () => { const c = karte.getCenter(); return [c.lat, c.lng]; };
export const springe = (p, z = 17) => karte.setView(p, Math.max(karte.getZoom(), z));

function grundkarte() {
  grund.forEach(g => g.remove()); grund = [];
  const a = ansicht(), dazu = (k, z) => grund.push(kachel(k, z).addTo(karte));
  dazu(KARTEN[a.karte] || KARTEN.luft, 1);
  if (a.karte === 'luft') dazu(ZUSATZ.namen, 4);
  if (a.flur) dazu(a.karte === 'luft' ? ZUSATZ.flurGelb : ZUSATZ.flurSchwarz, 2);
  if (a.gemarkung) dazu(ZUSATZ.gemarkung, 3);
}

// ---------- Inhalte ----------
export const grenzen = rid => imRevier('flaechen', rid).filter(f => f.art === 'grenze');
export const sperren = rid => imRevier('flaechen', rid).filter(f => f.art === 'sperre');

// ---------- Wind auf der Karte ----------
let windPlan = null;
/** Zeigt den Wind dieser Vorhersagestunde im Revier; null schaltet die Anzeige aus */
export function windZeigen(s) { windPlan = s; zeichne(); }
const FAHNE = { gut: '#2fbf6b', mittel: '#ffab2e', schlecht: '#ff4a3d' };
const versetzt = ([lat, lng], grad, m) => { const w = grad * Math.PI / 180; return [lat + Math.cos(w) * m / 111320, lng + Math.sin(w) * m / (111320 * Math.cos(lat * Math.PI / 180))]; };
function windZeichnen() {
  gruppe.wind.clearLayers(); const s = windPlan; if (!s) return;
  const zu = s.grad + 180, weit = 150 + Math.min(s.kmh, 20) * 10, breit = s.guete ? 40 : 18;
  // Witterungsfahne: dorthin trägt der Wind deinen Geruch
  const a = ansicht();
  for (const e of imRevier('einrichtungen')) {
    if (!EINRICHTUNGEN[e.art]?.sitz || e.zustand === 'gesperrt' || !sichtbar(e, a)) continue;
    const p = [e.lat, e.lng], bogen = Array.from({ length: 9 }, (_, i) => versetzt(p, zu - breit + i * breit / 4, weit)), f = FAHNE[eignung(e, s.wind)?.stufe] || '#fff';
    L.polygon([p, ...bogen], { color: f, weight: 1.5, opacity: 0.8, fillColor: f, fillOpacity: 0.28, interactive: false }).addTo(gruppe.wind);
  }
  const g = grenzen(), pfeil = p => L.marker(p, { interactive: false, keyboard: false, icon: L.divIcon({ className: 'windpfeil', iconSize: [34, 34], html: `<i style="transform:rotate(${zu}deg)">${sym('pfeil', 34)}</i>` }) }).addTo(gruppe.wind);
  if (!g.length) return pfeil(aktivesRevier().mitte);
  const b = L.latLngBounds(g.flatMap(f => f.punkte)), m = Math.max(abstand([b.getSouth(), b.getWest()], [b.getNorth(), b.getWest()]), abstand([b.getSouth(), b.getWest()], [b.getSouth(), b.getEast()])) / 7;
  const dLat = m / 111320, dLng = m / (111320 * Math.cos(b.getCenter().lat * Math.PI / 180)); let n = 0;
  for (let y = b.getSouth() + dLat / 2, r = 0; y < b.getNorth(); y += dLat, r++) for (let x = b.getWest() + dLng * (r % 2 ? 1 : 0.5); x < b.getEast(); x += dLng) if (g.some(f => innen([y, x], f.punkte))) { pfeil([y, x]); n++; }
  if (!n) pfeil([b.getCenter().lat, b.getCenter().lng]);
}

/** Öffnet das Blatt zu einem Kartenobjekt und hält das Objekt im freien Teil der Karte */
async function oeffne(f, pos) {
  await kartenblattZu(); f(); if (!pos) return;
  requestAnimationFrame(() => { karte.invalidateSize({ pan: false }); karte.panInside(pos, { paddingTopLeft: [50, 90], paddingBottomRight: [80, 110] }); });
}
const marke = (pos, klasse, farbe, symbol, name, extra = '', beiKlick, weg = [0, 0]) => {
  const m = L.marker(pos, { keyboard: true, title: name, alt: name, icon: L.divIcon({ className: 'marke ' + klasse, iconSize: [32, 32], iconAnchor: [16 - weg[0], 16 - weg[1]], html: `<span style="--f:${farbe}">${sym(symbol, 20)}</span>${extra}` }) });
  return m.on('click', () => { if (modus?.klick) modus.klick(pos); else if (!modus) oeffne(beiKlick, pos); });
};

export function ereignisFilter() {
  const a = ansicht();
  return imRevier('ereignisse').filter(e => e.lat != null && (!a.wild || e.wildart === a.wild)
    && (a.zeitraum === 'alle' || (a.zeitraum === 'jj' ? jagdjahr(e.zeit) === jagdjahr(heute()) : tageSeit(e.zeit) <= Number(a.zeitraum))));
}

let windJetzt = null;
export async function zeichne() {
  if (!karte) return;
  const r = aktivesRevier(), a = ansicht();
  $('#k-reviere').innerHTML = revierKnoepfe();
  for (const g of ['flaechen', 'ereignisse', 'einrichtungen']) gruppe[g].clearLayers();
  if (!r) return;
  if (zeigtRevier !== r.id) { zeigtRevier = r.id; windJetzt = null; zeigeRevier(); windHolen(); if (windPlan) { windPlan = null; aktionen.windNeu(); } }
  windZeichnen();
  const g = grenzen(), oh = $('#k-ohne'); oh.hidden = !!g.length || !$('#grenzstatus').hidden; if (!g.length) oh.innerHTML = `${sym('warn', 18)} Für ${h(r.name)} ist keine Grenze eingezeichnet. Antippen zum Laden oder Zeichnen.`;
  if (g.length) L.polygon([[[85, -180], [85, 180], [-85, 180], [-85, -180]], ...g.map(f => f.punkte)], { pane: 'maske', stroke: false, fillColor: '#0b1410', fillOpacity: 0.34, interactive: false }).addTo(gruppe.flaechen);
  for (const f of imRevier('flaechen').sort((x, y) => (x.art === 'grenze') - (y.art === 'grenze'))) {
    const s = FLAECHEN[f.art] || FLAECHEN.sperre, grenze = f.art === 'grenze', forst = f.art === 'forstweg'; if (forst && !a.wege) continue;
    const opt = { color: s.farbe, weight: grenze ? 4 : 3, opacity: 0.95, fillColor: s.farbe, fillOpacity: grenze ? 0 : f.art === 'bezirk' ? 0.05 : 0.16, dashArray: f.art === 'weg' ? '8 7' : grenze && f.entwurf ? '16 9' : f.art === 'bezirk' ? '3 7' : null, lineJoin: 'round' };
    if (forst) Object.assign(opt, /fest/.test(f.name) ? { weight: 4 } : /Pfad/.test(f.name) ? { weight: 2, dashArray: '2 6' } : { weight: 3, dashArray: '9 5' }, /OpenStreetMap/.test(f.notiz) && { attribution: 'Wege © OpenStreetMap-Mitwirkende' });
    if (grenze) L.polygon(f.punkte, { color: '#fff', weight: 7, opacity: 0.75, fill: false, interactive: false }).addTo(gruppe.flaechen);
    const l = (s.form === 'linie' ? L.polyline : L.polygon)(f.punkte, { ...opt, fill: s.form !== 'linie' && !grenze });
    l.on('click', ev => { if (modus) return; L.DomEvent.stop(ev); oeffne(() => aktionen.flaeche(f.id)); }).addTo(gruppe.flaechen);
    if (f.name && !grenze) l.bindTooltip(h(f.name), { permanent: false, sticky: true });
  }
  const amSitz = new Map();
  if (a.ereignisse) for (const e of ereignisFilter().sort((x, y) => y.zeit.localeCompare(x.zeit))) {
    const s = EREIGNISSE[e.art] || EREIGNISSE.sonstiges; let sitz = hole('einrichtungen', e.einrichtungId); if (!sichtbar(sitz, a)) sitz = null;
    if (sitz && abstand([e.lat, e.lng], [sitz.lat, sitz.lng]) < 60) { // rings um den Sitz auffächern, sonst verdeckt er die Einträge
      if (e.art === 'ansitz') continue;
      const n = amSitz.get(sitz.id) || 0, w = (n * 45 - 70) * Math.PI / 180; amSitz.set(sitz.id, n + 1); if (n > 5) continue;
      marke([sitz.lat, sitz.lng], 'ereignis sitz', s.farbe, s.symbol, `${s.n}${e.wildart ? ' ' + e.wildart : ''}, ${datum(e.zeit)}`, '', () => aktionen.ereignis(e.id), [Math.cos(w) * 38, Math.sin(w) * 38]).addTo(gruppe.ereignisse); continue;
    }
    marke([e.lat, e.lng], 'ereignis', s.farbe, s.symbol, `${s.n}${e.wildart ? ' ' + e.wildart : ''}, ${datum(e.zeit)}`, '', () => aktionen.ereignis(e.id)).addTo(gruppe.ereignisse);
  }
  for (const e of imRevier('einrichtungen').filter(e => sichtbar(e, a))) {
    const s = EINRICHTUNGEN[e.art] || EINRICHTUNGEN.sonst, w = s.sitz && (windPlan || a.wind) ? eignung(e, (windPlan || windJetzt)?.wind)?.stufe : null;
    const extra = (w && e.zustand !== 'gesperrt' ? `<b class="ampel ${w}">${ZEICHEN[w]}</b>` : e.zustand && e.zustand !== 'gut' ? '<b class="ampel schlecht">!</b>' : '') + (e.name ? `<em>${h(e.name)}</em>` : '');
    marke([e.lat, e.lng], 'einrichtung', '#173f2d', s.symbol, e.name || s.n, extra, () => aktionen.einrichtung(e.id)).addTo(gruppe.einrichtungen);
  }
  ortsAnzeige();
}
export function zeigeRevier() {
  const r = aktivesRevier(); if (!r) return;
  const p = grenzen().flatMap(f => f.punkte), q = p.length ? p : imRevier('einrichtungen').map(e => [e.lat, e.lng]);
  // Unter den Revierknöpfen und über Windleiste oder Knopfreihe bleiben
  const k = document.body.classList, unten = k.contains('mitkarte') && innerWidth < 900 ? 92 : k.contains('windan') ? $('#windleiste').offsetHeight + 40 : 30;
  // feiner einpassen als die Zoomstufen beim Bedienen, damit das Revier den Bildschirm füllt
  if (q.length > 1) { const z = karte.options.zoomSnap; karte.options.zoomSnap = 0.1; karte.fitBounds(q, { paddingTopLeft: [24, 62], paddingBottomRight: [24, unten], maxZoom: 17 }); karte.options.zoomSnap = z; }
  else karte.setView(q[0] || r.mitte, q.length ? 16 : r.zoom || 13);
}
/** Ist das ganze Revier zu sehen? Dann darf die Windansicht den Ausschnitt anpassen, sonst bleibt er stehen. */
export function revierImBlick() { const p = grenzen().flatMap(f => f.punkte); return !p.length || karte.getBounds().contains(L.latLngBounds(p)); }
export async function windHolen(frisch) {
  const r = aktivesRevier(); if (!r) return;
  const w = await wetter(r, frisch), s = stunde(w, new Date());
  if (aktivesRevier()?.id !== r.id) return;
  const vorher = windJetzt?.wind; windJetzt = s;
  $('#k-wind').innerHTML = s ? `${sym('wind', 18)}<b>${s.wind}</b> ${Math.round(s.kmh)} km/h · ${Math.round(s.temp)}°` : `${sym('wind', 18)} Wind`;
  if (ansicht().wind && vorher !== s?.wind) zeichne();
}

// ---------- Standort und Grenzwarnung ----------
function ortungsKnopf() { const k = $('#k-ort'); k.classList.toggle('an', !!ortung); k.classList.toggle('folgt', folgen); k.setAttribute('aria-pressed', String(!!ortung)); }
function ortungUmschalten() {
  if (!navigator.geolocation) return melde('Dieses Gerät liefert keinen Standort.', 'fehler');
  if (ortung != null && !folgen && standort) { folgen = true; karte.setView(standort.pos, Math.max(karte.getZoom(), 16)); return ortungsKnopf(); }
  if (ortung != null) return ortungAus();
  folgen = true; let erster = true; $('#k-ohne').hidden = true; $('#grenzstatus').hidden = false; $('#grenzstatus').className = ''; $('#grenzstatus').textContent = 'Standort wird gesucht …';
  ortung = navigator.geolocation.watchPosition(p => {
    standort = { pos: [p.coords.latitude, p.coords.longitude], genau: p.coords.accuracy, zeit: Date.now() };
    if (folgen) karte.setView(standort.pos, erster ? Math.max(karte.getZoom(), 16) : karte.getZoom()); erster = false; ortsAnzeige();
  }, f => { melde(f.code === 1 ? 'Der Standort ist nicht freigegeben. Bitte in den Browser-Einstellungen erlauben.' : 'Kein Standort verfügbar.', 'fehler'); if (f.code === 1) ortungAus(); }, { enableHighAccuracy: true, maximumAge: 3000, timeout: 30000 });
  ortungsKnopf();
}
function ortungAus() {
  if (ortung != null) navigator.geolocation.clearWatch(ortung);
  ortung = null; folgen = false; standort = null; ortMarke?.remove(); ortKreis?.remove(); ortMarke = ortKreis = null; $('#grenzstatus').hidden = true;
  $('#k-ohne').hidden = !aktivesRevier() || grenzen().length > 0; ortungsKnopf();
}
/** Lage zum Revier: {stufe, text} – berücksichtigt die Messungenauigkeit */
export function lage(pos, genau = 0) {
  const g = grenzen(); if (!g.length) return null;
  const s = sperren().find(f => innen(pos, f.punkte)); if (s) return { stufe: 'schlecht', text: `Nicht bejagbar: ${s.name || 'Sperrfläche'}` };
  const drin = g.some(f => innen(pos, f.punkte)), [m, f] = g.map(f => [randabstand(pos, f.punkte), f]).sort((a, b) => a[0] - b[0])[0], un = f.genau || 0;
  const w = m < 1000 ? `${Math.round(m)} m` : `${zahl(m / 1000, 1)} km`;
  const e = f.entwurf ? ' · Grenze ist nur Entwurf' : '';
  if (m <= genau + un) return { stufe: 'mittel', text: `Im Grenzbereich: ${w} zur Linie, ${genau ? `GPS ±${Math.round(genau)} m, ` : ''}Grenze ${un ? `±${un} m` : 'ohne Angabe'}${e}` };
  return drin ? { stufe: m < 50 ? 'mittel' : 'gut', text: `Im Revier · ${w} bis zur Grenze${e}` } : { stufe: 'schlecht', text: `Außerhalb des Reviers · ${w} bis zur Grenze${e}` };
}
function ortsAnzeige() {
  if (!standort) return;
  if (!ortMarke) {
    ortKreis = L.circle(standort.pos, { radius: standort.genau, color: '#1a73e8', weight: 1, fillOpacity: 0.12, interactive: false }).addTo(karte);
    ortMarke = L.marker(standort.pos, { interactive: false, zIndexOffset: 900, icon: L.divIcon({ className: 'ichbinhier', iconSize: [20, 20] }) }).addTo(karte);
  }
  ortMarke.setLatLng(standort.pos); ortKreis.setLatLng(standort.pos).setRadius(standort.genau);
  const l = lage(standort.pos, standort.genau), s = $('#grenzstatus');
  s.className = l?.stufe || ''; s.textContent = l ? `${ZEICHEN[l.stufe] === '~' ? '!' : ZEICHEN[l.stufe]} ${l.text}` : `GPS ±${Math.round(standort.genau)} m · noch keine Reviergrenze eingezeichnet`;
}
/** Einmalige, möglichst genaue Position → [lat, lng] oder null */
export function position(ms = 10000) {
  const l = letzterStandort(); if (l && l.genau < 30) return Promise.resolve(l);
  return new Promise(ok => navigator.geolocation ? navigator.geolocation.getCurrentPosition(p => ok({ pos: [p.coords.latitude, p.coords.longitude], genau: p.coords.accuracy, zeit: Date.now() }), () => ok(null), { enableHighAccuracy: true, timeout: ms, maximumAge: 10000 }) : ok(null));
}

// ---------- Kartenmodi: Ort wählen, Zeichnen, Messen ----------
function modusAn(m, html) { modus = m; document.body.classList.add('modus'); const l = $('#modus'); l.hidden = false; l.innerHTML = html; setTimeout(groesse, 50); }
function modusAus() { modus = null; document.body.classList.remove('modus', 'fadenkreuz'); $('#modus').hidden = true; gruppe.zeichnung.clearLayers(); setTimeout(groesse, 50); }

/** Karte zeigt ein Fadenkreuz; liefert den Punkt in der Mitte oder null. */
export function ortWaehlen(start, titel = 'Ort wählen') {
  return new Promise(ok => {
    let erg = null; const bisher = document.body.dataset.tab; aktionen.zeigeKarte();
    const b = ebene(() => { modusAus(); if (bisher !== 'karte') aktionen.tab(bisher); ok(erg); });
    modusAn({}, `<p>${h(titel)}: Karte unter das Kreuz schieben.</p><div class="reihe"><button type="button" class="knopf" data-x="ab">Abbrechen</button><button type="button" class="knopf" data-x="gps">${sym('ort', 20)} Mein Standort</button><button type="button" class="knopf haupt" data-x="ok">Übernehmen</button></div>`);
    document.body.classList.add('fadenkreuz'); if (start) karte.setView(start, Math.max(karte.getZoom(), 17));
    $('#modus').onclick = async e => {
      const x = e.target.closest('[data-x]')?.dataset.x;
      if (x === 'ab') b.schliessen(); else if (x === 'ok') { erg = mitte(); b.schliessen(); }
      else if (x === 'gps') { const p = await position(); if (p) karte.setView(p.pos, 18); else melde('Kein Standort verfügbar.', 'fehler'); }
    };
  });
}

/** Zeichnet oder ändert eine Fläche/Linie → Punkte oder null */
export function zeichnen({ form = 'polygon', punkte = [], titel, farbe = '#e4002b', messung = false }) {
  return new Promise(ok => {
    let p = punkte.map(x => [...x]), erg = null; const verlauf = [];
    aktionen.zeigeKarte();
    const b = ebene(() => { modusAus(); zeichne(); ok(erg); });
    const merke = () => { verlauf.push(p.map(x => [...x])); if (verlauf.length > 60) verlauf.shift(); if (!messung) b.geaendert = true; };
    const min = form === 'polygon' ? 3 : 2;
    const neu = () => {
      const g = gruppe.zeichnung; g.clearLayers();
      if (p.length > 1) (form === 'polygon' && p.length > 2 ? L.polygon : L.polyline)(p, { color: farbe, weight: 4, fillOpacity: 0.1, interactive: false }).addTo(g);
      p.forEach((x, i) => {
        const m = L.marker(x, { draggable: true, zIndexOffset: 1000, icon: L.divIcon({ className: 'eckpunkt' + (i === p.length - 1 ? ' letzter' : ''), iconSize: [26, 26] }) });
        m.on('dragstart', merke).on('drag', ev => { p[i] = [ev.latlng.lat, ev.latlng.lng]; }).on('dragend', neu);
        m.on('click', async ev => { L.DomEvent.stop(ev); if (await frage('Punkt entfernen?', `Punkt ${i + 1} von ${p.length} löschen.`, 'Entfernen')) { merke(); p.splice(i, 1); neu(); } }); m.addTo(g);
      });
      const n = form === 'polygon' && p.length > 2 ? p.length : p.length - 1;
      for (let i = 0; i < n; i++) {
        const a = p[i], c = p[(i + 1) % p.length];
        L.marker([(a[0] + c[0]) / 2, (a[1] + c[1]) / 2], { icon: L.divIcon({ className: 'zwischenpunkt', iconSize: [22, 22], html: '+' }) }).on('click', ev => { L.DomEvent.stop(ev); merke(); p.splice(i + 1, 0, [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2]); neu(); }).addTo(g);
      }
      const m = laenge(p, form === 'polygon'), lg = m < 1000 ? `${Math.round(m)} m` : `${zahl(m / 1000, 2)} km`;
      $('#z-wert').textContent = form === 'polygon' ? `${p.length} Punkte · ${zahl(flaeche(p) / 1e4, 1)} ha · Umfang ${lg}` : `${p.length} Punkte · ${lg}`;
      $('#modus [data-x=ok]')?.toggleAttribute('disabled', p.length < min);
    };
    const setze = x => { merke(); p.push(x); neu(); };
    modusAn({ klick: setze }, `<p><b>${h(titel)}</b> <span id="z-wert"></span></p><p class="klein">Tippen setzt Punkte, Ziehen verschiebt, „+“ fügt ein.</p>
      <div class="reihe"><button type="button" class="knopf" data-x="undo" aria-label="Rückgängig">${sym('undo', 20)}</button><button type="button" class="knopf" data-x="gps">${sym('ort', 20)} GPS-Punkt</button><button type="button" class="knopf" data-x="ab">${messung ? 'Beenden' : 'Abbrechen'}</button>${messung ? '' : '<button type="button" class="knopf haupt" data-x="ok">Fertig</button>'}</div>`);
    if (p.length > 1) karte.fitBounds(p, { padding: [40, 40] }); neu();
    $('#modus').onclick = async e => {
      const x = e.target.closest('[data-x]')?.dataset.x;
      if (x === 'undo') { if (verlauf.length) { p = verlauf.pop(); neu(); } }
      else if (x === 'ab') b.abbrechen();
      else if (x === 'gps') { melde('Standort wird gemessen …'); const o = await position(15000); if (!o) return melde('Kein Standort verfügbar.', 'fehler'); if (o.genau > 25 && !(await frage('Ungenauer Standort', `Das GPS ist nur auf ±${Math.round(o.genau)} m genau. Punkt trotzdem setzen?`, 'Setzen'))) return; setze(o.pos); karte.panTo(o.pos); }
      else if (x === 'ok' && p.length >= min) {
        if (form === 'polygon' && kreuztSich(p) && !(await frage('Linien kreuzen sich', 'Die Grenze überschneidet sich selbst. Fläche und Grenzwarnung stimmen dann nicht.', 'Trotzdem speichern', 'Weiter zeichnen'))) return;
        erg = p; b.schliessen();
      }
    };
  });
}
const messen = () => zeichnen({ form: 'linie', titel: 'Entfernung messen', farbe: '#ffd400', messung: true });

// ---------- Ebenen ----------
let ebenenOffen = null;
function ebenenBlatt() {
  if (ebenenOffen) return ebenenOffen.schliessen();
  const a = ansicht(), arten = [...new Set(imRevier('ereignisse').map(e => e.wildart).filter(Boolean))].sort();
  const schalter = (n, t, an, hinweis = '') => `<label class="schalter"><span>${t}${hinweis ? `<small>${hinweis}</small>` : ''}</span><input type="checkbox" name="${n}" ${an ? 'checked' : ''}><i></i></label>`;
  const b = blatt({ titel: 'Karte und Ebenen', klasse: 'halb aufkarte', beiZu: () => { ebenenOffen = null; }, inhalt: `<form>
    <h3>Einrichtungen auf der Karte</h3>${Object.entries(EINRICHTUNG_GRUPPEN).map(([k, g]) => schalter('z_' + k, g.n, a.zeigen.includes(k), g.h || '')).join('')}
    <h3>Kartengrundlage</h3>${chips('karte', Object.entries(KARTEN).map(([k, v]) => [k, v.n]), a.karte)}
    <h3>Amtliche Grenzen</h3>${schalter('flur', 'Flurstücke', a.flur, 'sichtbar ab Zoomstufe 15, nur Bayern')}${schalter('gemarkung', 'Gemarkungsgrenzen', a.gemarkung)}
    <h3>Revier</h3>${schalter('wind', 'Wind-Ampel an den Sitzen', a.wind, 'auch ohne Windansicht: passt der aktuelle Wind zu deinen Bewertungen?')}${schalter('wege', 'Forst- und Rückewege', a.wege)}${schalter('ereignisse', 'Ereignisse', a.ereignisse)}
    <div class="zwei"><label class="feld"><span>Zeitraum</span>${wahl('zeitraum', [['30', 'Letzte 30 Tage'], ['90', 'Letzte 90 Tage'], ['365', 'Letzte 12 Monate'], ['jj', 'Aktuelles Jagdjahr'], ['alle', 'Alle']], a.zeitraum)}</label>
    <label class="feld"><span>Wildart</span>${wahl('wild', [['', 'Alle'], ...arten], a.wild)}</label></div></form>
    <button type="button" class="knopf breit" id="k-offline">${sym('laden')} Karte für unterwegs speichern</button>` });
  ebenenOffen = b;
  $('form', b.el).addEventListener('change', async e => {
    const f = e.currentTarget.elements; const neu = { karte: f.karte.value, zeitraum: f.zeitraum.value, wild: f.wild.value };
    for (const n of ['flur', 'gemarkung', 'wege', 'wind', 'ereignisse']) neu[n] = f[n].checked;
    neu.zeigen = Object.keys(EINRICHTUNG_GRUPPEN).filter(k => f['z_' + k].checked); neu.einrichtungen = neu.zeigen.length > 0;
    await setzeEinst('ansicht', neu); grundkarte(); zeichne(); if (neu.wind) windHolen();
  });
  $('#k-offline', b.el).onclick = () => offlineBlatt();
}

// ---------- Karten offline ----------
const spalte = (g, z) => Math.floor((g + 180) / 360 * 2 ** z);
const zeile = (b, z) => Math.floor((1 - Math.asinh(Math.tan(b * Math.PI / 180)) / Math.PI) / 2 * 2 ** z);
export const KARTEN_CACHE = 'jagdrevier-karten-1';
export const cacheAdresse = u => u.replace(/wmtsod\d\./, 'wmtsod.');
function kachelListe(auswahl, bis) {
  const r = aktivesRevier(), p = [...grenzen().flatMap(f => f.punkte), ...imRevier('einrichtungen').map(e => [e.lat, e.lng])];
  let b; if (p.length > 1) b = L.latLngBounds(p).pad(0.12); else b = L.latLng(r.mitte).toBounds(4000);
  const liste = [];
  for (const k of auswahl) for (let z = Math.max(11, k.min || 11); z <= Math.min(bis, k.max); z++)
    for (let x = spalte(b.getWest(), z); x <= spalte(b.getEast(), z); x++) for (let y = zeile(b.getNorth(), z); y <= zeile(b.getSouth(), z); y++) liste.push(k.url(z, x, y));
  return liste;
}
function offlineBlatt() {
  const r = aktivesRevier(); if (!r) return melde('Bitte zuerst ein Revier anlegen.');
  const opt = [['luft', 'Luftbild'], ['topo', 'Topographisch'], ['flur', 'Flurstücke']];
  const b = blatt({ titel: 'Karte für unterwegs', klasse: 'halb', inhalt: `<p>Lädt die Karten rund um „${h(r.name)}“ auf dieses Gerät. Danach funktioniert die Revierkarte auch ohne Empfang. Am besten im WLAN.</p><form>
    <h3>Karten</h3>${chips('k', opt, ['luft', 'topo'], true)}<h3>Genauigkeit</h3>${chips('z', [['17', 'Normal'], ['18', 'Fein'], ['19', 'Sehr fein']], '17')}</form><p id="o-menge"></p><progress id="o-stand" max="1" value="0" hidden></progress>`, fuss: '<button type="button" class="knopf haupt breit" id="o-los">Herunterladen</button>', beiZu: () => { abbruch = true; } });
  let abbruch = false, laeuft = false; const MAX = 6000;
  const liste = () => { const w = $$('[name=k]:checked', b.el).map(x => x.value), a = []; if (w.includes('luft')) a.push(KARTEN.luft, ZUSATZ.namen); if (w.includes('topo')) a.push(KARTEN.topo); if (w.includes('flur')) a.push(w.includes('topo') && !w.includes('luft') ? ZUSATZ.flurSchwarz : ZUSATZ.flurGelb); return kachelListe(a, Number($('[name=z]:checked', b.el).value)); };
  const rechne = () => { const n = liste().length; $('#o-menge', b.el).textContent = n > MAX ? `${zahl(n)} Kartenteile – das ist zu viel auf einmal. Bitte weniger Karten oder eine gröbere Stufe wählen.` : `${zahl(n)} Kartenteile, ungefähr ${zahl(Math.max(1, n * 0.016))} MB`; $('#o-los', b.el).disabled = !n || n > MAX || laeuft; };
  $('form', b.el).addEventListener('change', rechne); rechne();
  $('#o-los', b.el).onclick = async () => {
    const u = liste(), cache = await caches.open(KARTEN_CACHE); let i = 0, fertig = 0, fehler = 0; laeuft = true; rechne(); const s = $('#o-stand', b.el); s.hidden = false; s.max = u.length;
    await Promise.all(Array.from({ length: 6 }, async () => {
      while (i < u.length && !abbruch) {
        const a = u[i++], k = cacheAdresse(a);
        try { if (!(await cache.match(k))) { const x = await fetch(a, { mode: 'cors', cache: 'no-store' }); if (x.ok && !x.headers.get('X-Ersatz')) await cache.put(k, x); else fehler++; } } catch { fehler++; }
        s.value = ++fertig; if (fertig % 20 === 0) $('#o-menge', b.el).textContent = `${zahl(fertig)} von ${zahl(u.length)} geladen`;
      }
    }));
    laeuft = false; if (abbruch) return;
    $('#o-menge', b.el).textContent = fehler ? `Fertig, aber ${zahl(fehler)} Kartenteile fehlen. Noch einmal „Herunterladen“ holt nur die fehlenden.` : 'Fertig. Die Karte ist jetzt ohne Empfang verfügbar.'; $('#o-los', b.el).disabled = false;
    if (!fehler) melde('Karte gespeichert.');
  };
}
// Lage zur Reviergrenze, einmal je Sitz und Grenzverlauf gerechnet
let aussenG = '', aussenM = {};
export function istAussen(e) {
  const gl = grenzen(), g = gl.map(f => `${f.id}:${f.geaendert}`).join(); if (g !== aussenG) { aussenG = g; aussenM = {}; }
  const p = [e.lat, e.lng];
  return aussenM[`${e.lat},${e.lng}`] ??= gl.length > 0 && !gl.some(f => innen(p, f.punkte)) && gl.every(f => randabstand(p, f.punkte) > (f.genau || 0));
}
