import { createCollection } from './collection-store';
import { lookupFilmExtras } from './movies';
import type { Film } from './types';

const films = createCollection<Film>({
  storageKey: 'films.v1',
  label: 'Filme',
  lookup: (film) => lookupFilmExtras(film.title, film.director),
});

export const FilmsProvider = films.Provider;

export function useFilms() {
  const { items, add, update, remove, ...rest } = films.useCollection();
  return { ...rest, films: items, addFilm: add, updateFilm: update, deleteFilm: remove };
}
