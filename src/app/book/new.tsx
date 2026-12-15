import { router } from 'expo-router';

import { BookForm } from '@/components/BookForm';
import { useBooks } from '@/lib/books-store';

export default function NewBookScreen() {
  const { addBook } = useBooks();

  return (
    <BookForm
      submitLabel="Hinzufügen"
      onSubmit={(input) => {
        addBook(input);
        router.back();
      }}
    />
  );
}
