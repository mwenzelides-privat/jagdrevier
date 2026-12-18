// Datenhaltung: IndexedDB auf dem Gerät. Alles funktioniert ohne Netz.
// Jeder Datensatz: {id, geaendert (ms), geloescht?}. Gelöschtes bleibt als Merker erhalten, damit ein Abgleich
// zwischen Geräten (Sicherung laden, Google Drive) gelöschte Einträge nicht wiederbelebt.
import { uid, heute, jagdjahr, plusMonate } from './hilfen.js';
import { PREISE_START, HALTBAR_START, wildart, TEILE, GANZ } from './stamm.js';

export const TABELLEN = ['reviere', 'flaechen', 'einrichtungen', 'ereignisse', 'stuecke', 'packungen', 'verkaeufe', 'kunden', 'lager', 'einst', 'bewertungen'];
/** Einstellungen, die nur für dieses Gerät gelten und nicht abgeglichen werden */
export const NUR_HIER = new Set(['revier', 'gesichert', 'ansicht']);
const NAME = 'jagdrevier';
let db;
/** Alle Datensätze im Arbeitsspeicher (Fotos bleiben in der Datenbank) */
export const D = Object.fromEntries(TABELLEN.map(t => [t, new Map()]));

const versprechen = r => new Promise((ok, fehler) => { r.onsuccess = () => ok(r.result); r.onerror = () => fehler(r.error); });
const abschluss = t => new Promise((ok, fehler) => { t.oncomplete = () => ok(); t.onerror = () => fehler(t.error); t.onabort = () => fehler(t.error || new Error('Speichern abgebrochen')); });

export async function oeffnen() {
  const r = indexedDB.open(NAME, 2);
  r.onupgradeneeded = () => { for (const t of [...TABELLEN, 'fotos', 'geraet']) if (!r.result.objectStoreNames.contains(t)) r.result.createObjectStore(t, { keyPath: 'id' }); };
  db = await versprechen(r);
  db.onversionchange = () => db.close();
  await allesLaden();
  navigator.storage?.persist?.().catch(() => {});
}
/** Ältere Bezeichnung „Blatt“ heißt jetzt „Vorderlauf“ */
function angleichen(t, x) {
  const u = s => s?.replace(/^Blatt\b/, 'Vorderlauf');
  if (t === 'packungen') return { ...x, teil: u(x.teil) };
  if (t === 'verkaeufe') return { ...x, positionen: (x.positionen || []).map(p => ({ ...p, teil: u(p.teil), bez: u(p.bez) })) };
  if (t === 'einst' && x.id === 'preise' && x.wert?.werte) return { ...x, wert: { ...x.wert, werte: Object.fromEntries(Object.entries(x.wert.werte).map(([g, a]) => [g, Object.fromEntries(Object.entries(a).map(([w, p]) => [w, Object.fromEntries(Object.entries(p).map(([k, v]) => [u(k), v]))]))])) } };
  return x;
}
async function allesLaden() {
  const t = db.transaction(TABELLEN);
  await Promise.all(TABELLEN.map(async n => { const a = await versprechen(t.objectStore(n).getAll()); D[n].clear(); for (const x of a) D[n].set(x.id, angleichen(n, x)); }));
}

const hoerer = new Set();
/** Meldet f bei jeder Änderung; gibt eine Funktion zum Abmelden zurück */
export const beiAenderung = f => { hoerer.add(f); return () => hoerer.delete(f); };
const melden = () => { for (const f of hoerer) f(); };
// Ist die App zweimal offen, zieht das andere Fenster nach. Sonst überschriebe es Neues mit altem Stand.
const funk = 'BroadcastChannel' in self ? new BroadcastChannel('jagdrevier') : null;
if (funk) funk.onmessage = async () => { if (db) { await allesLaden(); melden(); } };

