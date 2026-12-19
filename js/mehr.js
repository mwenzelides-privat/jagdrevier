// Reviere, Preise, Haltbarkeit, Lagerorte, Jagdzeiten, Sicherung, Einstellungen
import { $, $$, h, sym, melde, blatt, frage, feld, text, zahlfeld, wahl, chips, uid, datum, uhr, heute, lokal, lies, ein, tageSeit, dateiAusgeben, zahl } from './hilfen.js';
import { standardListe, alle, hole, speichere, speichereAlle, loesche, reviere, aktivesRevier, imRevier, einst, setzeEinst, preise, haltbar, preisSchluessel, sicherung, einspielen, bestand } from './daten.js';
import { WILDARTEN, TEILE, GANZ, BUNDESLAENDER, JAGDZEITEN_STAND, JAGDZEITEN_QUELLE, jagdzeitOffen, jagdintervall, tagMonat, scheinLage } from './stamm.js';
import { lebendig, zeile, hinweis, leer, pille, intervallHinweis, scheinHinweis, scheinKurz } from './bausteine.js';
import { flaechenListe, flaecheZeigen, flaecheArtWaehlen, kartendateiHolen, kartendateiAusgeben } from './flaechen.js';
import { kundenListe, kundeFormular } from './wildbret.js';
import { mitte, zeigeRevier, ortWaehlen } from './karte.js';
import { VERSION, STAND } from './version.js';
import { windUebersicht } from './bewertung.js';
import { kontrollBlatt, kontrollStand } from './kontrolle.js';
import { geheZu } from './app.js';
import { abgleichBlatt, abgleichText, abgleichZuletzt } from './abgleich.js';

/** Chrome und Edge bieten die Installation an, wenn die App über https oder localhost läuft */
export const installAngebot = { da: null };
addEventListener('beforeinstallprompt', e => { e.preventDefault(); if (!new URLSearchParams(location.search).has('programm')) installAngebot.da = e; });
export async function installieren() { const a = installAngebot.da; if (!a) return; installAngebot.da = null; a.prompt(); await a.userChoice; geheZu('mehr'); }

const anzahlDaten = () => alle('einrichtungen').length + alle('ereignisse').length + alle('stuecke').length + alle('verkaeufe').length;
/** Text der Sicherungs-Erinnerung oder '' */
export function sicherungFaellig() {
  if (anzahlDaten() < 5 || Date.now() - abgleichZuletzt() < 30 * 864e5) return ''; const s = einst('gesichert');
  return !s ? 'Deine Daten sind noch nie gesichert worden.' : tageSeit(s) > 30 ? `Die letzte Sicherung ist ${tageSeit(s)} Tage alt.` : '';
}
export function mehrSeite() {
  const r = aktivesRevier(), s = sicherungFaellig();
  return `${s ? hinweis(`${s} <button type="button" class="link" data-m="sicherung">Jetzt sichern</button>`) : ''}
    <h3>Revier</h3><div class="liste">${[['windueb', 'kanzel', 'Windübersicht', 'Welcher Sitz bei welchem Wind'], ['kontrolle', 'ok', 'Sitzkontrolle', r ? kontrollStand() : ''], ['reviere', 'karte', 'Reviere', `${reviere().length} angelegt${r ? `, aktiv: ${h(r.name)}` : ''}`], ['grenzen', 'stift', 'Grenzen und Flächen', r ? `${imRevier('flaechen').length} eingezeichnet` : ''], ['jagdzeiten', 'kalender', 'Jagdzeiten Bayern', 'Was ist heute frei?']].map(m).join('')}</div>
    <h3>Wildbret</h3><div class="liste">${[['preise', 'euro', 'Preise', preise().gruppen.map(g => h(g.name)).join(', ')], ['kunden', 'person', 'Kunden', `${alle('kunden').length} angelegt`], ['lager', 'truhe', 'Lagerorte und Haltbarkeit', '']].map(m).join('')}</div>
    <h3>App</h3><div class="liste">${[['abgleich', 'wolke', 'Abgleich Handy und PC', h(abgleichText())], ['sicherung', 'laden', 'Sicherung und Datenübernahme', einst('gesichert') ? `zuletzt ${datum(einst('gesichert'))}` : 'noch nie gesichert'], ['einst', 'einst', 'Einstellungen', 'Nachtansicht, Erleger, Waffe']].map(m).join('')}</div>
    ${installAngebot.da ? `<button type="button" class="knopf haupt breit" data-x="installieren">${sym('laden', 20)} Als App auf diesem Gerät installieren</button>` : ''}<p class="still mitte">Jagdrevier · Version ${VERSION} vom ${STAND}</p>`;
}
const m = ([id, symbol, titel, unter]) => zeile({ id, art: 'menue', symbol, titel, unter });
export const menue = id => ({ windueb: () => windUebersicht(), kontrolle: kontrollBlatt, reviere: reviereBlatt, grenzen: grenzenBlatt, jagdzeiten, preise: preiseBlatt, kunden: kundenBlatt, lager: lagerBlatt, sicherung: sicherungBlatt, abgleich: abgleichBlatt, einst: einstBlatt })[id]?.();

