// Wildbret: Wildkammer → Zerlegen → Kühltruhe → Verkauf
import { $, $$, h, sym, melde, blatt, frage, feld, text, zahlfeld, wahl, chips, datum, heute, lokal, tageSeit, lies, ein, kg, euro, zahl, rund, summe, gruppiere, uid } from './hilfen.js';
import { standardListe, alle, hole, speichere, speichereAlle, aktivesRevier, einst, setzeEinst, naechsteNummer, naechstePackung, preise, preisFuer, mhd, sperre, packungenVon, bestand, erloesVon } from './daten.js';
import { WILDARTEN, wildart, TEILE, GANZ } from './stamm.js';
import { lebendig, zeile, leer, pille, hinweis, werte } from './bausteine.js';
import { ereignisZeigen } from './ereignisse.js';

const TRICH = { unnoetig: 'Nicht nötig', offen: 'Befund offen', negativ: 'Negativ', positiv: 'Positiv' };
const STATUS = { haengt: 'In der Wildkammer', zerlegt: 'Zerlegt', abgegeben: 'Im Ganzen abgegeben', verworfen: 'Verworfen' };
const PSTATUS = { bestand: 'Im Bestand', reserviert: 'Reserviert', verkauft: 'Verkauft', eigen: 'Eigenverbrauch', verschenkt: 'Verschenkt', entsorgt: 'Entsorgt' };
export const stueckName = s => `${s.anzahl > 1 ? s.anzahl + ' × ' : ''}${s.klasse || s.wildart}`;
export const packName = p => `${p.teil}${TEILE.find(t => t.n === p.teil)?.knochen ? (p.knochen ? ' mit Knochen' : ' ohne Knochen') : ''}`;
export const ausbeute = s => s.gewicht ? summe(packungenVon(s.id), p => p.gewicht) / s.gewicht : 0;
export const tageMhd = p => p.mhd ? -tageSeit(p.mhd) : 9999;
const std = () => standardListe().id;
/** Preis der Gruppe, sonst Standardliste, sonst Normalpreis */
export const preisMitErsatz = (g, art, teil, kn) => preisFuer(g, art, teil, kn) ?? preisFuer(std(), art, teil, kn) ?? preisFuer('normal', art, teil, kn);
export const lagerListe = () => alle('lager').sort((a, b) => a.name.localeCompare(b.name, 'de'));
const kunden = () => alle('kunden').sort((a, b) => a.name.localeCompare(b.name, 'de'));
const gruppen = () => preise().gruppen.map(g => [g.id, g.name]);

// ---------- Wildkammer ----------
export function kammer() {
  const l = alle('stuecke').sort((a, b) => b.erlegtAm.localeCompare(a.erlegtAm)), haengt = l.filter(s => s.status === 'haengt'), rest = l.filter(s => s.status !== 'haengt');
  if (!l.length) return leer('haus', 'Die Wildkammer ist leer', 'Jede Erlegung legt hier automatisch ein Stück an. Stücke aus anderen Revieren kannst du auch direkt aufnehmen.', '<button type="button" class="knopf haupt" data-x="stueckneu">Stück aufnehmen</button>');
  const karte = s => {
    const sp = sperre(s), t = tageSeit(s.erlegtAm);
    return `<article class="stueck"><button type="button" class="zeile" data-id="${h(s.id)}" data-art="stueck"><span class="zt"><b>${h(stueckName(s))}</b><small>${h(s.nr)} · ${h(s.wildart)} · ${s.gewicht ? kg(s.gewicht) : 'Gewicht fehlt'} · ${t <= 0 ? 'heute erlegt' : `seit ${t} Tag${t > 1 ? 'en' : ''}`}</small></span>${sp ? pille(sp, 'schlecht') : pille('Bereit', 'gut')}</button>
      <div class="reihe">${sp === 'Trichinenbefund fehlt' ? `<button type="button" class="knopf haupt" data-x="befund" data-st="${h(s.id)}">Befund eintragen</button>` : sp ? '' : `<button type="button" class="knopf haupt" data-x="zerlegen" data-st="${h(s.id)}">${sym('messer', 20)} Zerlegen</button><button type="button" class="knopf" data-x="ganz" data-st="${h(s.id)}">Im Ganzen abgeben</button>`}</div></article>`;
  };
  return `${haengt.length ? `<h3>Hängt gerade</h3>${haengt.map(karte).join('')}` : '<p class="still">Gerade hängt nichts in der Wildkammer.</p>'}
    <button type="button" class="knopf breit" data-x="stueckneu">${sym('plus', 20)} Stück aufnehmen</button>
    ${rest.length ? `<h3>Verarbeitet</h3><div class="liste">${rest.slice(0, 60).map(s => { const g = packungenVon(s.id), a = ausbeute(s); return zeile({ id: s.id, art: 'stueck', titel: stueckName(s), unter: `${h(s.nr)} · ${datum(s.erlegtAm)} · ${STATUS[s.status]}${g.length ? ` · ${kg(summe(g, p => p.gewicht))}${a ? ` (${zahl(a * 100)} %)` : ''}` : ''}`, rechts: erloesVon(s.id) ? euro(erloesVon(s.id)) : '' }); }).join('')}</div>` : ''}`;
}

