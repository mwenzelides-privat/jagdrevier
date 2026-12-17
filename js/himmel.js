// Sonne und Mond, berechnet auf dem Gerät (ohne Netz). Genauigkeit: Sonne etwa 1–2 Minuten.
const r = Math.PI / 180, TAG = 864e5, J1970 = 2440588, J2000 = 2451545;
const tage = d => d.valueOf() / TAG - 0.5 + J1970 - J2000;
const anomalie = d => r * (357.5291 + 0.98560028 * d);
const laengeS = m => m + r * (1.9148 * Math.sin(m) + 0.02 * Math.sin(2 * m) + 0.0003 * Math.sin(3 * m)) + r * 102.9372 + Math.PI;
const e = r * 23.4397;
const dekl = (l, b) => Math.asin(Math.sin(b) * Math.cos(e) + Math.cos(b) * Math.sin(e) * Math.sin(l));
const rekt = (l, b) => Math.atan2(Math.sin(l) * Math.cos(e) - Math.tan(b) * Math.sin(e), Math.cos(l));
const zuDatum = j => new Date((j + 0.5 - J1970) * TAG);

/** Sonnenauf- und -untergang für den Tag von `datum` */
export function sonne(datum, lat, lng) {
  const mittag = new Date(datum); mittag.setHours(12, 0, 0, 0);
  const lw = -lng * r, phi = lat * r, d = tage(mittag), n = Math.round(d - 0.0009 - lw / (2 * Math.PI));
  const ds = 0.0009 + lw / (2 * Math.PI) + n, M = anomalie(ds), L = laengeS(M), dec = dekl(L, 0);
  const transit = x => J2000 + x + 0.0053 * Math.sin(M) - 0.0069 * Math.sin(2 * L);
  const w = Math.acos((Math.sin(-0.833 * r) - Math.sin(phi) * Math.sin(dec)) / (Math.cos(phi) * Math.cos(dec)));
  if (Number.isNaN(w)) return null;
  const unter = transit(0.0009 + (w + lw) / (2 * Math.PI) + n), mit = transit(ds);
  return { auf: zuDatum(2 * mit - unter), unter: zuDatum(unter) };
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
