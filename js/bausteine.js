// Gemeinsame Bausteine: mitlaufende Blätter, Listenzeilen, Fotos, Ortsauswahl
import { $, $$, h, sym, melde, blatt, frage, wahl, datum, heute } from './hilfen.js';
import { beiAenderung, fotoHolen, fotoAufnehmen, fotosLoeschen, hole, imRevier, reviere, aktivesRevier } from './daten.js';
import { EINRICHTUNGEN, jagdintervall, scheinLage } from './stamm.js';
import { abstand } from './geo.js';
import { position, ortWaehlen, lage, grenzen } from './karte.js';

/** Blatt, dessen Inhalt sich bei jeder Datenänderung neu aufbaut. f() → HTML oder null (dann schließt es). */
export function lebendig(opt, f, nachher) {
  let ab;
  const b = blatt({ ...opt, inhalt: '', beiZu: () => { ab?.(); opt.beiZu?.(); } }), i = $('.inhalt', b.el);
  const neu = () => { const t = f(); if (t == null) { ab?.(); b.schliessen(); return; } i.innerHTML = t; bilderLaden(i); nachher?.(b.el); };
  // Kommt ein Abgleich dazwischen, bleiben angefangene Eingaben stehen
  ab = beiAenderung(() => { if (!(b.geaendert && $('form', i))) neu(); }); neu();
  return Object.assign(b, { neu });
}
export const zeile = ({ id, art = '', symbol, farbe, titel, unter = '', rechts = '', klasse = '', marke = '' }) =>
  `<button type="button" class="zeile ${klasse}" data-id="${h(id)}" data-art="${h(art)}">${symbol ? `<span class="zs" ${farbe ? `style="--f:${farbe}"` : ''}>${sym(symbol)}</span>` : ''}<span class="zt"><b>${h(titel)}</b>${unter ? `<small>${unter}</small>` : ''}</span>${marke}${rechts ? `<span class="zr">${rechts}</span>` : ''}</button>`;
export const leer = (symbol, titel, text, knopf = '') => `<div class="leer">${sym(symbol, 40)}<h3>${h(titel)}</h3><p>${text}</p>${knopf}</div>`;
export const pille = (t, art = '') => `<span class="pille ${art}">${h(t)}</span>`;
export const hinweis = (t, art = 'mittel') => `<p class="hinweis ${art}">${sym(art === 'gut' ? 'ok' : 'warn', 20)}<span>${t}</span></p>`;
/** [[Name, HTML], …]; leere, falsche und fehlende Werte fallen weg */
export const werte = paare => `<dl class="werte">${paare.filter(p => p && p[1] !== '' && p[1] != null && p[1] !== false).map(([a, b]) => `<div><dt>${h(a)}</dt><dd>${b}</dd></div>`).join('')}</dl>`;
export const reiter = (n, opt, w) => `<div class="reiter" role="tablist">${opt.map(([v, t]) => `<button type="button" role="tab" aria-selected="${v === w}" data-${n}="${v}">${h(t)}</button>`).join('')}</div>`;

const scheinName = s => `Jagderlaubnisschein${s.nr ? ' ' + s.nr : ''}`;
/** Kurzfassung für Listen und Windleiste, leer wenn nichts im Weg steht */
export function scheinKurz(r, tag, wild) {
  const l = scheinLage(r, tag, wild); if (l?.stufe !== 'schlecht') return '';
  return { ab: `Schein erst ab ${datum(l.schein.von)}`, abgelaufen: 'Schein abgelaufen', unbestaetigt: 'Schein nicht bestätigt', wild: 'nicht im Schein' }[l.grund];
}
/** Hinweis zum Jagderlaubnisschein. immer: auch melden, wenn er gilt. knopf: Bestätigung gleich anbieten. */
export function scheinHinweis(r, tag = heute(), { wild = '', immer, knopf } = {}) {
  const l = scheinLage(r, tag, wild); if (!l || (l.stufe === 'gut' && !immer)) return '';
  const s = l.schein, n = `<b>${h(scheinName(s))}</b>`, offen = !s.bestaetigt && l.grund !== 'abgelaufen';
  const t = {
    ab: `${n} gilt erst ab ${datum(s.von)}.${offen ? ' Deine Bestätigung an den Aussteller fehlt noch.' : ''}`,
    abgelaufen: `${n} ist am ${datum(s.bis)} abgelaufen.`,
    unbestaetigt: `${n} ist noch nicht als bestätigt eingetragen. Ohne deine Bestätigung an den Aussteller gilt er nicht.`,
    wild: `<b>${h(wild)} ist nicht freigegeben.</b> ${h(scheinName(s))} gilt nur für ${h((s.wild || []).join(', '))}.`,
    endet: `${n} endet ${l.rest ? `in ${l.rest} Tag${l.rest > 1 ? 'en' : ''}, am` : 'mit diesem Tag, dem'} ${datum(s.bis)}.`,
    gut: `${n} gilt bis ${datum(s.bis)}${s.wild?.length ? ` für ${h(s.wild.join(', '))}` : ''}.`,
  }[l.grund];
  return hinweis(t + (s.hinweis && l.grund !== 'abgelaufen' ? ` ${h(s.hinweis)}` : '') + (knopf && offen && s.id ? `<button type="button" class="knopf" data-x="scheinok" data-schein="${h(s.id)}">Ist bestätigt</button>` : ''), l.stufe);
}
/** Hinweis zum Jagdintervall: Jagdruhe, oder das nahe Ende. immer: auch melden, wenn alles frei ist. */
export function intervallHinweis(r, tag = heute(), { art = 'schlecht', immer } = {}) {
  const i = jagdintervall(r, tag); if (!i) return '';
  if (!i.offen) return hinweis(`<b>Jagdruhe</b>${i.bis ? ` vom ${datum(i.von)} bis ${datum(i.bis)}` : ''}.${r.ausnahme ? ` Ausnahme: ${h(r.ausnahme)}` : ''}`, art);
  const rest = i.bis && Math.round((Date.parse(i.bis) - Date.parse(tag.slice(0, 10))) / 864e5);
  if (i.bis && rest <= 14) return hinweis(`Das Jagdintervall endet ${rest ? `in ${rest} Tag${rest > 1 ? 'en' : ''}, am` : 'mit diesem Tag, dem'} ${datum(i.bis)}. Danach ist Jagdruhe.`);
  return immer ? hinweis(`Jagdintervall offen${i.bis ? ` bis ${datum(i.bis)}` : ''}.`, 'gut') : '';
}