export function stueckFormular(id) {
  const a = id ? hole('stuecke', id) : { wildart: 'Rehwild', erlegtAm: lokal(), anzahl: 1, status: 'haengt' }, essbar = WILDARTEN.filter(w => w.essbar);
  const b = blatt({ titel: id ? `Stück ${a.nr} ändern` : 'Stück aufnehmen', klasse: 'formular', inhalt: `<form>${feld('Wildart', wahl('wildart', essbar.map(w => w.n), a.wildart))}<div class="feld"><span>Altersklasse</span><div data-k></div></div>
    <div class="zwei">${feld('Gewicht aufgebrochen (kg)', zahlfeld('gewicht', a.gewicht))}${feld('Anzahl', zahlfeld('anzahl', a.anzahl || 1))}${feld('Wildmarke', text('wildmarke', a.wildmarke))}${feld('Cäsium (Bq/kg)', zahlfeld('caesium', a.caesium))}</div>${feld('Erlegt am', `<input type="datetime-local" name="erlegtAm" value="${h(a.erlegtAm)}">`)}${feld('Herkunft / Notiz', text('notiz', a.notiz))}</form>`, fuss: '<button type="button" class="knopf haupt breit" data-ok>Speichern</button>' });
  const f = $('form', b.el); let erst = true, laeuft = false; f.onsubmit = e => e.preventDefault();
  const kl = () => { const k = wildart(f.elements.wildart.value)?.klassen; $('[data-k]', f).innerHTML = chips('klasse', [...(k || []).map(x => x[0]), ['', 'unbekannt']], erst ? a.klasse || '' : ''); erst = false; };
  f.elements.wildart.onchange = kl; kl();
  $('[data-ok]', b.el).onclick = async () => {
    if (laeuft) return; const d = Object.fromEntries(new FormData(f)), g = lies(d.gewicht), bq = lies(d.caesium);
    if ((d.gewicht.trim() && !(g > 0)) || (d.caesium.trim() && !(bq >= 0))) return melde('Bitte Gewicht und Cäsium als Zahl eingeben.', 'fehler'); if (!d.erlegtAm) return melde('Bitte das Datum angeben.', 'fehler');
    const tr = wildart(d.wildart)?.trichinen;
    const s = { ...a, wildart: d.wildart, klasse: d.klasse || '', gewicht: g, caesium: bq, anzahl: Math.max(1, Math.round(lies(d.anzahl) || 1)), wildmarke: d.wildmarke.trim(), erlegtAm: d.erlegtAm, notiz: d.notiz.trim(), revierId: a.revierId || '', nr: a.nr || naechsteNummer('stuecke', d.erlegtAm), trichinen: id && a.wildart === d.wildart ? a.trichinen : tr ? 'offen' : 'unnoetig' };
    const paare = [['stuecke', s]], e = hole('ereignisse', a.ereignisId);
    if (e) paare.push(['ereignisse', { ...e, wildart: s.wildart, klasse: s.klasse, gewicht: g, anzahl: s.anzahl, wildmarke: s.wildmarke, zeit: s.erlegtAm }]);
    // Packungen folgen der Wildart; die Haltbarkeit nur, wenn sie noch der Vorschlag der alten Art ist
    if (id && a.wildart !== s.wildart) for (const p of packungenVon(id)) paare.push(['packungen', { ...p, wildart: s.wildart, mhd: p.eingefroren && p.mhd === mhd(a.wildart, p.teil, p.eingefroren) ? mhd(s.wildart, p.teil, p.eingefroren) : p.mhd }]);
    laeuft = true;
    try { await speichereAlle(paare); } catch (x) { laeuft = false; return melde('Speichern fehlgeschlagen: ' + x.message, 'fehler'); }
    await b.schliessen(); melde('Stück gespeichert.');
  };
}
export async function befund(id) {
  const s = hole('stuecke', id);
  const b = blatt({ titel: `Trichinenbefund ${s.nr}`, klasse: 'halb', inhalt: `<p>${h(stueckName(s))} vom ${datum(s.erlegtAm)}</p><div class="liste">${['negativ', 'positiv', 'offen'].map(k => zeile({ id: k, symbol: k === 'negativ' ? 'ok' : k === 'positiv' ? 'warn' : 'kalender', titel: { negativ: 'Negativ – freigegeben', positiv: 'Positiv – nicht verwertbar', offen: 'Noch kein Befund' }[k] })).join('')}</div>` });
  b.el.addEventListener('click', async e => { const z = e.target.closest('.zeile'); if (!z) return; await b.schliessen(); await speichere('stuecke', { ...hole('stuecke', id), trichinen: z.dataset.id, befundAm: z.dataset.id === 'offen' ? '' : heute() }); melde('Befund eingetragen.'); });
}

export function stueckZeigen(id) {
  const b = lebendig({ titel: 'Stück', klasse: 'halb' }, () => {
    const s = hole('stuecke', id); if (!s) return null;
    const g = packungenVon(id).sort((x, y) => x.nr.localeCompare(y.nr, 'de', { numeric: true })), sp = sperre(s), kgS = summe(g, p => p.gewicht), er = erloesVon(id), e = hole('ereignisse', s.ereignisId);
    return `<h3 class="kopf">${h(stueckName(s))}</h3><p>${pille(STATUS[s.status])} ${sp ? pille(sp, 'schlecht') : ''}</p>${s.caesium > 600 ? hinweis(`${zahl(s.caesium)} Bq/kg liegen über dem Grenzwert von 600 Bq/kg. Das Fleisch darf nicht in Verkehr gebracht werden.`, 'schlecht') : ''}
      ${werte([['Nummer', h(s.nr)], ['Wildart', h(s.wildart)], [s.zugang ? 'Zugang' : 'Erlegt', datum(s.erlegtAm)], ['Aufgebrochen', s.gewicht && kg(s.gewicht)], ['Wildmarke', h(s.wildmarke)], ['Trichinen', s.trichinen !== 'unnoetig' && TRICH[s.trichinen] + (s.befundAm ? ` am ${datum(s.befundAm)}` : '')], ['Cäsium', s.caesium != null && `${zahl(s.caesium)} Bq/kg`], ['Ausbeute', g.length && `${kg(kgS)}${s.gewicht ? ` · ${zahl(kgS / s.gewicht * 100)} %` : ''}`], ['Erlös bisher', (er || g.length) && euro(er)], ['Erlös je kg aufgebrochen', er && s.gewicht && euro(er / s.gewicht)], ['Notiz', h(s.notiz)]])}
      <div class="reihe">${sp === 'Trichinenbefund fehlt' ? '<button type="button" class="knopf haupt" data-x="befund">Befund eintragen</button>' : ''}${!sp && s.status !== 'abgegeben' ? `<button type="button" class="knopf ${g.length ? '' : 'haupt'}" data-x="zerlegen">${sym('messer', 20)} ${g.length ? 'Weitere Teile' : 'Zerlegen'}</button>` : ''}${!sp && s.status === 'haengt' ? '<button type="button" class="knopf" data-x="ganz">Im Ganzen abgeben</button>' : ''}<button type="button" class="knopf" data-x="aendern">Ändern</button>${e ? '<button type="button" class="knopf" data-x="ereignis">Zur Erlegung</button>' : ''}</div>
      ${g.length ? `<h3>Packungen</h3><div class="liste">${g.map(p => packZeile(p)).join('')}</div>` : ''}${!g.length && s.status === 'haengt' ? `<button type="button" class="knopf rot breit" data-x="verwerfen">Stück verwerfen oder löschen</button>` : s.status === 'verworfen' ? '<button type="button" class="knopf breit" data-x="zurueck">Zurück in die Wildkammer</button>' : ''}`;
  });
  b.el.addEventListener('click', async ev => {
    const z = ev.target.closest('.zeile'), x = ev.target.closest('[data-x]')?.dataset.x, s = hole('stuecke', id);
    if (z) return packungZeigen(z.dataset.id); if (!x) return;
    if (x === 'befund') befund(id); if (x === 'zerlegen') zerlegen(id); if (x === 'ganz') verkaufFormular({ stueck: id }); if (x === 'aendern') stueckFormular(id); if (x === 'ereignis') ereignisZeigen(s.ereignisId);
    if (x === 'zurueck') speichere('stuecke', { ...s, status: 'haengt' });
    if (x === 'verwerfen') { if (await frage('Stück verwerfen?', 'Verworfen bleibt es in der Übersicht, zählt aber nicht zum Bestand.', 'Verwerfen')) await speichere('stuecke', { ...s, status: 'verworfen' }); else if (!s.ereignisId && await frage('Ganz löschen?', 'Das Stück war ein Versehen und soll verschwinden.', 'Löschen')) await speichere('stuecke', { ...s, geloescht: true }); }
  });
}

