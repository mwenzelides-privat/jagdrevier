// Wind und Ansitzplanung: Windansicht auf der Karte, Vorhersage für sieben Tage, Rangliste der Sitze
import { $, $$, h, sym, melde, chips, datum, uhr, lokal, heute, tageSeit, zahl } from './hilfen.js';
import { aktivesRevier } from './daten.js';
import { EINRICHTUNGEN, WINDLANG, jagdintervall } from './stamm.js';
import { licht } from './himmel.js';
import { lichtTeil, wetterTeil, helligkeit, restText } from './jagdwetter.js';
import { wetter, stunde, GUETE } from './wetter.js';
import { zeile, pille, hinweis, leer, intervallHinweis, scheinHinweis, scheinKurz } from './bausteine.js';
import { windZeigen, springe, zeigeRevier, revierImBlick, istAussen, zeigeArt } from './karte.js';
import { eignung, note, WORT, ZEICHEN } from './eignung.js';
import { ereignisseBei, einrichtungZeigen } from './einrichtungen.js';
import { sitze, sitzName, windUebersicht } from './bewertung.js';
import { geheZu, seiteNeu } from './app.js';

const TAG = 864e5, STD = 36e5;
const wtag = d => d.toLocaleDateString('de-DE', { weekday: 'short' }).replace('.', '');
const tagName = d => { const t = lokal(d).slice(0, 10); return t === heute() ? 'Heute' : t === lokal(new Date(Date.now() + TAG)).slice(0, 10) ? 'Morgen' : wtag(d); };
const pfeil = (s, g = 30) => `<span class="pfeil" style="transform:rotate(${s.grad + 180}deg)">${sym('pfeil', g)}</span>`;
/** Was steht der Jagd an diesem Zeitpunkt entgegen? → Liste kurzer Texte, der Schein zuerst */
const gesperrt = (r, t) => { const i = ruhe(r, t); return [scheinKurz(r, lokal(t)), i && `Jagdruhe${i.bis ? ` bis ${datum(i.bis)}` : ''}`].filter(Boolean); };
/** Ist an diesem Zeitpunkt Jagdruhe im Revier? */
const ruhe = (r, t) => { const i = jagdintervall(r, lokal(t)); return i && !i.offen ? i : null; };
const dreht = s => s.guete ? ' · unsicher' : '';
const tagLang = d => { const t = new Date(d + 'T12:00'), n = d === heute() ? 'Heute' : d === lokal(new Date(Date.now() + TAG)).slice(0, 10) ? 'Morgen' : t.toLocaleDateString('de-DE', { weekday: 'long' }); return `${n}, ${d.slice(8, 10)}.${d.slice(5, 7)}.`; };
/** Stunden des gewählten Tages als gut lesbare Liste (heute erst ab der laufenden Stunde) */
function stundenListe(l, st, li) {
  return `<div class="stdliste"><div class="sk" aria-hidden="true"><span>Uhr</span><span>Wind</span><span>km/h, Böen</span><span>Temp.</span><span>Regen</span></div>${l.map(x => `<button type="button" class="${li ? helligkeit(x.zeit, li) : ''}" data-h="${x.ms ?? x.zeit}" aria-pressed="${x === st}"><b>${uhr(x.zeit)}</b><span class="sw">${pfeil(x, 18)}${x.wind}</span><span>${Math.round(x.kmh)}<small> / ${Math.round(x.boe)}</small></span><span>${Math.round(x.temp)} °C</span><span>${x.regen ?? 0} %</span></button>`).join('')}</div>
    <p class="still">Antippen zeigt die Stunde oben an. Der farbige Rand links zeigt das Licht: gelb Tag, orange Dämmerung, dunkel kein Büchsenlicht.</p>`;
}
/** Heute und die nächsten Tage: Wind früh und abends, Temperatur, Regenrisiko */
function tageListe(r, v, tag) {
  const tage = [...new Set(v.stunden.map(x => x.zeit.slice(0, 10)))].filter(d => d >= heute());
  return `<div class="liste tage">${tage.map(d => {
    const std = v.stunden.filter(x => x.zeit.startsWith(d)), li = licht(new Date(d + 'T12:00'), ...r.mitte), fr = li && stunde(v, li.auf), ab = li && stunde(v, new Date(+li.unter - STD));
    const w = (n, y) => y ? `<span class="tw">${n} ${pfeil(y, 16)}<b>${y.wind}</b> ${Math.round(y.kmh)} km/h</span>` : '';
    const tm = std.map(x => x.temp), rg = Math.max(0, ...std.map(x => x.regen || 0));
    return `<button type="button" class="zeile tagz" data-tag="${d}" aria-pressed="${d === tag}"><span class="zt"><b>${tagLang(d)}</b><small>${w('früh', fr)}${w('abends', ab)}</small></span><span class="zr">${Math.round(Math.min(...tm))} bis ${Math.round(Math.max(...tm))} °C<small>Regen bis ${rg} %</small></span></button>`;
  }).join('')}</div>`;
}