// ---------- Reviere ----------
const ruheText = r => { const i = jagdintervall(r, heute()); return i && !i.offen ? `Jagdruhe${i.bis ? ` bis ${datum(i.bis)}` : ''}` : ''; };
export function reviereBlatt() {
  const b = lebendig({ titel: 'Reviere', klasse: 'halb' }, () => { const a = aktivesRevier(); return `<div class="liste">${reviere().map(r => `<div class="zeile doppelt"><button type="button" data-waehle="${h(r.id)}"><span class="punkt ${r.id === a?.id ? 'an' : ''}"></span><span class="zt"><b>${h(r.name)}</b><small>${[scheinKurz(r, heute()), ruheText(r), r.bundesland, `${imRevier('einrichtungen', r.id).length} Einrichtungen`, `${imRevier('ereignisse', r.id).length} Ereignisse`].filter(Boolean).map(h).join(' · ')}</small></span></button><button type="button" class="rund" data-aendere="${h(r.id)}" aria-label="${h(r.name)} ändern">${sym('stift', 20)}</button></div>`).join('')}</div><button type="button" class="knopf breit" data-neu>${sym('plus', 20)} Revier anlegen</button>`; });
  b.el.addEventListener('click', async e => {
    const w = e.target.closest('[data-waehle]'), a = e.target.closest('[data-aendere]');
    if (w) { await b.schliessen(); await setzeEinst('revier', w.dataset.waehle); geheZu('karte'); } if (a) revierFormular(a.dataset.aendere); if (e.target.closest('[data-neu]')) { await b.schliessen(); revierFormular(); }
  });
}
const ivZeile = ([a, e] = []) => `<div class="zeitraum"><input name="ivab" value="${a ? tm(a) : ''}" inputmode="decimal" autocomplete="off" placeholder="von, z. B. 16.04." aria-label="Von"><span>bis</span><input name="ivbis" value="${e ? tm(e) : ''}" inputmode="decimal" autocomplete="off" placeholder="bis, z. B. 30.06." aria-label="Bis"><button type="button" class="rund" data-ivweg aria-label="Zeitraum entfernen">${sym('zu', 18)}</button></div>`;
const scheinKarte = (s = {}) => { const extra = (s.wild || []).filter(n => !WILDARTEN.some(w => w.haupt && w.n === n)); return `<div class="scheinkarte" data-sid="${h(s.id || uid())}"><div class="zeitraum"><input name="snr" value="${h(s.nr)}" placeholder="Nummer, z. B. 12/2027" aria-label="Nummer des Scheins" autocomplete="off"><button type="button" class="rund" data-schweg aria-label="Schein entfernen">${sym('zu', 18)}</button></div>
  <div class="zwei">${feld('Gültig ab', `<input type="date" name="svon" value="${h(s.von)}">`)}${feld('Gültig bis', `<input type="date" name="sbis" value="${h(s.bis)}">`)}</div>
  <div class="feld"><span>Freigegebenes Wild</span><small>Ohne Auswahl ist alles freigegeben.</small>${chips('swild', [...WILDARTEN.filter(w => w.haupt).map(w => w.n), ...extra], s.wild || [], true)}${wahl('sandere', [['', 'Weitere Wildart …'], ...WILDARTEN.filter(w => !w.haupt && Object.keys(w.zeiten).length).map(w => w.n)], '', 'aria-label="Weitere Wildart"')}</div>
  ${feld('Hinweis', text('shin', s.hinweis, 'placeholder="z. B. Rehwild nur nach Rücksprache"'))}
  <label class="schalter"><span>Bestätigt und gültig<small>Bedingungen angenommen, falls nötig bezahlt</small></span><input type="checkbox" name="sbest" ${s.bestaetigt ? 'checked' : ''}><i></i></label></div>`; };
