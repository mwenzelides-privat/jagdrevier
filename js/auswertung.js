// Auswertung: Revier (Strecke, Sichtungen, Sitze) und Wildbret (Ausbeute, Erlös, Kunden)
import { h, datum, heute, uhr, jagdjahr, jjName, kg, euro, zahl, summe, gruppiere, csv, dateiAusgeben, wahl, rund } from './hilfen.js';
import { alle, hole, imRevier, aktivesRevier, packungenVon, bestand, erloesVon, preisFuer, standardListe } from './daten.js';
import { WILDARTEN, EREIGNISSE, WIND, EINRICHTUNGEN } from './stamm.js';
import { leer } from './bausteine.js';
import { stueckName, packName } from './wildbret.js';

/** Waagrechte Balken, ein Farbton, Wert am Ende. Dient zugleich als Tabelle (Name, Wert). */
const balken = (titel, daten, f = zahl, unter = '') => {
  const d = daten.filter(x => x[1] > 0); if (!d.length) return ''; const max = Math.max(...d.map(x => x[1]));
  return `<figure class="balken"><figcaption>${h(titel)}${unter ? `<small>${h(unter)}</small>` : ''}</figcaption><table>${d.map(([n, v, t]) => `<tr title="${h(`${n}: ${f(v)}${t ? ' · ' + t : ''}`)}"><th scope="row">${h(n)}</th><td><i style="width:${Math.max(1.5, v / max * 100)}%"></i><b>${f(v)}</b>${t ? `<small>${h(t)}</small>` : ''}</td></tr>`).join('')}</table></figure>`;
};
const saeulen = (titel, daten, unter = '') => {
  const max = Math.max(...daten.map(d => d[1])); if (!max) return '';
  return `<figure class="saeulen"><figcaption>${h(titel)}${unter ? `<small>${h(unter)}</small>` : ''}</figcaption><div role="img" aria-label="${h(daten.filter(d => d[1]).map(d => `${d[0]}: ${d[1]}`).join(', '))}">${daten.map(([n, v]) => `<span title="${h(`${n}: ${v}`)}">${v ? `<b>${v === max ? v : ''}</b>` : ''}<i style="height:${v / max * 100}%"></i><em>${h(n)}</em></span>`).join('')}</div></figure>`;
};
const kachel = (w, t) => `<div><b>${w}</b><span>${h(t)}</span></div>`;
const jahre = l => [...new Set([jagdjahr(heute()), ...l.map(jagdjahr)])].sort((a, b) => b - a);
const anz = l => summe(l, e => e.anzahl || 1);
const zaehle = (l, f, w = e => e.anzahl || 1) => [...gruppiere(l.filter(x => f(x)), f)].map(([k, x]) => [k, summe(x, w)]).sort((a, b) => b[1] - a[1]);

