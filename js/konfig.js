// Google-Anmeldung für den Abgleich. Die Client-ID stammt aus der Google Cloud Console deines privaten Kontos.
// Sie ist kein Geheimnis: Sie steht in jeder Web-App offen im Code und gilt nur auf den dort eingetragenen Adressen
// (die veröffentlichte Adresse und http://localhost:8814).
export const GOOGLE_CLIENT_ID = '';
// Die App sieht nur Dateien, die sie selbst angelegt hat, nicht den Rest von Google Drive.
export const BEREICH = 'https://www.googleapis.com/auth/drive.file';