/** Schein direkt vom Hinweis aus abhaken */
export async function scheinBestaetigen(sid) {
  const r = reviere().find(x => x.scheine?.some(s => s.id === sid)); if (!r) return; const s = r.scheine.find(x => x.id === sid);
  if (!(await frage('Schein ist bestätigt?', `Hast du die Bedingungen zum Jagderlaubnisschein${s.nr ? ' ' + s.nr : ''} beim Aussteller bestätigt und ihn, falls nötig, bezahlt? Die App merkt sich das nur, sie verschickt nichts.`, 'Ja, bestätigt'))) return;
  await speichere('reviere', { ...r, scheine: r.scheine.map(x => x.id === sid ? { ...x, bestaetigt: true } : x) }); melde('Als bestätigt eingetragen.');
}
export function revierFormular(id) {
  const r = id ? hole('reviere', id) : { name: '', bundesland: 'Bayern' }; let ort = r.mitte;
  const b = blatt({ titel: id ? 'Revier ändern' : 'Revier anlegen', klasse: 'formular', inhalt: `<form>${feld('Name', text('name', r.name, 'placeholder="z. B. Gemeindejagd Nord" autocapitalize="words"'))}${feld('Bundesland', wahl('bundesland', BUNDESLAENDER, r.bundesland), 'Hinweise zur Jagdzeit gibt es zurzeit nur für Bayern. Flurstücke und Luftbild ebenso; sonst hilft die Karte „Deutschland“.')}
    <div class="feld"><span>Lage</span><div class="ortzeile" data-lage></div><button type="button" class="knopf breit" data-ortw>${sym('karte', 20)} Revier auf der Karte suchen</button></div>${feld('Notiz', `<textarea name="notiz" rows="${r.notiz?.length > 120 ? 12 : 3}" placeholder="z. B. Pachtdauer, Ansprechpartner, Absprachen" >${h(r.notiz)}</textarea>`)}
    <div class="feld"><span>Jagderlaubnisscheine</span><small>Die App warnt, wenn kein Schein gilt, er nicht bestätigt ist oder eine Wildart nicht freigegeben ist. Ohne Eintrag prüft sie nichts.</small><div data-sch>${(r.scheine || []).map(scheinKarte).join('')}</div><button type="button" class="knopf breit" data-schneu>${sym('plus', 20)} Schein hinzufügen</button></div>
    <div class="feld"><span>Jagdintervalle</span><small>Wann hier gejagt werden darf, zum Beispiel 16.04. bis 30.06. Außerhalb zeigt die App Jagdruhe. Ohne Eintrag gelten nur die gesetzlichen Jagdzeiten.</small><div data-iv>${(r.intervalle || []).map(ivZeile).join('')}</div><button type="button" class="knopf breit" data-ivneu>${sym('plus', 20)} Zeitraum hinzufügen</button></div>
    ${feld('Ausnahme in der Jagdruhe', text('ausnahme', r.ausnahme, 'placeholder="z. B. Schwarzwild nach Absprache"'))}</form>`, fuss: `${id ? '<button type="button" class="knopf rot" data-weg>Löschen</button>' : ''}<button type="button" class="knopf haupt" data-ok>Speichern</button>` });
  const zeig = () => { $('[data-lage]', b.el).textContent = ort ? 'Kartenmitte ist gesetzt.' : 'Noch keine Lage gewählt.'; }; zeig();
  $('[data-ortw]', b.el).onclick = async () => { const p = await ortWaehlen(ort, 'Mitte des Reviers'); if (p) { ort = p; b.geaendert = true; zeig(); } };
  $('form', b.el).onsubmit = e => e.preventDefault();
  $('form', b.el).addEventListener('click', e => {
    if (e.target.closest('[data-schneu]')) { $('[data-sch]', b.el).insertAdjacentHTML('beforeend', scheinKarte()); $('.scheinkarte:last-child [name=snr]', b.el).focus(); }
    const sw = e.target.closest('[data-schweg]'); if (sw) { sw.closest('.scheinkarte').remove(); b.geaendert = true; }
    if (e.target.closest('[data-ivneu]')) { $('[data-iv]', b.el).insertAdjacentHTML('beforeend', ivZeile()); $('[data-iv] .zeitraum:last-child input', b.el).focus(); }
    const w = e.target.closest('[data-ivweg]'); if (w) { w.closest('.zeitraum').remove(); b.geaendert = true; }
  });
  $('form', b.el).addEventListener('change', e => {
    if (e.target.name !== 'sandere' || !e.target.value) return; const c = $('.chips', e.target.closest('.feld')), n = e.target.value, da = $$('input', c).find(x => x.value === n); e.target.value = '';
    if (da) da.checked = true; else c.insertAdjacentHTML('beforeend', `<label class="chip"><input type="checkbox" name="swild" value="${h(n)}" checked><span>${h(n)}</span></label>`);
  });
  $('[data-ok]', b.el).onclick = async () => {
    const scheine = [];
    for (const k of $$('.scheinkarte', b.el)) {
      const w = n => $(`[name=${n}]`, k).value.trim(), s = { id: k.dataset.sid, nr: w('snr'), von: w('svon'), bis: w('sbis'), wild: $$('[name=swild]:checked', k).map(x => x.value), hinweis: w('shin'), bestaetigt: $('[name=sbest]', k).checked };
      if (!s.nr && !s.von && !s.bis && !s.wild.length && !s.hinweis) continue;
      if (!s.von || !s.bis) return melde(`Jagderlaubnisschein ${s.nr || 'ohne Nummer'}: Bitte „Gültig ab“ und „Gültig bis“ angeben.`, 'fehler');
      if (s.bis < s.von) return melde(`Jagderlaubnisschein ${s.nr || 'ohne Nummer'}: Das Ende liegt vor dem Beginn.`, 'fehler'); scheine.push(s);
    }
    const intervalle = [];
    for (const z of $$('[data-iv] .zeitraum', b.el)) {
      const [x, y] = $$('input', z).map(i => i.value.trim()); if (!x && !y) continue; const p = [tagMonat(x), tagMonat(y)];
      if (!p[0] || !p[1]) return melde(`Jagdintervall „${x || '…'} bis ${y || '…'}“: Bitte Tag und Monat angeben, zum Beispiel 16.04.`, 'fehler'); intervalle.push(p);
    }
    const d = Object.fromEntries(new FormData($('form', b.el))); if (!d.name.trim()) return melde('Bitte einen Namen eingeben.', 'fehler'); if (!ort) return melde('Bitte die Lage auf der Karte wählen.', 'fehler');
    const n = await speichere('reviere', { ...r, name: d.name.trim(), bundesland: d.bundesland, notiz: d.notiz.trim(), scheine, intervalle, ausnahme: d.ausnahme.trim(), mitte: ort, zoom: r.zoom || 14 }); if (!id) await setzeEinst('revier', n.id);
    await b.schliessen(); melde('Revier gespeichert.'); if (!id) { geheZu('karte'); grenzeAnbieten(); }
  };
  const w = $('[data-weg]', b.el); if (w) w.onclick = async () => {
    const n = imRevier('einrichtungen', id).length + imRevier('ereignisse', id).length + imRevier('flaechen', id).length; if (!(await frage('Revier löschen?', n ? `„${r.name}“ mit ${n} Einträgen (Grenzen, Einrichtungen, Ereignisse) wird gelöscht. Wildkammer und Verkäufe bleiben.` : `„${r.name}“ wird gelöscht.`, 'Löschen'))) return;
    await b.schliessen(); await speichereAlle([['reviere', { ...r, geloescht: true }], ...['einrichtungen', 'ereignisse', 'flaechen', 'bewertungen'].flatMap(t => imRevier(t, id).map(x => [t, { ...x, geloescht: true }]))]); melde('Revier gelöscht.');
  };
}
function grenzeAnbieten() {
  const b = blatt({ titel: 'Reviergrenze', klasse: 'halb', inhalt: `<p>Mit der Grenze zeigt dir die App draußen, ob du im Revier stehst und wie weit es bis zum Rand ist.</p><div class="liste">${zeile({ id: 'z', symbol: 'stift', titel: 'Auf der Karte einzeichnen oder ablaufen' })}${zeile({ id: 'd', symbol: 'laden', titel: 'Aus einer Kartendatei übernehmen', unter: 'KML, KMZ, GPX oder GeoJSON' })}${zeile({ id: 's', symbol: 'weiter', titel: 'Später' })}</div>` });
  b.el.addEventListener('click', async e => { const z = e.target.closest('.zeile'); if (!z) return; await b.schliessen(); if (z.dataset.id === 'z') (await import('./flaechen.js')).flaecheNeu('grenze'); if (z.dataset.id === 'd') kartendateiHolen(); });
}
export function grenzenBlatt() {
  const b = lebendig({ titel: 'Grenzen und Flächen', klasse: 'halb' }, flaechenListe);
  b.el.addEventListener('click', async e => { const z = e.target.closest('.zeile'), x = e.target.closest('[data-x]')?.dataset.x; if (z) return flaecheZeigen(z.dataset.id); if (x === 'zeichnen') { await b.schliessen(); flaecheArtWaehlen(); } if (x === 'einlesen') { kartendateiHolen(); } if (x === 'ausgeben') kartendateiAusgeben(); });
}
const kundenBlatt = () => { const b = lebendig({ titel: 'Kunden' }, kundenListe); b.el.addEventListener('click', e => { const z = e.target.closest('.zeile'); if (z) kundeFormular(z.dataset.id); if (e.target.closest('[data-x=kundeneu]')) kundeFormular(); }); };

