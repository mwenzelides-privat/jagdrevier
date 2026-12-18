// Tagesübersicht der Wetterseite: Büchsenlicht, Sonne, Mond, Nachtzeit und das jagdlich wichtige Wetter
import { h, uhr, lokal, zahl } from './hilfen.js';
import { licht, mond, mondZeiten, mondHoehe } from './himmel.js';
import { werte, hinweis } from './bausteine.js';

const MIN = 6e4, STD = 36e5, NACHT = 1.5 * STD;
const dauer = ms => { const m = Math.max(0, Math.round(ms / MIN)), s = Math.floor(m / 60); return s ? `${s} Std. ${m % 60} Min.` : `${m} Min.`; };
const wtag = d => d.toLocaleDateString('de-DE', { weekday: 'short' }).replace('.', '');

/** Wie lange ist noch oder ab wann ist Büchsenlicht? */
export function restText(l, jetzt = Date.now()) {
  return jetzt < +l.ab ? `Büchsenlicht beginnt in ${dauer(l.ab - jetzt)}` : jetzt <= +l.bis ? `Noch ${dauer(l.bis - jetzt)} Büchsenlicht.` : 'Das Büchsenlicht ist für heute vorbei.';
}
/** Helligkeit zur vollen Stunde: 'tag', 'daemmer' oder 'dunkel' */
export const helligkeit = (zeit, l) => { const t = +new Date(zeit); return t < +l.ab || t > +l.bis ? 'dunkel' : t < +l.auf || t > +l.unter ? 'daemmer' : 'tag'; };

/** Vier Zeiten, Lichtband über 24 Stunden, Nachtzeit und Mond */
export function lichtTeil(t, mitte, heute) {
  const l = licht(t, ...mitte); if (!l) return '';
  const null0 = new Date(t); null0.setHours(0, 0, 0, 0); const ende = new Date(null0); ende.setDate(ende.getDate() + 1);
  const p = x => `${((x - null0) / (ende - null0) * 100).toFixed(2)}%`, k = (n, x, art = '') => `<div class="${art}"><small>${n}</small><b>${uhr(x)}</b></div>`;
  const mz = mondZeiten(null0, ende, ...mitte), oben = mondHoehe(null0, ...mitte) > -0.833, m = mond(t);
  // Mondband: beginnt sichtbar, wenn der Mond um Mitternacht schon oben steht
  const band = []; let seit = oben ? null0 : null; for (const x of mz) { if (x.auf) seit = x.t; else if (seit) { band.push([seit, x.t]); seit = null; } } if (seit) band.push([seit, ende]);
  // Mondlicht der kommenden Nacht: vom Ende des Büchsenlichts bis zu seinem Beginn am nächsten Morgen
  const fr = licht(ende, ...mitte), nacht = [], nz = mondZeiten(l.bis, fr.ab, ...mitte); let s = mondHoehe(l.bis, ...mitte) > -0.833 ? l.bis : null;
  for (const x of nz) { if (x.auf) s = x.t; else if (s) { nacht.push([s, x.t]); s = null; } } if (s) nacht.push([s, fr.ab]);
  const auf = mz.find(x => x.auf), unter = mz.find(x => !x.auf), zeit = (n, x) => x ? `${n} ${uhr(x.t)}` : '';
  return `<div class="lichtzeiten">${k('Büchsenlicht ab', l.ab, 'stark')}${k('Sonnenaufgang', l.auf)}${k('Sonnenuntergang', l.unter)}${k('Büchsenlicht bis', l.bis, 'stark')}</div>
    <div class="lichtband" aria-hidden="true"><i class="daemmer" style="left:${p(l.ab)};right:calc(100% - ${p(l.bis)})"></i><i class="tag" style="left:${p(l.auf)};right:calc(100% - ${p(l.unter)})"></i>${band.map(([a, b]) => `<i class="mond" style="left:${p(a)};right:calc(100% - ${p(b)})"></i>`).join('')}${heute ? `<i class="jetzt" style="left:${p(Date.now())}"></i>` : ''}<span>0</span><span>6</span><span>12</span><span>18</span><span>24</span></div>
    ${heute ? `<p class="rest" data-rest="${+l.ab},${+l.bis}">${restText(l)}</p>` : ''}
    ${werte([['Gesetzliche Nachtzeit', `ab ${uhr(new Date(+l.unter + NACHT))}, bis ${uhr(new Date(+(fr?.auf || l.auf) - NACHT))} Uhr`], ['Mond', `${h(m.name)}, ${Math.round(m.hell * 100)} %`], ['Mondauf- und -untergang', [...(auf && unter && auf.t > unter.t ? [zeit('unter', unter), zeit('auf', auf)] : [zeit('auf', auf), zeit('unter', unter)])].filter(Boolean).join(', ')], ['Mond am Himmel in der Nacht', nacht.length ? nacht.map(([a, b]) => `${uhr(a)} bis ${uhr(b)}${lokal(b).slice(0, 10) !== lokal(l.bis).slice(0, 10) ? ` (${wtag(b)})` : ''}`).join(', ') : 'nein']])}
    <p class="still">Büchsenlicht ist ein Richtwert: Die Sonne steht 6 Grad unter dem Horizont. Bei Wolken, Nebel und im Wald wird es später hell und früher dunkel. Entscheidend ist, was du sicher ansprechen kannst.</p>`;
}