export function revierAuswertung(filter) {
  const a = imRevier('ereignisse'); if (!a.length) return leer('diagramm', 'Noch nichts auszuwerten', 'Sobald du Sichtungen und Erlegungen einträgst, siehst du hier Strecke, beste Zeiten und beste Sitze.');
  // Ein Jagdjahr, das es in diesem Revier nicht gibt (nach Revierwechsel), gilt als „alle“
  const js = jahre(a.map(e => e.zeit)), jj = js.includes(Number(filter.jj)) ? filter.jj : 'alle', l = a.filter(e => jj === 'alle' || jagdjahr(e.zeit) === Number(jj)), von = k => l.filter(e => e.art === k);
  const erl = von('erlegung'), si = von('sichtung'), an = von('ansitz'), fall = von('fallwild'), schuss = von('schuss').length + erl.length;
  const strecke = [...gruppiere([...erl, ...fall], e => e.wildart)].sort((x, y) => anz(y[1]) - anz(x[1]));
  const stunden = [...Array(24)].map((_, i) => [String(i), anz(si.filter(e => Number(uhr(e.zeit).slice(0, 2)) === i))]);
  const sitze = [...gruppiere(l.filter(e => e.einrichtungId && hole('einrichtungen', e.einrichtungId)), e => e.einrichtungId)].map(([id, x]) => { const s = x.filter(e => e.art === 'sichtung'), g = x.filter(e => e.art === 'erlegung'), n = x.filter(e => e.art === 'ansitz').length; return [hole('einrichtungen', id).name || EINRICHTUNGEN[hole('einrichtungen', id).art].n, anz(s) + anz(g), [n && `${n} ${n > 1 ? 'Ansitze' : 'Ansitz'}`, anz(g) && `${anz(g)} erlegt`].filter(Boolean).join(', ')]; }).sort((x, y) => y[1] - x[1]).slice(0, 10);
  const wind = WIND.map(w => [w, anz(si.filter(e => e.wetter?.wind === w))]), dist = erl.filter(e => e.schussentfernung > 0), flucht = erl.filter(e => e.fluchtstrecke != null);
  return `<div class="filter">${wahl('jj', [['alle', 'Alle Jagdjahre'], ...js.map(j => [j, 'Jagdjahr ' + jjName(j)])], jj, 'aria-label="Jagdjahr"')}<button type="button" class="knopf" data-x="csvstrecke">Streckenliste (CSV)</button></div>
    <div class="kacheln">${kachel(anz(erl), 'erlegt')}${kachel(anz(si), 'gesichtet')}${kachel(an.length, 'Ansitze')}${anz(fall) ? kachel(anz(fall), 'Fallwild') : ''}</div>
    ${strecke.length ? `<h3>Strecke</h3><table class="tab"><thead><tr><th>Wildart, Klasse</th><th>Erlegt</th><th>Fallwild</th><th>Ø kg</th></tr></thead><tbody>${strecke.map(([w, x]) => { const kl = [...gruppiere(x, e => e.klasse || 'unbekannt')], zl = (n, y, kopf) => { const g = y.filter(e => e.gewicht > 0 && (e.anzahl || 1) === 1); return `<tr class="${kopf ? 'kopf' : ''}"><td>${h(n)}</td><td>${anz(y.filter(e => e.art === 'erlegung')) || '–'}</td><td>${anz(y.filter(e => e.art === 'fallwild')) || '–'}</td><td>${g.length ? zahl(summe(g, e => e.gewicht) / g.length, 1) : '–'}</td></tr>`; }; return zl(w || 'Ohne Angabe', x, true) + (kl.length > 1 || kl[0][0] !== 'unbekannt' ? kl.map(([n, y]) => zl(n, y)).join('') : ''); }).join('')}</tbody></table>` : ''}
    ${saeulen('Sichtungen nach Uhrzeit', stunden, `${anz(si)} Stück Wild, nach Stunde des Tages`)}${balken('Gesichtetes Wild', zaehle(si, e => e.wildart).slice(0, 8))}${balken('Anblick je Einrichtung', sitze, zahl, 'gesehene und erlegte Stücke')}${summe(wind, x => x[1]) >= 5 ? balken('Sichtungen nach Wind', wind, zahl, 'Richtung, aus der der Wind kam') : ''}
    ${dist.length || flucht.length || schuss ? `<h3>Schüsse</h3><div class="kacheln">${kachel(schuss, 'Schüsse mit Eintrag')}${dist.length ? kachel(zahl(summe(dist, e => e.schussentfernung) / dist.length) + ' m', 'Ø Entfernung') : ''}${flucht.length ? kachel(zahl(summe(flucht, e => e.fluchtstrecke) / flucht.length) + ' m', 'Ø Fluchtstrecke') : ''}</div>` : ''}
    ${erl.some(e => e.jagdart) ? balken('Strecke nach Jagdart', zaehle(erl, e => e.jagdart)) : ''}${erl.some(e => e.wirkung) ? balken('Wirkung des Schusses', zaehle(erl, e => e.wirkung)) : ''}`;
}

