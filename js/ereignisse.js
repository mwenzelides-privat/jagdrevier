// Reviertagebuch: Sichtungen, Schüsse, Erlegungen und alles andere
import { $, h, sym, melde, blatt, frage, feld, text, zahlfeld, wahl, chips, datum, uhr, zeitpunkt, lokal, lies, kg, gruppiere, uid } from './hilfen.js';
import { hole, imRevier, aktivesRevier, speichereAlle, alle, einst, setzeEinst, naechsteNummer, packungenVon, mhd, fotosLoeschen } from './daten.js';
import { EREIGNISSE, EINRICHTUNGEN, WILDARTEN, wildart, jagdzeitOffen, JAGDARTEN, SCHUSSZEICHEN, WIRKUNGEN } from './stamm.js';
import { nachtzeit, mond } from './himmel.js';
import { wetter, stunde } from './wetter.js';
import { lebendig, zeile, leer, pille, hinweis, werte, bilder, fotoFeld, fotosAn, ortFeld, ortAn, intervallHinweis, scheinHinweis } from './bausteine.js';
import { springe } from './karte.js';
import { stueckZeigen } from './wildbret.js';
import { geheZu } from './app.js';
import { bewertungFormular } from './bewertung.js';

// Schalenwild ohne Schwarzwild und Federwild ohne Möwen und Waldschnepfe: nachts nicht jagdbar (§ 19 Abs. 1 Nr. 4 BJagdG)
const NACHTVERBOT = ['Rehwild', 'Rotwild', 'Damwild', 'Sikawild', 'Gamswild', 'Muffelwild', 'Stockente', 'Andere Ente', 'Rebhuhn', 'Fasan', 'Ringel-/Türkentaube', 'Höckerschwan', 'Grau-/Kanadagans', 'Nilgans', 'Rostgans', 'Bläss-/Saat-/Ringelgans', 'Blässhuhn', 'Rabenkrähe/Elster/Eichelhäher', 'Graureiher'];
export const wildText = e => e.wildart ? `${e.anzahl > 1 ? e.anzahl + ' × ' : ''}${e.klasse ? `${e.klasse} (${e.wildart})` : e.wildart}` : '';
export function ereignisZeile(e) {
  const s = EREIGNISSE[e.art] || EREIGNISSE.sonstiges, w = wildText(e), o = hole('einrichtungen', e.einrichtungId)?.name;
  return zeile({ id: e.id, art: 'ereignis', symbol: s.symbol, farbe: s.farbe, titel: w || e.titel || s.n, unter: [w ? s.n : '', o, e.notiz].filter(Boolean).map(h).join(' · '), rechts: `${datum(e.zeit).slice(0, 6)}<small>${uhr(e.zeit)}</small>` });
}
export const stueckAus = e => ({
  nr: naechsteNummer('stuecke', e.zeit), revierId: e.revierId, ereignisId: e.id, wildart: e.wildart, klasse: e.klasse, gewicht: e.gewicht,
  wildmarke: e.wildmarke, erlegtAm: e.zeit, anzahl: e.anzahl, trichinen: wildart(e.wildart)?.trichinen ? 'offen' : 'unnoetig', status: 'haengt',
});