/** Nächste Ansitze: abends eine Stunde vor Sonnenuntergang, früh zum Sonnenaufgang */
function ansitze(r, tage = 7) {
  const l = [], jetzt = Date.now();
  for (let i = 0; i < tage; i++) {
    const d = new Date(jetzt); d.setDate(d.getDate() + i); const s = licht(d, ...r.mitte); if (!s) continue;
    l.push({ t: s.auf, n: 'früh', bl: `Büchsenlicht ab ${uhr(s.ab)}` }, { t: new Date(+s.unter - STD), n: 'Abend', bl: `Büchsenlicht bis ${uhr(s.bis)}` });
  }
  return l.filter(x => +x.t > jetzt - STD / 2).map(x => ({ ...x, n: `${tagName(x.t)} ${x.n}` }));
}

/** Rangliste der Sitze für diese Vorhersagestunde */
export function rangliste(s) {
  return sitze().map(e => {
    const l = ereignisseBei(e), an = l.filter(x => x.art === 'ansitz' || x.art === 'erlegung'), zuletzt = an[0] && tageSeit(an[0].zeit), wild = l.filter(x => x.art === 'sichtung' && tageSeit(x.zeit) <= 60).length;
    const g = eignung(e, s?.wind), wi = g?.stufe, nt = note(e.id), teil = s?.guete ? 0.5 : 1, aussen = istAussen(e);
    const punkte = ({ gut: 40, mittel: 15, schlecht: -60 }[wi] || 0) * teil + (g?.n ? 4 : 0) + (nt ? (nt - 3) * 6 : 0) + Math.min(wild, 4) * 8 + (zuletzt == null ? 8 : zuletzt < 3 ? -20 : zuletzt < 7 ? -5 : 8) - (e.zustand === 'gesperrt' ? 500 : e.zustand === 'mangel' ? 10 : 0) - (aussen ? 1000 : 0);
    const gr = [aussen ? 'außerhalb der Grenze' : '', g ? g.n ? `${g.n} × bewertet` : 'erste Einschätzung' : s ? 'Wind hier noch nicht bewertet' : '', wild ? `${wild} Sichtung${wild > 1 ? 'en' : ''} in 60 Tagen` : '', zuletzt == null ? 'noch kein Ansitz eingetragen' : zuletzt <= 0 ? 'heute besetzt' : `zuletzt vor ${zuletzt} Tag${zuletzt > 1 ? 'en' : ''} besetzt`, e.zustand === 'gesperrt' ? 'gesperrt' : e.zustand === 'mangel' ? 'Mangel gemeldet' : ''].filter(Boolean);
    return { e, punkte, gr, wi, aussen };
  }).sort((a, c) => c.punkte - a.punkte);
}
const marke = wi => wi ? pille(`${ZEICHEN[wi]} ${WORT[wi]}`, wi) : '';

// ---------- Windansicht auf der Karte ----------
let w = null, an = false, i = 0;
/** Schaltet die Windansicht um. zeit: gewünschter Zeitpunkt, sonst jetzt */
export async function windAnsicht(zeit) {
  const r = aktivesRevier(); if (!r) return melde('Bitte zuerst ein Revier anlegen.', 'fehler');
  if (an && !zeit) return windAus();
  const neu = await wetter(r); if (aktivesRevier()?.id !== r.id) return;
  const ab = Date.now() - 45 * 6e4, l = neu?.stunden.filter(s => +new Date(s.zeit) > ab);
  if (!l?.length) { windAus(); return melde('Gerade ist keine Vorhersage abrufbar.', 'fehler'); }
  w = { ...neu, stunden: l }; an = true; i = Math.max(0, zeit ? l.indexOf(stunde(w, zeit)) : 0);
  const ganz = revierImBlick(); leisteBauen(r); stelle(); if (ganz) zeigeRevier();
}
export function windAus() { an = false; $('#windleiste').hidden = true; document.body.classList.remove('windan'); windZeigen(null); $('#k-wind').setAttribute('aria-pressed', 'false'); }
/** Nach einem Revierwechsel: gleiche Uhrzeit, neues Revier */
export const windNeu = () => { if (an) windAnsicht(new Date(w.stunden[i].ms ?? w.stunden[i].zeit)); };
/** Nach geänderten Bewertungen oder Einträgen */
export const windListe = () => { if (an) sitzChips(); };