// ---------- Zerlegen ----------
export async function zerlegen(id) {
  const s = hole('stuecke', id), sp = sperre(s); if (sp) return melde(sp + '.', 'fehler');
  let lager = lagerListe(); if (!lager.length) { await speichere('lager', { name: 'Kühltruhe' }); lager = lagerListe(); }
  const neu = [], da = packungenVon(id); let teil = 'Rücken', knochen = false;
  const b = blatt({ titel: `Zerlegen: ${stueckName(s)}`, klasse: 'formular', inhalt: `<p class="still">${h(s.nr)} · ${s.gewicht ? kg(s.gewicht) + ' aufgebrochen' : 'ohne Gewicht, darum keine Ausbeute'}${da.length ? ` · ${da.length} Packungen vorhanden` : ''}</p>
    <div class="zwei">${feld('Eingefroren am', `<input type="date" name="am" value="${heute()}">`)}${feld('Lagerort', wahl('lager', lager.map(l => [l.id, l.name]), einst('lagerZuletzt') || lager[0].id))}</div>
    <div class="feld"><span>Teil</span>${chips('teil', TEILE.map(t => t.n), teil)}</div><div class="feld" data-kn>${chips('kn', [['o', 'ohne Knochen'], ['m', 'mit Knochen']], 'o')}</div>
    <div class="wiegen"><input name="gewicht" inputmode="decimal" placeholder="Gewicht in kg" aria-label="Gewicht in kg" autocomplete="off" enterkeyhint="done"><button type="button" class="knopf haupt" data-dazu>${sym('plus', 20)} Packung</button></div><p class="summe" data-summe></p><div class="liste" data-liste></div>`, fuss: '<button type="button" class="knopf haupt breit" data-ok disabled>Einlagern</button>' });
  const el = b.el, g = $('[name=gewicht]', el);
  const zeig = () => {
    const t = TEILE.find(x => x.n === teil); $('[data-kn]', el).hidden = !t.knochen;
    const ges = summe([...da, ...neu], p => p.gewicht), w = summe(neu, p => (preisFuer(std(), s.wildart, p.teil, p.knochen) || 0) * p.gewicht);
    $('[data-summe]', el).innerHTML = neu.length || da.length ? `<b>${kg(ges)}</b>${s.gewicht ? ` · Ausbeute ${zahl(ges / s.gewicht * 100)} %` : ''}${w ? ` · neu eingelagert etwa ${euro(w)} nach „${h(standardListe().name)}“` : ''}` : '';
    $('[data-liste]', el).innerHTML = neu.map((p, i) => `<div class="zeile"><span class="zt"><b>${h(packName(p))}</b></span><span class="zr">${kg(p.gewicht)}</span><button type="button" class="rund" data-raus="${i}" aria-label="Entfernen">${sym('zu', 18)}</button></div>`).reverse().join('');
    const k = $('[data-ok]', el); k.disabled = !neu.length; k.textContent = neu.length ? `${neu.length} Packung${neu.length > 1 ? 'en' : ''} einlagern` : 'Einlagern';
  };
  const dazu = () => {
    const n = lies(g.value); if (!(n > 0)) { melde('Bitte ein Gewicht eingeben.', 'fehler'); return g.focus(); }
    if (n >= 60) return melde('Das Gewicht ist in Kilogramm gemeint, zum Beispiel 0,85.', 'fehler');
    const t = TEILE.find(x => x.n === teil); neu.push({ teil, knochen: t.knochen ? knochen : false, gewicht: rund(n, 3) }); b.geaendert = true; g.value = ''; g.focus(); zeig();
    if (s.gewicht && summe([...da, ...neu], p => p.gewicht) > s.gewicht) melde('Die Packungen wiegen zusammen mehr als das Stück. Bitte prüfen.', 'fehler');
  };
  el.addEventListener('change', e => { if (e.target.name === 'teil') { teil = e.target.value; const t = TEILE.find(x => x.n === teil); knochen = !!t.immerMit; const r = $(`[name=kn][value=${knochen ? 'm' : 'o'}]`, el); r.checked = true; zeig(); g.focus(); } if (e.target.name === 'kn') { knochen = e.target.value === 'm'; g.focus(); } });
  $('[data-dazu]', el).onclick = dazu; g.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); dazu(); } });
  el.addEventListener('click', e => { const r = e.target.closest('[data-raus]'); if (r) { neu.splice(Number(r.dataset.raus), 1); zeig(); } }); zeig();
  let laeuft = false;
  $('[data-ok]', el).onclick = async () => {
    if (laeuft) return; if (g.value.trim()) return melde('Im Gewichtsfeld steht noch etwas. Erst „Packung“ tippen oder leeren.', 'fehler');
    laeuft = true; const am = $('[name=am]', el).value || heute(), lagerId = $('[name=lager]', el).value; let n = naechstePackung(s); const jetzt = hole('stuecke', id);
    try { await speichereAlle([...neu.map(p => ['packungen', { ...p, nr: `${s.nr}-${n++}`, stueckId: id, wildart: s.wildart, eingefroren: am, mhd: mhd(s.wildart, p.teil, am), lagerId, status: 'bestand' }]), ['stuecke', { ...jetzt, status: 'zerlegt', zerlegtAm: jetzt.zerlegtAm || am }], ['einst', { id: 'lagerZuletzt', wert: lagerId }]]); }
    catch (x) { laeuft = false; return melde('Speichern fehlgeschlagen: ' + x.message, 'fehler'); }
    await b.schliessen(); melde(`${neu.length} Packungen eingelagert.`);
  };
}

