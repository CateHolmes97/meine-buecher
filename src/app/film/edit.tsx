import { Stack, useLocalSearchParams } from 'expo-router';

import { DeleteButton, MissingItem } from '@/components/DeleteButton';
import { FilmForm } from '@/components/FilmForm';
import { useFilms } from '@/lib/films-store';
import { goBack } from '@/lib/navigation';

export default function FilmDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { films, loaded, updateFilm, deleteFilm, shelves } = useFilms();
  const film = films.find((f) => f.id === id);

  if (!loaded) return null;
  if (!film) return <MissingItem text="Diesen Film gibt es nicht mehr." />;

  return (
    <>
      <Stack.Screen options={{ title: film.title }} />
      <FilmForm
        shelves={shelves}
        key={film.id}
        initial={film}
        editing
        submitLabel="Speichern"
        onSubmit={(input) => {
          updateFilm(film.id, input);
          goBack('/filme');
        }}
        footer={
          <DeleteButton
            noun="Film"
            title={film.title}
            onConfirm={() => {
              deleteFilm(film.id);
              goBack('/filme');
            }}
          />
        }
      />
    </>
  );
}
