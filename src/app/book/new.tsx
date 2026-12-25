import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { BarcodeScanner } from '@/components/BarcodeScanner';
import { BookForm } from '@/components/BookForm';
import { useBooks } from '@/lib/books-store';
import { goBack } from '@/lib/navigation';
import { ISBN_SCANNER } from '@/lib/scanner-configs';
import type { BookInput } from '@/lib/types';

export default function NewBookScreen() {
  const { addBook, shelves } = useBooks();
  // /book/new?scan=1 öffnet direkt den Scanner (Barcode-Knopf in der Bücherliste)
  const { scan } = useLocalSearchParams<{ scan?: string }>();
  const [scanning, setScanning] = useState(scan === '1');
  // Vorbefüllung aus dem Scan; `version` erzwingt ein neues Formular mit den Daten
  const [prefill, setPrefill] = useState<{ version: number; data?: Partial<BookInput> }>({ version: 0 });

  if (scanning) {
    return (
      <>
        <Stack.Screen options={{ title: 'Barcode scannen' }} />
        <BarcodeScanner
          config={ISBN_SCANNER}
          onFound={(book) => {
            setPrefill((p) => ({
              version: p.version + 1,
              data: {
                title: book.title,
                author: book.author,
                isbn: book.isbn,
                coverUrl: book.coverUrl ?? undefined,
                genre: book.genre ?? undefined,
              },
            }));
            setScanning(false);
          }}
          onManual={(isbn) => {
            setPrefill((p) => ({ version: p.version + 1, data: isbn ? { isbn } : undefined }));
            setScanning(false);
          }}
          onCancel={() => (prefill.version === 0 && scan === '1' ? goBack() : setScanning(false))}
        />
      </>
    );
  }

  return (
    <>
      <Stack.Screen options={{ title: 'Neues Buch' }} />
      <BookForm
        shelves={shelves}
        key={prefill.version}
        initial={prefill.data}
        submitLabel="Hinzufügen"
        onScan={() => setScanning(true)}
        onSubmit={(input) => {
          addBook(input);
          goBack();
        }}
      />
    </>
  );
}