export function wildbretAuswertung(filter) {
  const v0 = alle('verkaeufe'), st0 = alle('stuecke'), pk = alle('packungen'); if (!st0.length && !v0.length) return leer('diagramm', 'Noch nichts auszuwerten', 'Nach dem ersten zerlegten Stück und dem ersten Verkauf siehst du hier Ausbeute, Erlös und Bestand.');
  const jj = filter.jj ?? 'alle', imJ = d => jj === 'alle' || jagdjahr(d) === Number(jj), v = v0.filter(x => imJ(x.datum)), pos = v.flatMap(x => x.positionen), st = st0.filter(s => imJ(s.erlegtAm) && s.status !== 'verworfen');
  const um = summe(v, x => x.summe), kgV = summe(pos, p => p.gewicht), offen = summe(v.filter(x => !x.bezahlt), x => x.summe), zer = st.filter(s => s.status === 'zerlegt' && s.gewicht);
  const aus = [...gruppiere(zer, s => s.wildart)].map(([w, l]) => [w, summe(l, s => summe(packungenVon(s.id), p => p.gewicht)) / summe(l, s => s.gewicht) * 100, `${l.length} Stück`]);
  const jeKg = [...gruppiere(pos.filter(p => p.gewicht), p => `${p.ganz ? p.teil : packName(p)} · ${p.wildart}`)].map(([n, l]) => [n, summe(l, p => p.betrag) / summe(l, p => p.gewicht), kg(summe(l, p => p.gewicht))]).sort((a, b) => b[1] - a[1]).slice(0, 12);
  const verw = [['Verkauft', 'verkauft'], ['Eigenverbrauch', 'eigen'], ['Verschenkt', 'verschenkt'], ['Entsorgt', 'entsorgt']].map(([n, s]) => [n, summe(pk.filter(p => p.status === s && imJ(p.abgangAm || p.eingefroren)), p => p.gewicht)]);
  const best = st.map(s => ({ s, e: erloesVon(s.id) })).filter(x => x.e > 0).sort((a, b) => b.e - a.e).slice(0, 8), lag = bestand();
  const jeJahr = [...gruppiere(v0, x => jagdjahr(x.datum))].sort((a, b) => a[0] - b[0]).map(([j, l]) => [jjName(j), summe(l, x => x.summe), `${l.length} ${l.length > 1 ? 'Verkäufe' : 'Verkauf'}`]);
  return `<div class="filter">${wahl('jj', [['alle', 'Alle Jagdjahre'], ...jahre([...v0.map(x => x.datum), ...st0.map(s => s.erlegtAm)]).map(j => [j, 'Jagdjahr ' + jjName(j)])], jj, 'aria-label="Jagdjahr"')}<button type="button" class="knopf" data-x="csvverkauf">Verkäufe (CSV)</button></div>
    <div class="kacheln">${kachel(euro(um), 'Umsatz')}${kachel(zahl(kgV, 1) + ' kg', 'verkauft')}${kgV ? kachel(euro(um / kgV), 'Ø je kg') : ''}${offen ? kachel(euro(offen), 'noch offen') : ''}${kachel(zahl(summe(lag, p => p.gewicht), 1) + ' kg', 'im Bestand')}${kachel(euro(summe(lag, p => (preisFuer(standardListe().id, p.wildart, p.teil, p.knochen) || 0) * p.gewicht)), 'Bestandswert')}</div>
    ${jeJahr.length > 1 ? balken('Umsatz je Jagdjahr', jeJahr, euro) : ''}${balken('Umsatz nach Teilstück', zaehle(pos, p => p.teil, p => p.betrag), euro)}${balken('Erzielter Preis je kg', jeKg, euro)}${balken('Ausbeute beim Zerlegen', aus, x => zahl(x) + ' %', 'verpacktes Gewicht im Verhältnis zum aufgebrochenen Stück')}${balken('Wohin das Wildbret ging', verw, x => kg(rund(x, 1)))}${balken('Kunden', zaehle(v, x => hole('kunden', x.kundeId)?.name || 'Ohne Namen', x => x.summe).slice(0, 10), euro)}
    ${best.length ? `<h3>Erlös je Stück</h3><table class="tab"><thead><tr><th>Stück</th><th>Aufgebr.</th><th>Erlös</th><th>€ je kg</th></tr></thead><tbody>${best.map(({ s, e }) => `<tr><td>${h(stueckName(s))}<small>${h(s.nr)} · ${datum(s.erlegtAm)}</small></td><td>${s.gewicht ? kg(s.gewicht) : '–'}</td><td>${euro(e)}</td><td>${s.gewicht ? zahl(e / s.gewicht, 2) : '–'}</td></tr>`).join('')}</tbody></table>` : ''}`;
}
const inJJ = (j, d) => j == null || j === 'alle' || jagdjahr(d) === Number(j);
export const streckeCsv = f => { const a = imRevier('ereignisse'), j = jahre(a.map(e => e.zeit)).includes(Number(f.jj)) ? f.jj : 'alle', l = a.filter(e => ['erlegung', 'fallwild'].includes(e.art) && inJJ(j, e.zeit)).sort((x, y) => x.zeit.localeCompare(y.zeit)); return dateiAusgeben(`Streckenliste ${aktivesRevier().name.replace(/[\\/:*?"<>|]/g, '-')} ${heute()}.csv`, csv([['Datum', 'Uhrzeit', 'Jagdjahr', 'Art', 'Wildart', 'Altersklasse', 'Anzahl', 'Gewicht kg', 'Einrichtung', 'Breite', 'Länge', 'Erleger', 'Waffe', 'Schussentfernung m', 'Fluchtstrecke m', 'Trefferlage', 'Schusszeichen', 'Wirkung', 'Jagdart', 'Jagdhund', 'Wildmarke', 'Notiz'], ...l.map(e => [datum(e.zeit), uhr(e.zeit), jjName(jagdjahr(e.zeit)), EREIGNISSE[e.art].n, e.wildart, e.klasse, e.anzahl, e.gewicht ?? '', hole('einrichtungen', e.einrichtungId)?.name, e.lat ?? '', e.lng ?? '', e.erleger, e.waffe, e.schussentfernung ?? '', e.fluchtstrecke ?? '', e.treffer, e.schusszeichen, e.wirkung, e.jagdart, e.jagdhund, e.wildmarke, e.notiz])]), 'text/csv;charset=utf-8'); };
export const verkaufCsv = f => dateiAusgeben(`Wildbretverkauf ${heute()}.csv`, csv([['Verkauf', 'Datum', 'Kunde', 'Wildart', 'Teil', 'Packung', 'Stück', 'Gewicht kg', 'Preis €/kg', 'Betrag €', 'Bezahlt', 'Zahlart'], ...alle('verkaeufe').filter(v => inJJ(f.jj, v.datum)).sort((a, b) => a.datum.localeCompare(b.datum)).flatMap(v => v.positionen.map(p => [v.nr, datum(v.datum), hole('kunden', v.kundeId)?.name || '', p.wildart, p.ganz ? p.teil : packName(p), hole('packungen', p.packungId)?.nr || '', hole('stuecke', p.stueckId)?.nr || '', p.gewicht, p.preisKg, p.betrag, v.bezahlt ? 'ja' : 'nein', v.zahlart]))]), 'text/csv;charset=utf-8');
