// Google-Anmeldung und Google Drive (REST v3). Der Browser spricht direkt mit Google, es gibt keinen Server dazwischen.
import { GOOGLE_CLIENT_ID, BEREICH } from './konfig.js';

const API = 'https://www.googleapis.com/drive/v3/', HOCH = 'https://www.googleapis.com/upload/drive/v3/', GIS = 'https://accounts.google.com/gsi/client', MERK = 'jagdrevier.google';
export class AnmeldungNoetig extends Error { constructor() { super('Die Anmeldung bei Google ist abgelaufen.'); } }
export class KeinNetz extends Error { constructor() { super('Keine Verbindung. Der Abgleich läuft weiter, sobald du Empfang hast.'); } }

// Der Zugang gilt eine Stunde. Er liegt auf dem Gerät, damit nicht jeder Neustart der App eine Anmeldung braucht.
let zugang = null; try { zugang = JSON.parse(localStorage.getItem(MERK)); } catch { /* leer */ }
const merke = z => { zugang = z; if (z) localStorage.setItem(MERK, JSON.stringify(z)); else localStorage.removeItem(MERK); };
export const eingerichtet = () => !!GOOGLE_CLIENT_ID;
export const verbunden = () => !!zugang?.token && Date.now() < zugang.bis - 60e3;
export const vergessen = () => merke(null);

let bereit = null;
/** Lädt die Google-Anmeldung erst, wenn sie gebraucht wird: Ohne Abgleich fragt die App nie bei Google an. */
export function vorbereiten() {
  return bereit ||= new Promise((ok, f) => {
    if (window.google?.accounts?.oauth2) return ok();
    const s = document.createElement('script'); s.src = GIS; s.async = true;
    s.onload = () => ok(); s.onerror = () => { bereit = null; s.remove(); f(new KeinNetz()); }; document.head.append(s);
  });
}
/** Muss direkt aus einem Fingertipp kommen, sonst blockt der Browser das Google-Fenster.
 *  Die Adresse geht bewusst nicht als login_hint mit, sie stünde sonst in der Anmelde-URL. Das Konto prüft verbinden() in abgleich.js. */
export async function anmelden(konto) {
  await vorbereiten();
  return new Promise((ok, f) => {
    const o = window.google.accounts.oauth2;
    o.initTokenClient({
      client_id: GOOGLE_CLIENT_ID, scope: BEREICH, include_granted_scopes: false,
      callback: a => {
        if (a.error) return f(new Error(a.error === 'access_denied' ? 'Die Anmeldung wurde abgebrochen.' : `Anmeldung nicht möglich: ${a.error}`));
        if (!o.hasGrantedAllScopes(a, BEREICH)) return f(new Error('Ohne den Haken für Google Drive kann nichts abgeglichen werden.'));
        merke({ token: a.access_token, bis: Date.now() + (Number(a.expires_in) || 3600) * 1000 }); ok();
      },
      error_callback: e => f(new Error(e?.type === 'popup_closed' ? 'Das Google-Fenster wurde geschlossen.' : e?.type === 'popup_failed_to_open' ? 'Das Google-Fenster wurde blockiert. Bitte noch einmal tippen.' : 'Anmeldung nicht möglich.')),
    }).requestAccessToken({ prompt: konto ? '' : 'select_account' });
  });
}

async function api(methode, url, body, typ) {
  if (!verbunden()) throw new AnmeldungNoetig();
  let r; try { r = await fetch(url, { method: methode, body, headers: { Authorization: 'Bearer ' + zugang.token, ...(typ && { 'Content-Type': typ }) }, signal: AbortSignal.timeout(90e3) }); } catch { throw new KeinNetz(); }
  if (r.status === 401) { vergessen(); throw new AnmeldungNoetig(); }
  if (!r.ok) {
    let g = ''; try { const e = (await r.json()).error; g = e?.errors?.[0]?.reason || e?.message || ''; } catch { /* leer */ }
    throw Object.assign(new Error(g === 'storageQuotaExceeded' ? 'Dein Google-Speicher ist voll.' : `Google Drive meldet Fehler ${r.status}${g ? ` (${g})` : ''}.`), { status: r.status });
  }
  return r;
}
const FELDER = 'id,name,md5Checksum,modifiedTime,appProperties';
const teile = (meta, blob) => { const g = 'jr' + crypto.randomUUID(); return [new Blob([`--${g}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${g}\r\nContent-Type: ${blob.type}\r\n\r\n`, blob, `\r\n--${g}--`]), `multipart/related; boundary=${g}`]; };

export const konto = async () => (await (await api('GET', API + 'about?fields=user(emailAddress)')).json()).user.emailAddress;
/** Eigene Dateien einer Art. Gesucht wird über ein Merkmal, nicht über den Ort: Den Ordner darfst du verschieben. */
export async function liste(art) {
  const l = []; let seite = '';
  do {
    const r = await (await api('GET', API + 'files?' + new URLSearchParams({ q: `appProperties has { key='jagdrevier' and value='${art}' } and trashed=false`, fields: `nextPageToken,files(${FELDER})`, pageSize: '1000', orderBy: 'createdTime', spaces: 'drive', ...(seite && { pageToken: seite }) }))).json();
    l.push(...r.files); seite = r.nextPageToken || '';
  } while (seite);
  return l;
}
export async function ordner(name, art, eltern) {
  const da = (await liste(art))[0]; if (da) return da.id;
  return (await (await api('POST', API + 'files?fields=id', JSON.stringify({ name, mimeType: 'application/vnd.google-apps.folder', appProperties: { jagdrevier: art }, ...(eltern && { parents: [eltern] }) }), 'application/json')).json()).id;
}
export async function anlegen(name, eltern, merkmale, blob) { const [b, t] = teile({ name, parents: [eltern], appProperties: merkmale }, blob); return (await api('POST', `${HOCH}files?uploadType=multipart&fields=${FELDER}`, b, t)).json(); }
export async function ersetzen(id, merkmale, name, blob) { const [b, t] = teile({ name, appProperties: merkmale }, blob); return (await api('PATCH', `${HOCH}files/${id}?uploadType=multipart&fields=${FELDER}`, b, t)).json(); }
export const lesen = async id => (await api('GET', `${API}files/${id}?alt=media`)).blob();