// ---------- Kühltruhe ----------
const auswahl = new Set();
const ampel = p => { const t = tageMhd(p); return t < 0 ? pille('abgelaufen', 'schlecht') : t <= 60 ? pille(`noch ${t} Tage`, 'mittel') : ''; };
function packZeile(p, waehlbar) {
  const offen = p.status === 'bestand' || p.status === 'reserviert', preis = preisFuer(std(), p.wildart, p.teil, p.knochen);
  const inh = `<span class="zt"><b>${h(packName(p))}</b><small>${h(p.nr)} · ${offen ? `bis ${datum(p.mhd).slice(3)}` : PSTATUS[p.status]}${p.status === 'reserviert' ? ` · reserviert${p.kundeId ? ' für ' + h(hole('kunden', p.kundeId)?.name || '') : ''}` : ''}${p.notiz ? ` · ${h(p.notiz)}` : ''}</small></span>${offen && p.pruefen ? pille('prüfen', 'mittel') : ''}${offen ? ampel(p) : ''}<span class="zr">${kg(p.gewicht)}${preis ? `<small>${euro(preis * p.gewicht)}</small>` : ''}</span>`;
  return waehlbar ? `<div class="zeile waehlbar"><label><input type="checkbox" data-pack="${h(p.id)}" ${auswahl.has(p.id) ? 'checked' : ''} aria-label="${h(packName(p))} auswählen"></label><button type="button" data-id="${h(p.id)}" data-art="packung">${inh}</button></div>` : `<button type="button" class="zeile" data-id="${h(p.id)}" data-art="packung">${inh}</button>`;
}
export function truhe(filter) {
  const l = bestand(); for (const id of [...auswahl]) if (!l.some(p => p.id === id)) auswahl.delete(id);
  if (!l.length) return leer('truhe', 'Die Kühltruhe ist leer', 'Sobald du ein Stück zerlegst, stehen die Packungen hier mit Gewicht, Lagerort und Haltbarkeit.');
  const w = p => (preisFuer(std(), p.wildart, p.teil, p.knochen) || 0) * p.gewicht, ohne = new Set(l.filter(p => preisFuer(std(), p.wildart, p.teil, p.knochen) == null).map(p => `${p.wildart}: ${packName(p)}`));
  const bald = l.filter(p => tageMhd(p) >= 0 && tageMhd(p) <= 60).length, ab = l.filter(p => tageMhd(p) < 0).length, orte = lagerListe(), arten = [...new Set(l.map(p => p.wildart))].sort();
  // Filter ohne sichtbaren Chip nicht anwenden, sonst bleibt die Liste ohne Ausweg leer
  const fw = arten.length > 1 && arten.includes(filter.wild) ? filter.wild : '', fl = orte.length > 1 && orte.some(o => o.id === filter.lager) ? filter.lager : '';
  const z = l.filter(p => (!fw || p.wildart === fw) && (!fl || p.lagerId === fl)).sort((a, b) => TEILE.findIndex(t => t.n === a.teil) - TEILE.findIndex(t => t.n === b.teil) || a.mhd.localeCompare(b.mhd));
  return `<div class="kacheln"><div><b>${zahl(summe(l, p => p.gewicht), 1)} kg</b><span>${l.length} Packung${l.length > 1 ? 'en' : ''}</span></div><div><b>${euro(summe(l, w))}</b><span>Wert nach „${h(standardListe().name)}“</span></div></div>
    <button type="button" class="knopf breit" data-x="angebot">${sym('teilen', 20)} Angebot als Nachricht schreiben</button>
    ${ab ? hinweis(`${ab} Packung${ab > 1 ? 'en sind' : ' ist'} über dem Haltbarkeitsdatum`, 'schlecht') : ''}${bald ? hinweis(`${bald} Packung${bald > 1 ? 'en laufen' : ' läuft'} in den nächsten 60 Tagen ab. Zuerst verbrauchen oder verkaufen.`) : ''}${ohne.size ? hinweis(`Ohne Preis und darum nicht im Wert: ${[...ohne].slice(0, 4).map(h).join(', ')}${ohne.size > 4 ? ' und weitere' : ''}. <button type="button" class="link" data-x="preise">Preise festlegen</button>`) : ''}
    ${arten.length > 1 ? chips('fwild', [['', 'Alle'], ...arten], fw) : ''}${orte.length > 1 ? chips('flager', [['', 'Alle Orte'], ...orte.map(o => [o.id, o.name])], fl) : ''}
    ${[...gruppiere(z, p => p.wildart)].map(([a, x]) => `<h3>${h(a)} <small>${kg(summe(x, p => p.gewicht))}</small></h3><div class="liste">${x.map(p => packZeile(p, true)).join('')}</div>`).join('')}<div class="abstand"></div><div id="auswahl"></div>`;
}
export function auswahlLeiste() {
  const e = $('#auswahl'); if (!e) return; const p = [...auswahl].map(i => hole('packungen', i)).filter(Boolean);
  e.innerHTML = p.length ? `<span><b>${p.length}</b> ausgewählt<small>${kg(summe(p, x => x.gewicht))}</small></span><button type="button" class="knopf" data-x="pmehr">Mehr</button><button type="button" class="knopf haupt" data-x="pverkauf">Verkaufen</button>` : ''; e.classList.toggle('an', !!p.length);
}
export function packWaehlen(id, an) { an ? auswahl.add(id) : auswahl.delete(id); auswahlLeiste(); }
export const auswahlVerkaufen = () => verkaufFormular({ packungen: [...auswahl] });
export const auswahlMehr = () => packAktion([...auswahl]);

function packAktion(ids) {
  const orte = lagerListe(), b = blatt({ titel: `${ids.length} Packung${ids.length > 1 ? 'en' : ''}`, klasse: 'halb', inhalt: `<div class="liste">${[['reserviert', 'kalender', 'Reservieren'], ['bestand', 'truhe', 'Reservierung aufheben'], ['eigen', 'haus', 'Eigenverbrauch'], ['verschenkt', 'person', 'Verschenkt'], ['entsorgt', 'muell', 'Entsorgt']].map(([k, s, t]) => zeile({ id: k, symbol: s, titel: t })).join('')}</div>${orte.length > 1 ? `<h3>Umlagern nach</h3><div class="liste">${orte.map(o => zeile({ id: 'l:' + o.id, symbol: 'truhe', titel: o.name })).join('')}</div>` : ''}` });
  b.el.addEventListener('click', async e => {
    const z = e.target.closest('.zeile'); if (!z) return; const k = z.dataset.id; await b.schliessen(); let kundeId = '';
    if (k === 'reserviert') { kundeId = await kundeWaehlen('Für wen reservieren?'); if (kundeId === null) return; }
    await speichereAlle(ids.map(i => hole('packungen', i)).filter(Boolean).map(p => ['packungen', k.startsWith('l:') ? { ...p, lagerId: k.slice(2) } : { ...p, status: k, kundeId, abgangAm: ['eigen', 'verschenkt', 'entsorgt'].includes(k) ? heute() : '' }]));
    auswahl.clear(); auswahlLeiste(); melde(k.startsWith('l:') ? 'Umgelagert.' : `${PSTATUS[k]}.`);
  });
}
export function packungZeigen(id) {
  const b = lebendig({ titel: 'Packung', klasse: 'halb' }, () => {
    const p = hole('packungen', id); if (!p) return null; const s = hole('stuecke', p.stueckId), v = hole('verkaeufe', p.verkaufId), offen = p.status === 'bestand' || p.status === 'reserviert';
    return `<h3 class="kopf">${h(packName(p))}</h3><p>${pille(PSTATUS[p.status])} ${offen ? ampel(p) : ''}</p>${offen && p.pruefen ? `${hinweis('Nicht bestätigt, ob diese Packung noch in der Truhe liegt.')}<button type="button" class="knopf breit" data-x="istda">${sym('ok', 20)} Ist noch da</button>` : ''}${werte([['Nummer', h(p.nr)], ['Wildart', h(p.wildart)], ['Gewicht', kg(p.gewicht)], ['Notiz', h(p.notiz)], ['Eingefroren', datum(p.eingefroren)], ['Haltbar bis', datum(p.mhd)], ['Lagerort', h(hole('lager', p.lagerId)?.name)], ['Herkunft', s && h(`${stueckName(s)}, ${datum(s.erlegtAm)}`)], ...preise().gruppen.map(g => { const x = preisFuer(g.id, p.wildart, p.teil, p.knochen); return [g.name, x != null && `${euro(x * p.gewicht)} <small>(${euro(x)}/kg)</small>`]; })])}
      <div class="reihe">${offen ? '<button type="button" class="knopf haupt" data-x="verkauf">Verkaufen</button><button type="button" class="knopf" data-x="mehr">Anders verwenden</button><button type="button" class="knopf" data-x="gewicht">Ändern</button>' : v ? '<button type="button" class="knopf" data-x="zumverkauf">Zum Verkauf</button>' : '<button type="button" class="knopf" data-x="zurueck">Zurück in den Bestand</button>'}${s ? '<button type="button" class="knopf" data-x="stueck">Zum Stück</button>' : ''}</div>`;
  });
  b.el.addEventListener('click', async e => {
    const x = e.target.closest('[data-x]')?.dataset.x, p = hole('packungen', id); if (!x || !p) return;
    if (x === 'verkauf') { await b.schliessen(); verkaufFormular({ packungen: [id] }); } if (x === 'mehr') packAktion([id]); if (x === 'gewicht') packungAendern(id); if (x === 'zumverkauf') verkaufZeigen(p.verkaufId); if (x === 'stueck') stueckZeigen(p.stueckId);
    if (x === 'istda') { await speichere('packungen', { ...p, pruefen: false }); melde('Bestätigt.'); }
    if (x === 'zurueck') speichere('packungen', { ...p, status: 'bestand', kundeId: '', abgangAm: '' });
  });
}
function packungAendern(id) {
  const p = hole('packungen', id), b = blatt({ titel: `Packung ${p.nr}`, klasse: 'formular', inhalt: `<form>${feld('Teil', wahl('teil', TEILE.map(t => t.n), p.teil))}${feld('Knochen', wahl('kn', [['', 'ohne Knochen'], ['1', 'mit Knochen']], p.knochen ? '1' : ''))}<div class="zwei">${feld('Gewicht (kg)', zahlfeld('gewicht', p.gewicht))}${feld('Lagerort', wahl('lager', lagerListe().map(l => [l.id, l.name]), p.lagerId))}${feld('Eingefroren', `<input type="date" name="am" value="${h(p.eingefroren)}" required>`)}${feld('Haltbar bis', `<input type="date" name="mhd" value="${h(p.mhd)}" required>`)}</div>${feld('Notiz', text('notiz', p.notiz, 'placeholder="z. B. 2 Stücke, nur zusammen"'))}</form>`, fuss: '<button type="button" class="knopf rot" data-weg>Löschen</button><button type="button" class="knopf haupt" data-ok>Speichern</button>' });
  $('[data-ok]', b.el).onclick = async () => { const d = Object.fromEntries(new FormData($('form', b.el))), g = lies(d.gewicht); if (!(g > 0) || !d.am || !d.mhd) return melde('Bitte Gewicht und Daten ausfüllen.', 'fehler'); await speichere('packungen', { ...p, teil: d.teil, knochen: !!TEILE.find(t => t.n === d.teil).knochen && d.kn === '1', gewicht: rund(g, 3), lagerId: d.lager, eingefroren: d.am, mhd: d.mhd, notiz: d.notiz.trim() }); await b.schliessen(); melde('Packung geändert.'); };
  $('[data-weg]', b.el).onclick = async () => { if (await frage('Packung löschen?', 'Nur bei falscher Eingabe. Für verbrauchte Packungen gibt es „Eigenverbrauch“ und „Entsorgt“.', 'Löschen')) { await b.schliessen(); await speichere('packungen', { ...p, geloescht: true }); } };
}

