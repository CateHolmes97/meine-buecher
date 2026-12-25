import { Stack, useLocalSearchParams } from 'expo-router';

import { BookForm } from '@/components/BookForm';
import { DeleteButton, MissingItem } from '@/components/DeleteButton';
import { useBooks } from '@/lib/books-store';
import { goBack } from '@/lib/navigation';

export default function BookDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { books, loaded, updateBook, deleteBook, shelves } = useBooks();
  const book = books.find((b) => b.id === id);

  if (!loaded) return null;
  if (!book) return <MissingItem text="Dieses Buch gibt es nicht mehr." />;

  return (
    <>
      <Stack.Screen options={{ title: book.title }} />
      <BookForm
        shelves={shelves}
        key={book.id}
        initial={book}
        editing
        submitLabel="Speichern"
        onSubmit={(input) => {
          updateBook(book.id, input);
          goBack();
        }}
        footer={
          <DeleteButton
            noun="Buch"
            title={book.title}
            onConfirm={() => {
              deleteBook(book.id);
              goBack();
            }}
          />
        }
      />
    </>
  );
}
