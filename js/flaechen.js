// Grenzen und Flächen: zeichnen, ändern, aus Kartendateien übernehmen, ausgeben.
import { $, h, sym, melde, blatt, frage, feld, text, wahl, zahl, zahlfeld, lies, dateiAusgeben } from './hilfen.js';
import { hole, imRevier, aktivesRevier, speichere, speichereAlle, loesche, einst, setzeEinst } from './daten.js';
import { FLAECHEN, EINRICHTUNGEN, EINRICHTUNG_GRUPPEN, gruppeVon } from './stamm.js';
import { flaeche, laenge, kartendateiLesen, schwerpunkt } from './geo.js';
import { lebendig, zeile, werte, hinweis, leer } from './bausteine.js';
import { zeichnen, zeigeRevier, ansicht } from './karte.js';
import { geheZu } from './app.js';

const masse = f => {
  const linie = FLAECHEN[f.art]?.form === 'linie', l = laenge(f.punkte, !linie), t = l < 1000 ? `${Math.round(l)} m` : `${zahl(l / 1000, 2)} km`;
  return linie ? t : `${zahl(flaeche(f.punkte) / 1e4, 1)} ha · Umfang ${t}`;
};
const ARTEN = Object.entries(FLAECHEN).map(([k, v]) => [k, v.n]);

export async function flaecheNeu(art = 'grenze') {
  const r = aktivesRevier(); if (!r) return melde('Bitte zuerst ein Revier anlegen.', 'fehler');
  const s = FLAECHEN[art], p = await zeichnen({ form: s.form, titel: s.n, farbe: s.farbe });
  if (!p) return;
  const f = await speichere('flaechen', { revierId: r.id, art, name: art === 'grenze' ? '' : s.n, punkte: p, notiz: '' });
  if (art === 'grenze') await mitteSetzen(r, p);
  flaecheZeigen(f.id);
}
const mitteSetzen = (r, p) => speichere('reviere', { ...hole('reviere', r.id), mitte: schwerpunkt(p) });

export function flaecheArtWaehlen() {
  const b = blatt({ titel: 'Was einzeichnen?', klasse: 'halb', inhalt: `<div class="liste">${ARTEN.map(([k, n]) => zeile({ id: k, symbol: k === 'weg' ? 'messen' : 'stift', farbe: FLAECHEN[k].farbe, titel: n })).join('')}</div><p class="still">Tipp: Blende unter „Karte und Ebenen“ die Flurstücke ein. Reviergrenzen laufen oft an ihnen entlang.</p>` });
  b.el.addEventListener('click', async e => { const z = e.target.closest('.zeile'); if (z) { await b.schliessen(); flaecheNeu(z.dataset.id); } });
}

