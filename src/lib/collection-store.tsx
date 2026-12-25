// Gemeinsamer Speicher für Sammlungen (Bücher, Filme): laden, speichern, Cover/Genre nachsuchen, Regale.
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { NO_GENRE, shelfOf } from './genres';
import { storage } from './storage';

export interface CollectionItem {
  id: string;
  title: string;
  /** undefined = Cover noch nicht gesucht, null = gestaltetes Ersatzcover */
  coverUrl?: string | null;
  /** undefined = Genre noch nicht gesucht, null = unbekannt */
  genre?: string | null;
  /** Selbst gewähltes Regal; leer = Regal des Genres */
  shelf?: string;
  addedAt: string;
}

type Input<T> = Omit<T, 'id' | 'addedAt'>;

export interface CollectionApi<T extends CollectionItem> {
  items: T[];
  loaded: boolean;
  add: (input: Input<T>) => T;
  update: (id: string, changes: Partial<Input<T>>) => void;
  remove: (id: string) => void;
  /** Alle Regale in Anzeigereihenfolge: eigene/umbenannte zuerst, dann Genre-Regale A–Z */
  shelves: string[];
  addShelf: (name: string) => void;
  renameShelf: (from: string, to: string) => void;
  /** Nur leere Regale lassen sich löschen */
  removeShelf: (name: string) => void;
  moveToShelf: (id: string, shelf: string) => void;
}

interface Extras {
  coverUrl?: string | null;
  genre?: string | null;
}

interface Options<T> {
  /** Schlüssel im Gerätespeicher */
  storageKey: string;
  /** Für Fehlermeldungen, z. B. „Bücher“ */
  label: string;
  /** Sucht Cover und Genre für Einträge, denen eins davon fehlt */
  lookup: (item: T) => Promise<Extras>;
}

function newId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

const sameName = (a: string, b: string) => a.trim().toLocaleLowerCase('de') === b.trim().toLocaleLowerCase('de');

export function createCollection<T extends CollectionItem>({ storageKey, label, lookup }: Options<T>) {
  const Context = createContext<CollectionApi<T> | null>(null);
  const shelvesKey = `${storageKey}.shelves`;

  function Provider({ children }: { children: ReactNode }) {
    const [items, setItems] = useState<T[]>([]);
    // Selbst angelegte (und umbenannte) Regale, in Reihenfolge; Genre-Regale entstehen automatisch
    const [customShelves, setCustomShelves] = useState<string[]>([]);
    const [loaded, setLoaded] = useState(false);

    useEffect(() => {
      Promise.all([storage.getItem(storageKey), storage.getItem(shelvesKey)])
        .then(([raw, rawShelves]) => {
          if (raw) setItems(JSON.parse(raw) as T[]);
          if (rawShelves) setCustomShelves(JSON.parse(rawShelves) as string[]);
        })
        .catch((e) => console.warn(`${label} konnten nicht geladen werden`, e))
        .finally(() => setLoaded(true));
    }, []);

    useEffect(() => {
      if (!loaded) return;
      storage
        .setItem(storageKey, JSON.stringify(items))
        .catch((e) => console.warn(`${label} konnten nicht gespeichert werden`, e));
    }, [items, loaded]);

    useEffect(() => {
      if (!loaded) return;
      storage.setItem(shelvesKey, JSON.stringify(customShelves)).catch(() => {});
    }, [customShelves, loaded]);

    // Cover/Genre im Hintergrund ergänzen – nacheinander, um die Datenquellen nicht zu überlasten
    const queued = useRef(new Set<string>());
    const queue = useRef(Promise.resolve());
    useEffect(() => {
      if (!loaded) return;
      for (const item of items) {
        const missing = item.coverUrl === undefined || item.genre === undefined;
        if (!missing || queued.current.has(item.id)) continue;
        queued.current.add(item.id);
        queue.current = queue.current.then(() =>
          lookup(item)
            .catch(() => ({}) as Extras) // offline o. ä.: beim nächsten Start erneut versuchen
            .then((found) => {
              setItems((prev) =>
                prev.map((i) => {
                  if (i.id !== item.id) return i;
                  const next = { ...i };
                  if (next.coverUrl === undefined && found.coverUrl !== undefined) next.coverUrl = found.coverUrl;
                  if (next.genre === undefined && found.genre !== undefined) next.genre = found.genre;
                  return next;
                }),
              );
            }),
        );
      }
    }, [items, loaded]);

    const shelves = useMemo(() => {
      const custom = customShelves.filter(Boolean);
      const fromItems = [...new Set(items.map(shelfOf))]
        .filter((s) => !custom.some((c) => sameName(c, s)))
        // „Ohne Genre“ ans Ende
        .sort((a, b) => (a === NO_GENRE ? 1 : b === NO_GENRE ? -1 : a.localeCompare(b, 'de')));
      return [...custom, ...fromItems];
    }, [items, customShelves]);

    const add = useCallback((input: Input<T>) => {
      const item = { ...input, id: newId(), addedAt: new Date().toISOString() } as T;
      setItems((prev) => [item, ...prev]);
      return item;
    }, []);

    const update = useCallback((id: string, changes: Partial<Input<T>>) => {
      setItems((prev) => prev.map((i) => (i.id === id ? { ...i, ...changes } : i)));
    }, []);

    const remove = useCallback((id: string) => {
      setItems((prev) => prev.filter((i) => i.id !== id));
    }, []);

    const addShelf = useCallback((name: string) => {
      const n = name.trim();
      if (!n) return;
      setCustomShelves((prev) => (prev.some((s) => sameName(s, n)) ? prev : [...prev, n]));
    }, []);

    const renameShelf = useCallback((from: string, to: string) => {
      const n = to.trim();
      if (!n || from === n) return;
      // Titel dieses Regals bekommen das neue Regal fest zugeordnet
      setItems((prev) => prev.map((i) => (shelfOf(i) === from ? { ...i, shelf: n } : i)));
      setCustomShelves((prev) => {
        const without = prev.filter((s) => !sameName(s, n));
        const at = without.findIndex((s) => s === from);
        if (at >= 0) return without.map((s, i) => (i === at ? n : s));
        return [...without, n];
      });
    }, []);

    const removeShelf = useCallback((name: string) => {
      setCustomShelves((prev) => prev.filter((s) => s !== name));
      // Falls doch noch Titel fest zugeordnet sind: zurück ins Genre-Regal
      setItems((prev) => prev.map((i) => (i.shelf === name ? { ...i, shelf: undefined } : i)));
    }, []);

    const moveToShelf = useCallback((id: string, shelf: string) => {
      setItems((prev) =>
        prev.map((i) => {
          if (i.id !== id) return i;
          // Zurück ins eigene Genre-Regal → keine feste Zuordnung mehr nötig
          const genreShelf = i.genre || NO_GENRE;
          return { ...i, shelf: sameName(shelf, genreShelf) ? undefined : shelf };
        }),
      );
    }, []);

    const value = useMemo(
      () => ({ items, loaded, add, update, remove, shelves, addShelf, renameShelf, removeShelf, moveToShelf }),
      [items, loaded, add, update, remove, shelves, addShelf, renameShelf, removeShelf, moveToShelf],
    );
    return <Context.Provider value={value}>{children}</Context.Provider>;
  }

  function useCollection() {
    const ctx = useContext(Context);
    if (!ctx) throw new Error(`${label}: Provider fehlt`);
    return ctx;
  }

  return { Provider, useCollection };
}
