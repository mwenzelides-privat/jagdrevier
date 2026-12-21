// Stammdaten: Wildarten, Altersklassen, Jagdzeiten, Teilstücke, Einrichtungen, Ereignisarten.
// Jagdzeiten: § 19 AVBayJG, amtliche Fassung auf gesetze-bayern.de, „Text gilt ab 31.10.2026“.
export const JAGDZEITEN_STAND = '§ 19 AVBayJG, Fassung gültig ab 31.10.2026';
export const JAGDZEITEN_QUELLE = 'https://www.gesetze-bayern.de/Content/Document/BayAVJG-19';

const ganz = [['01-01', '12-31']];
// klassen: [Anzeigename, Schlüssel der Jagdzeit]; zeiten: Schlüssel → Zeiträume (MM-TT)
const reh = { kitz: [['09-01', '01-15']], schmal: [['04-16', '01-15']], geiss: [['09-01', '01-15']], bock: [['04-16', '10-15']] };
const rot = { kalb: [['07-16', '01-15']], schmaltier: [['05-01', '01-15']], alttier: [['07-16', '01-15']], spiess: [['05-01', '01-15']], hirsch: [['08-01', '01-15']] };
const dam = { kalb: [['09-01', '01-31']], schmaltier: [['07-01', '01-31']], alttier: [['09-01', '01-31']], spiess: [['07-01', '01-31']], hirsch: [['09-01', '01-31']] };
const hirschKlassen = [['Hirschkalb', 'kalb'], ['Wildkalb', 'kalb'], ['Schmaltier', 'schmaltier'], ['Alttier', 'alttier'], ['Schmalspießer', 'spiess'], ['Hirsch', 'hirsch']];

