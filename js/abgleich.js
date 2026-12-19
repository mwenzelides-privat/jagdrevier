// Abgleich zwischen Handy und PC über dein Google Drive.
// Jedes Gerät schreibt nur seine eigene Datei („Stand …“) und liest die der anderen. So kann kein Gerät ein anderes
// überschreiben, auch wenn beide gleichzeitig abgleichen. Je Datensatz gewinnt der jüngere Stand.
// Fotos liegen einzeln im Ordner „Fotos“ und werden nur einmal übertragen.
import { $, h, sym, melde, blatt, frage, feld, text, datum, uhr, lokal, uid, zeitpunkt, kg } from './hilfen.js';
import { D, TABELLEN, NUR_HIER, alle, reviere, aktivesRevier, beiAenderung, uebernehmen, speichere, geraetHolen, geraetSetzen, fotoHolen, fotoSpeichern, fotoIds, fotosNeu } from './daten.js';
import { EINRICHTUNGEN, EREIGNISSE } from './stamm.js';
import { lebendig, hinweis, werte } from './bausteine.js';
import * as drive from './drive.js';
import { VERSION } from './version.js';
import { geheZu } from './app.js';

const FORMAT = 1;
const geraetName = () => new URLSearchParams(location.search).has('programm') ? 'PC (Programm)' : /Android/i.test(navigator.userAgent) ? 'Handy' : /iPhone|iPad/i.test(navigator.userAgent) ? 'iPhone' : 'PC (Browser)';
/** z: Merkwerte dieses Geräts. basis: Zeitstempel jedes Datensatzes beim letzten Abgleich */
let z = null, basis = {}, lauf = '', fehler = '';
const hoerer = new Set(), melden = () => { knopf(); for (const f of hoerer) f(); };

export const abgleichZuletzt = () => (z?.an && z.zuletzt) || 0;
const abgleichbar = (t, x) => !(t === 'einst' && NUR_HIER.has(x.id));
/** Wie viele Einträge dieses Geräts sind noch nicht in Drive? */
function offen() { let n = 0; for (const t of TABELLEN) for (const x of D[t].values()) if (abgleichbar(t, x) && (x.geaendert || 0) > (basis[`${t}/${x.id}`] ?? -1)) n++; return n; }
const eintraege = n => `${n} ${n === 1 ? 'Eintrag' : 'Einträge'}`;
export function abgleichText() {
  if (!drive.eingerichtet()) return 'noch nicht eingerichtet';
  if (!z?.an) return 'aus';
  if (lauf) return lauf;
  const n = offen(), l = z.zuletzt && lokal(new Date(z.zuletzt)), s = l ? `zuletzt ${l.slice(0, 10) === lokal().slice(0, 10) ? '' : datum(l) + ', '}${uhr(l)} Uhr` : 'noch nie abgeglichen';
  return n ? `${eintraege(n)} noch nicht übertragen · ${s}` : s;
}

// ---------- Verpacken ----------
const strom = (blob, s) => new Response(blob.stream().pipeThrough(s));
const packen = t => strom(new Blob([t]), new CompressionStream('gzip')).blob();
const entpacken = b => strom(b, new DecompressionStream('gzip')).text();
const pruefsumme = async t => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map(x => x.toString(16).padStart(2, '0')).join('');
const tabellen = () => Object.fromEntries(TABELLEN.map(t => [t, [...D[t].values()].filter(x => abgleichbar(t, x)).sort((a, b) => a.id < b.id ? -1 : 1)]));

// ---------- Zusammenführen ----------
const ohneZeit = x => JSON.stringify(Object.entries(x).filter(([k]) => k !== 'geaendert').sort());
async function zusammenfuehren(s) {
  const paare = [], doppelt = [];
  for (const t of TABELLEN) for (const x of Array.isArray(s[t]) ? s[t] : []) {
    if (!x || typeof x.id !== 'string' || !Number.isFinite(x.geaendert ?? 0) || !abgleichbar(t, x)) continue;
    const k = `${t}/${x.id}`, da = D[t].get(x.id), b = basis[k], neu = x.geaendert || 0, alt = da?.geaendert || 0, nehmen = !da || neu > alt;
    // Auf beiden Geräten geändert, seit sie zuletzt gleich waren: die ältere Fassung aufheben
    if (da && neu !== alt && b != null && neu > b && alt > b && ohneZeit(x) !== ohneZeit(da)) doppelt.push({ t, id: x.id, fassung: nehmen ? da : x });
    if (nehmen) paare.push([t, x]);
    if (nehmen || neu === alt) basis[k] = neu;
  }
  await uebernehmen(paare);
  if (doppelt.length) z.doppelt = [...doppelt, ...(z.doppelt || [])].slice(0, 20);
  return paare.length;
}

