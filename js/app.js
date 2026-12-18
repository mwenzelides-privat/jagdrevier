// Einstieg: Reiter, Plus-Menü, Ersteinrichtung
import { $, $$, h, sym, melde, blatt, blattOffen } from './hilfen.js';
import { eingerichtet as driveBereit } from './drive.js';
import { oeffnen, beiAenderung, aktivesRevier, reviere, setzeEinst } from './daten.js';
import { EREIGNISSE } from './stamm.js';
import * as karte from './karte.js';
import { ereignisFormular, ereignisZeigen, tagebuch } from './ereignisse.js';
import { einrichtungFormular, einrichtungZeigen, einrichtungenListe } from './einrichtungen.js';
import { flaecheZeigen, flaecheArtWaehlen } from './flaechen.js';
import { windAnsicht, windNeu, windListe, wetterSeite, wetterMitte, wetterTermin, wetterKlick, windAufKarte, windJetzt } from './wind.js';
import { bewertungFormular, windUebersicht } from './bewertung.js';
import { kontrollBlatt } from './kontrolle.js';
import { abgleichStarten, abgleichBlatt } from './abgleich.js';
import * as wb from './wildbret.js';
import { revierAuswertung, wildbretAuswertung, streckeCsv, verkaufCsv } from './auswertung.js';
import { scheinBestaetigen, mehrSeite, menue, reviereBlatt, revierFormular, sicherungBlatt, sicherungFaellig, preiseBlatt, installieren } from './mehr.js';
import { zeile, reiter, bilderLaden, revierKnoepfe, intervallHinweis, scheinHinweis } from './bausteine.js';

const TABS = [['karte', 'karte', 'Karte'], ['wetter', 'wetter', 'Wetter'], ['revier', 'buch', 'Revier'], ['neu', 'plus', 'Eintragen'], ['wildbret', 'truhe', 'Wildbret'], ['mehr', 'mehr', 'Mehr']];
const z = { tab: 'karte', revier: 'tagebuch', wildbret: 'kammer', f: { tagebuch: {}, revierA: {}, truhe: {}, verkauf: {}, wildA: {} } };

export function geheZu(tab, unter) {
  z.tab = tab; if (unter) z[tab] = unter;
  document.body.dataset.tab = tab; zeige(); $('#seite').scrollTop = 0;
  if (tab === 'karte') setTimeout(karte.groesse, 30);
}
/** Baut die Seite neu auf, wenn dieser Reiter offen ist */
export const seiteNeu = tab => { if (z.tab === tab) zeige(); };
function zeige() {
  for (const b of $$('nav button')) b.toggleAttribute('aria-current', b.dataset.tab === z.tab);
  const s = $('#seite'); if (z.tab === 'karte') { s.innerHTML = ''; return; }
  const r = aktivesRevier(); let t = '';
  if (z.tab === 'wetter') t = `<h2>Wetter</h2>${wetterSeite()}`;
  if (z.tab === 'revier') t = `<h2>Revier</h2>${reiter('r', [['tagebuch', 'Tagebuch'], ['einrichtungen', 'Einrichtungen'], ['auswertung', 'Auswertung']], z.revier)}${z.revier === 'auswertung' ? '' : scheinHinweis(r, undefined, { knopf: true }) + intervallHinweis(r)}${z.revier === 'tagebuch' ? tagebuch(z.f.tagebuch) : z.revier === 'einrichtungen' ? einrichtungenListe() : revierAuswertung(z.f.revierA)}`;
  if (z.tab === 'wildbret') t = `<h2>Wildbret</h2>${reiter('w', [['kammer', 'Kammer'], ['truhe', 'Truhe'], ['verkauf', 'Verkauf'], ['auswertung', 'Auswertung']], z.wildbret)}${{ kammer: () => wb.kammer(), truhe: () => wb.truhe(z.f.truhe), verkauf: () => wb.verkaufListe(z.f.verkauf), auswertung: () => wildbretAuswertung(z.f.wildA) }[z.wildbret]()}`;
  if (z.tab === 'mehr') t = `<h2>Mehr</h2>${mehrSeite()}`;
  s.innerHTML = `<div class="breite"><div class="reviere oben" role="group" aria-label="Revier wechseln">${revierKnoepfe()}</div>${t}</div>`; bilderLaden(s); wb.auswahlLeiste(); if (z.tab === 'wetter') wetterMitte(s);
}

