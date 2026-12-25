import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView } from 'react-native';

import { ChipPicker } from '@/components/ChipPicker';
import { CoverPicker } from '@/components/CoverPicker';
import { Field, formStyles, Hint, ScanButton, SubmitButton, TextField } from '@/components/form';
import { GenreShelfFields, genreForSave } from '@/components/GenreShelfFields';
import { StarRating } from '@/components/StarRating';
import { SuggestionBanner } from '@/components/SuggestionBanner';
import { searchBook } from '@/lib/covers';
import { colors } from '@/lib/theme';
import { STATUS_LABELS, STATUS_ORDER, type BookInput } from '@/lib/types';
import { useCoverSearch } from '@/lib/use-cover-search';

const STATUS_OPTIONS = STATUS_ORDER.map((s) => ({ value: s, label: STATUS_LABELS[s], color: colors.status[s] }));

interface Props {
  initial?: Partial<BookInput>;
  /** true, wenn ein bestehendes Buch bearbeitet wird */
  editing?: boolean;
  submitLabel: string;
  onSubmit: (input: BookInput) => void;
  footer?: React.ReactNode;
  /** Wenn gesetzt, erscheint oben ein Knopf zum Barcode-Scan */
  onScan?: () => void;
  /** Vorhandene Regale (Auswahl „Regal“) */
  shelves?: string[];
}

export function BookForm({ initial, editing = false, submitLabel, onSubmit, footer, onScan, shelves = [] }: Props) {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [author, setAuthor] = useState(initial?.author ?? '');
  const [status, setStatus] = useState(initial?.status ?? 'wishlist');
  const [rating, setRating] = useState(initial?.rating ?? 0);
  const [notes, setNotes] = useState(initial?.notes ?? '');
  // Genre: undefined = automatisch (aus der Suche), sonst eigene Eingabe
  const [genreInput, setGenreInput] = useState<string | undefined>(initial?.genre ?? undefined);
  const [shelf, setShelf] = useState(initial?.shelf ?? '');

  const cover = useCoverSearch({
    title,
    subtitle: author,
    initialCover: initial?.coverUrl,
    editing,
    search: searchBook,
  });

  const canSubmit = title.trim().length > 0;

  const submit = () => {
    if (!canSubmit) return;
    onSubmit({
      title: title.trim(),
      author: author.trim(),
      status,
      rating,
      notes: notes.trim(),
      coverUrl: cover.coverForSave(),
      isbn: initial?.isbn,
      genre: genreForSave(genreInput, cover.genre, initial?.genre),
      shelf: shelf || undefined,
    });
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={formStyles.container} keyboardShouldPersistTaps="handled">
        {onScan && (
          <ScanButton
            title="ISBN-Barcode scannen"
            text="Titel, Autor und Cover werden automatisch ausgefüllt"
            onPress={onScan}
          />
        )}

        {initial?.isbn ? <Hint>ISBN {initial.isbn}</Hint> : null}

        <CoverPicker
          title={title}
          author={author}
          coverUrl={cover.coverUrl}
          candidates={cover.candidates}
          searching={cover.searching}
          onPick={cover.pickCover}
        />

        {cover.suggestion && (
          <SuggestionBanner
            title={cover.suggestion.title}
            byline={cover.suggestion.author}
            onDismiss={cover.dismissSuggestion}
            onAccept={() => {
              setTitle(cover.suggestion!.title);
              setAuthor(cover.suggestion!.author);
              cover.clearSuggestion();
            }}
          />
        )}

        <Field label="Titel *">
          <TextField value={title} onChangeText={setTitle} placeholder="z. B. Der Steppenwolf" returnKeyType="next" />
        </Field>

        <Field label="Autor:in">
          <TextField value={author} onChangeText={setAuthor} placeholder="z. B. Hermann Hesse" />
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
          <TextField value={notes} onChangeText={setNotes} placeholder="Gedanken, Zitate, Empfehlungen …" multiline />
        </Field>

        <SubmitButton label={submitLabel} disabled={!canSubmit} onPress={submit} />

        {footer}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