// ---------- Ablauf ----------
/** Gleicht ab. Ergebnis: {neu} oder null, wenn gerade ein anderes Fenster abgleicht. */
async function abgleichen() {
  return navigator.locks.request('jagdrevier-abgleich', { ifAvailable: true }, async l => {
    if (!l) return null;
    await laden(); if (!z.an) return null;
    lauf = 'wird abgeglichen …'; fehler = ''; melden();
    try {
      const dateien = await drive.liste('stand'), andere = []; let neu = 0;
      for (const d of dateien) {
        if (d.appProperties?.geraet === z.geraet) continue;
        const name = d.appProperties?.name || 'Gerät'; andere.push({ name, stand: d.modifiedTime });
        if (z.gesehen[d.id] === d.md5Checksum) continue;
        const b = await drive.lesen(d.id); let s;
        try { s = JSON.parse(await entpacken(b)); } catch { throw new Error(`Die Datei „${d.name}“ in Google Drive ist beschädigt.`); }
        if (s?.format !== 'jagdrevier-stand') throw new Error(`Die Datei „${d.name}“ gehört nicht zu dieser App.`);
        if (s.formatVersion > FORMAT) throw new Error(`„${name}“ hat eine neuere Version. Bitte Jagdrevier auf diesem Gerät aktualisieren.`);
        neu += await zusammenfuehren(s.tabellen || {}); z.gesehen[d.id] = d.md5Checksum;
      }
      z.andere = andere;
      // Eigenen Stand schreiben, wenn sich etwas geändert hat
      const t = tabellen(), summe = await pruefsumme(JSON.stringify(t)), meine = dateien.find(d => d.appProperties?.geraet === z.geraet);
      if (!meine || z.summe !== summe) {
        const paket = await packen(JSON.stringify({ format: 'jagdrevier-stand', formatVersion: FORMAT, version: VERSION, geraet: z.geraet, name: z.name, erstellt: new Date().toISOString(), tabellen: t }));
        const blob = new Blob([paket], { type: 'application/gzip' }), m = { jagdrevier: 'stand', geraet: z.geraet, name: z.name }, n = `Stand ${z.name.replace(/[\\/:*?"<>|]/g, '-')} ${z.geraet.slice(0, 4)}.json.gz`;
        if (meine) await drive.ersetzen(meine.id, m, n, blob); else await drive.anlegen(n, await drive.ordner('Jagdrevier', 'ordner'), m, blob);
        z.summe = summe;
      }
      for (const n of TABELLEN) for (const x of t[n]) basis[`${n}/${x.id}`] = x.geaendert || 0;
      z.zuletzt = Date.now(); await merken();
      await fotos();
      return { neu };
    } catch (e) {
      fehler = e instanceof drive.AnmeldungNoetig || e instanceof drive.KeinNetz ? '' : e.message; throw e;
    } finally { await merken().catch(() => {}); lauf = ''; melden(); }
  });
}
const mobilfunk = () => navigator.connection?.type === 'cellular';
async function fotos() {
  const bezug = new Set(['einrichtungen', 'ereignisse'].flatMap(t => alle(t).flatMap(x => x.fotos || []))), hier = new Set(await fotoIds());
  let hoch = [...bezug].filter(i => hier.has(i) && !z.fotos[i]), runter = [...bezug].filter(i => !hier.has(i)); z.fotosOffen = 0;
  if (!hoch.length && !runter.length) return;
  if (z.nurWlan && mobilfunk()) { z.fotosOffen = hoch.length + runter.length; return; }
  for (const d of await drive.liste('foto')) if (d.appProperties?.foto) z.fotos[d.appProperties.foto] = d.id;
  hoch = hoch.filter(i => !z.fotos[i]); runter = runter.filter(i => z.fotos[i]);
  const auf = [...hoch.map(i => [i, 1]), ...runter.map(i => [i, 0])], gesamt = auf.length, ziel = hoch.length ? await drive.ordner('Fotos', 'fotoordner', await drive.ordner('Jagdrevier', 'ordner')) : null;
  let n = 0, geholt = 0;
  const einer = async () => {
    for (let a; (a = auf.shift());) {
      const [i, rauf] = a; lauf = `Foto ${++n} von ${gesamt} …`; melden();
      if (rauf) { const b = await fotoHolen(i); if (b) z.fotos[i] = (await drive.anlegen(`${i}.jpg`, ziel, { jagdrevier: 'foto', foto: i }, new Blob([b], { type: 'image/jpeg' }))).id; }
      else try { await fotoSpeichern(new Blob([await drive.lesen(z.fotos[i])], { type: 'image/jpeg' }), i); geholt++; } catch (e) { if (e.status !== 404) throw e; delete z.fotos[i]; }
    }
  };
  try { await Promise.all([einer(), einer(), einer()]); } finally { auf.length = 0; if (geholt) fotosNeu(); }
}