// ---------- Angebot als Nachricht ----------
const ANGEBOT = { titel: 'Frisches Wild aus der Region', schluss: 'Wer zuerst schreibt, bekommt das Stück – kurze Nachricht genügt. Abholung nach Absprache.', name: '' };
const und = a => a.length > 1 ? `${a.slice(0, -1).join(', ')} und ${a.at(-1)}` : a[0] || '';
/** Text für WhatsApp oder E-Mail. Nennt nur Wildart und Teilstücke, nie Stück, Geschlecht oder Herkunft. */
export function angebotsText(l, gruppe, mitPreis, v) {
  const alleMit = l.every(p => p.knochen), preis = p => preisMitErsatz(gruppe, p.wildart, p.teil, p.knochen), arten = [...new Set(l.map(p => p.wildart))], name = p => alleMit ? p.teil : packName(p), je = new Map();
  for (const p of l) if (preis(p) != null) je.set(`${arten.length > 1 ? p.wildart + ' ' : ''}${name(p)}`, preis(p));
  const z = p => `• ${name(p)}${p.notiz ? ` (${p.notiz})` : ''}, ${kg(p.gewicht)}${mitPreis && preis(p) != null ? ` – ${euro(rund(preis(p) * p.gewicht))}` : ''}`;
  return [`${v.titel}`, `Hallo,\n\nab sofort kann ich wieder ${und(arten)} abgeben. Alles ist küchenfertig und vakuumverpackt${alleMit ? ', mit Knochen' : ''}:`,
    ...arten.map(a => `${arten.length > 1 ? a + ':\n' : ''}${l.filter(p => p.wildart === a).map(z).join('\n')}`),
    mitPreis ? (je.size ? `Preis je kg: ${[...je].map(([n, x]) => `${n} ${zahl(x, x % 1 ? 2 : 0)} €`).join(', ')}` : '') : 'Preise gerne auf Nachfrage.', v.schluss, v.name].filter(Boolean).join('\n\n');
}
export function angebotSchreiben() {
  const v = { ...ANGEBOT, ...einst('angebot', {}) }, frei = bestand().filter(p => p.status === 'bestand' && tageMhd(p) >= 0).sort((a, b) => a.wildart.localeCompare(b.wildart) || TEILE.findIndex(t => t.n === a.teil) - TEILE.findIndex(t => t.n === b.teil) || b.gewicht - a.gewicht);
  if (!frei.length) return melde('Im Bestand ist gerade nichts frei.', 'fehler');
  const w = new Set(frei.filter(p => auswahl.size ? auswahl.has(p.id) : !p.pruefen).map(p => p.id));
  const b = blatt({ titel: 'Angebot schreiben', klasse: 'halb', inhalt: `${frei.some(p => p.pruefen) ? hinweis('Packungen mit „prüfen“ sind nicht angehakt. Schau erst nach, ob sie noch da sind.') : ''}<div class="liste">${frei.map(p => `<label class="zeile"><input type="checkbox" data-p value="${h(p.id)}" ${w.has(p.id) ? 'checked' : ''}><span class="zt"><b>${h(packName(p))}</b><small>${h(p.wildart)}${p.notiz ? ` · ${h(p.notiz)}` : ''}</small></span>${p.pruefen ? pille('prüfen', 'mittel') : ''}<span class="zr">${kg(p.gewicht)}</span></label>`).join('')}</div>
    <div class="feld"><span>Preise</span>${chips('preis', [['1', 'Mit Preisen'], ['', 'Ohne Preise']], '1')}</div><div class="feld"><span>Preisliste</span>${chips('liste', gruppen(), std())}</div>${feld('Unterschrift', text('name', v.name))}${feld('Nachricht', '<textarea name="t" rows="16"></textarea>', 'Du kannst den Text vor dem Versenden noch ändern.')}`, fuss: `<button type="button" class="knopf haupt breit" data-ok>${sym('teilen', 20)} Teilen oder kopieren</button>` });
  const t = $('[name=t]', b.el), neu = () => { const l = frei.filter(p => w.has(p.id)); t.value = l.length ? angebotsText(l, $('[name=liste]:checked', b.el).value, !!$('[name=preis]:checked', b.el).value, v) : ''; $('[data-ok]', b.el).disabled = !l.length; };
  b.el.addEventListener('change', e => { if (e.target === t) return; if ('p' in e.target.dataset) e.target.checked ? w.add(e.target.value) : w.delete(e.target.value); if (e.target.name === 'name') { v.name = e.target.value.trim(); setzeEinst('angebot', { ...einst('angebot', {}), name: v.name }); } neu(); }); neu();
  $('[data-ok]', b.el).onclick = async () => { if (navigator.share && matchMedia('(pointer: coarse)').matches) navigator.share({ text: t.value }).catch(() => {}); else { await navigator.clipboard.writeText(t.value); melde('Nachricht kopiert. Jetzt zum Beispiel in WhatsApp einfügen.'); } };
}