/** Speichert mehrere Datensätze in einem Zug: [['stuecke', {...}], ...] – alles oder nichts. */
export async function speichereAlle(paare) {
  if (!paare.length) return;
  const jetzt = Date.now();
  // Immer jünger als der bisherige Stand, auch wenn die Uhr eines anderen Geräts vorgeht
  const neu = paare.map(([t, x]) => { const id = x.id || uid(); return [t, { ...x, id, geaendert: Math.max(jetzt, (D[t].get(id)?.geaendert || 0) + 1) }]; });
  const t = db.transaction([...new Set(neu.map(p => p[0]))], 'readwrite');
  for (const [n, x] of neu) t.objectStore(n).put(x);
  await abschluss(t);
  for (const [n, x] of neu) D[n].set(x.id, x);
  melden(); funk?.postMessage(1);
  return neu.map(p => p[1]);
}
/** Übernimmt Datensätze eines anderen Geräts unverändert, also mit deren Zeitstempel */
export async function uebernehmen(paare) {
  if (!paare.length) return;
  const t = db.transaction([...new Set(paare.map(p => p[0]))], 'readwrite');
  for (const [n, x] of paare) t.objectStore(n).put(x);
  await abschluss(t);
  for (const [n, x] of paare) D[n].set(x.id, angleichen(n, x));
  melden(); funk?.postMessage(1);
}
/** Merkwerte nur dieses Geräts: weder in der Sicherung noch im Abgleich */
export const geraetHolen = async id => (await versprechen(db.transaction('geraet').objectStore('geraet').get(id)))?.wert;
export async function geraetSetzen(id, wert) { const t = db.transaction('geraet', 'readwrite'); t.objectStore('geraet').put({ id, wert }); await abschluss(t); }
export const speichere = async (tabelle, x) => (await speichereAlle([[tabelle, x]]))[0];
export const loesche = (tabelle, id) => speichereAlle([[tabelle, { ...D[tabelle].get(id), geloescht: true }]]);

export const alle = t => [...D[t].values()].filter(x => !x.geloescht);
export const hole = (t, id) => { const x = id && D[t].get(id); return x && !x.geloescht ? x : undefined; };
export const einst = (id, standard) => D.einst.get(id)?.wert ?? standard;
export const setzeEinst = (id, wert) => speichere('einst', { id, wert });

// ---------- Reviere ----------
export const reviere = () => alle('reviere').sort((a, b) => a.name.localeCompare(b.name, 'de'));
export const aktivesRevier = () => hole('reviere', einst('revier')) || reviere()[0];
export const imRevier = (t, rid = aktivesRevier()?.id) => alle(t).filter(x => x.revierId === rid);

// ---------- Fotos ----------
export async function fotoSpeichern(blob, id = uid()) {
  const t = db.transaction('fotos', 'readwrite'); t.objectStore('fotos').put({ id, blob, geaendert: Date.now() }); await abschluss(t); return id;
}
export const fotoHolen = async id => (await versprechen(db.transaction('fotos').objectStore('fotos').get(id)))?.blob;
export async function fotosLoeschen(ids) { if (!ids.length) return; const t = db.transaction('fotos', 'readwrite'); for (const id of ids) t.objectStore('fotos').delete(id); await abschluss(t); }
export const fotoIds = () => versprechen(db.transaction('fotos').objectStore('fotos').getAllKeys());
export const fotosNeu = () => { melden(); funk?.postMessage(1); };
export const fotoAnzahl = () => versprechen(db.transaction('fotos').objectStore('fotos').count());
/** Verkleinert ein Kamerabild auf höchstens 1600 Bildpunkte und speichert es. */
export async function fotoAufnehmen(datei) {
  const bild = await createImageBitmap(datei, { imageOrientation: 'from-image' });
  const f = Math.min(1, 1600 / Math.max(bild.width, bild.height));
  const c = document.createElement('canvas'); c.width = Math.round(bild.width * f); c.height = Math.round(bild.height * f);
  c.getContext('2d').drawImage(bild, 0, 0, c.width, c.height); bild.close();
  const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.82));
  if (!blob) throw new Error('Das Bild konnte nicht gelesen werden.');
  return fotoSpeichern(blob);
}

// ---------- Nummern ----------
/** Laufende Nummer je Jagdjahr, z. B. 26-003 (Jagdjahr 2026/27, drittes Stück) */
export function naechsteNummer(tabelle, tag, vorsatz = '') {
  const praefix = `${vorsatz}${String(jagdjahr(tag)).slice(2)}-`;
  let max = 0;
  for (const x of D[tabelle].values()) if (x.nr?.startsWith(praefix)) max = Math.max(max, Number(x.nr.slice(praefix.length)) || 0);
  return praefix + String(max + 1).padStart(3, '0');
}
export function naechstePackung(stueck) {
  let max = 0;
  for (const p of D.packungen.values()) if (p.stueckId === stueck.id) max = Math.max(max, Number(p.nr.split('-').pop()) || 0);
  return max + 1;
}

