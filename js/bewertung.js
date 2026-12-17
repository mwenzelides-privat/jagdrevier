// Sitze nach jedem Ansitz bewerten: Welcher Wind ist hier optimal? Daraus entsteht die Windübersicht.
import { $, h, sym, melde, blatt, frage, feld, wahl, chips, datum, lokal, zahl } from './hilfen.js';
import { hole, imRevier, aktivesRevier, speichere, loesche } from './daten.js';
import { EINRICHTUNGEN, WIND, WINDLANG } from './stamm.js';
import { wetter, stunde } from './wetter.js';
import { lebendig, zeile, leer, pille, hinweis, naechsteEinrichtung } from './bausteine.js';
import { letzterStandort } from './karte.js';
import { eignung, bewertungenVon, note, STUFEN, WORT, ZEICHEN } from './eignung.js';
import { ereignisseBei, einrichtungZeigen } from './einrichtungen.js';

export const sitzName = e => e.name || EINRICHTUNGEN[e.art]?.n || 'Sitz';
export const sitze = () => imRevier('einrichtungen').filter(e => EINRICHTUNGEN[e.art]?.sitz).sort((a, b) => sitzName(a).localeCompare(sitzName(b), 'de', { numeric: true }));
const NOTEN = { 5: 'sehr gut', 4: 'gut', 3: 'mittel', 2: 'schwach', 1: 'schlecht' };

/** Windrose mit Farben. werte: {N: 2|1|0, …}; mit aktiv=true zum Antippen */
export const windrose = (werte, { aktiv = false, jetzt = '' } = {}) => `<div class="rose ${aktiv ? '' : 'lesen'}" role="group" aria-label="Windrichtungen">${WIND.map(r => {
  const s = STUFEN[werte?.[r]], t = `<span class="${s || ''}">${r}${s ? `<b>${ZEICHEN[s]}</b>` : ''}</span>`, n = `Wind aus ${WINDLANG[r]}: ${s ? WORT[s] : 'offen'}`;
  return aktiv ? `<button type="button" class="w-${r} ${r === jetzt ? 'jetzt' : ''}" data-r="${r}" aria-label="${n}">${t}</button>` : `<i class="w-${r}" role="img" aria-label="${n}">${t}</i>`;
}).join('')}<em>${sym('kanzel', 26)}</em></div>`;
/** Aktueller Wissensstand eines Sitzes für alle Richtungen */
export const stand = e => Object.fromEntries(WIND.map(w => [w, { gut: 2, mittel: 1, schlecht: 0 }[eignung(e, w)?.stufe]]).filter(x => x[1] != null));

