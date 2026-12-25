import { Tabs } from 'expo-router';
import { useMemo } from 'react';

import { CollectionShelf, HeaderButtons } from '@/components/CollectionShelf';
import { useFilms } from '@/lib/films-store';
import { shelfOf } from '@/lib/genres';
import { colors } from '@/lib/theme';
import { FILM_STATUS_LABELS, FILM_STATUS_ORDER } from '@/lib/types';

export default function FilmsScreen() {
  const { films, loaded, shelves, moveToShelf, addShelf, renameShelf, removeShelf } = useFilms();

  const items = useMemo(
    () =>
      films.map((f) => ({
        id: f.id,
        title: f.title,
        byline: [f.director, f.year].filter(Boolean).join(' · '),
        coverUrl: f.coverUrl,
        status: f.status,
        genre: f.genre,
        shelf: shelfOf(f),
        sorting: f.genre === undefined && !f.shelf,
        addedAt: f.addedAt,
        href: { pathname: '/film/edit', params: { id: f.id } } as const,
      })),
    [films],
  );

  return (
    <>
      <Tabs.Screen
        options={{
          headerRight: () => (
            <HeaderButtons
              scanHref={{ pathname: '/film/new', params: { scan: '1' } }}
              addHref="/film/new"
              scanLabel="DVD-Barcode scannen"
              addLabel="Film hinzufügen"
            />
          ),
        }}
      />
      <CollectionShelf
        items={items}
        loaded={loaded}
        statusOrder={FILM_STATUS_ORDER}
        statusLabels={FILM_STATUS_LABELS}
        statusColors={colors.filmStatus}
        shelves={shelves}
        onMove={moveToShelf}
        onAddShelf={addShelf}
        onRenameShelf={renameShelf}
        onRemoveShelf={removeShelf}
        viewKey="films"
        searchPlaceholder="Titel oder Regie suchen"
        emptyIcon="🎬"
        emptyFiltered="Keine Filme in dieser Liste"
        emptyTitle="Noch keine Filme im Regal"
        emptyText="Tippe oben rechts auf ＋, scanne den Barcode oder fotografiere das Cover. Regie, Jahr, Genre und Plakat werden automatisch gesucht."
      />
    </>
  );
}