/** Zeitpunkt eines Chips; „Jetzt“ gilt immer beim Antippen, nicht beim Öffnen der Leiste */
const chipZeit = k => k.dataset.t === 'jetzt' ? Date.now() : Number(k.dataset.t);
function leisteBauen(r) {
  const l = $('#windleiste'), a = ansitze(r, 4).filter(x => stunde(w, x.t)).slice(0, 6);
  l.innerHTML = `<div class="wl-kopf"><div data-kopf></div><button type="button" class="rund" data-x="zu" aria-label="Windansicht schließen">${sym('zu', 20)}</button></div>
    <div class="wl-zeit"><button type="button" class="rund" data-x="vor" aria-label="Eine Stunde früher">${sym('zurueck', 20)}</button><input type="range" min="0" max="${w.stunden.length - 1}" step="1" aria-label="Zeitpunkt"><button type="button" class="rund" data-x="nach" aria-label="Eine Stunde später">${sym('weiter', 20)}</button></div>
    <div class="wl-chips"><button type="button" data-t="jetzt">Jetzt</button>${a.map(x => `<button type="button" data-t="${+x.t}">${h(x.n)}</button>`).join('')}</div>
    <div class="wl-sitze" data-sitze></div>
    <div class="reihe"><button type="button" class="knopf" data-x="plan">Vorhersage und Plan</button><button type="button" class="knopf" data-x="matrix">Windübersicht</button></div>`;
  l.hidden = false; document.body.classList.add('windan'); $('#k-wind').setAttribute('aria-pressed', 'true');
  $('input', l).oninput = e => { i = Number(e.target.value); stelle(); };
  l.onclick = e => {
    const k = e.target.closest('button'); if (!k) return; const x = k.dataset.x;
    if (x === 'zu') windAus(); else if (x === 'vor') { i = Math.max(0, i - 1); stelle(); } else if (x === 'nach') { i = Math.min(w.stunden.length - 1, i + 1); stelle(); }
    else if (x === 'plan') wetterZeigen(new Date(w.stunden[i].ms ?? w.stunden[i].zeit)); else if (x === 'matrix') windUebersicht(w.stunden[i].wind);
    else if (k.dataset.t) { i = Math.max(0, w.stunden.indexOf(stunde(w, chipZeit(k)))); stelle(); }
    else if (k.dataset.s) { const e2 = sitze().find(y => y.id === k.dataset.s); if (e2) { springe([e2.lat, e2.lng], 16); zeigeArt(e2.art); einrichtungZeigen(e2.id); } }
  };
}
let malen;
function stelle() {
  const s = w.stunden[i], t = new Date(s.ms ?? s.zeit), l = $('#windleiste'), sp = gesperrt(aktivesRevier(), t);
  $('[data-kopf]', l).innerHTML = `${pfeil(s, 34)}<span><b>${tagName(t)}, ${uhr(s.zeit)} Uhr · Wind aus ${WINDLANG[s.wind]}, ${Math.round(s.kmh)} km/h</b><small>${s.guete ? GUETE[s.guete] : `Böen ${Math.round(s.boe)} km/h · ${Math.round(s.temp)} °C · ${h(s.text)} · Regen ${s.regen ?? 0} %`}${w.veraltet ? ' Vorhersage ist veraltet.' : ''}</small>${sp.length ? `<small class="schlecht">${h(sp.join(' · '))}</small>` : ''}</span>`;
  $('input', l).value = i; $('input', l).setAttribute('aria-valuetext', `${tagName(t)}, ${uhr(s.zeit)} Uhr`);
  for (const k of $$('[data-t]', l)) k.setAttribute('aria-pressed', String(stunde(w, chipZeit(k)) === s));
  sitzChips(); clearTimeout(malen); malen = setTimeout(() => { if (an) windZeigen(w.stunden[i]); }, 60);
  document.body.style.setProperty('--wl', l.offsetHeight + 'px');
}
function sitzChips() {
  const s = w.stunden[i], l = rangliste(s).filter(x => x.e.zustand !== 'gesperrt').slice(0, 8);
  $('[data-sitze]', $('#windleiste')).innerHTML = l.length ? l.map(x => `<button type="button" data-s="${h(x.e.id)}" class="${x.wi || ''}">${x.wi ? `<b>${ZEICHEN[x.wi]}</b> ` : ''}${h(sitzName(x.e))}</button>`).join('') : '<small>Noch keine Sitze eingetragen.</small>';
}

