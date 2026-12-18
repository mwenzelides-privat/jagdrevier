// Sonne und Mond, berechnet auf dem Gerät (ohne Netz). Genauigkeit: Sonne etwa 1–2 Minuten.
const r = Math.PI / 180, TAG = 864e5, J1970 = 2440588, J2000 = 2451545;
const tage = d => d.valueOf() / TAG - 0.5 + J1970 - J2000;
const anomalie = d => r * (357.5291 + 0.98560028 * d);
const laengeS = m => m + r * (1.9148 * Math.sin(m) + 0.02 * Math.sin(2 * m) + 0.0003 * Math.sin(3 * m)) + r * 102.9372 + Math.PI;
const e = r * 23.4397;
const dekl = (l, b) => Math.asin(Math.sin(b) * Math.cos(e) + Math.cos(b) * Math.sin(e) * Math.sin(l));
const rekt = (l, b) => Math.atan2(Math.sin(l) * Math.cos(e) - Math.tan(b) * Math.sin(e), Math.cos(l));
const zuDatum = j => new Date((j + 0.5 - J1970) * TAG);

/** Sonnenauf- und -untergang für den Tag von `datum`; mit `hoehe` der Zeitpunkt, an dem die Sonne so viele Grad über dem Horizont steht */
export function sonne(datum, lat, lng, hoehe = -0.833) {
  const mittag = new Date(datum); mittag.setHours(12, 0, 0, 0);
  const lw = -lng * r, phi = lat * r, d = tage(mittag), n = Math.round(d - 0.0009 - lw / (2 * Math.PI));
  const ds = 0.0009 + lw / (2 * Math.PI) + n, M = anomalie(ds), L = laengeS(M), dec = dekl(L, 0);
  const transit = x => J2000 + x + 0.0053 * Math.sin(M) - 0.0069 * Math.sin(2 * L);
  const w = Math.acos((Math.sin(hoehe * r) - Math.sin(phi) * Math.sin(dec)) / (Math.cos(phi) * Math.cos(dec)));
  if (Number.isNaN(w)) return null;
  const unter = transit(0.0009 + (w + lw) / (2 * Math.PI) + n), mit = transit(ds);
  return { auf: zuDatum(2 * mit - unter), unter: zuDatum(unter) };
}
/** Büchsenlicht als Richtwert: bürgerliche Dämmerung, Sonne 6° unter dem Horizont. → {ab, auf, unter, bis} */
export function licht(datum, lat, lng) {
  const s = sonne(datum, lat, lng), d = sonne(datum, lat, lng, -6); return s && d && { ab: d.auf, auf: s.auf, unter: s.unter, bis: d.unter };
}
/** Höhe der Mondmitte über dem Horizont in Grad, vom Standort aus gesehen (mit den größten Bahnstörungen) */
export function mondHoehe(zeit, lat, lng) {
  const d = tage(zeit), L = 218.3165 + 13.17639648 * d, M = r * (134.9634 + 13.06499295 * d), F = r * (93.2721 + 13.22935024 * d), D = r * (297.8502 + 12.19074912 * d), S = r * (357.5291 + 0.98560028 * d);
  const l = r * (L + 6.2888 * Math.sin(M) + 1.274 * Math.sin(2 * D - M) + 0.6583 * Math.sin(2 * D) + 0.2136 * Math.sin(2 * M) - 0.1851 * Math.sin(S) - 0.1143 * Math.sin(2 * F) + 0.0588 * Math.sin(2 * D - 2 * M) + 0.0572 * Math.sin(2 * D - S - M) + 0.0533 * Math.sin(2 * D + M) + 0.0459 * Math.sin(2 * D - S) + 0.041 * Math.sin(M - S) - 0.0347 * Math.sin(D) - 0.0304 * Math.sin(S + M));
  const b = r * (5.1281 * Math.sin(F) + 0.2806 * Math.sin(M + F) + 0.2777 * Math.sin(M - F) + 0.1732 * Math.sin(2 * D - F)), dist = 385001 - 20905 * Math.cos(M) - 3699 * Math.cos(2 * D - M) - 2956 * Math.cos(2 * D);
  const w = r * (280.46061837 + 360.98564736629 * d) + lng * r - rekt(l, b), dec = dekl(l, b), phi = lat * r;
  const hoch = Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(w));
  return (hoch - Math.asin(6378.14 / dist) * Math.cos(hoch)) / r;
}
/** Mondauf- und -untergänge zwischen zwei Zeitpunkten → [{auf: true|false, t}], oberer Rand am Horizont */
export function mondZeiten(von, bis, lat, lng) {
  const l = [], f = t => mondHoehe(new Date(t), lat, lng) + 0.833; let a = f(+von);
  for (let t = +von; t < +bis; t += 6e5) {
    const b = f(t + 6e5); if (a < 0 !== b < 0) { let u = t, o = t + 6e5; while (o - u > 2e4) { const m = (u + o) / 2; if (f(m) < 0 === a < 0) u = m; else o = m; } l.push({ auf: a < 0, t: new Date((u + o) / 2) }); }
    a = b;
  }
  return l.filter(x => +x.t < +bis);
}
/** Nachtzeit nach § 19 Abs. 1 Nr. 4 BJagdG: ab 1½ Std. nach Sonnenuntergang bis 1½ Std. vor Sonnenaufgang */
export function nachtzeit(zeit, lat, lng) {
  const s = sonne(zeit, lat, lng); if (!s) return false;
  return zeit > new Date(+s.unter + 54e5) || zeit < new Date(+s.auf - 54e5);
}
export function mond(datum) {
  const d = tage(datum), L = r * (218.316 + 13.176396 * d), M = r * (134.963 + 13.064993 * d), F = r * (93.272 + 13.22935 * d);
  const l = L + r * 6.289 * Math.sin(M), b = r * 5.128 * Math.sin(F), dist = 385001 - 20905 * Math.cos(M);
  const sL = laengeS(anomalie(d)), sD = dekl(sL, 0), sR = rekt(sL, 0), mD = dekl(l, b), mR = rekt(l, b);
  const phi = Math.acos(Math.sin(sD) * Math.sin(mD) + Math.cos(sD) * Math.cos(mD) * Math.cos(sR - mR));
  const inc = Math.atan2(149598000 * Math.sin(phi), dist - 149598000 * Math.cos(phi));
  const w = Math.atan2(Math.cos(sD) * Math.sin(sR - mR), Math.sin(sD) * Math.cos(mD) - Math.cos(sD) * Math.sin(mD) * Math.cos(sR - mR));
  const phase = 0.5 + 0.5 * inc * (w < 0 ? -1 : 1) / Math.PI, hell = (1 + Math.cos(inc)) / 2;
  const name = hell < 0.03 ? 'Neumond' : hell > 0.97 ? 'Vollmond' : phase < 0.5 ? (hell < 0.45 ? 'zunehmende Sichel' : hell > 0.55 ? 'zunehmender Mond' : 'erstes Viertel') : (hell < 0.45 ? 'abnehmende Sichel' : hell > 0.55 ? 'abnehmender Mond' : 'letztes Viertel');
  return { hell, phase, name };
}