// ---------- Merkwerte ----------
async function laden() {
  z = { geraet: '', name: geraetName(), gesehen: {}, fotos: {}, nurWlan: true, ...await geraetHolen('abgleich') }; basis = await geraetHolen('basis') || {};
  if (!z.geraet) { z.geraet = uid(); await merken(); }
}
async function merken() { await geraetSetzen('abgleich', z); await geraetSetzen('basis', basis); }
/** Ändert Merkwerte. Liest vorher neu, ein anderes Fenster kann inzwischen abgeglichen haben. Nicht während des eigenen Laufs, da ist z aktuell. */
async function aendern(f) { if (!lauf) await laden(); f(z); await merken(); melden(); }

// ---------- Selbsttätig ----------
let warte = 0, versucht = 0;
const beschaeftigt = () => document.body.classList.contains('modus') || !!$('.blatt.formular') || !!$('dialog[open]');
async function leise() {
  if (!z?.an || lauf || !navigator.onLine || !drive.verbunden()) return knopf();
  if (beschaeftigt()) return baldigst(15e3); // erst wenn kein Formular mehr offen ist
  versucht = Date.now(); try { await abgleichen(); } catch { /* steht am Knopf und im Blatt */ }
}
const baldigst = ms => { clearTimeout(warte); warte = setTimeout(leise, ms); };
export async function abgleichStarten() {
  await laden(); knopf(); $('#k-wolke').onclick = tippen;
  beiAenderung(() => { knopf(); if (z.an && !lauf && offen()) baldigst(6e3); });
  addEventListener('online', () => baldigst(2e3));
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - versucht > 60e3) baldigst(500); });
  setInterval(() => { if (!document.hidden) leise(); }, 180e3);
  if (z.an) { drive.vorbereiten().catch(() => {}); baldigst(800); }
}
/** Knopf auf der Karte: zeigt, ob alles übertragen ist */
function knopf() {
  const k = $('#k-wolke'); if (!k) return; k.hidden = !z?.an; if (k.hidden) return;
  const n = offen(), zu = !drive.verbunden(), art = lauf ? 'laeuft' : fehler ? 'fehler' : n ? 'wartet' : zu ? 'ruht' : 'fertig';
  if (k.dataset.art !== art) { k.dataset.art = art; k.innerHTML = `${sym('wolke', 24)}${{ wartet: '<b>!</b>', fehler: '<b>!</b>', fertig: '<b>✓</b>' }[art] || ''}`; }
  const t = `Abgleich: ${fehler || abgleichText()}${zu ? '. Tippen zum Verbinden' : ''}`; k.setAttribute('aria-label', t); k.title = t;
}
async function tippen() {
  if (lauf) return melde('Der Abgleich läuft gerade.');
  if (!navigator.onLine) return melde(offen() ? 'Kein Empfang. Deine Einträge sind hier gespeichert und werden später übertragen.' : 'Kein Empfang.');
  try {
    if (!drive.verbunden() && !(await verbinden())) return;
    const r = await abgleichen(); if (r) melde(r.neu ? `Abgeglichen: ${eintraege(r.neu)} übernommen.` : 'Alles auf dem gleichen Stand.');
  } catch (e) { melde(e.message, 'fehler'); }
}
async function verbinden() {
  await drive.anmelden(z.konto);
  const k = await drive.konto(), anders = !!z.konto && z.konto !== k;
  if (anders) {
    if (!(await frage('Anderes Google-Konto', `Bisher lief der Abgleich über ${z.konto}. Mit ${k} weitermachen? Deine Einträge bleiben auf diesem Gerät und werden auch dort abgelegt.`, 'Weitermachen'))) { drive.vergessen(); return false; }
  } else if (!z.konto && !/@(gmail|googlemail)\.com$/i.test(k) && !(await frage('Privates Konto?', `${k} sieht nicht nach einem privaten Google-Konto aus. Revierdaten, Kunden und Preise würden dort gespeichert.`, 'Trotzdem verwenden'))) { drive.vergessen(); return false; }
  await aendern(z => { if (anders) { Object.assign(z, { gesehen: {}, fotos: {}, summe: '' }); basis = {}; } z.konto = k; z.an = true; }); return true;
}

