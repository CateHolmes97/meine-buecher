import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';

import { ChipPicker } from '@/components/ChipPicker';
import { CoverPhotoIdentify } from '@/components/CoverPhotoIdentify';
import { CoverPicker } from '@/components/CoverPicker';
import { Field, formStyles, Hint, ScanButton, SubmitButton, TextField } from '@/components/form';
import { GenreShelfFields, genreForSave } from '@/components/GenreShelfFields';
import { StarRating } from '@/components/StarRating';
import { SuggestionBanner } from '@/components/SuggestionBanner';
import { searchFilm } from '@/lib/movies';
import { colors } from '@/lib/theme';
import {
  FILM_FORMAT_LABELS,
  FILM_FORMAT_ORDER,
  FILM_STATUS_LABELS,
  FILM_STATUS_ORDER,
  type FilmInput,
} from '@/lib/types';
import { useCoverSearch } from '@/lib/use-cover-search';

const STATUS_OPTIONS = FILM_STATUS_ORDER.map((s) => ({
  value: s,
  label: FILM_STATUS_LABELS[s],
  color: colors.filmStatus[s],
}));
const FORMAT_OPTIONS = FILM_FORMAT_ORDER.map((f) => ({ value: f, label: FILM_FORMAT_LABELS[f] }));

interface Props {
  initial?: Partial<FilmInput>;
  editing?: boolean;
  submitLabel: string;
  onSubmit: (input: FilmInput) => void;
  footer?: React.ReactNode;
  /** Wenn gesetzt, erscheint oben ein Knopf zum Barcode-Scan */
  onScan?: () => void;
  /** Vorhandene Regale (Auswahl „Regal“) */
  shelves?: string[];
}

export function FilmForm({ initial, editing = false, submitLabel, onSubmit, footer, onScan, shelves = [] }: Props) {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [director, setDirector] = useState(initial?.director ?? '');
  const [year, setYear] = useState(initial?.year ?? '');
  const [format, setFormat] = useState(initial?.format ?? 'dvd');
  const [status, setStatus] = useState(initial?.status ?? 'toWatch');
  const [rating, setRating] = useState(initial?.rating ?? 0);
  const [notes, setNotes] = useState(initial?.notes ?? '');
  // Genre: undefined = automatisch (aus der Suche), sonst eigene Eingabe
  const [genreInput, setGenreInput] = useState<string | undefined>(initial?.genre ?? undefined);
  const [shelf, setShelf] = useState(initial?.shelf ?? '');

  const cover = useCoverSearch({
    title,
    subtitle: director,
    initialCover: initial?.coverUrl,
    editing,
    search: searchFilm,
  });

  const canSubmit = title.trim().length > 0;

  const submit = () => {
    if (!canSubmit) return;
    onSubmit({
      title: title.trim(),
      director: director.trim(),
      year: year.trim(),
      format,
      status,
      rating,
      notes: notes.trim(),
      coverUrl: cover.coverForSave(),
      ean: initial?.ean,
      genre: genreForSave(genreInput, cover.genre, initial?.genre),
      shelf: shelf || undefined,
    });
  };

  const s = cover.suggestion;
  const byline = s ? [s.director, s.year && `(${s.year})`].filter(Boolean).join(' ') : '';

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={formStyles.container} keyboardShouldPersistTaps="handled">
        {onScan && (
          <ScanButton
            title="DVD-/Blu-ray-Barcode scannen"
            text="Strichcode auf der Rückseite der Hülle"
            onPress={onScan}
          />
        )}

        {!editing && (
          <CoverPhotoIdentify
            onPick={(film) => {
              setTitle(film.title);
              setDirector(film.director);
              setYear(film.year);
              if (film.genre) setGenreInput(film.genre);
              if (film.poster) cover.pickCover(film.poster);
            }}
            onUseText={setTitle}
          />
        )}

        {initial?.ean ? <Hint>EAN {initial.ean}</Hint> : null}
        {initial?.ean && !initial.title ? (
          <Hint>Barcode gespeichert – bitte Titel eintippen oder das Cover fotografieren.</Hint>
        ) : null}

        <CoverPicker
          title={title}
          author={director}
          coverUrl={cover.coverUrl}
          candidates={cover.candidates}
          searching={cover.searching}
          onPick={cover.pickCover}
        />

        {s && (
          <SuggestionBanner
            title={s.title}
            byline={byline}
            onDismiss={cover.dismissSuggestion}
            onAccept={() => {
              setTitle(s.title);
              if (s.director) setDirector(s.director);
              if (s.year) setYear(s.year);
              cover.clearSuggestion();
            }}
          />
        )}

        <Field label="Titel *">
          <TextField value={title} onChangeText={setTitle} placeholder="z. B. Der Herr der Ringe" returnKeyType="next" />
        </Field>

        <View style={formStyles.row}>
          <View style={{ flex: 3 }}>
            <Field label="Regie">
              <TextField value={director} onChangeText={setDirector} placeholder="z. B. Peter Jackson" />
            </Field>
          </View>
          <View style={{ flex: 1.3 }}>
            <Field label="Jahr">
              <TextField
                value={year}
                onChangeText={(t) => setYear(t.replace(/\D/g, '').slice(0, 4))}
                placeholder="2001"
                keyboardType="number-pad"
                maxLength={4}
              />
            </Field>
          </View>
        </View>

        <Field label="Format">
          <ChipPicker options={FORMAT_OPTIONS} value={format} onChange={setFormat} />
        </Field>

        <Field label="Status">
          <ChipPicker options={STATUS_OPTIONS} value={status} onChange={setStatus} />
        </Field>

        <GenreShelfFields
          genreInput={genreInput}
          autoGenre={cover.genre}
          searching={cover.searching}
          onGenreChange={setGenreInput}
          shelves={shelves}
          shelf={shelf}
          onShelfChange={setShelf}
        />

        <Field label="Bewertung">
          <StarRating value={rating} onChange={setRating} />
        </Field>

        <Field label="Notizen">
          <TextField value={notes} onChangeText={setNotes} placeholder="Lieblingsszenen, verliehen an …" multiline />
        </Field>

        <SubmitButton label={submitLabel} disabled={!canSubmit} onPress={submit} />

        {footer}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