// ---------- Kunden ----------
export function kundeFormular(id, danach) {
  const k = id ? hole('kunden', id) : { preisgruppe: std() }, b = blatt({ titel: id ? 'Kunde ändern' : 'Neuer Kunde', klasse: 'formular', inhalt: `<form>${feld('Name', text('name', k.name, 'autocapitalize="words"'))}${feld('Telefon', text('telefon', k.telefon, 'type="tel"'))}<div class="feld"><span>Preisgruppe</span>${chips('preisgruppe', gruppen(), k.preisgruppe)}</div>${feld('Notiz', text('notiz', k.notiz, 'placeholder="z. B. mag Rücken ohne Knochen"'))}</form>`, fuss: `${id ? '<button type="button" class="knopf rot" data-weg>Löschen</button>' : ''}<button type="button" class="knopf haupt" data-ok>Speichern</button>` });
  $('[data-ok]', b.el).onclick = async () => { const d = Object.fromEntries(new FormData($('form', b.el))); if (!d.name.trim()) return melde('Bitte einen Namen eingeben.', 'fehler'); const n = await speichere('kunden', { ...k, name: d.name.trim(), telefon: d.telefon.trim(), preisgruppe: d.preisgruppe, notiz: d.notiz.trim() }); await b.schliessen(); danach?.(n.id); };
  const w = $('[data-weg]', b.el); if (w) w.onclick = async () => { if (alle('verkaeufe').some(v => v.kundeId === id)) return melde('Zu diesem Kunden gibt es Verkäufe. Er bleibt darum erhalten.', 'fehler'); if (await frage('Kunde löschen?', k.name, 'Löschen')) { await b.schliessen(); await speichere('kunden', { ...k, geloescht: true }); } };
}
/** → Kunden-ID, '' (ohne) oder null (abgebrochen) */
function kundeWaehlen(titel) {
  return new Promise(ok => {
    let erg = null; const b = blatt({ titel, klasse: 'halb', inhalt: `<div class="liste">${kunden().map(k => zeile({ id: k.id, symbol: 'person', titel: k.name })).join('')}${zeile({ id: '-', symbol: 'person', titel: 'Ohne Namen' })}${zeile({ id: '+', symbol: 'plus', titel: 'Neuer Kunde' })}</div>`, beiZu: () => { if (erg !== '+') ok(erg); } });
    b.el.addEventListener('click', async e => { const z = e.target.closest('.zeile'); if (!z) return; const i = z.dataset.id; erg = i === '-' ? '' : i; await b.schliessen(); if (i === '+') kundeFormular(null, ok); });
  });
}
export const kundenListe = () => { const l = kunden(); return `${l.length ? `<div class="liste">${l.map(k => { const v = alle('verkaeufe').filter(x => x.kundeId === k.id); return zeile({ id: k.id, art: 'kunde', symbol: 'person', titel: k.name, unter: `${h(preise().gruppen.find(g => g.id === k.preisgruppe)?.name || 'Normalpreis')} · ${v.length} ${v.length === 1 ? 'Verkauf' : 'Verkäufe'}`, rechts: v.length ? euro(summe(v, x => x.summe)) : '' }); }).join('')}</div>` : leer('person', 'Noch keine Kunden', 'Kunden kannst du hier anlegen oder direkt beim Verkauf.')}<button type="button" class="knopf breit" data-x="kundeneu">${sym('plus', 20)} Kunde anlegen</button>`; };

// ---------- Verkauf ----------
export function verkaufListe(filter) {
  const l = alle('verkaeufe').sort((a, b) => b.datum.localeCompare(a.datum) || b.nr.localeCompare(a.nr)), offen = l.filter(v => !v.bezahlt);
  const knopf = `<button type="button" class="knopf haupt breit" data-x="verkauf">${sym('plus', 20)} Verkauf eintragen</button>`;
  if (!l.length) return leer('euro', 'Noch keine Verkäufe', 'Wähle Packungen aus der Kühltruhe. Preise schlägt die App nach deiner Preisliste vor.', knopf);
  if (!offen.length) filter.offen = false;
  const z = filter.offen ? offen : l;
  return `${knopf}${offen.length ? hinweis(`${offen.length} offen, zusammen ${euro(summe(offen, v => v.summe))} <button type="button" class="link" data-x="offen">${filter.offen ? 'Alle zeigen' : 'Nur offene zeigen'}</button>`) : ''}
    <div class="liste">${z.map(v => zeile({ id: v.id, art: 'verkauf', titel: hole('kunden', v.kundeId)?.name || 'Ohne Namen', unter: `${datum(v.datum)} · ${v.positionen.length} Position${v.positionen.length > 1 ? 'en' : ''} · ${h(v.nr)}`, marke: v.bezahlt ? '' : pille('offen', 'mittel'), rechts: euro(v.summe) })).join('')}</div>`;
}