// ---------- Revierwechsel ----------
/** „Pirschbezirk Nord“ → „Nord“, solange das eindeutig bleibt */
function kurzname(r, l) {
  const k = x => x.name.replace(/^(Pirschbezirk|Jagdrevier|Revier|Jagdbogen|Gemeindejagd|Eigenjagd)\s+/i, '');
  return l.filter(x => k(x) === k(r)).length > 1 ? r.name : k(r);
}
/** Ein Knopf je Revier, überall gleich. Antippen wechselt, das aktive Revier führt zur Karte. Ab vier Revieren gibt es eine Liste. */
export function revierKnoepfe() {
  const l = reviere(), a = aktivesRevier(); if (!a) return `<button type="button" data-revier="">${sym('karte', 20)}<span>Revier anlegen</span></button>`;
  const z = l.length > 3 ? [a] : l;
  return z.map(r => `<button type="button" data-revier="${h(r.id)}" aria-pressed="${r.id === a.id}" aria-label="${h(r.name)} auf der Karte zeigen">${l.length === 1 || z.length === 1 ? sym('karte', 20) : ''}<span>${h(l.length === 1 ? r.name : kurzname(r, l))}</span></button>`).join('') + (l.length > 3 ? `<button type="button" data-revier="" aria-label="Anderes Revier wählen">${sym('mehr', 20)}</button>` : '');
}

// ---------- Fotos ----------
const urls = new Map();
async function fotoUrl(id) {
  if (!urls.has(id)) { const b = await fotoHolen(id); if (!b) return null; urls.set(id, URL.createObjectURL(b)); }
  return urls.get(id);
}
export const bilder = ids => ids?.length ? `<div class="fotos">${ids.map(id => `<button type="button" class="foto" data-foto="${h(id)}" aria-label="Foto vergrößern"></button>`).join('')}</div>` : '';
export function bilderLaden(el) {
  for (const b of $$('[data-foto]', el)) {
    fotoUrl(b.dataset.foto).then(u => { if (u) b.style.backgroundImage = `url(${u})`; else b.textContent = 'Foto fehlt'; });
    b.onclick = async e => { e.stopPropagation(); const u = await fotoUrl(b.dataset.foto); if (u) blatt({ titel: 'Foto', klasse: 'bild', inhalt: `<img src="${u}" alt="Foto">` }); };
  }
}
export const fotoFeld = () => `<div class="feld"><span>Fotos</span><div data-fotoliste></div><div class="reihe"><label class="knopf">${sym('kamera', 20)} Aufnehmen<input type="file" accept="image/*" capture="environment" hidden></label><label class="knopf">Aus Galerie<input type="file" accept="image/*" multiple hidden></label></div></div>`;
/** Verbindet ein Fotofeld. aufraeumen(gespeichert) löscht entfernte bzw. verworfene Bilder. */
export function fotosAn(el, start = []) {
  start = start || [];
  const s = { ids: [...start], neu: [], offen: 0, aufraeumen: ok => fotosLoeschen(ok ? [...start, ...s.neu].filter(i => !s.ids.includes(i)) : s.neu) };
  const liste = $('[data-fotoliste]', el);
  const zeig = () => {
    liste.innerHTML = s.ids.length ? `<div class="fotos">${s.ids.map(id => `<span class="fotoplatz"><button type="button" class="foto" data-foto="${h(id)}" aria-label="Foto vergrößern"></button><button type="button" class="weg" data-weg="${h(id)}" aria-label="Foto entfernen">${sym('zu', 16)}</button></span>`).join('')}</div>` : '';
    bilderLaden(liste);
  };
  liste.addEventListener('click', async e => {
    const w = e.target.closest('[data-weg]');
    if (w && await frage('Foto entfernen?', 'Das Foto wird beim Speichern gelöscht.', 'Entfernen')) { s.ids = s.ids.filter(i => i !== w.dataset.weg); zeig(); }
  });
  for (const i of $$('input[type=file]', el)) i.addEventListener('change', async () => {
    const d = [...i.files]; i.value = ''; s.offen++;
    for (const f of d) {
      try { const id = await fotoAufnehmen(f); s.ids.push(id); s.neu.push(id); zeig(); } catch { melde(`„${f.name}“ konnte nicht gelesen werden.`, 'fehler'); }
    }
    s.offen--;
  });
  zeig(); return s;
}

