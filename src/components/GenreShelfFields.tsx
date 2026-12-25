// Formularfelder „Genre“ und „Regal“ für Bücher und Filme.
import { ChipPicker } from '@/components/ChipPicker';
import { Field, TextField } from '@/components/form';
import { NO_GENRE } from '@/lib/genres';

/** Wert für „Regal automatisch nach Genre wählen“ */
const AUTO = '__auto__';

interface Props {
  /** Selbst eingegebenes Genre; undefined = automatisch */
  genreInput: string | undefined;
  /** Automatisch erkanntes Genre (Suche); undefined = noch unbekannt */
  autoGenre: string | null | undefined;
  searching: boolean;
  onGenreChange: (genre: string) => void;
  shelves: string[];
  /** Fest gewähltes Regal; '' = automatisch */
  shelf: string;
  onShelfChange: (shelf: string) => void;
}

export function GenreShelfFields({ genreInput, autoGenre, searching, onGenreChange, shelves, shelf, onShelfChange }: Props) {
  const shownGenre = genreInput ?? autoGenre ?? '';
  const genreShelf = shownGenre.trim() || NO_GENRE;
  const options = [
    { value: AUTO, label: `Automatisch (${genreShelf})` },
    ...shelves.filter((s) => s !== genreShelf).map((s) => ({ value: s, label: s })),
  ];

  return (
    <>
      <Field label="Genre">
        <TextField
          value={shownGenre}
          onChangeText={onGenreChange}
          placeholder={searching && genreInput === undefined ? 'wird gesucht …' : 'z. B. Fantasy'}
        />
      </Field>
      <Field label="Regal">
        <ChipPicker
          options={options}
          value={shelf && shelf !== genreShelf ? shelf : AUTO}
          onChange={(v) => onShelfChange(v === AUTO ? '' : v)}
        />
      </Field>
    </>
  );
}

/** Genre zum Speichern: eigene Eingabe, sonst Suchergebnis, sonst bisheriger Wert (undefined = später suchen). */
export function genreForSave(genreInput: string | undefined, autoGenre: string | null | undefined, previous?: string | null) {
  if (genreInput !== undefined) return genreInput.trim() || null;
  if (autoGenre !== undefined) return autoGenre;
  return previous;
}