// ---------- Jagdzeiten ----------
const tm = s => `${s.slice(3)}.${s.slice(0, 2)}.`;
function jagdzeiten() {
  let tag = heute(); const r = aktivesRevier(), b = blatt({ titel: 'Jagdzeiten Bayern', inhalt: `<div class="filter"><input type="date" name="tag" value="${tag}" aria-label="Tag"></div><div data-z></div><p class="still">Quelle: ${h(JAGDZEITEN_STAND)}. <a href="${JAGDZEITEN_QUELLE}" target="_blank" rel="noopener">Amtlicher Text</a>. Örtliche Schonzeitverkürzungen oder Verbote deiner Jagdbehörde, Abschussplan und Elterntierschutz (§ 22 Abs. 4 BJagdG) sind hier nicht berücksichtigt.</p>` });
  const sp = z => z.map(([a, e]) => a === '01-01' && e === '12-31' ? 'ganzjährig' : `${tm(a)} – ${tm(e)}`).join(', ');
  const zeig = () => { const iv = jagdintervall(r, tag), ruht = iv && !iv.offen, sk = n => { const g = scheinLage(r, tag, n); return g?.stufe !== 'schlecht' ? '' : g.grund === 'wild' ? 'nicht im Schein' : 'kein Schein'; }; $('[data-z]', b.el).innerHTML = `${iv ? `<p class="still">${h(r.name)}: ${sp(r.intervalle)}</p>` : ''}${scheinHinweis(r, tag, { immer: true })}${intervallHinweis(r, tag, { immer: true })}<table class="tab"><tbody>${WILDARTEN.filter(w => Object.keys(w.zeiten).length).map(w => { const k = Object.keys(w.zeiten), mehr = k.length > 1; return (mehr ? `<tr class="kopf"><td colspan="2">${h(w.n)}</td></tr>` : '') + k.map(s => { const kl = (w.klassen || []).find(x => x[1] === s)?.[0], frei = jagdzeitOffen(w.n, k.length > 1 ? kl : '', tag); return `<tr class="${mehr ? '' : 'kopf'}"><td>${h(mehr ? w.zn?.[s] || kl : w.n)}<small>${sp(w.zeiten[s])}${w.hinweis ? ` · ${h(w.hinweis)}` : ''}</small></td><td>${frei && sk(w.n) ? pille(sk(w.n), 'mittel') : frei && ruht ? pille('Jagdruhe', 'mittel') : frei ? pille('✓ frei', 'gut') : pille('Schonzeit', 'neutral')}</td></tr>`; }).join(''); }).join('')}</tbody></table>`; };
  $('[name=tag]', b.el).onchange = e => { if (e.target.value) { tag = e.target.value; zeig(); } }; zeig();
}

