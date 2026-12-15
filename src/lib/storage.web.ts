// Web-App: localStorage statt SQLite (das im Browser Zusatz-Header bräuchte).

// Den Browser bitten, die Daten dauerhaft zu behalten. Safari löscht Daten von Websites
// sonst nach längerer Nichtnutzung; als Web-App auf dem Home-Bildschirm gilt das nicht,
// die Anfrage schadet aber nie.
if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
  navigator.storage.persist().catch(() => {});
}

export const storage = {
  getItem: async (key: string) => window.localStorage.getItem(key),
  setItem: async (key: string, value: string) => window.localStorage.setItem(key, value),
};