// ---------- Wetterseite: Vorhersage und Ansitzplan ----------
/** Gewählter Zeitpunkt (null = jetzt) und Vorhersage des gezeigten Reviers */
const p = { rid: '', t: null, v: null, geladen: false, geholt: 0, laedt: '', plan: [] };
async function nachladen(r) {
  p.laedt = r.id; const v = await wetter(r).catch(() => null); if (p.laedt !== r.id) return; p.laedt = '';
  if (p.rid !== r.id) return;
  // Ohne frischen Stand bald wieder versuchen
  Object.assign(p, { v, geladen: true, geholt: Date.now() - (v && !v.veraltet ? 0 : 13 * 6e4) }); seiteNeu('wetter');
}
// Empfang wieder da: nach einem Fehlschlag die Wartezeit aufheben und gleich neu laden
addEventListener('online', () => { if (p.geladen && (!p.v || p.v.veraltet)) { p.geholt = 0; seiteNeu('wetter'); } });
const planVon = r => [{ t: new Date(), n: 'Jetzt' }, ...ansitze(r)];
/** Inhalt des Reiters „Wetter“ */
export function wetterSeite() {
  const r = aktivesRevier(); if (!r) return leer('wetter', 'Noch kein Revier', 'Lege zuerst dein Revier an. Dann siehst du hier Wetter, Wind und die passenden Sitze.');
  if (p.rid !== r.id) Object.assign(p, { rid: r.id, v: null, geladen: false, geholt: 0 });
  if (p.t && (Date.now() - (p.gewaehlt || 0) > 30 * 6e4 || new Date(p.t).toDateString() !== new Date().toDateString()) && Date.now() - p.t > STD) p.t = null;
  if (p.laedt !== r.id && Date.now() - p.geholt > 15 * 6e4) nachladen(r);
  const t = p.t || new Date(), v = p.v, plan = p.plan = planVon(r);
  const li = licht(t, ...r.mitte), st = stunde(v, t), l = rangliste(st), tag = lokal(t).slice(0, 10), istHeute = tag === heute();
  // Erst der genau gewählte Termin, sonst der nächste innerhalb einer halben Stunde
  let gew = p.t ? plan.findIndex(x => +x.t === +t) : 0; if (gew < 0) gew = plan.findIndex(x => Math.abs(x.t - t) < STD / 2);
  const tagStunden = v?.stunden.filter(x => x.zeit.startsWith(tag)) || [], ab = Date.now() - STD, zeigen = istHeute ? tagStunden.filter(x => +new Date(x.zeit) > ab) : tagStunden;
  return `<div class="quer">${chips('wann', plan.map((x, n) => [String(n), x.n]), gew < 0 ? '' : String(gew))}</div>
    ${scheinHinweis(r, lokal(t), { knopf: true })}${intervallHinweis(r, lokal(t))}
    <div class="wetter">${st ? `${pfeil(st)}<div><b>${tagName(new Date(st.ms ?? st.zeit))}, ${uhr(st.zeit)} Uhr: Wind aus ${WINDLANG[st.wind]}, ${Math.round(st.kmh)} km/h</b><small>Böen ${Math.round(st.boe)} km/h · ${Math.round(st.temp)} °C · ${h(st.text)} · Regenrisiko ${st.regen ?? 0} %${st.mm ? `, ${zahl(st.mm, 1)} mm` : ''}</small></div>` : `<div><b>${p.geladen ? 'Kein Wetter verfügbar' : 'Wetter wird geladen …'}</b><small>${p.geladen ? 'Ohne Empfang zeigt die Liste nur Sichtungen und Ruhezeiten.' : ''}</small></div>`}</div>
    <h3>Licht und Mond ${istHeute ? 'heute' : `am ${datum(tag)}`}</h3>${lichtTeil(t, r.mitte, istHeute)}
    <h3>Wetter ${istHeute ? 'heute' : `am ${datum(tag)}`}</h3>${st?.guete ? hinweis(`${GUETE[st.guete]} Prüfe ihn vor Ort.`) : ''}${v?.veraltet ? hinweis(`Wetter vom ${datum(lokal(new Date(v.geholt)))}, ${uhr(new Date(v.geholt))} Uhr. Gerade ist kein neuer Stand abrufbar.`) : ''}
    ${zeigen.length ? stundenListe(zeigen, st, li) : ''}
    ${wetterTeil(tagStunden, st, v?.stunden || [])}
    ${v ? `<h3>Die nächsten Tage</h3>${tageListe(r, v, tag)}<p class="still">Antippen zeigt den Tag oben an, ab dem Ansitz am Morgen.</p>` : ''}
    <button type="button" class="knopf haupt breit" data-x="windkarte">${sym('karte', 20)} Wind auf der Karte zeigen</button>
    <h3>Welcher Sitz?</h3>${l.length ? `<div class="liste">${l.slice(0, 12).map(x => zeile({ id: x.e.id, art: 'einrichtung', symbol: EINRICHTUNGEN[x.e.art].symbol, titel: sitzName(x.e), unter: x.gr.map(h).join(' · '), marke: x.aussen ? pille('außerhalb', 'schlecht') : marke(x.wi) })).join('')}</div><p class="still">Reihenfolge nach Wind, deinen Bewertungen, Sichtungen der letzten 60 Tage und Ruhezeit seit dem letzten Ansitz.</p>` : leer('kanzel', 'Noch keine Sitze eingetragen', 'Trage Kanzeln und Leitern ein und bewerte nach jedem Ansitz den Wind. Dann siehst du hier, wo es passt.')}
    <button type="button" class="knopf breit" data-x="windueb">${sym('wind', 20)} Windübersicht aller Sitze</button>
    ${v ? `<h3>Die nächsten Ansitze</h3><div class="liste">${plan.slice(1).map((x, n) => { const y = stunde(v, x.t); if (!y) return ''; const best = rangliste(y).find(z => z.wi === 'gut' && !z.aussen && z.e.zustand !== 'gesperrt'); return `<button type="button" class="zeile" data-p="${n + 1}">${pfeil(y, 26)}<span class="zt"><b>${h(x.n)}, ${uhr(x.t)} Uhr</b><small>${y.wind} ${Math.round(y.kmh)} km/h${dreht(y)} · ${Math.round(y.temp)} °C · ${h(y.text)}${y.regen ? ` · Regen ${y.regen} %` : ''} · ${x.bl}</small></span>${scheinKurz(r, lokal(x.t)) ? pille('kein Schein', 'schlecht') : ruhe(r, x.t) ? pille('Jagdruhe', 'schlecht') : best ? pille('✓ ' + sitzName(best.e), 'gut') : ''}</button>`; }).join('')}</div><p class="still">Vorhersage: Deutscher Wetterdienst (ICON), Windrichtung gegengeprüft mit ECMWF, über Open-Meteo. Ab dem vierten Tag wird sie deutlich ungenauer. Im Wald und am See kann der Wind örtlich anders ziehen.</p>` : ''}`;
}
/** Nach dem Aufbau: gewählte Stunde und gewählten Termin in die Mitte rücken */
export function wetterMitte(el) {
  for (const k of [$('.quer :checked', el)?.parentElement]) if (k) { const l = k.closest('.chips'); l.scrollLeft = k.offsetLeft - l.offsetLeft - l.clientWidth / 2 + k.offsetWidth / 2; }
}
const setze = t => { p.t = t; p.gewaehlt = Date.now(); seiteNeu('wetter'); };
/** Termin aus der oberen Auswahl; 0 ist „Jetzt“ */
export const wetterTermin = n => setze(Number(n) ? p.plan[n]?.t : null);
/** Klick auf eine Stunde oder einen der nächsten Ansitze. → true, wenn erledigt */
export function wetterKlick(e) {
  const std = e.target.closest('[data-h]')?.dataset.h, n = e.target.closest('[data-p]')?.dataset.p, d = e.target.closest('[data-tag]')?.dataset.tag;
  if (std) setze(new Date(/^\d+$/.test(std) ? Number(std) : std)); // ms: auch die doppelte Stunde im Oktober eindeutig
  else if (d) { const li = licht(new Date(d + 'T12:00'), ...aktivesRevier().mitte); setze(d === heute() ? null : li ? li.auf : new Date(d + 'T07:00')); $('#seite').scrollTo({ top: 0, behavior: 'smooth' }); }
  else if (n) { wetterTermin(n); $('#seite').scrollTo({ top: 0, behavior: 'smooth' }); } else return false;
  return true;
}
// Restzeit des Büchsenlichts mitlaufen lassen
setInterval(() => { const e = $('[data-rest]'); if (e && !document.hidden) { const [ab, bis] = e.dataset.rest.split(',').map(Number); e.textContent = restText({ ab, bis }); } }, 3e4);
/** Öffnet die Wetterseite zu einem Zeitpunkt */
export function wetterZeigen(zeit) { p.t = zeit; p.gewaehlt = Date.now(); geheZu('wetter'); }
export function windAufKarte() { const t = p.t || new Date(); geheZu('karte'); windAnsicht(t); }
export const windJetzt = () => stunde(p.v, p.t || new Date())?.wind;
