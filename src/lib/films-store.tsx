import { createCollection } from './collection-store';
import { findPosters } from './movies';
import type { Film } from './types';

const films = createCollection<Film>({
  storageKey: 'films.v1',
  label: 'Filme',
  findCovers: (film) => findPosters(film.title, film.director),
});

export const FilmsProvider = films.Provider;

export function useFilms() {
  const { items, loaded, add, update, remove } = films.useCollection();
  return { films: items, loaded, addFilm: add, updateFilm: update, deleteFilm: remove };
}