/** Stunden, auf die etwas zutrifft, als „6 bis 9 Uhr“ */
function zeiten(std, f) {
  const l = []; for (const x of std) if (f(x)) { const n = Number(x.zeit.slice(11, 13)), z = l.at(-1); if (z && z[1] === n) z[1] = n + 1; else l.push([n, n + 1]); }
  return l.map(([a, b]) => `${a} bis ${b} Uhr`).join(', ');
}
const spanne = (l, f, e) => { const w = l.map(f).filter(x => x != null); if (!w.length) return ''; const a = Math.round(Math.min(...w)), b = Math.round(Math.max(...w)); return a === b ? `${a}${e}` : `${a} bis ${b}${e}`; };
/** Jagdlich wichtiges Wetter: std = Stunden des Tages, st = gewählte Stunde, alle = ganze Vorhersage */
export function wetterTeil(std, st, alle) {
  if (!std.length || !st) return '';
  const i = alle.indexOf(st), vor = alle[i - 3], dd = vor?.druck != null && st.druck != null ? st.druck - vor.druck : null, mm = std.reduce((s, x) => s + (x.mm || 0), 0), risiko = std.reduce((a, x) => (x.regen || 0) > (a.regen || 0) ? x : a, std[0]);
  const nebel = zeiten(std, x => x.code === 45 || x.code === 48 || (x.tau != null && x.temp - x.tau <= 1 && x.kmh < 8 && !(x.mm > 0.2))), gewitter = zeiten(std, x => x.code >= 95), boe = Math.max(...std.map(x => x.boe || 0)), tief = Math.min(...std.map(x => x.temp)), hoch = Math.max(...std.map(x => x.temp)), schnee = Math.max(...std.map(x => x.schnee || 0)) * 100;
  return `${gewitter ? hinweis(`<b>Gewitter möglich</b>, ${gewitter}. Den Sitz rechtzeitig verlassen.`, 'schlecht') : ''}${boe >= 50 ? hinweis(`Böen bis ${Math.round(boe)} km/h, stark ${zeiten(std, x => x.boe >= 50)}. Im Wald können Äste brechen.`, boe >= 75 ? 'schlecht' : 'mittel') : ''}${tief <= 0 ? hinweis('Frost: Leitern und Sprossen können glatt sein.') : ''}${hoch >= 15 ? hinweis('Es wird warm: erlegtes Wild rasch versorgen und kühlen.') : ''}
    ${werte([['Temperatur am Tag', spanne(std, x => x.temp, ' °C')], [`Gefühlt um ${uhr(st.zeit)} Uhr`, st.gefuehlt == null ? '' : `${Math.round(st.gefuehlt)} °C`], ['Niederschlag am Tag', `${mm >= 0.05 ? `${zahl(mm, 1)} mm` : 'keiner'}${risiko.regen ? `, höchstes Risiko ${risiko.regen} % um ${uhr(risiko.zeit)}` : ''}`], ['Nebel möglich', nebel || 'nein'], ['Schneedecke', schnee >= 1 ? `rund ${Math.round(schnee)} cm` : 'keine'], [`Bewölkung um ${uhr(st.zeit)} Uhr`, st.wolken == null ? '' : `${Math.round(st.wolken)} %`], ['Luftfeuchte', st.feuchte == null ? '' : `${Math.round(st.feuchte)} %`], ['Luftdruck', st.druck == null ? '' : `${Math.round(st.druck)} hPa${dd == null ? '' : dd >= 1 ? ', steigt' : dd <= -1 ? ', fällt' : ', gleichbleibend'}`], ['Stärkste Böe am Tag', `${Math.round(boe)} km/h`]])}`;
}
