export const $ = (s, w = document) => w.querySelector(s);
export const $$ = (s, w = document) => [...w.querySelectorAll(s)];
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const h = s => String(s ?? '').replace(/[&<>"']/g, c => ESC[c]);
export const uid = () => crypto.randomUUID();

const z2 = n => String(n).padStart(2, '0');
/** Ortszeit als 'JJJJ-MM-TTThh:mm' */
export const lokal = (d = new Date()) => `${d.getFullYear()}-${z2(d.getMonth() + 1)}-${z2(d.getDate())}T${z2(d.getHours())}:${z2(d.getMinutes())}`;
export const heute = () => lokal().slice(0, 10);
export const datum = s => s ? `${s.slice(8, 10)}.${s.slice(5, 7)}.${s.slice(0, 4)}` : '–';
export const uhr = s => typeof s === 'string' ? s.slice(11, 16) : `${z2(s.getHours())}:${z2(s.getMinutes())}`;
export const zeitpunkt = s => s ? `${datum(s)}, ${uhr(s)} Uhr` : '–';
export const plusMonate = (s, n) => { const d = new Date(s.slice(0, 10) + 'T12:00'); const t = d.getDate(); d.setMonth(d.getMonth() + n); if (d.getDate() < t) d.setDate(0); return lokal(d).slice(0, 10); };
export const tageSeit = s => Math.round((new Date(heute() + 'T12:00') - new Date(s.slice(0, 10) + 'T12:00')) / 864e5);
/** Jagdjahr 1.4.–31.3.: liefert das Startjahr */
export const jagdjahr = s => Number(s.slice(0, 4)) - (s.slice(5, 7) < '04' ? 1 : 0);
export const jjName = j => `${j}/${z2((j + 1) % 100)}`;

export const zahl = (n, st = 0) => Number(n || 0).toLocaleString('de-DE', { minimumFractionDigits: st, maximumFractionDigits: st });
export const kg = n => `${Number(n || 0).toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 3 })} kg`;
export const euro = n => `${zahl(n, 2)} €`;
/** Eingabe mit Komma oder Punkt → Zahl oder null. „1.234,5“ = 1234,5 */
export function lies(s) {
  s = String(s ?? '').trim().replace(/\s|€|kg/g, ''); if (!s) return null;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  const n = Number(s); return Number.isFinite(n) ? n : null;
}
export const ein = n => n == null ? '' : String(n).replace('.', ',');
export const rund = (n, st = 2) => Math.round((n + Number.EPSILON) * 10 ** st) / 10 ** st;
export const summe = (a, f = x => x) => a.reduce((s, x) => s + (Number(f(x)) || 0), 0);
export function gruppiere(a, f) { const m = new Map(); for (const x of a) { const k = f(x); (m.get(k) || m.set(k, []).get(k)).push(x); } return m; }

// ---------- Symbole ----------
const S = {
  drucken: '<path d="M7 9V3h10v6M7 17H4v-6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v6h-3M7 14h10v7H7z"/>',
  pfeil: '<path d="M12 21V4m0 0-6 7m6-7 6 7"/>',
  karte: '<path d="M9 4 3 6.5v13L9 17l6 2.5 6-2.5V4l-6 2.5L9 4Zm0 0v13m6-10.5v13"/>',
  buch: '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3V4Zm0 13a3 3 0 0 1 3-3h11M9 8h6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', truhe: '<path d="M4 9h16v10H4zM4 9l1.5-4h13L20 9M10 13h4"/>',
  mehr: '<path d="M4 7h16M4 12h16M4 17h16"/>', zu: '<path d="m6 6 12 12M18 6 6 18"/>', zurueck: '<path d="m14 6-6 6 6 6"/>', weiter: '<path d="m10 6 6 6-6 6"/>',
  auge: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="2.8"/>',
  ziel: '<circle cx="12" cy="12" r="7"/><path d="M12 2v6m0 8v6M2 12h6m8 0h6"/>', blitz: '<path d="M13 3 5 13.5h6L10 21l8-10.5h-6L13 3Z"/>',
  pfote: '<ellipse cx="12" cy="16" rx="4.5" ry="3.6"/><circle cx="5.8" cy="11" r="1.7"/><circle cx="9.6" cy="7" r="1.8"/><circle cx="14.4" cy="7" r="1.8"/><circle cx="18.2" cy="11" r="1.7"/>',
  fernglas: '<circle cx="7" cy="15.5" r="3.8"/><circle cx="17" cy="15.5" r="3.8"/><path d="M10.8 14.5h2.4M4 13l2-8h3l1.5 8M20 13l-2-8h-3l-1.5 8"/>',
  kreuz: '<path d="M9.5 4h5v5.5H20v5h-5.5V20h-5v-5.5H4v-5h5.5z"/>', aehre: '<path d="M12 21V7M12 7c0-2 0-3 0-4M12 11c-3 0-4.5-1.5-4.5-4 3 0 4.5 1.500 4.500 4Zm0 0c3 0 4.500-1.500 4.500-4-3 0-4.500 1.500-4.500 4Zm0 5c-3 0-4.500-1.500-4.500-4 3 0 4.500 1.500 4.500 4Zm0 0c3 0 4.500-1.500 4.500-4-3 0-4.500 1.500-4.500 4Z"/>',
  notiz: '<path d="M6 3h9l4 4v14H6zM9 11h7M9 15h7"/>', kanzel: '<path d="M4 6.5 12 3l8 3.500M6 6v7h12V6M8 13 6 21m10-8 2 8M7.200 17h9.600"/>',
  leiter: '<path d="M8 3 6 21M16 3l2 18M7.700 7h8.600M7.300 11h9.400M6.900 15h10.200M6.500 19h11"/>', bock: '<path d="M5 8h14M7 8v4h10V8M7 12l-2 9m12-9 2 9M6 17h12"/>',
  schirm: '<path d="M4 20V9m4 11V6m4 14V5m4 15V6m4 14V9"/>', punkte: '<circle cx="7" cy="9" r="1.600"/><circle cx="13" cy="7" r="1.600"/><circle cx="17" cy="12" r="1.600"/><circle cx="10" cy="14" r="1.600"/><circle cx="15" cy="17" r="1.600"/>',
  salz: '<path d="M12 21v-9M8 12h8l-1-7H9zM6 21h12"/>', futter: '<path d="M4 10h16l-2 6H6zM8 16v5m8-5v5M7 10l5-6 5 6"/>', kamera: '<path d="M4 8h4l1.500-2.500h5L16 8h4v11H4z"/><circle cx="12" cy="13" r="3.200"/>',
  tropfen: '<path d="M12 3s6 6.500 6 11a6 6 0 0 1-12 0c0-4.500 6-11 6-11Z"/>', falle: '<path d="M3 8h18v10H3zM7 8v10m5-10v10m5-10v10"/>', haus: '<path d="m4 11 8-7 8 7v9H4zM10 20v-6h4v6"/>',
  park: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M10 17V7h3a3 3 0 0 1 0 6h-3"/>', pin: '<path d="M12 21s7-6.500 7-11.500a7 7 0 0 0-14 0C5 14.500 12 21 12 21Z"/><circle cx="12" cy="9.500" r="2.500"/>',
  ganz: '<path d="M3.500 8V3.500H8M16 3.500h4.500V8M20.500 16v4.500H16M8 20.500H3.500V16"/><path d="m8 9.500 5-1.500 3.500 3-1 4.500-5.500.500Z"/>',
  ort: '<circle cx="12" cy="12" r="4"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4"/>', ebenen: '<path d="m12 4 9 5-9 5-9-5 9-5Zm-9 9.500 9 5 9-5"/>', stift: '<path d="M4 20l1-4L16 5l3 3L8 19l-4 1Z"/>',
  wind: '<path d="M3 9h11a3 3 0 1 0-3-3M3 13h15a3 3 0 1 1-3 3M3 17h7"/>', sonne: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2m0 14v2M3 12h2m14 0h2M5.600 5.600 7 7m10 10 1.400 1.400M5.600 18.400 7 17M17 7l1.400-1.400"/>', mond: '<path d="M19 14.500A7.500 7.500 0 0 1 9.500 5a7.500 7.500 0 1 0 9.500 9.500Z"/>',
  teilen: '<path d="M12 15V4m0 0L8 8m4-4 4 4M5 13v7h14v-7"/>', laden: '<path d="M12 4v11m0 0-4-4m4 4 4-4M5 20h14"/>', diagramm: '<path d="M4 20h16M7 20v-7m5 7V6m5 14v-10"/>', person: '<circle cx="12" cy="8" r="4"/><path d="M4.500 20c1-4 4-5.500 7.500-5.500s6.500 1.500 7.500 5.500"/>',
  euro: '<path d="M18 6.500A7 7 0 1 0 18 17.500M4 10.500h9M4 13.500h9"/>', kalender: '<path d="M4 6h16v14H4zM4 10h16M8 3v5m8-5v5"/>', einst: '<path d="M4 7h9m4 0h3M4 17h3m4 0h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  frage: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.500a2.500 2.500 0 1 1 3.500 2.300c-.7.300-1 .8-1 1.700m0 3v.1"/>',
  wetter: '<path d="M5.700 10.600a3.700 3.700 0 1 1 6.600-3.300M8.600 1.800v1.300M2 8.200h1.300M3.900 3.600l.9.900M13.300 3.600l-.9.900"/><path d="M9.300 20.200a3.900 3.900 0 0 1-.400-7.800 5.200 5.200 0 0 1 10-.7 4.300 4.300 0 0 1-.500 8.500H9.300Z"/>',
  wolke: '<path d="M7 18.500a4.500 4.500 0 0 1-.500-9A6 6 0 0 1 18 8.800a4.900 4.900 0 0 1-.500 9.700H7Z"/>', stern: '<path d="m12 3.500 2.600 5.400 5.900.8-4.300 4.100 1 5.900-5.200-2.800-5.200 2.800 1-5.900-4.300-4.100 5.900-.8L12 3.500Z"/>',
  ok: '<path d="m5 12.500 4.500 4.500L19 7.500"/>', warn: '<path d="M12 4 2.500 20h19L12 4Zm0 6v5m0 2.500v.1"/>', messen: '<path d="m3 16 13-13 5 5L8 21zM8 11l2 2m1-5 2 2m1-5 2 2"/>', muell: '<path d="M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13"/>', messer: '<path d="M3 21l7-7M9 13 18.500 3.500c2 2.500 1.500 6-1 8.500L13 16.500 9 13Z"/>', undo: '<path d="M8 5 4 9l4 4M4 9h10a5 5 0 0 1 0 10h-4"/>',
};
export const sym = (n, g = 22) => `<svg class="sym" width="${g}" height="${g}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${S[n] || S.pin}</svg>`;

// ---------- Meldungen, Blätter (von unten), Rückfragen ----------
let meldeZeit;
export function melde(text, art = '') {
  const m = $('#meldung'); m.textContent = text; m.className = 'sichtbar ' + art;
  clearTimeout(meldeZeit); meldeZeit = setTimeout(() => { m.className = ''; }, art === 'fehler' ? 6000 : 3200);
}

const stapel = [];
function weg(b) { b.el.classList.remove('offen'); setTimeout(() => b.el.remove(), 180); b.beiZu?.(); kartenplatz(); b.fertig(); }
/** Schließt b: oben per Zurück-Schritt, ein tieferes Blatt direkt (der übrige Verlaufseintrag bleibt als leerer Zurück-Schritt) */
function zu(b) { b.geaendert = false; const i = stapel.indexOf(b); if (i < 0) return; if (i === stapel.length - 1) history.back(); else { stapel.splice(i, 1); weg(b); } }
/** Schafft neben (PC) oder über (Handy) offenen Blättern Platz für die Karte, damit ihre Knöpfe sichtbar bleiben */
function kartenplatz() {
  const l = stapel.filter(b => b.el.classList.contains('blatt') && !b.el.classList.contains('bild')), k = document.body.classList;
  k.toggle('mitblatt', l.length > 0); k.toggle('mitformular', l.some(b => b.el.classList.contains('formular'))); k.toggle('mitkarte', l.some(b => b.el.classList.contains('aufkarte') && !b.el.classList.contains('gross')));
  dispatchEvent(new Event('kartenplatz'));
}
/** Schließt offene Blätter zu Kartenobjekten, bevor das nächste aufgeht */
export async function kartenblattZu() { for (let b; (b = stapel.at(-1)) && b.el.classList.contains('aufkarte');) await b.schliessen(); }
/** Öffnet ein Blatt. Die Zurück-Taste am Handy schließt das oberste Blatt. */
export function blatt({ titel, inhalt, fuss = '', klasse = '', beiZu }) {
  const el = document.createElement('section');
  el.className = 'blatt ' + klasse; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', titel);
  el.innerHTML = `<header><button type="button" class="rund" data-zu aria-label="Schließen">${sym('zurueck')}</button><h2>${h(titel)}</h2>${klasse.includes('aufkarte') ? `<button type="button" class="rund groesser" data-gross aria-label="Blatt vergrößern oder verkleinern">${sym('zurueck')}</button>` : ''}</header><div class="inhalt">${inhalt}</div>${fuss ? `<footer>${fuss}</footer>` : ''}`;
  $('#blaetter').append(el);
  const b = { el, beiZu, geaendert: false, zu: null };
  const fertig = new Promise(r => { b.fertig = r; });
  el.addEventListener('input', () => { b.geaendert = true; });
  $('[data-zu]', el).addEventListener('click', () => b.abbrechen());
  b.abbrechen = async () => { if (b.geaendert && klasse.includes('formular') && !(await frage('Eingaben verwerfen?', 'Was du hier eingetragen hast, ist noch nicht gespeichert.', 'Verwerfen'))) return; b.schliessen(); };
  b.schliessen = () => { zu(b); return fertig; };
  const gr = $('[data-gross]', el); if (gr) gr.onclick = () => { el.classList.toggle('gross'); kartenplatz(); };
  stapel.push(b); history.pushState({ blatt: stapel.length }, ''); kartenplatz();
  requestAnimationFrame(() => el.classList.add('offen'));
  return b;
}
addEventListener('popstate', async () => {
  const b = stapel.at(-1); if (!b) return;
  if (b.geaendert && b.el.classList.contains('formular')) {
    history.pushState({ blatt: stapel.length }, '');
    b.abbrechen(); return;
  }
  stapel.pop(); weg(b);
});
/** Kartenmodus (Zeichnen, Ort wählen) als eigene Ebene: Die Zurück-Taste beendet ihn. */
export function ebene(beiZu) {
  const b = { el: document.createElement('i'), beiZu, geaendert: false };
  b.el.className = 'formular';
  const fertig = new Promise(r => { b.fertig = r; });
  b.schliessen = () => { zu(b); return fertig; };
  b.abbrechen = async () => { if (b.geaendert && !(await frage('Zeichnung verwerfen?', 'Die gesetzten Punkte sind noch nicht gespeichert.', 'Verwerfen'))) return; b.schliessen(); };
  stapel.push(b); history.pushState({ blatt: stapel.length }, '');
  return b;
}
export const blattOffen = () => stapel.length > 0;

export function frage(titel, text, ja = 'Ja', nein = 'Abbrechen') {
  return new Promise(ok => {
    const d = document.createElement('dialog');
    d.innerHTML = `<h3>${h(titel)}</h3><p>${h(text)}</p><div class="reihe"><button type="button" class="knopf" value="0">${h(nein)}</button><button type="button" class="knopf haupt" value="1">${h(ja)}</button></div>`;
    document.body.append(d);
    d.addEventListener('click', e => { if (e.target.matches('button')) d.close(e.target.value); });
    d.addEventListener('close', () => { d.remove(); ok(d.returnValue === '1'); });
    d.showModal();
  });
}

// ---------- Formularbausteine ----------
export const feld = (name, innen, hinweis = '') => `<label class="feld"><span>${h(name)}</span>${innen}${hinweis ? `<small>${hinweis}</small>` : ''}</label>`;
export const text = (n, w = '', attr = '') => `<input name="${n}" value="${h(w)}" ${attr}>`;
export const zahlfeld = (n, w, attr = '') => `<input name="${n}" value="${h(ein(w))}" inputmode="decimal" autocomplete="off" ${attr}>`;
export const wahl = (n, opt, w, attr = '') => `<select name="${n}" ${attr}>${opt.map(o => { const [v, t] = Array.isArray(o) ? o : [o, o]; return `<option value="${h(v)}" ${String(v) === String(w ?? '') ? 'selected' : ''}>${h(t)}</option>`; }).join('')}</select>`;
export const chips = (n, opt, w, mehrfach) => `<div class="chips">${opt.map(o => { const [v, t] = Array.isArray(o) ? o : [o, o]; const an = mehrfach ? (w || []).includes(v) : v === w; return `<label class="chip"><input type="${mehrfach ? 'checkbox' : 'radio'}" name="${n}" value="${h(v)}" ${an ? 'checked' : ''}><span>${h(t)}</span></label>`; }).join('')}</div>`;

export async function dateiAusgeben(name, inhalt, mime) {
  const datei = new File([inhalt], name, { type: mime });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [datei] })) {
    try { await navigator.share({ files: [datei], title: name }); return true; } catch (e) { if (e.name === 'AbortError') return false; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(datei); a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000); return true;
}
export const csv = zeilen => '\ufeff' + zeilen.map(z => z.map(v => { v = typeof v === 'number' ? ein(v) : String(v ?? ''); if (/^[=+@\t\r]/.test(v) || /^-\D/.test(v)) v = "'" + v; return /[;"\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v; }).join(';')).join('\r\n');