/** Revierknopf: anderes Revier wählen, oder beim aktiven Revier zur Karte und das ganze Revier zeigen */
async function zumRevier(id) {
  if (!id) return reviere().length ? reviereBlatt() : willkommen();
  if (aktivesRevier()?.id !== id) { await setzeEinst('revier', id); if (z.tab !== 'karte') return; }
  geheZu('karte'); setTimeout(karte.zeigeRevier, 60);
}

// ---------- Plus-Menü ----------
export function plus(pos) {
  if (!aktivesRevier()) return willkommen();
  const l = pos && karte.lage(pos), ort = pos ? { lat: pos[0], lng: pos[1] } : {};
  const b = blatt({ titel: pos ? 'Hier eintragen' : 'Eintragen', klasse: 'halb', inhalt: `${l ? `<p class="${l.stufe}">${h(l.text)}</p>` : ''}<div class="raster">${Object.entries(EREIGNISSE).map(([k, v]) => `<button type="button" data-e="${k}" style="--f:${v.farbe}">${sym(v.symbol, 28)}<span>${h(v.n)}</span></button>`).join('')}</div><div class="liste">${zeile({ id: 'einrichtung', symbol: 'kanzel', titel: 'Einrichtung setzen', unter: 'Kanzel, Leiter, Kirrung, Salzlecke …' })}${zeile({ id: 'bewertung', symbol: 'stern', titel: 'Sitz bewerten', unter: 'Welcher Wind passt hier?' })}${zeile({ id: 'flaeche', symbol: 'stift', titel: 'Grenze oder Fläche einzeichnen' })}</div>` });
  b.el.addEventListener('click', async e => {
    const k = e.target.closest('[data-e]')?.dataset.e, i = e.target.closest('.zeile')?.dataset.id; if (!k && !i) return;
    const { naechsteEinrichtung } = await import('./bausteine.js'); await b.schliessen();
    if (k) ereignisFormular(null, { art: k, ...ort, einrichtungId: pos ? naechsteEinrichtung(pos)?.id : undefined });
    if (i === 'einrichtung') einrichtungFormular(null, ort); if (i === 'flaeche') flaecheArtWaehlen(); if (i === 'bewertung') bewertungFormular();
  });
}
function willkommen() {
  const b = blatt({ titel: 'Willkommen', klasse: 'halb', inhalt: `<p>Lege zuerst dein Revier an. Danach zeichnest du die Grenze ein und setzt deine Einrichtungen.</p><div class="liste">${zeile({ id: 'neu', symbol: 'plus', titel: 'Revier anlegen' })}${zeile({ id: 'laden', symbol: 'laden', titel: 'Daten laden', unter: 'Sicherung oder Übernahmedatei' })}${driveBereit() ? zeile({ id: 'drive', symbol: 'wolke', titel: 'Von meinem anderen Gerät holen', unter: 'über Google Drive' }) : ''}</div>` });
  b.el.addEventListener('click', async e => { const i = e.target.closest('.zeile')?.dataset.id; if (!i) return; await b.schliessen(); if (i === 'neu') revierFormular(); else if (i === 'drive') abgleichBlatt(); else sicherungBlatt(); });
}