// ---------- Ort ----------
export const ortText = p => p?.lat == null ? 'Noch kein Ort gesetzt' : `${p.lat.toFixed(5).replace('.', ',')} / ${p.lng.toFixed(5).replace('.', ',')}`;
export function naechsteEinrichtung(pos, m = 40) {
  let b = null, d = m;
  for (const e of imRevier('einrichtungen')) { const x = abstand(pos, [e.lat, e.lng]); if (x < d) { d = x; b = e; } }
  return b;
}
/** Nur übernehmen, wenn man wirklich im oder beim Revier steht – sonst landen zu Hause nachgetragene Einträge am Wohnort. */
export function beimRevier(pos) {
  const l = [...grenzen().flatMap(f => f.punkte), ...imRevier('einrichtungen').map(e => [e.lat, e.lng])];
  const s = lage(pos)?.stufe;
  return !l.length || s === 'gut' || s === 'mittel' || l.some(p => abstand(p, pos) < 700);
}
export function ortFeld(mitSitz) {
  const l = imRevier('einrichtungen').sort((a, b) => (a.name || '').localeCompare(b.name || '', 'de'));
  return `<div class="feld"><span>Ort</span><div class="ortzeile" data-ort></div>
    ${mitSitz && l.length ? wahl('einrichtungId', [['', 'Einrichtung wählen …'], ...l.map(e => [e.id, e.name || EINRICHTUNGEN[e.art]?.n])], '', 'aria-label="Einrichtung"') : ''}
    <div class="reihe"><button type="button" class="knopf" data-gps>${sym('ort', 20)} Mein Standort</button><button type="button" class="knopf" data-waehlen>${sym('karte', 20)} Auf Karte</button></div></div>`;
}
/** Verbindet ein Ortsfeld mit o = {lat, lng, einrichtungId} */
export function ortAn(b, o, { automatisch, mitSitz } = {}) {
  const el = b.el, sel = $('[name=einrichtungId]', el), anzeige = $('[data-ort]', el);
  const zeig = () => {
    const l = o.lat != null && lage([o.lat, o.lng]);
    const name = o.einrichtungId ? hole('einrichtungen', o.einrichtungId)?.name || 'Einrichtung' : ortText(o);
    anzeige.innerHTML = `<b>${h(name)}</b>${o.hinweis ? `<small>${h(o.hinweis)}</small>` : l ? `<small class="${l.stufe}">${h(l.text)}</small>` : ''}`;
    if (sel) sel.value = o.einrichtungId || '';
    b.ortGeaendert?.();
  };
  const setze = (p, hin = '') => { o.lat = p[0]; o.lng = p[1]; o.hinweis = hin; if (mitSitz) o.einrichtungId = naechsteEinrichtung(p)?.id; zeig(); };
  const genau = p => p.genau > 30 ? `GPS nur auf ±${Math.round(p.genau)} m genau` : '';
  sel?.addEventListener('change', () => { const e = hole('einrichtungen', sel.value); o.einrichtungId = e?.id; o.hinweis = ''; if (e) { o.lat = e.lat; o.lng = e.lng; } zeig(); });
  $('[data-gps]', el).onclick = async () => {
    anzeige.textContent = 'Standort wird gemessen …';
    const p = await position(15000);
    if (p) { setze(p.pos, genau(p)); b.geaendert = true; } else { zeig(); melde('Kein Standort verfügbar. Bitte auf der Karte wählen.', 'fehler'); }
  };
  $('[data-waehlen]', el).onclick = async () => { const p = await ortWaehlen(o.lat != null ? [o.lat, o.lng] : null); if (p) { setze(p); b.geaendert = true; } };
  zeig();
  if (automatisch && o.lat == null) position(8000).then(p => {
    if (!p || o.lat != null || !el.isConnected) return;
    if (beimRevier(p.pos)) setze(p.pos, genau(p));
    else { o.hinweis = 'Du bist gerade nicht im Revier. Bitte Einrichtung oder Ort auf der Karte wählen.'; zeig(); }
  });
}
export function navigieren(p) {
  location.href = /Android/i.test(navigator.userAgent) ? `geo:${p.lat},${p.lng}?q=${p.lat},${p.lng}` : `https://www.openstreetmap.org/?mlat=${p.lat}&mlon=${p.lng}#map=17/${p.lat}/${p.lng}`;
}
