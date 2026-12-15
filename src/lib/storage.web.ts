// Web-Vorschau: localStorage statt SQLite (das im Browser Zusatz-Header bräuchte).
export const storage = {
  getItem: async (key: string) => window.localStorage.getItem(key),
  setItem: async (key: string, value: string) => window.localStorage.setItem(key, value),
};