export function flaecheZeigen(id) {
  const b = lebendig({ titel: 'Fläche', klasse: 'halb aufkarte', fuss: `<button type="button" class="knopf rot" data-x="weg" aria-label="Löschen">${sym('muell', 20)}</button><button type="button" class="knopf" data-x="form">Verlauf ändern</button><button type="button" class="knopf haupt" data-x="ok">Speichern</button>` }, () => {
    const f = hole('flaechen', id); if (!f) return null;
    const passend = ARTEN.filter(([k]) => (FLAECHEN[k].form === 'linie') === (FLAECHEN[f.art]?.form === 'linie'));
    return `<form>${feld('Name', text('name', f.name, `placeholder="${h(FLAECHEN[f.art]?.n)}"`))}${feld('Art', wahl('art', passend, f.art))}${f.art === 'grenze' ? `<div class="zwei">${feld('Stand der Grenze', wahl('entwurf', [['', 'Bestätigt'], ['1', 'Entwurf']], f.entwurf ? '1' : ''))}${feld('Genauigkeit (± m)', zahlfeld('genau', f.genau))}</div>${f.entwurf ? hinweis('Dieser Verlauf ist nicht bestätigt. Verbindlich ist nur, was dein Verpächter oder Forstbetrieb vorgibt.') : ''}` : ''}${werte([['Größe', masse(f)], ['Punkte', f.punkte.length]])}${feld('Notiz', `<textarea name="notiz" rows="2">${h(f.notiz)}</textarea>`)}</form>`;
  });
  b.el.addEventListener('click', async e => {
    const x = e.target.closest('[data-x]')?.dataset.x, f = hole('flaechen', id); if (!x || !f) return;
    const d = Object.fromEntries(new FormData($('form', b.el))), neu = { ...f, name: d.name.trim(), art: d.art, notiz: d.notiz.trim(), ...('genau' in d && { entwurf: d.entwurf === '1', genau: Math.max(0, lies(d.genau) || 0) }) };
    if (x === 'ok') { await b.schliessen(); await speichere('flaechen', neu); melde('Gespeichert.'); }
    if (x === 'form') {
      await b.schliessen();
      const s = FLAECHEN[neu.art], p = await zeichnen({ form: s.form, punkte: f.punkte, titel: neu.name || s.n, farbe: s.farbe });
      await speichere('flaechen', { ...neu, punkte: p || f.punkte }); if (p) { if (neu.art === 'grenze') await mitteSetzen(aktivesRevier(), p); melde('Verlauf gespeichert.'); }
    }
    if (x === 'weg' && await frage('Fläche löschen?', `„${f.name || FLAECHEN[f.art].n}“ (${masse(f)}) wird gelöscht.`, 'Löschen')) { await loesche('flaechen', id); melde('Fläche gelöscht.'); }
  });
}
export function flaechenListe() {
  const l = imRevier('flaechen').sort((a, b) => ARTEN.findIndex(x => x[0] === a.art) - ARTEN.findIndex(x => x[0] === b.art));
  const z = f => zeile({ id: f.id, art: 'flaeche', symbol: 'stift', farbe: FLAECHEN[f.art]?.farbe, titel: f.name || FLAECHEN[f.art]?.n, unter: `${h(FLAECHEN[f.art]?.n)}${f.entwurf ? ' (Entwurf)' : ''} · ${masse(f)}` });
  const wege = l.filter(f => f.art === 'forstweg'), rest = l.filter(f => f.art !== 'forstweg');
  return `${l.length ? `<div class="liste">${rest.map(z).join('')}</div>${wege.length ? `<details><summary>${wege.length} Forst- und Rückewege</summary><div class="liste">${wege.map(z).join('')}</div></details>` : ''}` : leer('stift', 'Noch keine Grenze', 'Zeichne die Reviergrenze auf der Karte ein, laufe sie mit GPS ab oder übernimm sie aus einer Datei.')}
    <div class="reihe"><button type="button" class="knopf haupt" data-x="zeichnen">${sym('stift', 20)} Einzeichnen</button><button type="button" class="knopf" data-x="einlesen">Aus Datei</button>${l.length ? '<button type="button" class="knopf" data-x="ausgeben">Als Datei</button>' : ''}</div>`;
}