export const WILDARTEN = [
  { n: 'Rehwild', haupt: 1, essbar: 1, klassen: [['Bockkitz', 'kitz'], ['Geißkitz', 'kitz'], ['Schmalreh', 'schmal'], ['Geiß', 'geiss'], ['Jährling', 'bock'], ['Bock', 'bock']], zeiten: reh, zn: { kitz: 'Kitze', schmal: 'Schmalrehe', geiss: 'Geißen', bock: 'Böcke' } },
  { n: 'Schwarzwild', haupt: 1, essbar: 1, trichinen: 1, klassen: [['Frischling', 'alle'], ['Überläufer', 'alle'], ['Bache', 'alle'], ['Keiler', 'alle']], zeiten: { alle: ganz } },
  { n: 'Rotwild', haupt: 1, essbar: 1, klassen: hirschKlassen, zeiten: rot, zn: { kalb: 'Kälber', schmaltier: 'Schmaltiere', alttier: 'Alttiere', spiess: 'Schmalspießer', hirsch: 'Übrige Hirsche' } },
  { n: 'Damwild', haupt: 1, essbar: 1, klassen: hirschKlassen, zeiten: dam, zn: { kalb: 'Kälber', schmaltier: 'Schmaltiere', alttier: 'Alttiere', spiess: 'Schmalspießer', hirsch: 'Übrige Hirsche' } },
  { n: 'Fuchs', haupt: 1, klassen: [['Jungfuchs', 'alle'], ['Altfuchs', 'alle']], zeiten: { alle: ganz } },
  { n: 'Dachs', haupt: 1, essbar: 1, trichinen: 1, klassen: [['Jungdachs', 'jung'], ['Altdachs', 'alt']], zeiten: { jung: [['04-16', '01-31']], alt: [['08-01', '01-31']] }, zn: { jung: 'Juvenile', alt: 'Adulte' } },
  { n: 'Feldhase', haupt: 1, essbar: 1, zeiten: { alle: [['10-16', '12-31']] } },
  { n: 'Stockente', haupt: 1, essbar: 1, klassen: [['Erpel', 'alle'], ['Ente', 'alle']], zeiten: { alle: [['09-01', '01-15']] } },
  { n: 'Sikawild', essbar: 1, klassen: hirschKlassen, zeiten: dam, zn: { kalb: 'Kälber', schmaltier: 'Schmaltiere', alttier: 'Alttiere', spiess: 'Schmalspießer', hirsch: 'Übrige Hirsche' } },
  { n: 'Gamswild', essbar: 1, klassen: [['Gamskitz', 'alle'], ['Gamsgeiß', 'alle'], ['Gamsbock', 'alle']], zeiten: { alle: [['08-01', '12-15']] } },
  { n: 'Muffelwild', essbar: 1, klassen: [['Lamm', 'alle'], ['Schaf', 'alle'], ['Widder', 'alle']], zeiten: { alle: [['08-01', '01-31']] } },
  { n: 'Wildkaninchen', essbar: 1, zeiten: { alle: ganz } },
  { n: 'Steinmarder', klassen: [['Jungmarder', 'jung'], ['Altmarder', 'alt']], zeiten: { jung: [['06-01', '02-28']], alt: [['08-01', '02-28']] }, zn: { jung: 'Juvenile', alt: 'Adulte' } },
  { n: 'Baummarder', zeiten: { alle: [['10-16', '02-28']] } },
  { n: 'Iltis', zeiten: { alle: [['08-01', '02-28']] } },
  { n: 'Hermelin', zeiten: { alle: [['08-01', '02-28']] } },
  { n: 'Mauswiesel', zeiten: { alle: [['08-01', '02-28']] } },
  { n: 'Waschbär', zeiten: { alle: ganz } },
  { n: 'Marderhund', zeiten: { alle: ganz } },
  { n: 'Nutria', essbar: 1, trichinen: 1, zeiten: { alle: ganz } },
  { n: 'Mink', zeiten: { alle: ganz } },
  { n: 'Rebhuhn', essbar: 1, zeiten: { alle: [['09-01', '10-31']] } },
  { n: 'Fasan', essbar: 1, klassen: [['Hahn', 'alle'], ['Henne', 'alle']], zeiten: { alle: [['10-01', '12-31']] } },
  { n: 'Ringel-/Türkentaube', essbar: 1, zeiten: { alle: [['11-01', '02-20']] } },
  { n: 'Höckerschwan', zeiten: { alle: [['11-01', '02-20']] } },
  { n: 'Grau-/Kanadagans', essbar: 1, zeiten: { alle: [['08-01', '02-28']] } },
  { n: 'Nilgans', essbar: 1, zeiten: { alle: ganz } },
  { n: 'Rostgans', essbar: 1, klassen: [['Jungtier', 'jung'], ['Alttier', 'alt']], zeiten: { jung: ganz, alt: [['09-01', '02-28']] }, zn: { jung: 'Juvenile', alt: 'Adulte' } },
  { n: 'Bläss-/Saat-/Ringelgans', essbar: 1, zeiten: { alle: [['11-01', '01-15']] } },
  { n: 'Andere Ente', essbar: 1, zeiten: { alle: [['10-01', '01-15']] }, hinweis: 'Pfeif-, Krick-, Spieß-, Berg-, Reiher-, Tafel-, Samt- und Trauerente' },
  { n: 'Waldschnepfe', essbar: 1, zeiten: { alle: [['10-16', '01-15']] } },
  { n: 'Blässhuhn', zeiten: { alle: [['09-11', '02-20']] } },
  { n: 'Möwe', zeiten: { alle: [['10-01', '02-10']] }, hinweis: 'Lach-, Sturm-, Silber-, Mantel- und Heringsmöwe' },
  { n: 'Rabenkrähe/Elster/Eichelhäher', zeiten: { alle: [['07-16', '03-14']] } },
  { n: 'Graureiher', zeiten: { alle: [['09-16', '10-31']] }, hinweis: 'nur im Umkreis von 200 m um bestimmte geschlossene Gewässer' },
  { n: 'Wolf', zeiten: {}, hinweis: 'nur Beobachtung' },
  { n: 'Luchs', zeiten: {}, hinweis: 'nur Beobachtung' },
  { n: 'Biber', zeiten: {}, hinweis: 'nur Beobachtung' },
];
export const wildart = n => WILDARTEN.find(w => w.n === n);

