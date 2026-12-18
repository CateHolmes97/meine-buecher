import { Tabs } from 'expo-router';
import { useMemo } from 'react';

import { CollectionShelf, HeaderButtons } from '@/components/CollectionShelf';
import { useFilms } from '@/lib/films-store';
import { colors } from '@/lib/theme';
import { FILM_STATUS_LABELS, FILM_STATUS_ORDER } from '@/lib/types';

export default function FilmsScreen() {
  const { films, loaded } = useFilms();

  const items = useMemo(
    () =>
      films.map((f) => ({
        id: f.id,
        title: f.title,
        byline: [f.director, f.year].filter(Boolean).join(' · '),
        coverUrl: f.coverUrl,
        status: f.status,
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
        emptyIcon="🎬"
        emptyFiltered="Keine Filme in dieser Liste"
        emptyTitle="Noch keine Filme im Regal"
        emptyText="Tippe oben rechts auf ＋, scanne den Barcode oder fotografiere das Cover. Regie, Jahr und Filmplakat werden automatisch gesucht."
      />
    </>
  );
}
