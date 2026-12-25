import { Tabs } from 'expo-router';
import { useMemo } from 'react';

import { CollectionShelf, HeaderButtons } from '@/components/CollectionShelf';
import { useBooks } from '@/lib/books-store';
import { shelfOf } from '@/lib/genres';
import { colors } from '@/lib/theme';
import { STATUS_LABELS, STATUS_ORDER } from '@/lib/types';

export default function BooksScreen() {
  const { books, loaded, shelves, moveToShelf, addShelf, renameShelf, removeShelf } = useBooks();

  const items = useMemo(
    () =>
      books.map((b) => ({
        id: b.id,
        title: b.title,
        byline: b.author,
        coverUrl: b.coverUrl,
        status: b.status,
        genre: b.genre,
        shelf: shelfOf(b),
        sorting: b.genre === undefined && !b.shelf,
        addedAt: b.addedAt,
        href: { pathname: '/book/edit', params: { id: b.id } } as const,
      })),
    [books],
  );

  return (
    <>
      <Tabs.Screen
        options={{
          headerRight: () => (
            <HeaderButtons
              scanHref={{ pathname: '/book/new', params: { scan: '1' } }}
              addHref="/book/new"
              scanLabel="ISBN-Barcode scannen"
              addLabel="Buch hinzufügen"
            />
          ),
        }}
      />
      <CollectionShelf
        items={items}
        loaded={loaded}
        statusOrder={STATUS_ORDER}
        statusLabels={STATUS_LABELS}
        statusColors={colors.status}
        shelves={shelves}
        onMove={moveToShelf}
        onAddShelf={addShelf}
        onRenameShelf={renameShelf}
        onRemoveShelf={removeShelf}
        viewKey="books"
        searchPlaceholder="Titel oder Autor:in suchen"
        emptyIcon="📚"
        emptyFiltered="Keine Bücher in dieser Liste"
        emptyTitle="Dein Regal ist noch leer"
        emptyText="Tippe oben rechts auf ＋. Cover und Genre werden automatisch gesucht."
      />
    </>
  );
}
