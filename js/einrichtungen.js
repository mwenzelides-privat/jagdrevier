// Jagdliche Einrichtungen: anlegen, prüfen, Windrichtungen, Fotos
import { $, h, sym, melde, blatt, frage, feld, text, chips, datum, heute, tageSeit } from './hilfen.js';
import { hole, imRevier, aktivesRevier, speichere, speichereAlle, fotosLoeschen } from './daten.js';
import { bewertungenVon, eignung } from './eignung.js';
import { bewertungAbschnitt, bewertungFormular } from './bewertung.js';
import { EINRICHTUNGEN, WIND } from './stamm.js';
import { abstand } from './geo.js';
import { lebendig, zeile, leer, pille, hinweis, werte, bilder, fotoFeld, fotosAn, ortFeld, ortAn, navigieren } from './bausteine.js';
import { springe, istAussen, zeigeArt } from './karte.js';
import { kontrolleFormular, kontrolleVon } from './kontrolle.js';
import { ereignisFormular, ereignisZeile, ereignisZeigen } from './ereignisse.js';
import { geheZu } from './app.js';

const ZUSTAND = { gut: 'In Ordnung', mangel: 'Mangel', gesperrt: 'Gesperrt' };
const STUFE = { gut: 'gut', mangel: 'mittel', gesperrt: 'schlecht' };
export const pruefFaellig = e => !!EINRICHTUNGEN[e.art]?.sitz && (!e.geprueft || tageSeit(e.geprueft) > 365);
/** Ereignisse an einer Einrichtung: verknüpft oder im Umkreis von 60 m */
export const ereignisseBei = e => imRevier('ereignisse', e.revierId)
  .filter(x => x.einrichtungId === e.id || (!x.einrichtungId && x.lat != null && abstand([x.lat, x.lng], [e.lat, e.lng]) < 60))
  .sort((a, b) => b.zeit.localeCompare(a.zeit));

const rose = w => `<div class="rose" role="group" aria-label="Geeignete Windrichtungen">${WIND.map(r => `<label class="w-${r}"><input type="checkbox" name="wind" value="${r}" ${w?.includes(r) ? 'checked' : ''}><span>${r}</span></label>`).join('')}<i>${sym('kanzel', 26)}</i></div>`;

export function einrichtungFormular(id, vorgabe = {}) {
  const r = aktivesRevier();
  if (!r) return melde('Bitte zuerst ein Revier anlegen.', 'fehler');
  const a = id ? hole('einrichtungen', id) : { art: 'kanzel', zustand: 'gut', wind: [], fotos: [], ...vorgabe };
  const o = { lat: a.lat, lng: a.lng };
  let gespeichert = false, fotos, laeuft = false;
  const b = blatt({
    titel: id ? 'Einrichtung ändern' : 'Neue Einrichtung', klasse: 'formular', inhalt: `<form>
    <div class="feld"><span>Art</span>${chips('art', Object.entries(EINRICHTUNGEN).map(([k, v]) => [k, v.n]), a.art)}</div>
    ${feld('Name', text('name', a.name, 'placeholder="z. B. Kanzel am Moos" autocapitalize="sentences"'))}${ortFeld()}
    <div class="feld" data-sitz><span>Bei diesem Wind geeignet (erste Einschätzung)</span><small>Richtung, aus der der Wind kommen darf. Gilt nur, bis du den Sitz nach einem Ansitz bewertet hast.</small>${rose(a.wind)}</div>
    <div class="feld"><span>Zustand</span>${chips('zustand', Object.entries(ZUSTAND), a.zustand || 'gut')}</div>
    ${feld('Standort (Distrikt, Abteilung)', text('standort', a.standort, 'autocomplete="off"'))}${feld('Zuletzt geprüft', `<input type="date" name="geprueft" value="${h(a.geprueft || '')}" max="${heute()}">`)}
    ${feld('Notiz', `<textarea name="notiz" rows="3">${h(a.notiz)}</textarea>`)}${fotoFeld()}</form>`,
    fuss: '<button type="button" class="knopf haupt breit" data-ok>Speichern</button>', beiZu: () => fotos.aufraeumen(gespeichert),
  });
  fotos = fotosAn(b.el, a.fotos);
  ortAn(b, o, { automatisch: !id && a.lat == null });
  const f = $('form', b.el), sitz = () => { $('[data-sitz]', f).hidden = !EINRICHTUNGEN[f.elements.art.value]?.sitz; };
  f.addEventListener('change', sitz); sitz(); f.onsubmit = e => e.preventDefault();
  $('[data-ok]', b.el).onclick = async () => {
    if (laeuft) return;
    if (o.lat == null) return melde('Bitte einen Ort setzen.', 'fehler');
    if (fotos.offen) return melde('Fotos werden noch verarbeitet …');
    laeuft = true;
    const d = new FormData(f), art = d.get('art');
    await speichere('einrichtungen', { ...a, revierId: a.revierId || r.id, art, name: d.get('name').trim(), lat: o.lat, lng: o.lng, wind: EINRICHTUNGEN[art].sitz ? d.getAll('wind') : [], zustand: d.get('zustand'), geprueft: d.get('geprueft'), standort: d.get('standort').trim(), notiz: d.get('notiz').trim(), fotos: fotos.ids });
    gespeichert = true; await b.schliessen(); melde('Einrichtung gespeichert.'); zeigeArt(art);
  };
}

