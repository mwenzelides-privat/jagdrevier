// Jährliche Sitzkontrolle: Ergebnis je Sitz und Jagdjahr, Kontrollbogen zum Drucken
import { $, h, sym, melde, blatt, feld, text, chips, datum, heute, jagdjahr, jjName } from './hilfen.js';
import { hole, aktivesRevier, imRevier, speichere, einst, setzeEinst } from './daten.js';
import { EINRICHTUNGEN } from './stamm.js';
import { lebendig, zeile, pille, hinweis, leer } from './bausteine.js';
import { sitze, sitzName } from './bewertung.js';
import { istAussen } from './karte.js';

const MAENGEL = ['Sprosse defekt', 'Holme morsch', 'Standsicherheit', 'Verankerung lose', 'Boden morsch', 'Brüstung lose', 'Dach undicht', 'Nägel stehen vor', 'Freischneiden'];
// UVV-Checkliste wie im Jagdbegleiter; Punkte ohne Eintrag gelten als nicht geprüft oder nicht vorhanden
export const UVV = [['Rüttelprobe', 'Rüttelprobe, soweit möglich vom Erdboden und vom Sitzplatz aus', ['Leiterholme', 'Hauptholme', 'Streben', 'Geländer']],
  ['Sichtprüfung', 'Optische und mechanische Prüfung, z. B. mit Messer oder Beil', ['Leiterholme', 'Sprossen', 'Streben', 'Fußleiste', 'Bodenbretter', 'Querriegel', 'Sitzbrett/Lehne', 'Haltestange', 'Fundament/Erdanker', 'Gewehrauflage', 'Knieleiste', 'Außenwände', 'Hauptholme', 'Sitzbrettauflage', 'Brustwehr', 'Dach']]];
const PUNKTE = UVV.flatMap(([g, , l]) => l.map(n => [`${g}: ${n}`, n, g]));
/** Kurzfassung der Checkliste, z. B. für den Kontrollbogen */
export function uvvStand(k) {
  const w = Object.values(k?.punkte || {}), ok = w.filter(x => x === 'ok').length, m = w.filter(x => x === 'mangel').length;
  return ok + m ? `UVV-Checkliste: ${ok} von ${PUNKTE.length} Punkten i. O.${m ? `, ${m} mit Mangel` : ''}` : '';
}
/** e.kontrollen = [{jj, tag, ok, mangel, instand, abriss, vorher, geprueftVorher, punkte: {'Rüttelprobe: Streben': 'ok' | 'mangel'}}], höchstens eine je Jagdjahr */
export const kontrolleVon = (e, jj = jagdjahr(heute())) => e.kontrollen?.find(k => k.jj === jj);
const lage = k => !k ? ['offen', ''] : k.abriss ? ['Abriss', 'schlecht'] : k.ok ? ['✓ i. O.', 'gut'] : k.instand ? ['✓ repariert', 'gut'] : ['Mangel', 'schlecht'];
const teile = () => { const l = sitze(); return { drin: l.filter(e => !istAussen(e)), aussen: l.filter(istAussen) }; };
/** Kurzer Stand für Menü und Liste */
export function kontrollStand() { const { drin } = teile(), jj = jagdjahr(heute()); return drin.length ? `${drin.filter(e => kontrolleVon(e, jj)).length} von ${drin.length} Sitzen geprüft, Jagdjahr ${jjName(jj)}` : 'Noch keine Sitze eingetragen'; }