const imZeitraum = (mt, [a, b]) => a <= b ? mt >= a && mt <= b : mt >= a || mt <= b;
/** Ist die Wildart/Klasse an diesem Tag frei? → true, false oder null (nicht entscheidbar) */
export function jagdzeitOffen(name, klasse, tag) {
  const w = wildart(name); if (!w) return null;
  const schluessel = Object.keys(w.zeiten);
  if (!schluessel.length) return false;
  let mt = tag.slice(5, 10); if (mt === '02-29') mt = '02-28';
  const offen = k => w.zeiten[k].some(z => imZeitraum(mt, z));
  const kz = (w.klassen || []).find(k => k[0] === klasse)?.[1];
  if (kz) return offen(kz);
  const alle = schluessel.map(offen);
  return alle.every(Boolean) ? true : alle.some(Boolean) ? null : false;
}

/** Jagdintervalle eines Reviers: r.intervalle = [['MM-TT', 'MM-TT'], …], Grenztage zählen mit, Jahreswechsel erlaubt.
    → null ohne Intervalle, sonst {offen, von, bis}: erster und letzter Tag des laufenden Abschnitts ('' = ganzjährig) */
export function jagdintervall(r, tag) {
  if (!r?.intervalle?.length || !tag) return null;
  const t0 = tag.slice(0, 10), plus = n => { const d = new Date(t0 + 'T12:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const frei = t => { const mt = t.slice(5) === '02-29' ? '02-28' : t.slice(5); return r.intervalle.some(z => imZeitraum(mt, z)); };
  const offen = frei(t0), rand = s => { for (let n = s; Math.abs(n) <= 366; n += s) if (frei(plus(n)) !== offen) return plus(n - s); return ''; };
  return { offen, von: rand(-1), bis: rand(1) };
}
/** Jagderlaubnisscheine eines Reviers: r.scheine = [{id, nr, von, bis, wild: [], hinweis, bestaetigt}]. Grenztage zählen mit, ohne Wildarten ist alles frei.
    → null ohne Scheine, sonst {stufe, grund, schein}; grund: 'ab', 'abgelaufen', 'unbestaetigt', 'wild', 'endet' oder 'gut' */
export function scheinLage(r, tag, wild = '') {
  const l = r?.scheine; if (!l?.length || !tag) return null;
  const t = tag.slice(0, 10), da = l.filter(s => s.von <= t && t <= s.bis), frei = s => !wild || !s.wild?.length || s.wild.includes(wild), weg = (grund, schein) => ({ stufe: 'schlecht', grund, schein });
  if (!da.length) {
    const kommt = l.filter(s => s.von > t).sort((a, b) => a.von.localeCompare(b.von))[0];
    return kommt ? weg('ab', kommt) : weg('abgelaufen', [...l].sort((a, b) => b.bis.localeCompare(a.bis))[0]);
  }
  const ok = da.filter(s => s.bestaetigt && frei(s)).sort((a, b) => b.bis.localeCompare(a.bis))[0];
  if (!ok) { const n = da.find(s => !s.bestaetigt && frei(s)); return n ? weg('unbestaetigt', n) : weg('wild', da.find(s => s.bestaetigt) || da[0]); }
  // Schließt ein weiterer bestätigter Schein an, endet nichts
  const rest = Math.round((Date.parse(ok.bis) - Date.parse(t)) / 864e5), morgen = new Date(Date.parse(ok.bis) + 864e5).toISOString().slice(0, 10);
  return rest <= 14 && !l.some(s => s.bestaetigt && frei(s) && s.von <= morgen && s.bis > ok.bis) ? { stufe: 'mittel', grund: 'endet', schein: ok, rest } : { stufe: 'gut', grund: 'gut', schein: ok };
}
/** „16.4“, „16.04.“ oder „16,4“ → '04-16'; null, wenn es den Tag nicht gibt */
export function tagMonat(s) {
  const m = /^\s*(\d{1,2})\s*[.,\/ -]\s*(\d{1,2})\s*[.,]?\s*$/.exec(s || ''); if (!m) return null;
  const t = Number(m[1]), mo = Number(m[2]); if (mo < 1 || mo > 12 || t < 1 || t > new Date(Date.UTC(2024, mo, 0)).getUTCDate()) return null;
  return mo === 2 && t === 29 ? '02-28' : `${String(mo).padStart(2, '0')}-${String(t).padStart(2, '0')}`;
}

export const EREIGNISSE = {
  sichtung: { n: 'Sichtung', farbe: '#2a6fbb', symbol: 'auge', wild: 1 },
  erlegung: { n: 'Erlegung', farbe: '#a8261c', symbol: 'ziel', wild: 1, schuss: 1 },
  schuss: { n: 'Schuss ohne Erlegung', farbe: '#c26a00', symbol: 'blitz', wild: 1, schuss: 1 },
  nachsuche: { n: 'Nachsuche', farbe: '#7347a8', symbol: 'pfote', wild: 1 },
  ansitz: { n: 'Ansitz / Pirsch', farbe: '#296949', symbol: 'fernglas' },
  fallwild: { n: 'Fallwild / Unfallwild', farbe: '#4c5560', symbol: 'kreuz', wild: 1 },
  schaden: { n: 'Wildschaden', farbe: '#8a5a00', symbol: 'aehre', wild: 1 },
  sonstiges: { n: 'Sonstiges', farbe: '#59636e', symbol: 'notiz' },
};

export const EINRICHTUNGEN = {
  kanzel: { n: 'Kanzel', symbol: 'kanzel', sitz: 1 }, leiter: { n: 'Leiter', symbol: 'leiter', sitz: 1 },
  hochsitz: { n: 'Hochsitz', symbol: 'kanzel', sitz: 1 }, bock: { n: 'Drückjagdbock', symbol: 'bock', sitz: 1 }, schirm: { n: 'Ansitzschirm', symbol: 'schirm', sitz: 1 },
  mobil: { n: 'Mobiler Sitz', symbol: 'leiter', sitz: 1 }, kletter: { n: 'Klettersitzbaum', symbol: 'leiter', sitz: 1 },
  kirrung: { n: 'Kirrung', symbol: 'punkte' }, salz: { n: 'Salzlecke', symbol: 'salz' },
  fuetterung: { n: 'Fütterung', symbol: 'futter' }, luder: { n: 'Luderplatz', symbol: 'pfote' },
  kamera: { n: 'Wildkamera', symbol: 'kamera' }, acker: { n: 'Wildacker / Äsung', symbol: 'aehre' },
  suhle: { n: 'Suhle / Wasser', symbol: 'tropfen' }, wechsel: { n: 'Wildwechsel', symbol: 'pfote' },
  falle: { n: 'Falle', symbol: 'falle' }, kammer: { n: 'Wildkammer', symbol: 'haus' },
  park: { n: 'Parkplatz / Zufahrt', symbol: 'park' }, rettung: { n: 'Rettungspunkt', symbol: 'kreuz' },
  huette: { n: 'Hütte / Lager', symbol: 'haus' }, schiess: { n: 'Schießplatz / Einschießen', symbol: 'ziel' },
  klaerung: { n: 'Klärungspunkt', symbol: 'frage' }, sonst: { n: 'Sonstige Einrichtung', symbol: 'pin' },
};

/** Was die Karte an Einrichtungen zeigt. Ohne eigene Wahl nur die Ansitzeinrichtungen. */
export const EINRICHTUNG_GRUPPEN = {
  ansitz: { n: 'Hochsitze, Kanzeln, Leitern', h: 'auch Schirme, mobile Sitze, Klettersitze', arten: ['kanzel', 'leiter', 'hochsitz', 'schirm', 'mobil', 'kletter'] },
  bock: { n: 'Drückjagdböcke', arten: ['bock'] },
  kirrung: { n: 'Kirrungen, Salzlecken, Fütterungen', h: 'auch Luderplätze', arten: ['kirrung', 'salz', 'fuetterung', 'luder'] },
  sonst: { n: 'Sonstiges', h: 'Wildkameras, Wildäcker, Parkplätze, Hütten, Klärungspunkte …' },
};
export const gruppeVon = art => Object.keys(EINRICHTUNG_GRUPPEN).find(k => EINRICHTUNG_GRUPPEN[k].arten?.includes(art)) || 'sonst';

export const FLAECHEN = {
  grenze: { n: 'Reviergrenze', farbe: '#e4002b', form: 'polygon' },
  bezirk: { n: 'Pirschbezirk / Teilrevier', farbe: '#ff8a00', form: 'polygon' },
  sperre: { n: 'Nicht bejagbar (befriedet, Sperrfläche)', farbe: '#6b2fb3', form: 'polygon' },
  aesung: { n: 'Wiese, Acker, Äsungsfläche', farbe: '#2f9e44', form: 'polygon' },
  weg: { n: 'Pirschweg / Linie', farbe: '#0b7285', form: 'linie' },
  forstweg: { n: 'Forstweg / Rückeweg', farbe: '#e3b34c', form: 'linie' },
};

export const WIND = ['N', 'NO', 'O', 'SO', 'S', 'SW', 'W', 'NW'];
export const WINDLANG = { N: 'Nord', NO: 'Nordost', O: 'Ost', SO: 'Südost', S: 'Süd', SW: 'Südwest', W: 'West', NW: 'Nordwest' };
export const windName = grad => WIND[Math.round(((grad % 360) + 360) % 360 / 45) % 8];

// Teilstücke beim Zerlegen. knochen: 1 = mit oder ohne Knochen möglich
export const TEILE = [
  { n: 'Rücken', knochen: 1 }, { n: 'Filet' }, { n: 'Keule', knochen: 1 }, { n: 'Vorderlauf', knochen: 1 },
  { n: 'Nacken', knochen: 1 }, { n: 'Rippen', knochen: 1, immerMit: 1 }, { n: 'Gulasch' }, { n: 'Hackfleisch', kurz: 1 },
  { n: 'Bratwurst', kurz: 1 }, { n: 'Salami / Dauerwurst' }, { n: 'Leber / Herz', kurz: 1 }, { n: 'Knochen' }, { n: 'Sonstiges' },
];
export const GANZ = 'Ganz in der Decke';

// Richtwerte in €/kg: öffentliche Preisliste der Stadt Memmingen (Forstverwaltung), Stand Juni 2026. Frei änderbar.
const pReh = { [GANZ]: 7, 'Rücken|m': 30, 'Rücken|o': 39, 'Filet|o': 40, 'Keule|m': 23, 'Keule|o': 27, 'Gulasch|o': 27 };
const pSau = { [GANZ]: 6, 'Rücken|m': 22, 'Rücken|o': 29, 'Filet|o': 34, 'Keule|m': 18.5, 'Keule|o': 21, 'Gulasch|o': 20 };
export const PREISE_START = () => ({
  standard: 'normal',
  gruppen: [{ id: 'normal', name: 'Normalpreis' }, { id: 'bekannte', name: 'Bekannte' }, { id: 'familie', name: 'Familie' }],
  werte: { normal: { Rehwild: { ...pReh }, Schwarzwild: { ...pSau } }, bekannte: {}, familie: {} },
});
// Haltbarkeit tiefgekühlt in Monaten (Vorschlag, in den Einstellungen änderbar)
export const HALTBAR_START = { standard: 12, Schwarzwild: 9, kurz: 4 };
export const BUNDESLAENDER = ['Bayern', 'Baden-Württemberg', 'Berlin', 'Brandenburg', 'Bremen', 'Hamburg', 'Hessen', 'Mecklenburg-Vorpommern', 'Niedersachsen', 'Nordrhein-Westfalen', 'Rheinland-Pfalz', 'Saarland', 'Sachsen', 'Sachsen-Anhalt', 'Schleswig-Holstein', 'Thüringen', 'Österreich'];

// Erlegungsfelder wie im Jagdbegleiter; Schusszeichen und Wirkung sind Vorschläge, eigener Text geht auch
export const JAGDARTEN = ['Ansitz', 'Pirsch', 'Drückjagd', 'Treibjagd', 'Lockjagd', 'Nachsuche'];
export const SCHUSSZEICHEN = ['Zusammenbrechen im Feuer', 'Hochflüchtig', 'Hochschlagen', 'Ausschlagen mit den Hinterläufen', 'Zusammenzucken', 'Kreiseln', 'Krank zeichnen', 'Kein Zeichen'];
export const WIRKUNGEN = ['Am Anschuss verendet', 'Nach kurzer Flucht verendet', 'Nachsuche nötig', 'Fangschuss nötig', 'Gefehlt'];
