import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { CoverPicker } from '@/components/CoverPicker';
import { searchBook, type BookSuggestion } from '@/lib/covers';
import { StarRating } from '@/components/StarRating';
import { StatusPicker } from '@/components/StatusPicker';
import { colors } from '@/lib/theme';
import type { BookInput } from '@/lib/types';

interface Props {
  initial?: Partial<BookInput>;
  submitLabel: string;
  onSubmit: (input: BookInput) => void;
  footer?: React.ReactNode;
  /** Wenn gesetzt, erscheint oben ein Knopf zum Barcode-Scan */
  onScan?: () => void;
}

export function BookForm({ initial, submitLabel, onSubmit, footer, onScan }: Props) {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [author, setAuthor] = useState(initial?.author ?? '');
  const [status, setStatus] = useState(initial?.status ?? 'wishlist');
  const [rating, setRating] = useState(initial?.rating ?? 0);
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [coverUrl, setCoverUrl] = useState<string | null | undefined>(initial?.coverUrl);
  const [candidates, setCandidates] = useState<string[]>([]);
  const [searching, setSearching] = useState(false);
  const [suggestion, setSuggestion] = useState<BookSuggestion | null>(null);
  const [dismissed, setDismissed] = useState<string[]>([]);
  const suggestionKey = suggestion ? `${suggestion.title}|${suggestion.author}` : '';
  const showSuggestion = !!suggestion && !dismissed.includes(suggestionKey);

  const acceptSuggestion = () => {
    if (!suggestion) return;
    setTitle(suggestion.title);
    setAuthor(suggestion.author);
    setSuggestion(null);
  };

  // Neues Buch: gefundenes Cover automatisch übernehmen, bis selbst eins gewählt wurde.
  // Bestehendes Buch: erst automatisch wechseln, wenn Titel/Autor geändert werden.
  const autoPick = useRef(initial?.coverUrl === undefined);
  const firstSearch = useRef(true);

  useEffect(() => {
    if (firstSearch.current) {
      firstSearch.current = false;
    } else if (initial) {
      autoPick.current = true;
    }

    if (title.trim().length < 2) {
      setCandidates([]);
      setSearching(false);
      return;
    }

    const controller = new AbortController();
    setSearching(true);
    const timer = setTimeout(() => {
      searchBook(title, author, controller.signal)
        .then(({ covers, suggestion }) => {
          // Das ursprüngliche Cover (z. B. aus dem Barcode-Scan) bleibt immer wählbar
          const own = initial?.coverUrl;
          setCandidates(own ? [own, ...covers.filter((c) => c !== own)] : covers);
          setSuggestion(suggestion);
          if (autoPick.current) setCoverUrl(covers[0] ?? null);
        })
        .catch(() => {
          if (controller.signal.aborted) return;
          setCandidates([]);
          setSuggestion(null);
        })
        .finally(() => {
          if (!controller.signal.aborted) setSearching(false);
        });
    }, 600);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [title, author]);

  const pickCover = (url: string | null) => {
    autoPick.current = false;
    setCoverUrl(url);
  };

  const canSubmit = title.trim().length > 0;

  const submit = () => {
    if (!canSubmit) return;
    onSubmit({
      title: title.trim(),
      author: author.trim(),
      status,
      rating,
      notes: notes.trim(),
      // Noch während der Suche gespeichert? Dann sucht der Speicher im Hintergrund weiter.
      coverUrl: searching && autoPick.current ? undefined : coverUrl,
      isbn: initial?.isbn,
    });
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        {onScan && (
          <Pressable onPress={onScan} style={styles.scanButton} accessibilityRole="button">
            <Text style={styles.scanIcon}>▥</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.scanTitle}>ISBN-Barcode scannen</Text>
              <Text style={styles.scanText}>Titel, Autor und Cover werden automatisch ausgefüllt</Text>
            </View>
          </Pressable>
        )}

        {initial?.isbn ? <Text style={styles.isbn}>ISBN {initial.isbn}</Text> : null}

        <CoverPicker
          title={title}
          author={author}
          coverUrl={coverUrl}
          candidates={candidates}
          searching={searching}
          onPick={pickCover}
        />

        {showSuggestion && suggestion && (
          <View style={styles.suggestion} accessibilityRole="alert">
            <Text style={styles.suggestionText}>
              Meinten Sie vielleicht <Text style={styles.suggestionStrong}>„{suggestion.title}“</Text>
              {suggestion.author ? (
                <>
                  {' '}von <Text style={styles.suggestionStrong}>{suggestion.author}</Text>
                </>
              ) : null}
              ?
            </Text>
            <View style={styles.suggestionButtons}>
              <Pressable
                onPress={() => setDismissed((d) => [...d, suggestionKey])}
                style={styles.suggestionNo}
                accessibilityRole="button"
              >
                <Text style={styles.suggestionNoText}>Nein</Text>
              </Pressable>
              <Pressable onPress={acceptSuggestion} style={styles.suggestionYes} accessibilityRole="button">
                <Text style={styles.suggestionYesText}>Ja, übernehmen</Text>
              </Pressable>
            </View>
          </View>
        )}

        <Field label="Titel *">
          <TextInput
            style={styles.input}
            value={title}
            onChangeText={setTitle}
            placeholder="z. B. Der Steppenwolf"
            placeholderTextColor={colors.muted}
            returnKeyType="next"
          />
        </Field>

        <Field label="Autor:in">
          <TextInput
            style={styles.input}
            value={author}
            onChangeText={setAuthor}
            placeholder="z. B. Hermann Hesse"
            placeholderTextColor={colors.muted}
          />
        </Field>

        <Field label="Status">
          <StatusPicker value={status} onChange={setStatus} />
        </Field>

        <Field label="Bewertung">
          <StarRating value={rating} onChange={setRating} />
        </Field>

        <Field label="Notizen">
          <TextInput
            style={[styles.input, styles.notes]}
            value={notes}
            onChangeText={setNotes}
            placeholder="Gedanken, Zitate, Empfehlungen …"
            placeholderTextColor={colors.muted}
            multiline
            textAlignVertical="top"
          />
        </Field>

        <Pressable
          onPress={submit}
          disabled={!canSubmit}
          style={({ pressed }) => [styles.button, !canSubmit && styles.buttonDisabled, pressed && { opacity: 0.8 }]}
          accessibilityRole="button"
        >
          <Text style={styles.buttonText}>{submitLabel}</Text>
        </Pressable>

        {footer}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, gap: 20, backgroundColor: colors.background, flexGrow: 1 },
  field: { gap: 8 },
  label: { fontSize: 13, fontWeight: '600', color: colors.muted, textTransform: 'uppercase', letterSpacing: 0.5 },
  input: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 17,
    color: colors.text,
  },
  notes: { minHeight: 120 },
  scanButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.accent,
    borderRadius: 12,
    padding: 14,
  },
  scanIcon: { fontSize: 30, color: colors.accent },
  scanTitle: { fontSize: 16, fontWeight: '600', color: colors.accent },
  scanText: { fontSize: 13, color: colors.muted, marginTop: 2 },
  isbn: { textAlign: 'center', color: colors.muted, fontSize: 13, letterSpacing: 0.5 },
  suggestion: {
    backgroundColor: '#FFF6E5',
    borderColor: '#E8C98A',
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    gap: 12,
  },
  suggestionText: { fontSize: 16, color: colors.text, lineHeight: 22 },
  suggestionStrong: { fontWeight: '700' },
  suggestionButtons: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10 },
  suggestionNo: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8 },
  suggestionNoText: { color: colors.muted, fontSize: 15, fontWeight: '500' },
  suggestionYes: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8, backgroundColor: colors.accent },
  suggestionYesText: { color: colors.accentText, fontSize: 15, fontWeight: '600' },
  button: {
    backgroundColor: colors.accent,
    borderRadius: 12,
    paddingVertical: 15,
    alignItems: 'center',
    marginTop: 4,
  },
  buttonDisabled: { opacity: 0.4 },
  buttonText: { color: colors.accentText, fontSize: 17, fontWeight: '600' },
});