export function kontrollBlatt() {
  let jj = jagdjahr(heute()); const diesJ = jj;
  const b = lebendig({ titel: 'Sitzkontrolle', fuss: `<button type="button" class="knopf haupt breit" data-x="bogen">${sym('drucken', 20)} Kontrollbogen drucken</button>` }, () => {
    const { drin, aussen } = teile(), z = e => { const k = kontrolleVon(e, jj), [t, s] = lage(k); return zeile({ id: e.id, symbol: EINRICHTUNGEN[e.art].symbol, titel: sitzName(e), unter: [h(EINRICHTUNGEN[e.art].n), h(e.standort), k && datum(k.tag), h(k?.mangel)].filter(Boolean).join(' · '), marke: pille(t, s) }); };
    if (!drin.length && !aussen.length) return leer('kanzel', 'Noch keine Sitze eingetragen', 'Trage zuerst deine Kanzeln, Leitern und Böcke ein.');
    const n = drin.filter(e => kontrolleVon(e, jj)).length, m = drin.filter(e => lage(kontrolleVon(e, jj))[1] === 'schlecht').length;
    return `${chips('jj', [[String(diesJ), jjName(diesJ)], [String(diesJ - 1), jjName(diesJ - 1)]], String(jj))}
      ${hinweis(`${n} von ${drin.length} Sitzen geprüft${m ? `, ${m} mit offenem Mangel` : ''}.`, m ? 'schlecht' : n === drin.length ? 'gut' : 'mittel')}
      <div class="liste">${drin.map(z).join('')}</div>${aussen.length ? `<details><summary>${aussen.length} Sitze außerhalb der Grenze</summary><div class="liste">${aussen.map(z).join('')}</div></details>` : ''}
      <p class="still">Mindestens einmal im Jagdjahr prüfen, dazu vor jeder Benutzung: Rüttelprobe, Sprossen, Holme, Boden, Brüstung, Verankerung. Die UVV-Checkliste steht im Formular jedes Sitzes.</p>`;
  });
  b.el.addEventListener('change', e => { if (e.target.name === 'jj') { jj = Number(e.target.value); b.neu(); } });
  b.el.addEventListener('click', e => { const z = e.target.closest('.zeile'); if (z) kontrolleFormular(z.dataset.id, jj); else if (e.target.closest('[data-x=bogen]')) bogenBlatt(jj); });
}

