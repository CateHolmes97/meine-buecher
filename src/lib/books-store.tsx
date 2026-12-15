import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import { storage as Storage } from './storage';
import type { Book, BookInput } from './types';

const STORAGE_KEY = 'books.v1';

interface BooksContextValue {
  books: Book[];
  loaded: boolean;
  addBook: (input: BookInput) => Book;
  updateBook: (id: string, changes: Partial<BookInput>) => void;
  deleteBook: (id: string) => void;
}

const BooksContext = createContext<BooksContextValue | null>(null);

function newId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function BooksProvider({ children }: { children: ReactNode }) {
  const [books, setBooks] = useState<Book[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    Storage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (raw) setBooks(JSON.parse(raw) as Book[]);
      })
      .catch((e) => console.warn('Bücher konnten nicht geladen werden', e))
      .finally(() => setLoaded(true));
  }, []);

  useEffect(() => {
    if (!loaded) return;
    Storage.setItem(STORAGE_KEY, JSON.stringify(books)).catch((e) =>
      console.warn('Bücher konnten nicht gespeichert werden', e),
    );
  }, [books, loaded]);

  const addBook = useCallback((input: BookInput) => {
    const book: Book = { ...input, id: newId(), addedAt: new Date().toISOString() };
    setBooks((prev) => [book, ...prev]);
    return book;
  }, []);

  const updateBook = useCallback((id: string, changes: Partial<BookInput>) => {
    setBooks((prev) => prev.map((b) => (b.id === id ? { ...b, ...changes } : b)));
  }, []);

  const deleteBook = useCallback((id: string) => {
    setBooks((prev) => prev.filter((b) => b.id !== id));
  }, []);

  const value = useMemo(
    () => ({ books, loaded, addBook, updateBook, deleteBook }),
    [books, loaded, addBook, updateBook, deleteBook],
  );

  return <BooksContext.Provider value={value}>{children}</BooksContext.Provider>;
}

export function useBooks() {
  const ctx = useContext(BooksContext);
  if (!ctx) throw new Error('useBooks muss innerhalb von BooksProvider verwendet werden');
  return ctx;
}
