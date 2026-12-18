import { FilmForm } from '@/components/FilmForm';
import { useFilms } from '@/lib/films-store';
import { goBack } from '@/lib/navigation';

export default function NewFilmScreen() {
  const { addFilm } = useFilms();

  return (
    <FilmForm
      submitLabel="Hinzufügen"
      onSubmit={(input) => {
        addFilm(input);
        goBack('/filme');
      }}
    />
  );
}