export function kontrolleFormular(id, jj = jagdjahr(heute())) {
  const e = hole('einrichtungen', id), k = kontrolleVon(e, jj), diesJ = jj === jagdjahr(heute()), vor = kontrolleVon(e, jj - 1), orte = [...new Set(imRevier('einrichtungen').map(x => x.standort).filter(Boolean))].sort();
  const von = `${jj}-04-01`, bis = diesJ ? heute() : `${jj + 1}-03-31`, sch = (n, t, u, an) => `<label class="schalter"><span>${t}<small>${u}</small></span><input type="checkbox" name="${n}" ${an ? 'checked' : ''}><i></i></label>`;
  const b = blatt({ titel: `Kontrolle ${jjName(jj)}`, klasse: 'formular', inhalt: `<form><h3 class="kopf">${h(sitzName(e))}</h3>
    ${vor && !vor.ok && !vor.instand ? hinweis(`Im Vorjahr offen: ${h(vor.mangel || 'Mangel ohne Beschreibung')}`) : ''}
    <details class="uvv"${k?.punkte && Object.keys(k.punkte).length ? ' open' : ''}><summary data-uvvkopf></summary>
      ${UVV.map(([g, t, l]) => `<p class="still">${t}</p>${l.map(n => { const key = `${g}: ${n}`, w = k?.punkte?.[key]; return `<div class="pruef"><span>${h(n)}</span><div class="chips">${['ok', 'mangel'].map(v => `<label class="chip ${v}"><input type="radio" name="${h(key)}" value="${v}" ${w === v ? 'checked' : ''}><span>${v === 'ok' ? 'i. O.' : 'Mangel'}</span></label>`).join('')}</div></div>`; }).join('')}`).join('')}
      <button type="button" class="knopf breit" data-alleok>Alle übrigen Punkte in Ordnung</button></details>
    <div class="feld"><span>Ergebnis</span>${chips('ok', [['1', 'In Ordnung'], ['0', 'Nicht in Ordnung']], k ? (k.ok ? '1' : '0') : '')}</div>
    <div data-mangel class="mangelteil"><div class="feld"><span>Häufige Mängel</span><div class="chips">${MAENGEL.map(m => `<button type="button" class="chip" data-m="${m}"><span>${m}</span></button>`).join('')}</div></div>
    ${feld('Mängel, Beschädigungen, benötigte Ersatzteile', `<textarea name="mangel" rows="3">${h(k?.mangel)}</textarea>`)}
    ${sch('instand', 'Instandsetzung erfolgt', 'Der Mangel ist behoben', k?.instand)}${sch('abriss', 'Abriss', 'Nicht mehr instand zu setzen', k?.abriss)}${diesJ ? sch('sperren', 'Sitz sperren', 'Bis zur Reparatur nicht benutzen. Den Mangel dem Revierleiter melden', k ? e.zustand === 'gesperrt' : true) : ''}</div>
    ${feld('Geprüft am', `<input type="date" name="tag" value="${h(k?.tag || (diesJ ? heute() : ''))}" min="${von}" max="${bis}">`)}
    ${feld('Standort (Distrikt, Abteilung)', text('standort', e.standort, 'list="orte" placeholder="z. B. 12.3 Eichberg" autocomplete="off"') + `<datalist id="orte">${orte.map(o => `<option value="${h(o)}">`).join('')}</datalist>`)}</form>`,
    fuss: `${k ? '<button type="button" class="knopf rot" data-weg>Löschen</button>' : ''}<button type="button" class="knopf haupt" data-ok>Speichern</button>` });
  const punkte = () => Object.fromEntries(PUNKTE.map(([key]) => [key, f.elements[key].value]).filter(([, v]) => v));
  const f = $('form', b.el), zeig = () => { const w = Object.values(punkte()), m = w.filter(x => x === 'mangel').length; $('[data-uvvkopf]', f).textContent = `UVV-Checkliste · ${w.length} von ${PUNKTE.length} geprüft${m ? `, ${m} mit Mangel` : ''}`; $('[data-mangel]', f).hidden = f.elements.ok.value !== '0'; const s = f.elements.sperren; if (s) s.closest('.schalter').hidden = f.elements.instand.checked || f.elements.abriss.checked; };
  // Ein Prüfpunkt mit Mangel macht das Ergebnis „nicht in Ordnung“ und steht in der Beschreibung
  const merke = (n, an) => { const t = f.elements.mangel, l = t.value.split(/,\s*/).map(s => s.trim()).filter(Boolean); t.value = (an ? (l.includes(n) ? l : [...l, n]) : l.filter(s => s !== n)).join(', '); };
  f.addEventListener('change', x => { const p = PUNKTE.find(([key]) => key === x.target.name); if (!p) return; const n = p[2] === 'Rüttelprobe' ? `Rüttelprobe ${p[1]}` : p[1]; merke(n, x.target.value === 'mangel'); if (x.target.value === 'mangel') f.elements.ok.value = '0'; });
  $('[data-alleok]', f).onclick = () => { for (const [key] of PUNKTE) if (!f.elements[key].value) f.elements[key].value = 'ok'; if (!f.elements.ok.value && !Object.values(punkte()).includes('mangel')) f.elements.ok.value = '1'; b.geaendert = true; zeig(); };
  f.onsubmit = x => x.preventDefault(); f.addEventListener('change', zeig); zeig();
  f.addEventListener('click', x => { const m = x.target.closest('[data-m]')?.dataset.m, t = f.elements.mangel; if (!m) return; const l = t.value.split(/,\s*/).map(s => s.trim()).filter(Boolean); t.value = (l.includes(m) ? l.filter(s => s !== m) : [...l, m]).join(', '); b.geaendert = true; });
  const ablegen = async neu => {
    const a = hole('einrichtungen', id), l = [...(a.kontrollen || []).filter(x => x.jj !== jj), ...(neu ? [neu] : [])].sort((x, y) => x.jj - y.jj), o = { ...a, kontrollen: l, standort: f.elements.standort.value.trim() };
    // Das Prüfdatum vor der ersten Eintragung merken, damit Löschen es wiederherstellt. Stammt es von einer anderen Kontrolle, deren Vorwert nehmen
    const g = k || (a.kontrollen || []).find(x => x.tag === a.geprueft);
    if (neu) neu.geprueftVorher = g ? (g.geprueftVorher || '') : (a.geprueft || '');
    if (k && a.geprueft === k.tag) o.geprueft = [...l.map(x => x.tag), k.geprueftVorher || ''].sort().at(-1) || ''; else if (neu && neu.tag > (a.geprueft || '')) o.geprueft = neu.tag;
    if (neu && diesJ) neu.vorher = k && 'vorher' in k ? k.vorher : a.zustand || '';
    if (!neu && diesJ && k && 'vorher' in k) o.zustand = k.vorher;
    // Nur die laufende Kontrolle ändert den Zustand des Sitzes
    if (neu && diesJ) o.zustand = neu.ok || (neu.instand && !neu.abriss) ? 'gut' : neu.abriss || f.elements.sperren.checked ? 'gesperrt' : 'mangel';
    await speichere('einrichtungen', o); await b.schliessen(); melde(neu ? 'Kontrolle eingetragen.' : 'Kontrolle gelöscht.');
  };
  $('[data-ok]', b.el).onclick = () => {
    const ok = f.elements.ok.value, tag = f.elements.tag.value, mangel = f.elements.mangel.value.trim();
    if (!ok) return melde('Bitte das Ergebnis wählen.', 'fehler'); if (!tag) return melde('Bitte den Tag der Prüfung angeben.', 'fehler');
    if (tag < von || tag > bis) return melde(`Der Tag muss zwischen ${datum(von)} und ${datum(bis)} liegen.`, 'fehler');
    if (ok === '0' && !mangel) return melde('Bitte den Mangel beschreiben.', 'fehler');
    const p = punkte(); if (ok === '1' && Object.values(p).includes('mangel')) return melde('Ein Prüfpunkt hat einen Mangel. Bitte „Nicht in Ordnung“ wählen oder den Punkt ändern.', 'fehler');
    return ablegen(ok === '1' ? { jj, tag, ok: true, mangel: '', instand: false, abriss: false, punkte: p } : { jj, tag, ok: false, mangel, instand: f.elements.instand.checked, abriss: f.elements.abriss.checked, punkte: p });
  };
  const w = $('[data-weg]', b.el); if (w) w.onclick = () => ablegen(null);
}