// ---------- Wildbret: Regeln ----------
export const preise = () => einst('preise') || PREISE_START();
/** Preisliste, nach der der Bestand bewertet und vorgeschlagen wird */
export const standardListe = (p = preise()) => p.gruppen.find(g => g.id === p.standard) || p.gruppen[0];
export const haltbar = () => ({ ...HALTBAR_START, ...einst('haltbar', {}) });
export const preisSchluessel = (teil, knochen) => teil === GANZ ? GANZ : `${teil}|${knochen ? 'm' : 'o'}`;
/** Preis je kg oder null, wenn keiner hinterlegt ist */
export const preisFuer = (gruppe, art, teil, knochen, p = preise()) => p.werte[gruppe]?.[art]?.[preisSchluessel(teil, knochen)] ?? null;
export function mhd(art, teil, eingefroren) {
  const m = haltbar(); const t = TEILE.find(x => x.n === teil);
  return plusMonate(eingefroren, t?.kurz ? m.kurz : (m[art] ?? m.standard));
}
/** Darf dieses Stück verarbeitet und abgegeben werden? → Grund der Sperre oder '' */
export function sperre(st) {
  if (st.trichinen === 'positiv') return 'Trichinen nachgewiesen – nicht verwertbar';
  if (st.caesium > 600) return 'Cäsium über dem Grenzwert';
  if (wildart(st.wildart)?.trichinen && st.trichinen !== 'negativ') return 'Trichinenbefund fehlt';
  if (st.status === 'verworfen') return 'Stück wurde verworfen';
  return '';
}
export const packungenVon = id => alle('packungen').filter(p => p.stueckId === id);
export const kundeName = id => hole('kunden', id)?.name || 'Ohne Namen';
export const bestand = () => alle('packungen').filter(p => p.status === 'bestand' || p.status === 'reserviert');
/** Erlöse eines Stücks: Summe aller Verkaufspositionen, die zu ihm gehören */
export function erloesVon(stueckId) {
  let s = 0;
  for (const v of alle('verkaeufe')) for (const p of v.positionen) if (p.stueckId === stueckId) s += p.betrag;
  return s;
}

// ---------- Sicherung ----------
const base64 = blob => new Promise((ok, f) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => f(r.error); r.readAsDataURL(blob); });
export async function sicherung(version, mitFotos = true) {
  const s = { format: 'jagdrevier', formatVersion: 1, version, erstellt: new Date().toISOString(), tabellen: {}, fotos: [] };
  for (const t of TABELLEN) s.tabellen[t] = [...D[t].values()];
  if (mitFotos) {
    const ids = await versprechen(db.transaction('fotos').objectStore('fotos').getAllKeys());
    for (const id of ids) s.fotos.push({ id, daten: await base64(await fotoHolen(id)) });
  }
  return JSON.stringify(s);
}
/** Spielt eine Sicherung ein. Je Datensatz gewinnt der jüngere Stand; nichts wird blind überschrieben. */
export async function einspielen(textinhalt) {
  let s; try { s = JSON.parse(textinhalt); } catch { throw new Error('Die Datei ist keine gültige Sicherung.'); }
  if (s?.format !== 'jagdrevier' || !s.tabellen) throw new Error('Die Datei ist keine Sicherung dieser App.');
  if (s.formatVersion > 1) throw new Error('Die Sicherung stammt aus einer neueren Version. Bitte zuerst die App aktualisieren.');
  let neu = 0, aktualisiert = 0, gleich = 0;
  const t = db.transaction(TABELLEN, 'readwrite');
  for (const n of TABELLEN) for (const x of s.tabellen[n] || []) {
    if (!x || typeof x.id !== 'string' || (n === 'einst' && NUR_HIER.has(x.id))) continue;
    const da = D[n].get(x.id);
    if (!da) neu++; else if ((x.geaendert || 0) > (da.geaendert || 0)) aktualisiert++; else { gleich++; continue; }
    t.objectStore(n).put(x);
  }
  await abschluss(t);
  let fotos = 0;
  const da = new Set(await versprechen(db.transaction('fotos').objectStore('fotos').getAllKeys()));
  for (const f of s.fotos || []) {
    if (da.has(f.id) || !/^data:image\/(jpeg|png|webp);base64,/.test(f.daten)) continue;
    await fotoSpeichern(await (await fetch(f.daten)).blob(), f.id); fotos++;
  }
  await allesLaden(); melden(); funk?.postMessage(1);
  return { neu, aktualisiert, gleich, fotos };
}
export { heute };
