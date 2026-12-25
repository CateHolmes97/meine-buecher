import { createCollection } from './collection-store';
import { lookupBookExtras } from './covers';
import type { Book } from './types';

const books = createCollection<Book>({
  storageKey: 'books.v1',
  label: 'Bücher',
  lookup: (book) => lookupBookExtras(book.title, book.author),
});

export const BooksProvider = books.Provider;

export function useBooks() {
  const { items, add, update, remove, ...rest } = books.useCollection();
  return { ...rest, books: items, addBook: add, updateBook: update, deleteBook: remove };
}
