// Welcher Sitz passt zu welchem Wind? Grundlage sind deine Bewertungen nach jedem Ansitz.
import { alle } from './daten.js';
import { WIND } from './stamm.js';

export const STUFEN = { 2: 'gut', 1: 'mittel', 0: 'schlecht' };
export const WORT = { gut: 'optimal', mittel: 'geht', schlecht: 'ungeeignet' };
export const ZEICHEN = { gut: '✓', mittel: '~', schlecht: '✕' };
export const bewertungenVon = id => alle('bewertungen').filter(b => b.einrichtungId === id).sort((a, b) => b.zeit.localeCompare(a.zeit));

/**
 * Eignung eines Sitzes bei Wind aus dieser Richtung → {stufe, n, quelle} oder null, wenn nichts bekannt ist.
 * Deine Bewertungen gehen vor; die jüngste zählt am meisten, jede ältere um 30 % weniger.
 * Ohne Bewertung gilt die erste Einschätzung aus dem Formular der Einrichtung.
 */
export function eignung(e, wind) {
  if (!wind) return null;
  const l = bewertungenVon(e.id).filter(b => b.wind?.[wind] != null);
  if (l.length) {
    let s = 0, g = 0; l.forEach((b, i) => { const w = 0.7 ** i; s += w * b.wind[wind]; g += w; });
    return { stufe: s / g >= 1.4 ? 'gut' : s / g >= 0.7 ? 'mittel' : 'schlecht', n: l.length, quelle: 'bewertet' };
  }
  if (!e.wind?.length) return null;
  const i = WIND.indexOf(wind);
  return { stufe: e.wind.includes(wind) ? 'gut' : e.wind.some(w => [1, 7].includes((WIND.indexOf(w) - i + 8) % 8)) ? 'mittel' : 'schlecht', n: 0, quelle: 'vorgabe' };
}
/** Mittlere Gesamtnote 1–5 oder null */
export function note(id) { const l = bewertungenVon(id).map(b => b.note).filter(Boolean); return l.length ? l.reduce((a, b) => a + b, 0) / l.length : null; }
