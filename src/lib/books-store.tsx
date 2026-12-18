import { createCollection } from './collection-store';
import { findCovers } from './covers';
import type { Book } from './types';

const books = createCollection<Book>({
  storageKey: 'books.v1',
  label: 'Bücher',
  findCovers: (book) => findCovers(book.title, book.author),
});

export const BooksProvider = books.Provider;

export function useBooks() {
  const { items, loaded, add, update, remove } = books.useCollection();
  return { books: items, loaded, addBook: add, updateBook: update, deleteBook: remove };
}
