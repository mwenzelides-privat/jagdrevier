// Wetter von open-meteo.com (frei für private Nutzung, ohne Anmeldung).
// Übertragen wird nur die auf etwa 1 km gerundete Mitte des Reviers, nie dein Standort oder deine Einrichtungen.
import { windName } from './stamm.js';
const SCHLUESSEL = 'jagdrevier.wetter.';
const CODES = { 0: 'klar', 1: 'überwiegend klar', 2: 'wolkig', 3: 'bedeckt', 45: 'Nebel', 48: 'Reifnebel', 51: 'leichter Niesel', 53: 'Niesel', 55: 'starker Niesel', 56: 'gefrierender Niesel', 57: 'gefrierender Niesel', 61: 'leichter Regen', 63: 'Regen', 65: 'starker Regen', 66: 'gefrierender Regen', 67: 'gefrierender Regen', 71: 'leichter Schneefall', 73: 'Schneefall', 75: 'starker Schneefall', 77: 'Schneegriesel', 80: 'Regenschauer', 81: 'Regenschauer', 82: 'kräftige Schauer', 85: 'Schneeschauer', 86: 'Schneeschauer', 95: 'Gewitter', 96: 'Gewitter mit Hagel', 99: 'Gewitter mit Hagel' };

export async function wetter(revier, frisch = false) {
  const k = SCHLUESSEL + revier.id; let alt = null;
  try { alt = JSON.parse(localStorage.getItem(k)); } catch { /* leer */ }
  if (!frisch && alt && Date.now() - alt.geholt < 30 * 60e3) return alt;
  try {
    const q = new URLSearchParams({ latitude: revier.mitte[0].toFixed(2), longitude: revier.mitte[1].toFixed(2), timezone: 'Europe/Berlin', forecast_days: '3', hourly: 'temperature_2m,precipitation_probability,wind_speed_10m,wind_gusts_10m,wind_direction_10m,cloud_cover,weather_code' });
    const a = await fetch('https://api.open-meteo.com/v1/forecast?' + q, { signal: AbortSignal.timeout(12000) });
    if (!a.ok) throw new Error('Wetterdienst antwortet nicht');
    const s = (await a.json()).hourly;
    const neu = { geholt: Date.now(), stunden: s.time.map((t, i) => ({ zeit: t, temp: s.temperature_2m[i], regen: s.precipitation_probability[i], kmh: s.wind_speed_10m[i], boe: s.wind_gusts_10m[i], grad: s.wind_direction_10m[i], wind: windName(s.wind_direction_10m[i]), wolken: s.cloud_cover[i], text: CODES[s.weather_code[i]] || '' })) };
    try { localStorage.setItem(k, JSON.stringify(neu)); } catch { /* voll */ }
    return neu;
  } catch { return alt ? { ...alt, veraltet: true } : null; }
}
/** Wetter zur Stunde, die `zeit` am nächsten liegt (höchstens 1 Stunde entfernt) */
export function stunde(w, zeit) {
  if (!w) return null; let best = null, diff = 61 * 60e3;
  for (const s of w.stunden) { const d = Math.abs(new Date(s.zeit) - zeit); if (d < diff) { diff = d; best = s; } }
  return best;
}