export function ereignisFormular(id, vorgabe = {}) {
  const r = aktivesRevier();
  if (!r) return melde('Bitte zuerst ein Revier anlegen.', 'fehler');
  const a = id ? hole('ereignisse', id) : { art: 'sichtung', zeit: lokal(), anzahl: 1, fotos: [], erleger: einst('erleger', ''), waffe: einst('waffe', ''), ...vorgabe };
  const art = EREIGNISSE[a.art], o = { lat: a.lat, lng: a.lng, einrichtungId: a.einrichtungId }, erlegt = a.art === 'erlegung';
  const haupt = WILDARTEN.filter(w => w.haupt), st = id && alle('stuecke').find(s => s.ereignisId === id);
  let gespeichert = false, fotos, laeuft = false, letzte = null;
  const b = blatt({
    titel: id ? `${art.n} ändern` : art.n, klasse: 'formular', inhalt: `<form>
    ${art.wild ? `<div class="feld"><span>Wildart</span>${chips('wild', [...haupt.map(w => w.n), ['+', 'Andere']], !a.wildart ? '' : haupt.some(w => w.n === a.wildart) ? a.wildart : '+')}${wahl('andere', [['', 'Wildart wählen …'], ...WILDARTEN.filter(w => !w.haupt).map(w => w.n)], a.wildart, 'hidden aria-label="Andere Wildart"')}</div>
    <div class="feld" data-klassen hidden><span>Altersklasse</span><div data-k></div></div>
    <div class="feld"><span>Anzahl</span><div class="stepper"><button type="button" data-n="-1" aria-label="weniger">−</button><input name="anzahl" inputmode="numeric" value="${h(a.anzahl || 1)}" aria-label="Anzahl"><button type="button" data-n="1" aria-label="mehr">+</button></div></div>` : ''}
    <div data-hinweise></div>
    ${a.art === 'sonstiges' ? feld('Was?', text('titel', a.titel, 'placeholder="z. B. Zaun defekt"')) : ''}
    ${feld(a.art === 'ansitz' ? 'Beginn' : 'Zeitpunkt', `<input type="datetime-local" name="zeit" value="${h(a.zeit)}" required>`)}
    ${a.art === 'ansitz' ? feld('Ende', `<input type="time" name="bis" value="${h(a.bis || '')}">`) : ''}${ortFeld(true)}
    ${art.schuss ? `<div class="zwei">${erlegt ? feld('Gewicht aufgebrochen (kg)', zahlfeld('gewicht', a.gewicht)) + feld('Wildmarke', text('wildmarke', a.wildmarke)) : ''}${feld('Schussentfernung (m)', zahlfeld('schussentfernung', a.schussentfernung))}${feld('Fluchtstrecke (m)', zahlfeld('fluchtstrecke', a.fluchtstrecke))}${feld('Trefferlage', text('treffer', a.treffer))}${feld('Schusszeichen', text('schusszeichen', a.schusszeichen, 'list="l-sz" autocomplete="off"'))}${feld('Wirkung', text('wirkung', a.wirkung, 'list="l-wi" autocomplete="off"'))}${feld('Jagdart', wahl('jagdart', [['', '–'], ...JAGDARTEN, ...(a.jagdart && !JAGDARTEN.includes(a.jagdart) ? [a.jagdart] : [])], a.jagdart ?? ''))}${feld('Jagdhund', text('jagdhund', a.jagdhund, 'list="l-hu" autocomplete="off" placeholder="auch für die Nachsuche"'))}${feld('Waffe / Geschoss', text('waffe', a.waffe))}${feld(erlegt ? 'Erleger' : 'Schütze', text('erleger', a.erleger))}</div>${liste('l-sz', SCHUSSZEICHEN)}${liste('l-wi', WIRKUNGEN)}${liste('l-hu', [...new Set(alle('ereignisse').map(x => x.jagdhund).filter(Boolean))].sort())}` : ''}
    ${erlegt && !id ? '<label class="schalter" data-kammer><span>In die Wildkammer übernehmen<small>legt das Stück zum Zerlegen und Verkaufen an</small></span><input type="checkbox" name="kammer" checked><i></i></label>' : ''}
    ${feld('Notiz', `<textarea name="notiz" rows="3">${h(a.notiz)}</textarea>`)}${fotoFeld()}</form>`,
    fuss: `${!id && a.art === 'sichtung' ? '<button type="button" class="knopf" data-ok="weiter">Speichern und nächste</button>' : ''}<button type="button" class="knopf haupt" data-ok>Speichern</button>`,
    beiZu: () => fotos.aufraeumen(gespeichert),
  });
  const f = $('form', b.el); f.onsubmit = e => e.preventDefault();
  fotos = fotosAn(b.el, a.fotos);
  const wild = () => !art.wild ? '' : f.elements.wild.value === '+' ? f.elements.andere.value : f.elements.wild.value;

  const pruefe = () => {
    const zeit = f.elements.zeit.value, rv = hole('reviere', a.revierId) || r, hi = art.schuss || a.art === 'ansitz' ? [scheinHinweis(rv, zeit, { wild: art.schuss ? wild() : '' }), intervallHinweis(rv, zeit, { art: art.schuss ? 'schlecht' : 'mittel' })] : [];
    if (!art.wild) { $('[data-hinweise]', f).innerHTML = hi.join(''); return; }
    const w = wild(), s = wildart(w);
    f.elements.andere.hidden = f.elements.wild.value !== '+';
    if (w !== letzte) {
      const k = letzte === null ? a.klasse : ''; letzte = w;
      $('[data-klassen]', f).hidden = !s?.klassen;
      $('[data-k]', f).innerHTML = s?.klassen ? chips('klasse', [...s.klassen.map(x => x[0]), ['', 'unbekannt']], k || '') : '';
      const kammer = $('[data-kammer]', f);
      if (kammer) { kammer.hidden = !!w && !s?.essbar; f.elements.kammer.checked = !w || !!s?.essbar; }
    }
    const kl = f.elements.klasse?.value || '';
    if (art.schuss && w && zeit) {
      if (rv.bundesland === 'Bayern') {
        const j = jagdzeitOffen(w, kl, zeit);
        if (j === false) hi.push(hinweis(`${h(kl || w)}: am ${datum(zeit)} laut AVBayJG keine Jagdzeit. Bitte prüfen.`, 'schlecht'));
        if (j === null) hi.push(hinweis('Ob Jagdzeit ist, hängt hier von der Altersklasse ab. Bitte auswählen.'));
      }
      const p = o.lat != null ? [o.lat, o.lng] : rv.mitte;
      if (NACHTVERBOT.includes(w) && nachtzeit(new Date(zeit), ...p)) hi.push(hinweis(`Der Zeitpunkt liegt in der gesetzlichen Nachtzeit (1½ Stunden nach Sonnenuntergang bis 1½ Stunden vor Sonnenaufgang). ${h(w)} darf dann grundsätzlich nicht bejagt werden.`, 'schlecht'));
    }
    if (erlegt && s?.trichinen) hi.push(hinweis('Trichinenprobe nötig. Das Stück bleibt in der Wildkammer gesperrt, bis der Befund negativ ist.'));
    $('[data-hinweise]', f).innerHTML = hi.join('');
  };
  b.ortGeaendert = pruefe; f.addEventListener('change', pruefe); pruefe();
  ortAn(b, o, { automatisch: !id && a.lat == null, mitSitz: true });
  f.addEventListener('click', e => {
    const n = e.target.closest('[data-n]'); if (!n) return;
    const i = f.elements.anzahl; i.value = Math.max(1, (parseInt(i.value, 10) || 1) + Number(n.dataset.n)); b.geaendert = true;
  });

  $('footer', b.el).onclick = async ev => {
    const k = ev.target.closest('[data-ok]'); if (!k || laeuft) return;
    const d = Object.fromEntries(new FormData(f)), w = wild();
    if (art.wild && a.art !== 'schuss' && a.art !== 'schaden' && !w) return melde('Bitte eine Wildart wählen.', 'fehler');
    if (!d.zeit) return melde('Bitte einen Zeitpunkt angeben.', 'fehler');
    if (fotos.offen) return melde('Fotos werden noch verarbeitet …');
    for (const [n, t] of [['gewicht', 'Gewicht'], ['schussentfernung', 'Schussentfernung'], ['fluchtstrecke', 'Fluchtstrecke']]) if (d[n]?.trim() && !(lies(d[n]) >= 0 && lies(d[n]) != null)) return melde(`${t}: Bitte eine Zahl eingeben.`, 'fehler');
    laeuft = true;
    const e = { ...a, id: id || uid(), revierId: a.revierId || r.id, zeit: d.zeit, lat: o.lat, lng: o.lng, einrichtungId: o.einrichtungId || '', notiz: d.notiz.trim(), fotos: fotos.ids };
    if (art.wild) Object.assign(e, { wildart: w, klasse: d.klasse || '', anzahl: Math.max(1, parseInt(d.anzahl, 10) || 1) });
    if (art.schuss) Object.assign(e, { gewicht: lies(d.gewicht), schussentfernung: lies(d.schussentfernung), fluchtstrecke: lies(d.fluchtstrecke), treffer: d.treffer.trim(), schusszeichen: d.schusszeichen.trim(), wirkung: d.wirkung.trim(), jagdart: d.jagdart, jagdhund: d.jagdhund.trim(), waffe: d.waffe.trim(), erleger: d.erleger.trim(), wildmarke: (d.wildmarke || '').trim() });
    else { delete e.waffe; delete e.erleger; }
    if ('titel' in d) e.titel = d.titel.trim();
    if ('bis' in d) e.bis = d.bis;
    const t = new Date(e.zeit); e.mond = Math.round(mond(t).hell * 100);
    if (e.zeit !== a.zeit) delete e.wetter;
    if (!e.wetter && Math.abs(t - Date.now()) < 3 * 36e5) {
      const s = stunde(await Promise.race([wetter(r), new Promise(x => setTimeout(x, 2500, null))]), t);
      if (s) e.wetter = { wind: s.wind, kmh: Math.round(s.kmh), temp: Math.round(s.temp), text: s.text };
    }
    const paare = [['ereignisse', e]];
    // Gewicht nur übernehmen, wenn es hier geändert wurde: beim Ganzverkauf trägt das Stück sein eigenes Gewicht
    if (st) paare.push(['stuecke', { ...st, wildart: e.wildart, klasse: e.klasse, gewicht: (e.gewicht ?? null) !== (a.gewicht ?? null) ? e.gewicht : st.gewicht, wildmarke: e.wildmarke, erlegtAm: e.zeit, anzahl: e.anzahl, trichinen: st.wildart === e.wildart ? st.trichinen : wildart(w)?.trichinen ? 'offen' : 'unnoetig' }]);
    // neue Wildart auch an den Packungen des Stücks, die vorgeschlagene Haltbarkeit mit
    if (st && st.wildart !== e.wildart) for (const p of packungenVon(st.id)) paare.push(['packungen', { ...p, wildart: e.wildart, mhd: p.eingefroren && p.mhd === mhd(st.wildart, p.teil, p.eingefroren) ? mhd(e.wildart, p.teil, p.eingefroren) : p.mhd }]);
    else if (d.kammer) paare.push(['stuecke', stueckAus(e)]);
    try { await speichereAlle(paare); } catch (x) { laeuft = false; return melde('Speichern fehlgeschlagen: ' + x.message, 'fehler'); }
    gespeichert = true;
    if (art.schuss && !id) { if (e.waffe !== einst('waffe', '')) await setzeEinst('waffe', e.waffe); if (e.erleger !== einst('erleger', '')) await setzeEinst('erleger', e.erleger); }
    await b.schliessen();
    melde(`${art.n} gespeichert.${!st && d.kammer ? ' Das Stück ist in der Wildkammer.' : ''}`);
    // Nach jedem Ansitz gleich den Sitz bewerten; „Zurück“ überspringt es
    if (a.art === 'ansitz' && !id && EINRICHTUNGEN[hole('einrichtungen', e.einrichtungId)?.art]?.sitz) bewertungFormular(null, { einrichtungId: e.einrichtungId, zeit: e.zeit, ereignisId: e.id });
    if (k.dataset.ok === 'weiter') ereignisFormular(null, { art: 'sichtung', zeit: e.zeit, lat: e.lat, lng: e.lng, einrichtungId: e.einrichtungId });
  };
}