export function einrichtungZeigen(id) {
  const b = lebendig({ titel: 'Einrichtung', klasse: 'halb aufkarte', fuss: `<button type="button" class="knopf" data-x="aendern">${sym('stift', 20)} Ändern</button><button type="button" class="knopf haupt" data-x="ansitz">Ansitz eintragen</button>` }, () => {
    const e = hole('einrichtungen', id); if (!e) return null;
    const l = ereignisseBei(e), s = EINRICHTUNGEN[e.art] || EINRICHTUNGEN.sonst, n = k => l.filter(x => x.art === k).length;
    return `<h3 class="kopf">${h(e.name || s.n)}</h3><p>${pille(s.n)} ${pille(ZUSTAND[e.zustand] || ZUSTAND.gut, STUFE[e.zustand || 'gut'])}</p>
      ${pruefFaellig(e) ? hinweis(e.geprueft ? `Die letzte Prüfung liegt ${Math.floor(tageSeit(e.geprueft) / 30.4)} Monate zurück.` : 'Noch keine Prüfung eingetragen.') : ''}${bilder(e.fotos)}
      ${werte([['Standort', h(e.standort)], ['Geprüft', e.geprueft && datum(e.geprueft)], ['Mangel', h(kontrolleVon(e)?.mangel)], ['Ansitze', n('ansitz')], ['Sichtungen', n('sichtung')], ['Erlegungen', n('erlegung')], ['Notiz', h(e.notiz)]])}
      ${s.sitz ? bewertungAbschnitt(e) : ''}<div class="reihe">${s.sitz ? `<button type="button" class="knopf" data-x="kontrolle">${sym('ok', 20)} Kontrolle</button>` : ''}<button type="button" class="knopf" data-x="karte">${sym('karte', 20)} Karte</button><button type="button" class="knopf" data-x="navi">Hinfahren</button></div>
      ${l.length ? `<h3>Was hier war</h3><div class="liste">${l.slice(0, 15).map(ereignisZeile).join('')}</div>` : ''}<button type="button" class="knopf rot breit" data-x="weg">${sym('muell', 20)} Einrichtung löschen</button>`;
  });
  b.el.addEventListener('click', async ev => {
    const e = hole('einrichtungen', id), x = ev.target.closest('[data-x]')?.dataset.x, z = ev.target.closest('.zeile'), bew = ev.target.closest('[data-bew]')?.dataset.bew;
    if (bew) return bewertungFormular(bew);
    if (x === 'bewerten') return bewertungFormular(null, { einrichtungId: id });
    if (z) return ereignisZeigen(z.dataset.id);
    if (x === 'aendern') einrichtungFormular(id);
    if (x === 'ansitz') { await b.schliessen(); ereignisFormular(null, { art: 'ansitz', einrichtungId: id, lat: e.lat, lng: e.lng }); }
    if (x === 'kontrolle') kontrolleFormular(id);
    if (x === 'karte') { await b.schliessen(); geheZu('karte'); springe([e.lat, e.lng]); zeigeArt(e.art); }
    if (x === 'navi') navigieren(e);
    if (x === 'weg' && await frage('Einrichtung löschen?', `„${e.name || EINRICHTUNGEN[e.art].n}“ wird gelöscht. Ereignisse an diesem Ort bleiben erhalten.`, 'Löschen')) {
      const f = e.fotos || []; await speichereAlle([['einrichtungen', { ...e, geloescht: true }], ...bewertungenVon(id).map(x => ['bewertungen', { ...x, geloescht: true }])]); await fotosLoeschen(f); melde('Einrichtung gelöscht.');
    }
  });
}

const guterWind = e => { const l = WIND.filter(w => eignung(e, w)?.stufe === 'gut'); return l.length ? 'Wind ' + l.join(', ') : ''; };
export function einrichtungenListe() {
  const l = imRevier('einrichtungen').sort((a, b) => (a.name || 'zz').localeCompare(b.name || 'zz', 'de', { numeric: true }));
  if (!l.length) return leer('kanzel', 'Noch keine Einrichtungen', 'Auf der Karte lange auf eine Stelle drücken, oder hier anlegen.', '<button type="button" class="knopf haupt" data-x="einrichtung">Einrichtung anlegen</button>');
  const faellig = l.filter(e => pruefFaellig(e) && !istAussen(e)).length, mangel = l.filter(e => e.zustand && e.zustand !== 'gut').length;
  const reihe = e => {
    const s = EINRICHTUNGEN[e.art] || EINRICHTUNGEN.sonst;
    return zeile({ id: e.id, art: 'einrichtung', symbol: s.symbol, titel: e.name || s.n, unter: [s.n, s.sitz && guterWind(e), e.geprueft && 'geprüft ' + datum(e.geprueft)].filter(Boolean).map(h).join(' · '), marke: e.zustand && e.zustand !== 'gut' ? pille(ZUSTAND[e.zustand], STUFE[e.zustand]) : '' });
  };
  return `<div class="reihe"><button type="button" class="knopf haupt" data-x="bewerten">${sym('stern', 20)} Sitz bewerten</button><button type="button" class="knopf" data-x="windueb">${sym('wind', 20)} Windübersicht</button><button type="button" class="knopf" data-x="kontrolle">${sym('ok', 20)} Sitzkontrolle</button></div>${mangel ? hinweis(`${mangel} Einrichtung${mangel > 1 ? 'en' : ''} mit Mangel oder Sperre`, 'schlecht') : ''}${faellig ? hinweis(`${faellig} Sitz${faellig > 1 ? 'e' : ''} ohne Prüfung in den letzten 12 Monaten`) : ''}
    <div class="liste">${l.map(reihe).join('')}</div><button type="button" class="knopf breit" data-x="einrichtung">${sym('plus', 20)} Einrichtung anlegen</button>`;
}