/** Neue Bewertung (vorgabe: einrichtungId, zeit, ereignisId, wind) oder vorhandene ändern */
export function bewertungFormular(id, vorgabe = {}) {
  const r = aktivesRevier(), l = sitze(); if (!r) return melde('Bitte zuerst ein Revier anlegen.', 'fehler');
  if (!l.length) return melde('Lege zuerst einen Sitz an, dann kannst du ihn bewerten.', 'fehler');
  const ort = letzterStandort(), nah = ort && naechsteEinrichtung(ort.pos, 60);
  const a = id ? hole('bewertungen', id) : { zeit: lokal(), wind: {}, einrichtungId: nah && EINRICHTUNGEN[nah.art]?.sitz ? nah.id : '', ...vorgabe, notiz: '' };
  const w = { ...a.wind }; let ist = a.ist?.wind || '', laeuft = false;
  const b = blatt({ titel: id ? 'Bewertung ändern' : 'Sitz bewerten', klasse: 'formular', inhalt: `<form>
    ${feld('Sitz', wahl('einrichtungId', [['', 'Sitz wählen …'], ...l.map(e => [e.id, sitzName(e)])], a.einrichtungId))}
    ${feld('Wann', `<input type="datetime-local" name="zeit" value="${h(a.zeit)}" required>`)}
    <div class="feld"><span>Wind während des Ansitzes</span><small data-ist></small>${chips('ist', WIND, ist)}</div>
    <div class="feld"><span>Welcher Wind passt zu diesem Sitz?</span><small>Richtung, aus der der Wind kommt. Antippen wechselt: ✓ optimal, ~ geht, ✕ ungeeignet, offen.</small><div data-rose></div><div data-letzte></div></div>
    <div class="feld"><span>Sitz insgesamt</span>${chips('note', [5, 4, 3, 2, 1].map(n => [String(n), NOTEN[n]]), a.note ? String(a.note) : '')}</div>
    ${feld('Notiz', `<textarea name="notiz" rows="3" placeholder="z. B. Wind kippt abends vom See her">${h(a.notiz)}</textarea>`)}</form>`,
  fuss: `${id ? `<button type="button" class="knopf rot" data-weg aria-label="Löschen">${sym('muell', 20)}</button>` : ''}<button type="button" class="knopf haupt" data-ok>Bewertung speichern</button>` });
  const f = $('form', b.el); f.onsubmit = e => e.preventDefault();
  const zeig = () => { $('[data-rose]', f).innerHTML = windrose(w, { aktiv: true, jetzt: ist }); };
  const letzte = () => { const x = bewertungenVon(f.elements.einrichtungId.value).find(y => y.id !== id && Object.keys(y.wind || {}).length); $('[data-letzte]', f).innerHTML = x ? `<button type="button" class="knopf breit" data-wie="${h(x.id)}">Wie am ${datum(x.zeit)} übernehmen</button>` : ''; };
  const vorhersage = async () => {
    const t = new Date(f.elements.zeit.value), s = a.ist || (Math.abs(t - Date.now()) < 24 * 36e5 ? stunde(await wetter(r), t) : null);
    $('[data-ist]', f).textContent = s ? `Vorhersage: ${s.wind}, ${Math.round(s.kmh)} km/h. Tippe an, was du wirklich gespürt hast.` : 'Aus welcher Richtung kam der Wind?';
    if (!ist && s && !b.geaendert) { ist = s.wind; a.kmh = Math.round(s.kmh); const c = $(`[name=ist][value=${s.wind}]`, f); if (c) c.checked = true; zeig(); }
  };
  zeig(); letzte(); vorhersage();
  f.addEventListener('change', e => { if (e.target.name === 'ist') { ist = e.target.value; zeig(); } if (e.target.name === 'einrichtungId') letzte(); });
  f.addEventListener('click', e => {
    const k = e.target.closest('[data-r]')?.dataset.r, wie = e.target.closest('[data-wie]')?.dataset.wie;
    if (k) { const n = w[k] == null ? 2 : w[k] - 1; if (n < 0) delete w[k]; else w[k] = n; b.geaendert = true; zeig(); $(`[data-r=${k}]`, f).focus(); }
    if (wie) { Object.assign(w, hole('bewertungen', wie).wind); b.geaendert = true; zeig(); }
  });
  $('[data-ok]', b.el).onclick = async () => {
    if (laeuft) return; const d = Object.fromEntries(new FormData(f));
    if (!d.einrichtungId) return melde('Bitte den Sitz wählen.', 'fehler'); if (!d.zeit) return melde('Bitte einen Zeitpunkt angeben.', 'fehler');
    if (!Object.keys(w).length && !d.note && !d.notiz.trim()) return melde('Tippe mindestens eine Windrichtung an.', 'fehler');
    laeuft = true;
    await speichere('bewertungen', { ...a, revierId: hole('einrichtungen', d.einrichtungId)?.revierId || r.id, einrichtungId: d.einrichtungId, zeit: d.zeit, wind: w, ist: ist ? { wind: ist, kmh: a.ist?.kmh ?? a.kmh ?? 0 } : null, note: d.note ? Number(d.note) : null, notiz: d.notiz.trim() });
    await b.schliessen(); melde('Bewertung gespeichert.');
  };
  const weg = $('[data-weg]', b.el); if (weg) weg.onclick = async () => { if (await frage('Bewertung löschen?', `Die Bewertung vom ${datum(a.zeit)} zählt dann nicht mehr mit.`, 'Löschen')) { await b.schliessen(); await loesche('bewertungen', id); melde('Bewertung gelöscht.'); } };
}

/** Abschnitt für das Blatt einer Einrichtung */
export function bewertungAbschnitt(e) {
  const l = bewertungenVon(e.id), n = note(e.id), s = stand(e);
  return `<h3>Wind an diesem Sitz</h3>${Object.keys(s).length ? windrose(s) : '<p class="still">Noch keine Windrichtung bewertet. Trage nach jedem Ansitz ein, welcher Wind hier passt.</p>'}
    <p class="still mitte">${l.length ? `${l.length} Bewertung${l.length > 1 ? 'en' : ''}${n ? ` · Sitz insgesamt ${NOTEN[Math.round(n)]} (${zahl(n, 1)} von 5)` : ''}. Neuere zählen mehr.` : Object.keys(s).length ? 'Erste Einschätzung aus „Ändern“. Deine Bewertungen ersetzen sie nach und nach.' : ''}</p>
    <button type="button" class="knopf breit" data-x="bewerten">${sym('stern', 20)} Sitz bewerten</button>
    ${l.length ? `<details><summary>Alle Bewertungen</summary><div class="liste">${l.map(b => `<button type="button" class="zeile" data-bew="${h(b.id)}"><span class="zt"><b>${datum(b.zeit)}${b.note ? ` · ${NOTEN[b.note]}` : ''}</b><small>${[b.ist?.wind && `Wind war ${b.ist.wind}`, ...[2, 1, 0].map(v => { const r = WIND.filter(w => b.wind?.[w] === v); return r.length && `${ZEICHEN[STUFEN[v]]} ${r.join(', ')}`; }), b.notiz].filter(Boolean).map(h).join(' · ')}</small></span></button>`).join('')}</div></details>` : ''}`;
}

