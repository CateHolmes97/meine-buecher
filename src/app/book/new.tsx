import { BookForm } from '@/components/BookForm';
import { useBooks } from '@/lib/books-store';
import { goBack } from '@/lib/navigation';

export default function NewBookScreen() {
  const { addBook } = useBooks();

  return (
    <BookForm
      submitLabel="Hinzufügen"
      onSubmit={(input) => {
        addBook(input);
        goBack();
      }}
    />
  );
}