// ---------- Klicks auf den Seiten ----------
const OEFFNE = { ereignis: ereignisZeigen, einrichtung: einrichtungZeigen, flaeche: flaecheZeigen, stueck: wb.stueckZeigen, packung: wb.packungZeigen, verkauf: wb.verkaufZeigen, menue };
const TUE = {
  scheinok: d => scheinBestaetigen(d.schein),
  neu: () => plus(), installieren, angebot: wb.angebotSchreiben, einrichtung: () => einrichtungFormular(), aeltere: () => { z.f.tagebuch.max = (z.f.tagebuch.max || 120) + 200; zeige(); },
  bewerten: () => bewertungFormular(), windueb: () => windUebersicht(z.tab === 'wetter' ? windJetzt() : undefined), windkarte: windAufKarte, kontrolle: kontrollBlatt,
  stueckneu: () => wb.stueckFormular(), befund: d => wb.befund(d.st), zerlegen: d => wb.zerlegen(d.st), ganz: d => wb.verkaufFormular({ stueck: d.st }), preise: preiseBlatt,
  pmehr: wb.auswahlMehr, pverkauf: wb.auswahlVerkaufen, verkauf: () => wb.verkaufFormular(), offen: () => { z.f.verkauf.offen = !z.f.verkauf.offen; zeige(); },
  csvstrecke: () => streckeCsv(z.f.revierA), csvverkauf: () => verkaufCsv(z.f.wildA),
};
function verbinde() {
  $('nav').innerHTML = TABS.map(([k, s, n]) => `<button type="button" data-tab="${k}">${sym(s, 24)}<span>${n}</span></button>`).join('');
  $('nav').onclick = e => { const t = e.target.closest('button')?.dataset.tab; if (t === 'neu') plus(); else if (t) geheZu(t); };
  const s = $('#seite');
  s.addEventListener('click', e => {
    if (z.tab === 'wetter' && wetterKlick(e)) return;
    const x = e.target.closest('[data-x]'), r = e.target.closest('[data-r]'), w = e.target.closest('[data-w]'), m = e.target.closest('[data-m]'), i = e.target.closest('[data-id]'), rv = e.target.closest('[data-revier]');
    if (rv) zumRevier(rv.dataset.revier); else if (r) { z.revier = r.dataset.r; zeige(); } else if (w) { z.wildbret = w.dataset.w; zeige(); } else if (m) menue(m.dataset.m); else if (x) TUE[x.dataset.x]?.(x.dataset); else if (i) OEFFNE[i.dataset.art]?.(i.dataset.id);
  });
  s.addEventListener('change', e => {
    const n = e.target.name, v = e.target.value;
    if (e.target.dataset.pack) return wb.packWaehlen(e.target.dataset.pack, e.target.checked);
    if (n === 'wann') return wetterTermin(v);
    if (n === 'tart') z.f.tagebuch.art = v; else if (n === 'fwild') z.f.truhe.wild = v; else if (n === 'flager') z.f.truhe.lager = v; else if (n === 'jj') (z.tab === 'revier' ? z.f.revierA : z.f.wildA).jj = v; else return; zeige();
  });
  let warte; s.addEventListener('input', e => { if (e.target.id !== 'suche') return; z.f.tagebuch.suche = e.target.value; clearTimeout(warte); warte = setTimeout(() => { const p = $('#suche').selectionStart; zeige(); const i = $('#suche'); if (i) { i.focus(); i.setSelectionRange(p, p); } }, 250); });
}

async function los() {
  if (localStorage.getItem('jagdrevier.nacht') === '1') document.documentElement.classList.add('nacht');
  try { await oeffnen(); } catch (e) { $('#start').innerHTML = `<p>Die Datenbank ließ sich nicht öffnen: ${h(e.message)}. Im privaten Modus speichert der Browser nichts. Bitte normal öffnen.</p>`; return; }
  verbinde();
  $('#k-ohne').onclick = () => { const b = blatt({ titel: 'Grenze fehlt', klasse: 'halb', inhalt: `<p>Hast du einen Nachtrag oder eine Sicherung mit der Grenze, lade sie hier. Sonst kannst du die Grenze selbst zeichnen oder eine Kartendatei (GeoJSON, KML, GPX) übernehmen.</p><button type="button" class="knopf haupt breit" data-o="sicherung">Nachtrag oder Sicherung laden</button><button type="button" class="knopf breit" data-o="grenzen">Grenze zeichnen oder Kartendatei</button>` }); b.el.addEventListener('click', async e => { const o = e.target.closest('[data-o]')?.dataset.o; if (o) { await b.schliessen(); menue(o); } }); };
  karte.starten({ ereignis: ereignisZeigen, einrichtung: einrichtungZeigen, flaeche: flaecheZeigen, ortsmenue: plus, revier: zumRevier, wind: () => windAnsicht(), windNeu, zeigeKarte: () => geheZu('karte'), tab: geheZu });
  beiAenderung(() => { zeige(); karte.zeichne(); windListe(); });
  await abgleichStarten(); geheZu('karte'); $('#start').remove();
  if (!reviere().length) willkommen(); else if (sicherungFaellig() && !blattOffen()) melde(sicherungFaellig() + ' Unter „Mehr“ sichern.');
  addEventListener('online', () => { karte.windHolen(true); seiteNeu('wetter'); }); document.addEventListener('visibilitychange', () => { if (!document.hidden) { karte.windHolen(); seiteNeu('wetter'); } });
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || new URLSearchParams(location.search).has('sw'))) {
    const hatte = !!navigator.serviceWorker.controller; navigator.serviceWorker.register('sw.js').catch(() => {});
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (!hatte) return; if (!blattOffen() && !document.body.classList.contains('modus') && !document.querySelector('dialog[open]')) return location.reload(); melde('Neue Version geladen. Beim nächsten Öffnen ist sie aktiv.'); });
  }
}
los();