export function verkaufFormular({ packungen = [], stueck, id } = {}) {
  const alt = id && hole('verkaeufe', id), pos = []; let kundeId = alt?.kundeId || '', gruppe = alt?.gruppe || std(), fest = null, laeuft = false;
  const erste = packungen.map(i => hole('packungen', i)).filter(Boolean); if (!alt && erste.length && erste.every(p => p.kundeId && p.kundeId === erste[0].kundeId)) kundeId = erste[0].kundeId;
  if (kundeId && !alt?.gruppe) gruppe = hole('kunden', kundeId)?.preisgruppe || std();
  const dazu = p => { if (!pos.some(x => x.packungId === p.id)) pos.push({ packungId: p.id, stueckId: p.stueckId, wildart: p.wildart, teil: p.teil, knochen: p.knochen, bez: `${packName(p)} (${p.wildart})`, gewicht: p.gewicht, preisKg: preisMitErsatz(gruppe, p.wildart, p.teil, p.knochen) }); };
  if (alt) pos.push(...alt.positionen.map(p => ({ ...p, hand: true }))); else { erste.forEach(dazu); if (stueck) { const s = hole('stuecke', stueck), sp = sperre(s); if (sp) return melde(sp + '.', 'fehler'); pos.push({ stueckId: s.id, ganz: true, wildart: s.wildart, teil: GANZ, bez: `${stueckName(s)} (${s.wildart}), ganz in der Decke`, gewicht: s.gewicht || 0, preisKg: preisMitErsatz(gruppe, s.wildart, GANZ) }); } }
  const b = blatt({ titel: alt ? `Verkauf ${alt.nr} ändern` : 'Verkauf', klasse: 'formular', inhalt: `<form><div class="zwei">${feld('Kunde', '<select name="kunde"></select>')}${feld('Datum', `<input type="date" name="datum" value="${h(alt?.datum || heute())}">`)}</div><div class="feld"><span>Preisliste</span>${chips('gruppe', gruppen(), gruppe)}</div><h3>Positionen</h3><div data-pos></div><button type="button" class="knopf breit" data-dazu>${sym('plus', 20)} Aus der Kühltruhe</button>
    <div class="endsumme"><span>Summe</span><label><input name="summe" inputmode="decimal" aria-label="Endbetrag in Euro" autocomplete="off"> €</label></div><p class="still" data-nachlass></p><div class="feld"><span>Bezahlt</span>${chips('bezahlt', [['Bar', 'Bar'], ['Überweisung', 'Überweisung'], ['PayPal', 'PayPal'], ['', 'Noch offen']], alt ? (alt.bezahlt ? alt.zahlart : '') : 'Bar')}</div>${feld('Notiz', text('notiz', alt?.notiz))}</form>`, fuss: '<button type="button" class="knopf haupt breit" data-ok>Verkauf speichern</button>' });
  const f = $('form', b.el); f.onsubmit = e => e.preventDefault();
  const kundenWahl = () => { f.elements.kunde.innerHTML = [['', 'Ohne Namen'], ...kunden().map(k => [k.id, k.name]), ['+', 'Neuer Kunde …']].map(([v, t]) => `<option value="${h(v)}" ${v === kundeId ? 'selected' : ''}>${h(t)}</option>`).join(''); };
  const betrag = p => rund((p.preisKg || 0) * (p.gewicht || 0)), regulaer = () => rund(summe(pos, betrag));
  const rechne = schreibe => { const r = regulaer(); if (schreibe && fest == null) f.elements.summe.value = ein(r.toFixed(2)); const e = lies(f.elements.summe.value); $('[data-nachlass]', b.el).textContent = e != null && Math.abs(e - r) > 0.004 ? `${e < r ? 'Nachlass' : 'Aufschlag'} ${euro(Math.abs(e - r))} gegenüber ${euro(r)}` : ''; $$('[data-betrag]', b.el).forEach((x, i) => { x.textContent = euro(betrag(pos[i])); }); };
  const zeig = () => { $('[data-pos]', b.el).innerHTML = pos.length ? pos.map((p, i) => `<div class="position"><b>${h(p.bez)}</b><button type="button" class="rund" data-raus="${i}" aria-label="Position entfernen">${sym('zu', 18)}</button><label>${p.ganz ? `<input data-gewicht="${i}" inputmode="decimal" value="${h(ein(p.gewicht || ''))}" aria-label="Gewicht in kg"> kg` : kg(p.gewicht)}</label><label>× <input data-preis="${i}" inputmode="decimal" value="${h(ein(p.preisKg))}" placeholder="Preis" aria-label="Preis je kg"> €/kg</label><span data-betrag></span></div>`).join('') : '<p class="still">Noch keine Position.</p>'; rechne(true); };
  f.addEventListener('input', e => { const g = e.target.dataset.gewicht, p = e.target.dataset.preis; if (g != null) { pos[g].gewicht = lies(e.target.value) || 0; rechne(true); } if (p != null) { pos[p].preisKg = lies(e.target.value); pos[p].hand = true; rechne(true); } if (e.target.name === 'summe') { fest = e.target.value.trim() ? lies(e.target.value) : null; rechne(false); } });
  const neuePreise = () => { for (const p of pos) if (!p.hand) p.preisKg = preisMitErsatz(gruppe, p.wildart, p.teil, p.knochen); zeig(); };
  f.addEventListener('change', e => {
    if (e.target.name === 'gruppe') { gruppe = e.target.value; fest = null; for (const p of pos) p.hand = false; neuePreise(); }
    if (e.target.name === 'kunde') { const setze = k => { kundeId = k; kundenWahl(); const g = hole('kunden', k)?.preisgruppe; if (g) { gruppe = g; $(`[name=gruppe][value="${g}"]`, f).checked = true; neuePreise(); } }; if (e.target.value === '+') { kundenWahl(); kundeFormular(null, setze); } else setze(e.target.value); }
  });
  b.el.addEventListener('click', async e => {
    const r = e.target.closest('[data-raus]'); if (r) { pos.splice(Number(r.dataset.raus), 1); b.geaendert = true; zeig(); }
    if (e.target.closest('[data-dazu]')) { const w = await packungenHolen(pos.map(p => p.packungId), kundeId); if (w.length) { w.map(i => hole('packungen', i)).forEach(dazu); b.geaendert = true; zeig(); } }
  });
  $('[data-ok]', b.el).onclick = async () => {
    if (laeuft) return; const d = Object.fromEntries(new FormData(f)), s = lies(d.summe); if (!pos.length) return melde('Bitte mindestens eine Position auswählen.', 'fehler'); if (!d.datum) return melde('Bitte das Datum angeben.', 'fehler');
    if (pos.some(p => !(p.gewicht > 0))) return melde('Bitte das Gewicht des Stücks eintragen.', 'fehler'); if (s == null || s < 0) return melde('Bitte einen gültigen Endbetrag eintragen.', 'fehler'); if (pos.some(p => p.preisKg == null) && fest == null) return melde('Bei einer Position fehlt der Preis.', 'fehler');
    const warn = pos.map(p => hole('stuecke', p.stueckId)).find(x => x?.caesium > 600); if (warn) return melde(`Stück ${warn.nr} liegt über dem Cäsium-Grenzwert und darf nicht abgegeben werden.`, 'fehler');
    // Sperre nur für neu hinzugekommene Positionen prüfen, damit alte Verkäufe änderbar bleiben
    const schon = new Set((alt?.positionen || []).map(a => a.packungId || a.stueckId)), gesperrt = pos.filter(p => !schon.has(p.packungId || p.stueckId)).map(p => hole('stuecke', p.stueckId)).find(x => x && sperre(x));
    if (gesperrt) return melde(`Stück ${gesperrt.nr}: ${sperre(gesperrt)}.`, 'fehler');
    laeuft = true; const vid = id || uid(), r = regulaer(), ges = rund(s), ohne = pos.filter(p => p.preisKg == null), restOhne = rund(ges - r); let rest = ges, positionen;
    // Endbetrag anteilig auf die Positionen legen, damit die Auswertung je Stück und Teil auf den Cent stimmt
    if (ohne.length && r > 0 && restOhne >= 0) {
      // Positionen mit Preis zum regulären Betrag, der Rest nach Gewicht auf die ohne Preis
      const gw = summe(ohne, p => p.gewicht); let n = 0; rest = restOhne;
      positionen = pos.map(p => { const { hand, ...q } = p; if (p.preisKg != null) return { ...q, betrag: betrag(p) }; const x = ++n === ohne.length ? rund(rest) : rund(restOhne * p.gewicht / gw); rest -= x; return { ...q, preisKg: rund(x / p.gewicht), betrag: x }; });
    } else {
      const basis = r > 0 ? betrag : p => p.gewicht, bs = summe(pos, basis);
      positionen = pos.map((p, i) => { const x = i === pos.length - 1 ? rund(rest) : rund(ges * basis(p) / bs); rest -= x; const { hand, ...q } = p; return { ...q, preisKg: p.preisKg ?? rund(x / p.gewicht), betrag: x }; });
    }
    const v = { ...alt, id: vid, nr: alt?.nr || naechsteNummer('verkaeufe', d.datum, 'V'), datum: d.datum, kundeId, positionen, summe: ges, gruppe, bezahlt: !!d.bezahlt, zahlart: d.bezahlt || '', bezahltAm: d.bezahlt ? alt?.bezahltAm || d.datum : '', notiz: d.notiz.trim() };
    const paare = [['verkaeufe', v]]; for (const a of alt?.positionen || []) if (!pos.some(p => (p.packungId || p.stueckId) === (a.packungId || a.stueckId))) paare.push(freigeben(a));
    for (const p of pos) paare.push(p.packungId ? ['packungen', { ...hole('packungen', p.packungId), status: 'verkauft', kundeId, verkaufId: vid, abgangAm: d.datum }] : ['stuecke', { ...hole('stuecke', p.stueckId), status: 'abgegeben', gewicht: p.gewicht, verkaufId: vid }]);
    await speichereAlle(paare.filter(Boolean)); auswahl.clear(); auswahlLeiste(); await b.schliessen(); melde(`Verkauf über ${euro(ges)} gespeichert.`); if (!id) verkaufZeigen(vid);
  };
  kundenWahl(); if (alt && Math.abs(alt.summe - regulaer()) > 0.004) { fest = alt.summe; f.elements.summe.value = ein(alt.summe.toFixed(2)); } zeig();
}
const freigeben = p => p.packungId ? hole('packungen', p.packungId) && ['packungen', { ...hole('packungen', p.packungId), status: 'bestand', kundeId: '', verkaufId: '', abgangAm: '' }] : hole('stuecke', p.stueckId) && ['stuecke', { ...hole('stuecke', p.stueckId), status: 'haengt', verkaufId: '' }];
function packungenHolen(schon, kundeId) {
  return new Promise(ok => {
    const l = bestand().filter(p => !schon.includes(p.id)).sort((a, b) => (b.kundeId === kundeId && !!kundeId) - (a.kundeId === kundeId && !!kundeId) || a.wildart.localeCompare(b.wildart) || a.teil.localeCompare(b.teil) || a.mhd.localeCompare(b.mhd)), w = new Set(); let erg = [];
    const b = blatt({ titel: 'Aus der Kühltruhe', klasse: 'halb', beiZu: () => ok(erg), inhalt: l.length ? `<div class="liste">${l.map(p => `<label class="zeile"><input type="checkbox" value="${h(p.id)}"><span class="zt"><b>${h(packName(p))}</b><small>${h(p.wildart)} · ${h(p.nr)} · bis ${datum(p.mhd).slice(3)}${p.status === 'reserviert' ? ' · reserviert' + (p.kundeId ? ' für ' + h(hole('kunden', p.kundeId)?.name || '') : '') : ''}</small></span><span class="zr">${kg(p.gewicht)}</span></label>`).join('')}</div>` : leer('truhe', 'Keine Packungen frei', 'Im Bestand ist nichts mehr, was nicht schon in diesem Verkauf steht.'), fuss: '<button type="button" class="knopf haupt breit" data-ok>Übernehmen</button>' });
    b.el.addEventListener('change', e => { e.target.checked ? w.add(e.target.value) : w.delete(e.target.value); $('[data-ok]', b.el).textContent = w.size ? `${w.size} übernehmen` : 'Übernehmen'; });
    $('[data-ok]', b.el).onclick = () => { erg = [...w]; b.schliessen(); };
  });
}
const beleg = v => { const k = hole('kunden', v.kundeId), r = rund(summe(v.positionen, p => (p.preisKg || 0) * p.gewicht)); return `Wildbret ${v.nr} vom ${datum(v.datum)}${k ? `\nfür ${k.name}` : ''}\n\n${v.positionen.map(p => `${p.bez}\n  ${kg(p.gewicht)} × ${euro(p.preisKg)} = ${euro(rund(p.preisKg * p.gewicht))}${p.packungId ? `\n  Packung ${hole('packungen', p.packungId)?.nr || ''}, haltbar bis ${datum(hole('packungen', p.packungId)?.mhd)}` : ''}`).join('\n')}\n${Math.abs(r - v.summe) > 0.004 ? `\n${v.summe < r ? 'Nachlass' : 'Aufschlag'}: ${euro(Math.abs(r - v.summe))}` : ''}\nSumme: ${euro(v.summe)}\n${v.bezahlt ? `Bezahlt (${v.zahlart})` : 'Noch offen'}`; };
export function verkaufZeigen(id) {
  const b = lebendig({ titel: 'Verkauf', klasse: 'halb' }, () => {
    const v = hole('verkaeufe', id); if (!v) return null; const k = hole('kunden', v.kundeId);
    return `<h3 class="kopf">${euro(v.summe)}</h3><p>${v.bezahlt ? pille(`Bezahlt: ${v.zahlart}`, 'gut') : pille('Offen', 'mittel')}</p>${werte([['Kunde', h(k?.name || 'Ohne Namen')], ['Telefon', k?.telefon && `<a href="tel:${h(k.telefon.replace(/[^+\d]/g, ''))}">${h(k.telefon)}</a>`], ['Datum', datum(v.datum)], ['Nummer', h(v.nr)], ['Notiz', h(v.notiz)]])}
      <div class="liste">${v.positionen.map(p => `<div class="zeile"><span class="zt"><b>${h(p.bez)}</b><small>${kg(p.gewicht)} × ${euro(p.preisKg)}</small></span><span class="zr">${euro(p.betrag)}</span></div>`).join('')}</div>
      <div class="reihe">${v.bezahlt ? '' : '<button type="button" class="knopf haupt" data-x="bezahlt">Als bezahlt eintragen</button>'}<button type="button" class="knopf" data-x="teilen">${sym('teilen', 20)} Beleg teilen</button><button type="button" class="knopf" data-x="aendern">Ändern</button><button type="button" class="knopf rot" data-x="storno">Stornieren</button></div>`;
  });
  b.el.addEventListener('click', async e => {
    const x = e.target.closest('[data-x]')?.dataset.x, v = hole('verkaeufe', id); if (!x || !v) return;
    if (x === 'bezahlt') { const z = blatt({ titel: 'Wie bezahlt?', klasse: 'halb', inhalt: `<div class="liste">${['Bar', 'Überweisung', 'PayPal'].map(t => zeile({ id: t, symbol: 'euro', titel: t })).join('')}</div>` }); z.el.addEventListener('click', async ev => { const t = ev.target.closest('.zeile')?.dataset.id; if (!t) return; await z.schliessen(); speichere('verkaeufe', { ...hole('verkaeufe', id), bezahlt: true, zahlart: t, bezahltAm: heute() }); }); }
    if (x === 'teilen') { const t = beleg(v); if (navigator.share && matchMedia('(pointer: coarse)').matches) navigator.share({ text: t }).catch(() => {}); else { await navigator.clipboard.writeText(t); melde('Beleg in die Zwischenablage kopiert.'); } }
    if (x === 'aendern') verkaufFormular({ id });
    if (x === 'storno' && await frage('Verkauf stornieren?', 'Die Packungen kommen zurück in den Bestand, der Verkauf verschwindet aus der Auswertung.', 'Stornieren')) { await speichereAlle([['verkaeufe', { ...v, geloescht: true }], ...v.positionen.map(freigeben).filter(Boolean)]); melde('Verkauf storniert.'); }
  });
}