// ---------- Kartendatei übernehmen ----------
export function kartendateiHolen() {
  const i = document.createElement('input'); i.type = 'file'; i.accept = '.kml,.kmz,.gpx,.geojson,.json,application/vnd.google-earth.kml+xml,application/vnd.google-earth.kmz,application/geo+json,application/octet-stream';
  i.onchange = async () => { if (!i.files[0]) return; try { zuordnen(await kartendateiLesen(i.files[0]), i.files[0].name); } catch (e) { melde(e.message, 'fehler'); } };
  i.click();
}
function zuordnen(l, name) {
  const r = aktivesRevier(); if (!r) return melde('Bitte zuerst ein Revier anlegen.', 'fehler');
  const hatGrenze = imRevier('flaechen').some(f => f.art === 'grenze'); let erste = !hatGrenze;
  const vor = g => { if (g.typ !== 'polygon') return g.typ === 'linie' ? 'f:weg' : 'e:' + raten(g.name); if (g.loch) return 'f:sperre'; if (erste) { erste = false; return 'f:grenze'; } return 'f:bezirk'; };
  const opt = g => [['', 'Nicht übernehmen'], ...(g.typ === 'punkt' ? Object.entries(EINRICHTUNGEN).map(([k, v]) => ['e:' + k, v.n]) : g.typ === 'linie' ? [['f:weg', FLAECHEN.weg.n], ['f:forstweg', FLAECHEN.forstweg.n], ...(g.punkte.length > 2 ? [['f:grenze', 'Reviergrenze (Linie schließen)']] : [])] : ARTEN.filter(a => FLAECHEN[a[0]].form !== 'linie').map(([k, n]) => ['f:' + k, n]))];
  const b = blatt({ titel: 'Aus Datei übernehmen', klasse: 'formular', inhalt: `<p>${h(name)}: ${l.length} Element${l.length > 1 ? 'e' : ''} gefunden. Was soll was werden?</p><form>${l.map((g, i) => `<div class="import">${text('n' + i, g.name, 'aria-label="Name" placeholder="Ohne Namen"')}${wahl('a' + i, opt(g), vor(g), 'aria-label="Art"')}<small>${g.typ === 'punkt' ? 'Punkt' : g.typ === 'linie' ? `Linie, ${zahl(laenge(g.punkte) / 1000, 2)} km` : `Fläche, ${zahl(flaeche(g.punkte) / 1e4, 1)} ha`}</small></div>`).join('')}</form>`, fuss: '<button type="button" class="knopf haupt breit" data-ok>Übernehmen</button>' });
  $('[data-ok]', b.el).onclick = async () => {
    const d = Object.fromEntries(new FormData($('form', b.el))), paare = []; let grenze;
    l.forEach((g, i) => {
      const [t, art] = (d['a' + i] || '').split(':'), nm = d['n' + i].trim(); if (!t) return;
      if (t === 'e') paare.push(['einrichtungen', { revierId: r.id, art, name: nm, lat: g.punkte[0][0], lng: g.punkte[0][1], wind: [], zustand: 'gut', geprueft: '', notiz: '', fotos: [] }]);
      else { paare.push(['flaechen', { revierId: r.id, art, name: nm, punkte: g.punkte, notiz: '' }]); if (art === 'grenze') grenze ??= g.punkte; }
    });
    if (!paare.length) return melde('Es ist nichts zum Übernehmen ausgewählt.');
    await speichereAlle(paare); if (grenze) await mitteSetzen(r, grenze);
    // ausgeblendete Gruppen der neuen Einrichtungen einblenden, sonst sieht man sie nicht
    const a = ansicht(), neu = [...new Set(paare.filter(p => p[0] === 'einrichtungen').map(p => gruppeVon(p[1].art)))].filter(g => !a.zeigen.includes(g));
    if (neu.length) await setzeEinst('ansicht', { ...einst('ansicht', {}), zeigen: [...a.zeigen, ...neu], einrichtungen: true });
    await b.schliessen(); geheZu('karte'); zeigeRevier(); melde(`${paare.length} Elemente übernommen.${neu.length ? ` Auf der Karte werden jetzt auch ${neu.map(g => EINRICHTUNG_GRUPPEN[g].n).join(' und ')} gezeigt.` : ''}`);
  };
}
const raten = n => { n = (n || '').toLowerCase(); for (const [m, a] of [['kanzel', 'kanzel'], ['klettersitz', 'kletter'], ['hochsitz', 'hochsitz'], ['hütte', 'huette'], ['leiter', 'leiter'], ['bock', 'bock'], ['schirm', 'schirm'], ['kirr', 'kirrung'], ['salz', 'salz'], ['fütter', 'fuetterung'], ['luder', 'luder'], ['kamera', 'kamera'], ['acker', 'acker'], ['suhle', 'suhle'], ['wechsel', 'wechsel'], ['falle', 'falle'], ['kammer', 'kammer'], ['park', 'park'], ['rettung', 'rettung']]) if (n.includes(m)) return a; return 'sonst'; };

export async function kartendateiAusgeben() {
  const r = aktivesRevier(), ll = p => `${p[1].toFixed(7)},${p[0].toFixed(7)},0`, farbe = f => 'ff' + f.slice(5, 7) + f.slice(3, 5) + f.slice(1, 3);
  const fl = imRevier('flaechen').map(f => { const s = FLAECHEN[f.art], linie = s.form === 'linie'; return `<Placemark><name>${h(f.name || s.n)}</name><description>${h(s.n)}</description><Style><LineStyle><color>${farbe(s.farbe)}</color><width>3</width></LineStyle><PolyStyle><fill>0</fill></PolyStyle></Style>${linie ? `<LineString><coordinates>${f.punkte.map(ll).join(' ')}</coordinates></LineString>` : `<Polygon><outerBoundaryIs><LinearRing><coordinates>${[...f.punkte, f.punkte[0]].map(ll).join(' ')}</coordinates></LinearRing></outerBoundaryIs></Polygon>`}</Placemark>`; });
  const ei = imRevier('einrichtungen').map(e => `<Placemark><name>${h(e.name || EINRICHTUNGEN[e.art].n)}</name><description>${h(EINRICHTUNGEN[e.art].n)}</description><Point><coordinates>${ll([e.lat, e.lng])}</coordinates></Point></Placemark>`);
  await dateiAusgeben(`Revier ${r.name.replace(/[\\/:*?"<>|]/g, '-')}.kml`, `<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>${h(r.name)}</name>${fl.join('')}${ei.join('')}</Document></kml>`, 'application/vnd.google-earth.kml+xml');
}