// ---------- Blatt ----------
const benennen = (t, x) => ({
  einrichtungen: () => `Einrichtung „${x.name || EINRICHTUNGEN[x.art]?.n}“`, ereignisse: () => `${EREIGNISSE[x.art]?.n || 'Ereignis'} vom ${datum(x.zeit)}`, stuecke: () => `Stück ${x.nr}`,
  packungen: () => `Packung ${x.nr} (${x.teil}, ${kg(x.gewicht)})`, verkaeufe: () => `Verkauf ${x.nr}`, kunden: () => `Kunde ${x.name}`, flaechen: () => `Fläche „${x.name || 'Reviergrenze'}“`, reviere: () => `Revier „${x.name}“`,
  lager: () => `Lagerort ${x.name}`, bewertungen: () => `Bewertung vom ${datum(x.zeit)}`, einst: () => ({ preise: 'Preise', haltbar: 'Haltbarkeit' })[x.id] || 'Einstellung',
})[t]?.() || 'Eintrag';
/** Nummern, die auf zwei Geräten ohne Netz doppelt vergeben wurden */
const doppelteNummern = () => ['stuecke', 'verkaeufe'].flatMap(t => { const n = new Map(); for (const x of alle(t)) n.set(x.nr, (n.get(x.nr) || 0) + 1); return [...n].filter(x => x[1] > 1).map(x => x[0]); });