// ---------- Preise ----------
export function preiseBlatt() {
  const p = structuredClone(preise()); const arten = WILDARTEN.filter(w => w.essbar).map(w => w.n), mit = new Set(['Rehwild', 'Schwarzwild', ...p.gruppen.flatMap(g => Object.keys(p.werte[g.id] || {})), ...bestand().map(x => x.wildart)]); let g = standardListe(p).id, art = 'Rehwild';
  const reihen = [[GANZ, GANZ], ...TEILE.flatMap(t => t.knochen ? [[`${t.n} mit Knochen`, preisSchluessel(t.n, true)], ...(t.immerMit ? [] : [[`${t.n} ohne Knochen`, preisSchluessel(t.n, false)]])] : [[t.n, preisSchluessel(t.n, false)]])];
  const b = blatt({ titel: 'Preise je kg', klasse: 'formular', inhalt: '<div data-p></div>', fuss: '<button type="button" class="knopf haupt breit" data-ok>Preise speichern</button>' });
  const zeig = () => {
    $('[data-p]', b.el).innerHTML = `<div class="zwei">${feld('Preisliste', wahl('g', [...p.gruppen.map(x => [x.id, x.name]), ['+', 'Neue Preisliste …']], g))}${feld('Wildart', wahl('art', [...mit, ...arten.filter(a => !mit.has(a))], art))}</div>
      <table class="tab preise"><tbody>${reihen.map(([n, k]) => { const w = p.werte[g]?.[art]?.[k], st = standardListe(p), nm = p.werte[st.id]?.[art]?.[k]; return `<tr><td>${h(n)}</td><td><label><input data-k="${h(k)}" inputmode="decimal" value="${h(ein(w))}" placeholder="${g !== st.id && nm != null ? h(ein(nm)) : '–'}" aria-label="${h(n)} Euro je kg"> €</label></td></tr>`; }).join('')}</tbody></table>
      ${g === standardListe(p).id ? hinweis('Das ist deine Standardliste. Nach ihr rechnet die Kühltruhe, und Verkäufe starten damit.', 'gut') : '<button type="button" class="knopf breit" data-std>Als Standardliste verwenden</button>'}<p class="still">${g === 'normal' ? 'Werte: öffentliche Wildbret-Preisliste der Stadt Memmingen, Stand Juni 2026, sofern nicht geändert.' : g !== standardListe(p).id ? `Leere Felder nehmen den grau gezeigten Preis aus „${h(standardListe(p).name)}“.` : ''} Alte Verkäufe behalten ihren Preis.</p>`;
  };
  b.el.addEventListener('input', e => { const k = e.target.dataset.k; if (!k) return; const n = lies(e.target.value); ((p.werte[g] ||= {})[art] ||= {}); if (e.target.value.trim() === '') delete p.werte[g][art][k]; else p.werte[g][art][k] = n; });
  b.el.addEventListener('change', e => {
    if (e.target.name === 'art') { art = e.target.value; zeig(); }
    if (e.target.name === 'g') { if (e.target.value !== '+') { g = e.target.value; return zeig(); } zeig(); const x = blatt({ titel: 'Neue Preisliste', klasse: 'halb', inhalt: feld('Name', text('n', '', 'placeholder="z. B. Gastronomie"')), fuss: '<button type="button" class="knopf haupt breit" data-j>Anlegen</button>' }); $('[data-j]', x.el).onclick = async () => { const n = $('[name=n]', x.el).value.trim(); if (!n) return; g = crypto.randomUUID(); p.gruppen.push({ id: g, name: n }); p.werte[g] = {}; b.geaendert = true; await x.schliessen(); zeig(); }; }
  });
  b.el.addEventListener('click', e => { if (e.target.closest('[data-std]')) { p.standard = g; b.geaendert = true; zeig(); } });
  $('[data-ok]', b.el).onclick = async () => { for (const a of Object.values(p.werte)) for (const w of Object.values(a)) for (const v of Object.values(w)) if (v == null || v < 0) return melde('Ein Preis ist keine gültige Zahl.', 'fehler'); await setzeEinst('preise', p); await b.schliessen(); melde('Preise gespeichert.'); };
  zeig();
}
function lagerBlatt() {
  const b = lebendig({ titel: 'Lagerorte und Haltbarkeit', klasse: 'halb' }, () => { const w = haltbar(); return `<h3>Lagerorte</h3><div class="liste">${alle('lager').map(l => `<div class="zeile"><span class="zt"><b>${h(l.name)}</b><small>${bestand().filter(p => p.lagerId === l.id).length} Packungen</small></span><button type="button" class="rund" data-ln="${h(l.id)}" aria-label="Umbenennen">${sym('stift', 20)}</button><button type="button" class="rund" data-lw="${h(l.id)}" aria-label="Löschen">${sym('muell', 20)}</button></div>`).join('') || '<p class="still">Noch kein Lagerort. Die „Kühltruhe“ entsteht beim ersten Zerlegen.</p>'}</div><button type="button" class="knopf breit" data-ln="">${sym('plus', 20)} Lagerort anlegen</button>
    <h3>Haltbarkeit tiefgekühlt, in Monaten</h3><div class="zwei">${feld('Wildbret allgemein', zahlfeld('standard', w.standard, 'data-h'))}${feld('Schwarzwild', zahlfeld('Schwarzwild', w.Schwarzwild, 'data-h'))}${feld('Hack, Bratwurst, Innereien', zahlfeld('kurz', w.kurz, 'data-h'))}</div><p class="still">Gilt für neu eingelagerte Packungen.</p>`; });
  b.el.addEventListener('change', async e => { if (!('h' in e.target.dataset)) return; const n = lies(e.target.value); if (!(n >= 1 && n <= 60)) return melde('Bitte 1 bis 60 Monate angeben.', 'fehler'); await setzeEinst('haltbar', { ...haltbar(), [e.target.name]: Math.round(n) }); });
  b.el.addEventListener('click', async e => {
    const n = e.target.closest('[data-ln]'), w = e.target.closest('[data-lw]');
    if (n) { const l = hole('lager', n.dataset.ln), x = blatt({ titel: l ? 'Lagerort umbenennen' : 'Lagerort anlegen', klasse: 'halb', inhalt: feld('Name', text('n', l?.name, 'placeholder="z. B. Truhe Keller, Schublade 2"')), fuss: '<button type="button" class="knopf haupt breit" data-j>Speichern</button>' }); $('[data-j]', x.el).onclick = async () => { const t = $('[name=n]', x.el).value.trim(); if (t) { await speichere('lager', { ...l, name: t }); x.schliessen(); } }; }
    if (w) { if (bestand().some(p => p.lagerId === w.dataset.lw)) return melde('Dort liegen noch Packungen. Bitte zuerst umlagern.', 'fehler'); if (await frage('Lagerort löschen?', hole('lager', w.dataset.lw).name, 'Löschen')) loesche('lager', w.dataset.lw); }
  });
}