const liste = (id, l) => `<datalist id="${id}">${l.map(x => `<option value="${h(x)}">`).join('')}</datalist>`;

export function ereignisZeigen(id) {
  const b = lebendig({ titel: 'Ereignis', klasse: 'halb aufkarte', fuss: `<button type="button" class="knopf rot" data-x="weg" aria-label="Löschen">${sym('muell', 20)}</button><button type="button" class="knopf" data-x="karte">${sym('karte', 20)} Karte</button><button type="button" class="knopf haupt" data-x="aendern">Ändern</button>` }, () => {
    const e = hole('ereignisse', id); if (!e) return null;
    const s = EREIGNISSE[e.art] || EREIGNISSE.sonstiges, st = alle('stuecke').find(x => x.ereignisId === id), w = e.wetter;
    return `<h3 class="kopf">${h(wildText(e) || e.titel || s.n)}</h3><p>${pille(s.n)}</p>${bilder(e.fotos)}${werte([
      ['Zeitpunkt', zeitpunkt(e.zeit) + (e.bis ? ` bis ${h(e.bis)} Uhr` : '')],
      ['Ort', h(hole('einrichtungen', e.einrichtungId)?.name || (e.lat == null ? 'nicht angegeben' : 'auf der Karte markiert'))],
      ['Gewicht', e.gewicht != null && kg(e.gewicht)], ['Schussentfernung', e.schussentfernung != null && `${e.schussentfernung} m`],
      ['Fluchtstrecke', e.fluchtstrecke != null && `${e.fluchtstrecke} m`], ['Trefferlage', h(e.treffer)], ['Schusszeichen', h(e.schusszeichen)], ['Wirkung', h(e.wirkung)], ['Jagdart', h(e.jagdart)], ['Jagdhund', h(e.jagdhund)], ['Waffe', h(e.waffe)], ['Erleger', h(e.erleger)], ['Wildmarke', h(e.wildmarke)],
      ['Wetter', w && h(`Wind ${w.wind} ${w.kmh} km/h, ${w.temp} °C${w.text ? ', ' + w.text : ''}`)], ['Mond', e.mond != null && `${e.mond} % beleuchtet`], ['Notiz', h(e.notiz)],
    ])}${st ? `<button type="button" class="knopf breit" data-x="stueck" data-st="${h(st.id)}">${sym('haus', 20)} Stück ${h(st.nr)} in der Wildkammer</button>` : e.art === 'erlegung' && wildart(e.wildart)?.essbar ? '<button type="button" class="knopf breit" data-x="kammer">In die Wildkammer übernehmen</button>' : ''}`;
  });
  let kammerLaeuft = false;
  b.el.addEventListener('click', async ev => {
    const k = ev.target.closest('[data-x]'), x = k?.dataset.x, e = hole('ereignisse', id); if (!x || !e) return;
    if (x === 'aendern') ereignisFormular(id);
    if (x === 'karte') { if (e.lat == null) return melde('Kein Ort hinterlegt.'); await b.schliessen(); geheZu('karte'); springe([e.lat, e.lng]); }
    if (x === 'stueck') stueckZeigen(k.dataset.st);
    if (x === 'kammer') {
      if (kammerLaeuft || alle('stuecke').some(s => s.ereignisId === id)) return;
      kammerLaeuft = true;
      try { await speichereAlle([['stuecke', stueckAus(e)]]); melde('Stück in der Wildkammer angelegt.'); } finally { kammerLaeuft = false; }
    }
    if (x === 'weg') {
      const st = alle('stuecke').find(s => s.ereignisId === id), bleibt = st && (packungenVon(st.id).length || st.status !== 'haengt');
      const t = !st ? 'Der Eintrag wird aus dem Tagebuch entfernt.' : bleibt ? 'Das Stück in der Wildkammer bleibt erhalten, weil es schon verarbeitet ist.' : `Auch das Stück ${st.nr} in der Wildkammer wird gelöscht.`;
      if (!(await frage('Ereignis löschen?', t, 'Löschen'))) return;
      await speichereAlle([['ereignisse', { ...e, geloescht: true }], ...(st && !bleibt ? [['stuecke', { ...st, geloescht: true }]] : [])]);
      await fotosLoeschen(e.fotos || []); melde('Ereignis gelöscht.');
    }
  });
}