function blattInhalt() {
  if (!drive.eingerichtet()) return hinweis('Die Anmeldung bei Google ist noch nicht eingerichtet. Bis dahin überträgst du Daten unter „Sicherung und Datenübernahme“.');
  if (!z.an) return `<p>Handy und PC halten sich gegenseitig auf dem gleichen Stand: Revier, Tagebuch, Bewertungen, Wildbret und Fotos. Draußen ohne Empfang arbeitest du normal weiter, übertragen wird später.</p><p>Gespeichert wird im Ordner „Jagdrevier“ in <b>deinem</b> Google Drive. Die App sieht dort nur ihre eigenen Dateien. Nimm auf allen Geräten dasselbe private Konto.</p>
    <button type="button" class="knopf haupt breit" data-x="an">${sym('wolke', 20)} Mit Google verbinden</button>`;
  const n = offen(), dop = doppelteNummern();
  return `${lauf ? hinweis(h(lauf)) : fehler ? hinweis(h(fehler), 'schlecht') : !drive.verbunden() ? hinweis('Google fragt nach einer Stunde neu nach. Einmal tippen genügt.') : n ? hinweis(`${eintraege(n)} noch nicht übertragen.`) : hinweis('Alles übertragen.', 'gut')}
    <button type="button" class="knopf haupt breit" data-x="los" ${lauf ? 'disabled' : ''}>${sym('wolke', 20)} Jetzt abgleichen</button>
    ${z.fotosOffen ? hinweis(`${z.fotosOffen === 1 ? '1 Foto wartet' : `${z.fotosOffen} Fotos warten`} auf WLAN.`) : ''}${dop.length ? hinweis(`Doppelt vergebene Nummern: ${dop.map(h).join(', ')}. Das passiert, wenn zwei Geräte ohne Empfang etwas anlegen.`) : ''}
    ${werte([['Konto', h(z.konto)], ['Dieses Gerät', h(z.name)], ['Zuletzt', z.zuletzt ? zeitpunkt(lokal(new Date(z.zuletzt))) : 'noch nie'], ...(z.andere || []).map(g => [g.name, 'Stand ' + zeitpunkt(lokal(new Date(g.stand)))])])}
    <label class="schalter"><span>Fotos nur im WLAN<small>gilt, wenn das Gerät die Verbindungsart verrät</small></span><input type="checkbox" name="wlan" ${z.nurWlan ? 'checked' : ''}><i></i></label>
    ${z.doppelt?.length ? `<h3>Auf zwei Geräten geändert</h3><p class="still">Es gilt die jüngere Fassung. Die andere ist hier aufgehoben.</p><div class="liste">${z.doppelt.map((d, i) => `<div class="zeile"><span class="zt"><b>${h(benennen(d.t, d.fassung))}</b><small>andere Fassung vom ${zeitpunkt(lokal(new Date(d.fassung.geaendert)))}${d.fassung.geloescht ? ' (dort gelöscht)' : ''}</small></span><button type="button" class="knopf" data-nimm="${i}">Nehmen</button></div>`).join('')}</div><button type="button" class="knopf breit" data-x="gut">Passt so, Liste leeren</button>` : ''}
    <div class="reihe"><button type="button" class="knopf" data-x="name">Gerät umbenennen</button><button type="button" class="knopf" data-x="aus">Abgleich ausschalten</button></div>`;
}
export function abgleichBlatt() {
  const leerVorher = !reviere().length;
  const b = lebendig({ titel: 'Abgleich mit Google Drive', klasse: 'halb', beiZu: () => hoerer.delete(b.neu) }, blattInhalt);
  hoerer.add(b.neu); if (drive.eingerichtet()) drive.vorbereiten().catch(() => {});
  b.el.addEventListener('change', async e => { if (e.target.name === 'wlan') { const an = e.target.checked; await aendern(z => { z.nurWlan = an; }); if (!an) leise(); } });
  b.el.addEventListener('click', async e => {
    const x = e.target.closest('[data-x]')?.dataset.x, i = e.target.closest('[data-nimm]')?.dataset.nimm;
    if (x === 'los') tippen();
    if (x === 'an') try {
      if (!(await verbinden())) return;
      await abgleichen(); if (leerVorher && reviere().length) { await b.schliessen(); geheZu('karte'); melde(`${aktivesRevier().name} ist da.`); }
    } catch (f) { melde(f.message, 'fehler'); }
    if (x === 'gut') await aendern(z => { z.doppelt = []; });
    if (i != null) {
      const d = z.doppelt[i]; if (!(await frage('Andere Fassung nehmen?', `${benennen(d.t, d.fassung)}: Die jetzige Fassung wird ersetzt und dafür hier aufgehoben.`, 'Nehmen'))) return;
      // Nach dem Neuladen über Art, id und Stand suchen, die Stelle in der Liste kann sich verschoben haben
      let da = false;
      await aendern(z => { const j = (z.doppelt || []).findIndex(e => e.t === d.t && e.id === d.id && e.fassung?.geaendert === d.fassung.geaendert); if (j >= 0) { z.doppelt.splice(j, 1, { ...d, fassung: D[d.t].get(d.id) }); da = true; } });
      if (da) await speichere(d.t, d.fassung); else melde('Diese Fassung ist inzwischen nicht mehr aufgehoben.', 'fehler');
    }
    if (x === 'aus' && await frage('Abgleich ausschalten?', 'Deine Einträge bleiben hier und in Google Drive. Dieses Gerät überträgt dann nichts mehr.', 'Ausschalten')) { drive.vergessen(); fehler = ''; await aendern(z => { z.an = false; }); }
    if (x === 'name') {
      const y = blatt({ titel: 'Gerät umbenennen', klasse: 'halb', inhalt: feld('Name', text('n', z.name, 'maxlength="30"')), fuss: '<button type="button" class="knopf haupt breit" data-j>Speichern</button>' });
      $('[data-j]', y.el).onclick = async () => { const n = $('[name=n]', y.el).value.trim(); if (n) await aendern(z => { z.name = n; z.summe = ''; }); await y.schliessen(); b.neu(); baldigst(1e3); };
    }
  });
}
