// iPhone/Android: dauerhafter Schlüssel-Wert-Speicher auf Basis von SQLite.
// Im Web wird stattdessen storage.web.ts (localStorage) verwendet.
import Storage from 'expo-sqlite/kv-store';

export const storage = {
  getItem: (key: string) => Storage.getItem(key),
  setItem: (key: string, value: string) => Storage.setItem(key, value),
};
