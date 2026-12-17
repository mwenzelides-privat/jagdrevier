// Einstieg: Reiter, Plus-Menü, Ersteinrichtung
import { $, $$, h, sym, melde, blatt, blattOffen } from './hilfen.js';
import { oeffnen, beiAenderung, aktivesRevier, reviere, einst } from './daten.js';
import { EREIGNISSE } from './stamm.js';
import * as karte from './karte.js';
import { ereignisFormular, ereignisZeigen, tagebuch } from './ereignisse.js';
import { einrichtungFormular, einrichtungZeigen, einrichtungenListe } from './einrichtungen.js';
import { flaecheZeigen, flaecheArtWaehlen, ansitzHeute } from './flaechen.js';
import * as wb from './wildbret.js';
import { revierAuswertung, wildbretAuswertung, streckeCsv, verkaufCsv } from './auswertung.js';
import { mehrSeite, menue, reviereBlatt, revierFormular, sicherungBlatt, sicherungFaellig, preiseBlatt, installieren } from './mehr.js';
import { zeile, reiter, bilderLaden } from './bausteine.js';

const TABS = [['karte', 'karte', 'Karte'], ['revier', 'buch', 'Revier'], ['neu', 'plus', 'Eintragen'], ['wildbret', 'truhe', 'Wildbret'], ['mehr', 'mehr', 'Mehr']];
const z = { tab: 'karte', revier: 'tagebuch', wildbret: 'kammer', f: { tagebuch: {}, revierA: {}, truhe: {}, verkauf: {}, wildA: {} } };

export function geheZu(tab, unter) {
  z.tab = tab; if (unter) z[tab] = unter;
  document.body.dataset.tab = tab; zeige(); $('#seite').scrollTop = 0;
  if (tab === 'karte') setTimeout(karte.groesse, 30);
}
function zeige() {
  for (const b of $$('nav button')) b.toggleAttribute('aria-current', b.dataset.tab === z.tab);
  const s = $('#seite'); if (z.tab === 'karte') { s.innerHTML = ''; return; }
  const r = aktivesRevier(); let t = '';
  if (z.tab === 'revier') t = `<h2>${h(r?.name || 'Revier')}</h2>${reiter('r', [['tagebuch', 'Tagebuch'], ['einrichtungen', 'Einrichtungen'], ['auswertung', 'Auswertung']], z.revier)}${z.revier === 'tagebuch' ? tagebuch(z.f.tagebuch) : z.revier === 'einrichtungen' ? einrichtungenListe() : revierAuswertung(z.f.revierA)}`;
  if (z.tab === 'wildbret') t = `<h2>Wildbret</h2>${reiter('w', [['kammer', 'Kammer'], ['truhe', 'Truhe'], ['verkauf', 'Verkauf'], ['auswertung', 'Auswertung']], z.wildbret)}${{ kammer: () => wb.kammer(), truhe: () => wb.truhe(z.f.truhe), verkauf: () => wb.verkaufListe(z.f.verkauf), auswertung: () => wildbretAuswertung(z.f.wildA) }[z.wildbret]()}`;
  if (z.tab === 'mehr') t = `<h2>Mehr</h2>${mehrSeite()}`;
  s.innerHTML = `<div class="breite">${t}</div>`; bilderLaden(s); wb.auswahlLeiste();
}

// ---------- Plus-Menü ----------
export function plus(pos) {
  if (!aktivesRevier()) return willkommen();
  const l = pos && karte.lage(pos), ort = pos ? { lat: pos[0], lng: pos[1] } : {};
  const b = blatt({ titel: pos ? 'Hier eintragen' : 'Eintragen', klasse: 'halb', inhalt: `${l ? `<p class="${l.stufe}">${h(l.text)}</p>` : ''}<div class="raster">${Object.entries(EREIGNISSE).map(([k, v]) => `<button type="button" data-e="${k}" style="--f:${v.farbe}">${sym(v.symbol, 28)}<span>${h(v.n)}</span></button>`).join('')}</div><div class="liste">${zeile({ id: 'einrichtung', symbol: 'kanzel', titel: 'Einrichtung setzen', unter: 'Kanzel, Leiter, Kirrung, Salzlecke …' })}${zeile({ id: 'flaeche', symbol: 'stift', titel: 'Grenze oder Fläche einzeichnen' })}</div>` });
  b.el.addEventListener('click', async e => {
    const k = e.target.closest('[data-e]')?.dataset.e, i = e.target.closest('.zeile')?.dataset.id; if (!k && !i) return;
    const { naechsteEinrichtung } = await import('./bausteine.js'); await b.schliessen();
    if (k) ereignisFormular(null, { art: k, ...ort, einrichtungId: pos ? naechsteEinrichtung(pos)?.id : undefined });
    if (i === 'einrichtung') einrichtungFormular(null, ort); if (i === 'flaeche') flaecheArtWaehlen();
  });
}
function willkommen() {
  const b = blatt({ titel: 'Willkommen', klasse: 'halb', inhalt: `<p>Lege zuerst dein Revier an. Danach zeichnest du die Grenze ein und setzt deine Einrichtungen.</p><div class="liste">${zeile({ id: 'neu', symbol: 'plus', titel: 'Revier anlegen' })}${zeile({ id: 'laden', symbol: 'laden', titel: 'Daten laden', unter: 'Sicherung oder Übernahmedatei' })}</div>` });
  b.el.addEventListener('click', async e => { const i = e.target.closest('.zeile')?.dataset.id; if (!i) return; await b.schliessen(); if (i === 'neu') revierFormular(); else sicherungBlatt(); });
}