// ---------- Druck ----------
function bogenBlatt(jj) {
  const r = aktivesRevier(); if (!r) return melde('Bitte zuerst ein Revier anlegen.', 'fehler');
  const { drin, aussen } = teile(), offen = drin.filter(e => !kontrolleVon(e, jj)).length;
  const b = blatt({ titel: 'Kontrollbogen drucken', klasse: 'formular', inhalt: `<form>${offen ? hinweis(`${offen} von ${drin.length} Sitzen sind noch nicht geprüft. Ihre Zeilen bleiben leer, du kannst sie von Hand ausfüllen.`) : ''}
    ${feld('Forstbetrieb', text('fb', r.forstbetrieb))}${feld('Revier', text('fr', r.forstrevier, 'placeholder="Forstrevier, nicht der Pirschbezirk"'))}${feld('Name der prüfenden Person', text('name', einst('kontrolleur', '') || einst('erleger', ''), 'autocomplete="name"'))}
    ${aussen.length ? `<label class="schalter"><span>Auch Sitze außerhalb der Grenze<small>${aussen.length} Sitze</small></span><input type="checkbox" name="alle"><i></i></label>` : ''}</form>
    <p class="still">Aufbau wie das Formblatt WNJF-FB-633 der Bayerischen Staatsforsten, A4 quer. Im Druckfenster kannst du statt des Druckers „Als PDF speichern“ wählen und die Datei verschicken.</p>`,
    fuss: `<button type="button" class="knopf haupt breit" data-ok>${sym('drucken', 20)} Drucken oder als PDF speichern</button>` });
  const f = $('form', b.el); f.onsubmit = e => e.preventDefault();
  $('[data-ok]', b.el).onclick = async () => {
    const w = n => f.elements[n].value.trim(), fb = w('fb'), fr = w('fr'), name = w('name'), a = hole('reviere', r.id);
    if (fb !== (a.forstbetrieb || '') || fr !== (a.forstrevier || '')) await speichere('reviere', { ...a, forstbetrieb: fb, forstrevier: fr });
    if (name !== einst('kontrolleur', '')) await setzeEinst('kontrolleur', name);
    drucke(bogen(f.elements.alle?.checked ? [...drin, ...aussen] : drin, { jj, fb, fr, name }), `Sitzkontrolle ${r.name} ${jj}-${String((jj + 1) % 100).padStart(2, '0')}`);
  };
}
const kreuz = an => `<i class="kk">${an ? '✕' : ''}</i>`;
export function bogen(l, { jj, fb, fr, name }) {
  return `<h1>Dokumentationsbogen zur Prüfung jagdlicher Einrichtungen</h1><p>Forstbetrieb: <b>${h(fb) || '<u></u>'}</b> Revier: <b>${h(fr) || '<u></u>'}</b></p><p>Nachfolgend wird die Kontrolle im Jagdjahr <b>${jjName(jj)}</b> gemäß § 7 VSG 4.4 (UVV Jagd) dokumentiert:</p>
    <table><colgroup>${[14, 15.5, 11.5, 4.5, 5, 38, 6.5, 5].map(b => `<col style="width:${b}%">`).join('')}</colgroup><thead><tr><th rowspan="2">Standort<small>(Distrikt, Abteilung, …)</small></th><th rowspan="2">Nummer / Name der Jagdeinrichtung</th><th rowspan="2">Art der Einrichtung</th><th colspan="3">Ergebnis der Prüfung</th><th rowspan="2">Instand&shy;setzung erfolgt</th><th rowspan="2">Abriss</th></tr><tr><th>i. O.</th><th>n. i. O.</th><th>Mängel / Beschädigungen / benötigte Ersatzteile</th></tr></thead>
    <tbody>${l.map(e => { const k = kontrolleVon(e, jj); return `<tr><td>${h(e.standort)}</td><td>${h(sitzName(e))}</td><td>${h(EINRICHTUNGEN[e.art].n)}</td><td>${kreuz(k?.ok)}</td><td>${kreuz(k && !k.ok)}</td><td>${h(k?.mangel)}${uvvStand(k) ? `<small>${uvvStand(k)}</small>` : ''}${k ? `<small>geprüft am ${datum(k.tag)}</small>` : ''}</td><td>${kreuz(k?.instand)}</td><td>${kreuz(k?.abriss)}</td></tr>`; }).join('')}</tbody></table>
    <div class="unterschrift">Datum, Name und Unterschrift Kontrolleur(in): <b>${datum(heute())}${name ? `, ${h(name)}` : ''}</b><u></u></div><footer>Aufbau nach WNJF-FB-633 Dokumentation Hochsitzkontrolle, erstellt mit der App Jagdrevier</footer>`;
}
function drucke(html, titel) {
  $('#druck')?.remove(); const d = document.createElement('div'), alt = document.title; d.id = 'druck'; d.innerHTML = html; document.body.append(d);
  // Der Titel wird beim Speichern als PDF zum Dateinamen
  document.title = titel; addEventListener('afterprint', () => { document.title = alt; }, { once: true });
  print();
}
