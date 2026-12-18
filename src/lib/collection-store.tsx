// Gemeinsamer Speicher für Sammlungen (Bücher, Filme): laden, speichern, Cover nachsuchen.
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

import { storage } from './storage';

export interface CollectionItem {
  id: string;
  title: string;
  /** undefined = Cover noch nicht gesucht, null = gestaltetes Ersatzcover */
  coverUrl?: string | null;
  addedAt: string;
}

export interface CollectionApi<T extends CollectionItem> {
  items: T[];
  loaded: boolean;
  add: (input: Omit<T, 'id' | 'addedAt'>) => T;
  update: (id: string, changes: Partial<Omit<T, 'id' | 'addedAt'>>) => void;
  remove: (id: string) => void;
}

interface Options<T> {
  /** Schlüssel im Gerätespeicher */
  storageKey: string;
  /** Für Fehlermeldungen, z. B. „Bücher“ */
  label: string;
  /** Sucht Cover-URLs (beste zuerst) für Einträge ohne Cover */
  findCovers: (item: T) => Promise<string[]>;
}

function newId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function createCollection<T extends CollectionItem>({ storageKey, label, findCovers }: Options<T>) {
  const Context = createContext<CollectionApi<T> | null>(null);

  function Provider({ children }: { children: ReactNode }) {
    const [items, setItems] = useState<T[]>([]);
    const [loaded, setLoaded] = useState(false);

    useEffect(() => {
      storage
        .getItem(storageKey)
        .then((raw) => {
          if (raw) setItems(JSON.parse(raw) as T[]);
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

    // Einträge ohne gesuchtes Cover (coverUrl === undefined) automatisch ergänzen
    const lookingUp = useRef(new Set<string>());
    useEffect(() => {
      if (!loaded) return;
      for (const item of items) {
        if (item.coverUrl !== undefined || lookingUp.current.has(item.id)) continue;
        lookingUp.current.add(item.id);
        findCovers(item)
          .then((urls) => urls[0] ?? null)
          .catch(() => undefined) // offline o. ä.: später erneut versuchen
          .then((coverUrl) => {
            lookingUp.current.delete(item.id);
            if (coverUrl === undefined) return;
            setItems((prev) =>
              prev.map((i) => (i.id === item.id && i.coverUrl === undefined ? { ...i, coverUrl } : i)),
            );
          });
      }
    }, [items, loaded]);

    const add = useCallback((input: Omit<T, 'id' | 'addedAt'>) => {
      const item = { ...input, id: newId(), addedAt: new Date().toISOString() } as T;
      setItems((prev) => [item, ...prev]);
      return item;
    }, []);

    const update = useCallback((id: string, changes: Partial<Omit<T, 'id' | 'addedAt'>>) => {
      setItems((prev) => prev.map((i) => (i.id === id ? { ...i, ...changes } : i)));
    }, []);

    const remove = useCallback((id: string) => {
      setItems((prev) => prev.filter((i) => i.id !== id));
    }, []);

    const value = useMemo(() => ({ items, loaded, add, update, remove }), [items, loaded, add, update, remove]);
    return <Context.Provider value={value}>{children}</Context.Provider>;
  }

  function useCollection() {
    const ctx = useContext(Context);
    if (!ctx) throw new Error(`${label}: Provider fehlt`);
    return ctx;
  }

  return { Provider, useCollection };
}