// ---------- Klicks auf den Seiten ----------
const OEFFNE = { ereignis: ereignisZeigen, einrichtung: einrichtungZeigen, flaeche: flaecheZeigen, stueck: wb.stueckZeigen, packung: wb.packungZeigen, verkauf: wb.verkaufZeigen, menue };
const TUE = {
  neu: () => plus(), installieren, angebot: wb.angebotSchreiben, einrichtung: () => einrichtungFormular(), aeltere: () => { z.f.tagebuch.max = (z.f.tagebuch.max || 120) + 200; zeige(); },
  stueckneu: () => wb.stueckFormular(), befund: d => wb.befund(d.st), zerlegen: d => wb.zerlegen(d.st), ganz: d => wb.verkaufFormular({ stueck: d.st }), preise: preiseBlatt,
  pmehr: wb.auswahlMehr, pverkauf: wb.auswahlVerkaufen, verkauf: () => wb.verkaufFormular(), offen: () => { z.f.verkauf.offen = !z.f.verkauf.offen; zeige(); },
  csvstrecke: () => streckeCsv(z.f.revierA), csvverkauf: () => verkaufCsv(z.f.wildA),
};
function verbinde() {
  $('nav').innerHTML = TABS.map(([k, s, n]) => `<button type="button" data-tab="${k}">${sym(s, 24)}<span>${n}</span></button>`).join('');
  $('nav').onclick = e => { const t = e.target.closest('button')?.dataset.tab; if (t === 'neu') plus(); else if (t) geheZu(t); };
  const s = $('#seite');
  s.addEventListener('click', e => {
    const x = e.target.closest('[data-x]'), r = e.target.closest('[data-r]'), w = e.target.closest('[data-w]'), m = e.target.closest('[data-m]'), i = e.target.closest('[data-id]');
    if (r) { z.revier = r.dataset.r; zeige(); } else if (w) { z.wildbret = w.dataset.w; zeige(); } else if (m) menue(m.dataset.m); else if (x) TUE[x.dataset.x]?.(x.dataset); else if (i) OEFFNE[i.dataset.art]?.(i.dataset.id);
  });
  s.addEventListener('change', e => {
    const n = e.target.name, v = e.target.value;
    if (e.target.dataset.pack) return wb.packWaehlen(e.target.dataset.pack, e.target.checked);
    if (n === 'tart') z.f.tagebuch.art = v; else if (n === 'fwild') z.f.truhe.wild = v; else if (n === 'flager') z.f.truhe.lager = v; else if (n === 'jj') (z.tab === 'revier' ? z.f.revierA : z.f.wildA).jj = v; else return; zeige();
  });
  let warte; s.addEventListener('input', e => { if (e.target.id !== 'suche') return; z.f.tagebuch.suche = e.target.value; clearTimeout(warte); warte = setTimeout(() => { const p = $('#suche').selectionStart; zeige(); const i = $('#suche'); if (i) { i.focus(); i.setSelectionRange(p, p); } }, 250); });
}

async function los() {
  if (localStorage.getItem('jagdrevier.nacht') === '1') document.documentElement.classList.add('nacht');
  try { await oeffnen(); } catch (e) { $('#start').innerHTML = `<p>Die Datenbank ließ sich nicht öffnen: ${h(e.message)}. Im privaten Modus speichert der Browser nichts. Bitte normal öffnen.</p>`; return; }
  verbinde();
  karte.starten({ ereignis: ereignisZeigen, einrichtung: einrichtungZeigen, flaeche: flaecheZeigen, ortsmenue: plus, revierWahl: () => reviere().length ? reviereBlatt() : willkommen(), ansitz: ansitzHeute, zeigeKarte: () => geheZu('karte'), tab: geheZu });
  beiAenderung(() => { zeige(); karte.zeichne(); });
  geheZu('karte'); $('#start').remove();
  if (!reviere().length) willkommen(); else if (sicherungFaellig() && !blattOffen()) melde(sicherungFaellig() + ' Unter „Mehr“ sichern.');
  addEventListener('online', () => karte.windHolen(true)); document.addEventListener('visibilitychange', () => { if (!document.hidden) karte.windHolen(); });
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || new URLSearchParams(location.search).has('sw'))) {
    const hatte = !!navigator.serviceWorker.controller; navigator.serviceWorker.register('sw.js').catch(() => {});
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (hatte) melde('Neue Version geladen. Beim nächsten Öffnen ist sie aktiv.'); });
  }
}
los();