// ---------- Sicherung ----------
export function sicherungBlatt() {
  const b = lebendig({ titel: 'Sicherung und Datenübernahme', klasse: 'halb' }, () => `<p>${abgleichZuletzt() ? 'Deine Daten liegen auf diesem Gerät und durch den Abgleich auch in deinem Google Drive. Eine Sicherung bewahrt zusätzlich einen festen Stand auf.' : 'Alle Daten liegen nur auf diesem Gerät. Geht es verloren oder leerst du die Browserdaten, sind sie ohne Sicherung weg.'}</p>${sicherungFaellig() ? hinweis(sicherungFaellig()) : einst('gesichert') ? hinweis(`Zuletzt gesichert am ${datum(einst('gesichert'))}.`, 'gut') : ''}
    <button type="button" class="knopf haupt breit" data-s="1">${sym('laden', 20)} Alles sichern</button><p class="still">Am Handy öffnet sich „Teilen“. Wähle dort Google Drive. Die Datei enthält auch Kunden und Standorte, gib sie also nicht weiter.</p><button type="button" class="knopf breit" data-s="0">Ohne Fotos sichern (kleine Datei)</button>
    <h3>Daten laden</h3><p>Spielt eine Sicherung oder eine Übernahmedatei ein. Vorhandenes bleibt; bei gleichen Einträgen zählt der neuere Stand.</p><label class="knopf breit">Datei auswählen<input type="file" accept=".json,application/json,application/octet-stream" multiple hidden></label><p class="still">Du kannst mehrere Dateien auf einmal wählen, zum Beispiel Startdaten und Nachtrag.</p>`);
  b.el.addEventListener('click', async e => { const k = e.target.closest('[data-s]'); if (!k) return; k.disabled = true; try { const t = await sicherung(VERSION, k.dataset.s === '1'); if (await dateiAusgeben(`Jagdrevier-Sicherung ${lokal().replace('T', ' ').replace(':', '-')}.json`, t, 'application/json')) { await setzeEinst('gesichert', heute()); melde('Sicherung erstellt.'); } } catch (x) { melde('Sicherung fehlgeschlagen: ' + x.message, 'fehler'); } k.disabled = false; });
  b.el.addEventListener('change', async e => {
    const fs = [...(e.target.files || [])]; if (!fs.length) return; melde('Daten werden geladen …');
    // Jede Datei für sich: eine ungültige hält die anderen nicht auf
    const r = { neu: 0, aktualisiert: 0, gleich: 0, fotos: 0 }, fehl = []; let ok = 0;
    for (const f of fs) { try { const x = await einspielen(await f.text()); ok++; for (const k in r) r[k] += x[k] || 0; } catch (x) { fehl.push(`${f.name}: ${x.message}`); } }
    e.target.value = '';
    if (!ok) return melde(fehl.join(' '), 'fehler');
    await b.schliessen(); geheZu('karte'); zeigeRevier();
    const t = `${r.neu} neu, ${r.aktualisiert} aktualisiert, ${r.gleich} unverändert, ${r.fotos} Fotos.`;
    blatt({ titel: 'Daten geladen', klasse: 'halb', inhalt: hinweis(t, 'gut') + (fehl.length ? hinweis(`Nicht geladen:<br>${fehl.map(h).join('<br>')}`, 'schlecht') : '') });
  });
}
function einstBlatt() {
  const b = blatt({ titel: 'Einstellungen', klasse: 'halb', inhalt: `<label class="schalter"><span>Nachtansicht<small>dunkel mit Rotton, blendet auf der Kanzel nicht</small></span><input type="checkbox" name="nacht" ${localStorage.getItem('jagdrevier.nacht') === '1' ? 'checked' : ''}><i></i></label>${feld('Erleger (Vorgabe)', text('erleger', einst('erleger', '')))}${feld('Waffe / Geschoss (Vorgabe)', text('waffe', einst('waffe', '')))}<h3>Über</h3><p>Jagdrevier, Version ${VERSION} vom ${STAND}.</p><p class="still">Karten: Bayerische Vermessungsverwaltung (CC BY 4.0), GeoBasis-DE / BKG 2023 – Daten verändert, basemap.de / BKG. Wege: OpenStreetMap-Mitwirkende (ODbL). Wetter: Deutscher Wetterdienst und ECMWF über Open-Meteo.com (CC BY 4.0). Kartentechnik: Leaflet.</p><p class="still">An das Wetter geht nur die auf etwa einen Kilometer gerundete Reviermitte. Beim Anzeigen der Karten sehen die Kartendienste, welcher Ausschnitt geladen wird. Mit Google spricht die App nur, wenn du den Abgleich einschaltest.</p>` });
  b.el.addEventListener('change', e => { if (e.target.name === 'nacht') { localStorage.setItem('jagdrevier.nacht', e.target.checked ? '1' : '0'); document.documentElement.classList.toggle('nacht', e.target.checked); } else if (['erleger', 'waffe'].includes(e.target.name)) setzeEinst(e.target.name, e.target.value.trim()); });
}