export function tagebuch(filter) {
  const alleE = imRevier('ereignisse').sort((a, b) => b.zeit.localeCompare(a.zeit));
  if (!alleE.length) return leer('buch', 'Das Tagebuch ist noch leer', 'Sichtungen, Schüsse und Erlegungen trägst du über das Plus ein oder mit langem Druck auf die Karte.', '<button type="button" class="knopf haupt" data-x="neu">Ereignis eintragen</button>');
  const da = [...new Set(alleE.map(e => e.art))], s = (filter.suche || '').toLowerCase(), max = filter.max || 120;
  const l = alleE.filter(e => (!filter.art || e.art === filter.art) && (!s || [wildText(e), EREIGNISSE[e.art]?.n, e.notiz, e.titel, hole('einrichtungen', e.einrichtungId)?.name].join(' ').toLowerCase().includes(s)));
  const g = gruppiere(l.slice(0, max), e => new Date(e.zeit.slice(0, 7) + '-15T12:00').toLocaleDateString('de-DE', { month: 'long', year: 'numeric' }));
  return `<div class="filter"><input type="search" id="suche" placeholder="Suchen" value="${h(filter.suche || '')}" aria-label="Tagebuch durchsuchen">${chips('tart', [['', 'Alle'], ...Object.entries(EREIGNISSE).filter(([k]) => da.includes(k)).map(([k, v]) => [k, v.n])], filter.art || '')}</div>
    ${l.length ? [...g].map(([m, x]) => `<h3>${h(m)}</h3><div class="liste">${x.map(ereignisZeile).join('')}</div>`).join('') : '<p class="still">Keine passenden Einträge.</p>'}${l.length > max ? '<button type="button" class="knopf breit" data-x="aeltere">Ältere anzeigen</button>' : ''}`;
}
