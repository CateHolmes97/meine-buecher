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

import { findCovers } from './covers';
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

  // Für Bücher ohne gesuchtes Cover (coverUrl === undefined) automatisch eins suchen.
  const lookingUp = useRef(new Set<string>());
  useEffect(() => {
    if (!loaded) return;
    for (const book of books) {
      if (book.coverUrl !== undefined || lookingUp.current.has(book.id)) continue;
      lookingUp.current.add(book.id);
      findCovers(book.title, book.author)
        .then((urls) => urls[0] ?? null)
        .catch(() => undefined) // offline o. ä.: später erneut versuchen
        .then((coverUrl) => {
          lookingUp.current.delete(book.id);
          if (coverUrl === undefined) return;
          setBooks((prev) =>
            prev.map((b) => (b.id === book.id && b.coverUrl === undefined ? { ...b, coverUrl } : b)),
          );
        });
    }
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
