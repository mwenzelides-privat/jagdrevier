// Wetter von open-meteo.com (frei für private Nutzung, ohne Anmeldung). Vorhersage des Deutschen Wetterdienstes (ICON),
// dazu die Windrichtung des europäischen Modells (ECMWF): Sind sich beide uneinig, ist die Richtung unsicher.
// Übertragen wird nur die auf etwa 1 km gerundete Mitte des Reviers, nie dein Standort oder deine Einrichtungen.
import { windName } from './stamm.js';
import { lokal } from './hilfen.js';
const SCHLUESSEL = 'jagdrevier.wetter4.';
const CODES = { 0: 'klar', 1: 'überwiegend klar', 2: 'wolkig', 3: 'bedeckt', 45: 'Nebel', 48: 'Reifnebel', 51: 'leichter Niesel', 53: 'Niesel', 55: 'starker Niesel', 56: 'gefrierender Niesel', 57: 'gefrierender Niesel', 61: 'leichter Regen', 63: 'Regen', 65: 'starker Regen', 66: 'gefrierender Regen', 67: 'gefrierender Regen', 71: 'leichter Schneefall', 73: 'Schneefall', 75: 'starker Schneefall', 77: 'Schneegriesel', 80: 'Regenschauer', 81: 'Regenschauer', 82: 'kräftige Schauer', 85: 'Schneeschauer', 86: 'Schneeschauer', 95: 'Gewitter', 96: 'Gewitter mit Hagel', 99: 'Gewitter mit Hagel' };

/** Wie verlässlich ist die Windrichtung? '' = ja, 'still' = kaum Wind, 'unsicher' = die Modelle weichen stark ab */
function guete(kmh, grad, zweites) {
  if (kmh < 4) return 'still';
  return zweites != null && Math.abs((grad - zweites + 540) % 360 - 180) > 60 ? 'unsicher' : '';
}
export const GUETE = { still: 'Kaum Wind, die Richtung kann jederzeit drehen.', unsicher: 'Die Wettermodelle sind sich über die Windrichtung nicht einig.' };

export async function wetter(revier, frisch = false) {
  const k = SCHLUESSEL + revier.id; let alt = null; for (const a of ['wetter.', 'wetter2.', 'wetter3.']) localStorage.removeItem('jagdrevier.' + a + revier.id);
  try { alt = JSON.parse(localStorage.getItem(k)); } catch { /* leer */ }
  if (!frisch && alt && Date.now() - alt.geholt < 30 * 60e3) return alt;
  try {
    const q = new URLSearchParams({ latitude: revier.mitte[0].toFixed(2), longitude: revier.mitte[1].toFixed(2), timezone: 'Europe/Berlin', timeformat: 'unixtime', forecast_days: '7', models: 'icon_seamless,ecmwf_ifs025', hourly: 'temperature_2m,precipitation,precipitation_probability,wind_speed_10m,wind_gusts_10m,wind_direction_10m,cloud_cover,weather_code,apparent_temperature,relative_humidity_2m,dew_point_2m,pressure_msl,snow_depth' });
    const a = await fetch('https://api.open-meteo.com/v1/forecast?' + q, { signal: AbortSignal.timeout(12000) });
    if (!a.ok) throw new Error('Wetterdienst antwortet nicht');
    const s = (await a.json()).hourly, v = (n, i) => s[n + '_icon_seamless']?.[i] ?? s[n + '_ecmwf_ifs025']?.[i] ?? null;
    const neu = { geholt: Date.now(), stunden: s.time.map((t, i) => {
      const grad = v('wind_direction_10m', i), g2 = s.wind_direction_10m_ecmwf_ifs025?.[i] ?? null, kmh = v('wind_speed_10m', i);
      // Echte UTC-Sekunden: Open-Meteo rechnet Ortszeit nur mit dem Versatz beim Abruf, über eine Zeitumstellung hinweg falsch
      return { zeit: lokal(new Date(t * 1000)), ms: t * 1000, temp: v('temperature_2m', i), regen: v('precipitation_probability', i), mm: v('precipitation', i), kmh, boe: v('wind_gusts_10m', i), grad, wind: grad == null ? '' : windName(grad), guete: guete(kmh, grad, g2), wolken: v('cloud_cover', i), text: CODES[v('weather_code', i)] || '', code: v('weather_code', i), gefuehlt: v('apparent_temperature', i), feuchte: v('relative_humidity_2m', i), tau: v('dew_point_2m', i), druck: v('pressure_msl', i), schnee: v('snow_depth', i) };
    }).filter(x => x.grad != null && x.temp != null) };
    try { localStorage.setItem(k, JSON.stringify(neu)); } catch { /* voll */ }
    return neu;
  } catch { return alt ? { ...alt, veraltet: true } : null; }
}
/** Wetter zur Stunde, die `zeit` am nächsten liegt (höchstens 1 Stunde entfernt) */
export function stunde(w, zeit) {
  if (!w) return null; let best = null, diff = 61 * 60e3;
  for (const s of w.stunden) { const d = Math.abs((s.ms ?? +new Date(s.zeit)) - zeit); if (d < diff) { diff = d; best = s; } }
  return best;
}