/** Windübersicht: welcher Sitz bei welchem Wind */
export function windUebersicht(wind) {
  let w = WIND.includes(wind) ? wind : '';
  const b = lebendig({ titel: 'Windübersicht', klasse: 'breitblatt' }, () => {
    const l = sitze(); if (!l.length) return leer('kanzel', 'Noch keine Sitze', 'Lege Kanzeln, Leitern und Böcke an. Nach jedem Ansitz bewertest du, welcher Wind passt.');
    const rang = { gut: 3, mittel: 2, schlecht: 0 }, anblick = e => ereignisseBei(e).filter(x => ['sichtung', 'erlegung'].includes(x.art) && x.wetter?.wind === w).length;
    const beste = w && l.map(e => ({ e, g: eignung(e, w), n: note(e.id), a: anblick(e) })).sort((x, y) => (rang[y.g?.stufe] ?? 1) - (rang[x.g?.stufe] ?? 1) || (y.g?.n || 0) - (x.g?.n || 0) || (y.n || 0) - (x.n || 0) || y.a - x.a);
    const felder = l.length * 8, voll = l.reduce((s, e) => s + WIND.filter(r => eignung(e, r)?.quelle === 'bewertet').length, 0);
    return `${chips('w', [['', 'Alle'], ...WIND], w)}
      ${w ? `<h3>Bei Wind aus ${WINDLANG[w]}</h3><div class="liste">${beste.map(({ e, g, n, a }) => zeile({ id: e.id, art: 'einrichtung', symbol: EINRICHTUNGEN[e.art].symbol, titel: sitzName(e), unter: [g ? g.n ? `${g.n} Bewertung${g.n > 1 ? 'en' : ''}` : 'erste Einschätzung' : 'noch nicht bewertet', n && `insgesamt ${NOTEN[Math.round(n)]}`, a && `${a} × Anblick bei diesem Wind`, e.zustand === 'gesperrt' && 'gesperrt'].filter(Boolean).map(h).join(' · '), marke: g ? pille(`${ZEICHEN[g.stufe]} ${WORT[g.stufe]}`, g.stufe) : '' })).join('')}</div>` : ''}
      <h3>Alle Sitze</h3><table class="tab matrix"><thead><tr><th>Sitz</th>${WIND.map(r => `<th class="${r === w ? 'an' : ''}">${r}</th>`).join('')}</tr></thead><tbody>${l.map(e => `<tr data-sitz="${h(e.id)}"><td><button type="button">${h(sitzName(e))}</button></td>${WIND.map(r => { const g = eignung(e, r); return `<td class="${r === w ? 'an' : ''}"><span class="${g ? g.stufe : ''} ${g?.quelle === 'vorgabe' ? 'vorgabe' : ''}" title="${WINDLANG[r]}: ${g ? WORT[g.stufe] : 'offen'}">${g ? ZEICHEN[g.stufe] : '·'}</span></td>`; }).join('')}</tr>`).join('')}</tbody></table>
      <p class="still">✓ optimal, ~ geht, ✕ ungeeignet, · offen. Blasse Felder sind erste Einschätzungen ohne Bewertung. Bewertet: ${voll} von ${felder} Feldern.</p>
      ${voll < felder / 4 ? hinweis('Je mehr Ansitze du bewertest, desto sicherer wird die Empfehlung.') : ''}<button type="button" class="knopf haupt breit" data-x="bewerten">${sym('stern', 20)} Sitz bewerten</button>`;
  });
  b.el.addEventListener('change', e => { if (e.target.name === 'w') { w = e.target.value; b.neu(); } });
  b.el.addEventListener('click', e => { const z = e.target.closest('.zeile')?.dataset.id || e.target.closest('[data-sitz]')?.dataset.sitz; if (z) einrichtungZeigen(z); if (e.target.closest('[data-x=bewerten]')) bewertungFormular(); });
}
