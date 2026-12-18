// „Cover fotografieren“: Foto → Texterkennung → passende Filme zur Auswahl.
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { ScanButton } from '@/components/form';
import { identifyFilm, type IdentifiedFilm } from '@/lib/movies';
import { OCR_AVAILABLE, OCR_ROTATIONS, recognizeTitleCandidates } from '@/lib/ocr';
import { colors } from '@/lib/theme';

type State =
  | { kind: 'idle' }
  | { kind: 'reading'; progress: number; attempt: number }
  | { kind: 'searching' }
  | { kind: 'results'; films: IdentifiedFilm[] }
  /** text: bester Titel-Kandidat (kann leer sein), raw: alles Gelesene */
  | { kind: 'none'; text: string; raw: string }
  | { kind: 'error'; message: string };

interface Props {
  /** Erkannter Film gewählt */
  onPick: (film: IdentifiedFilm) => void;
  /** Kein Film gefunden, erkannten Text als Titel übernehmen */
  onUseText: (text: string) => void;
}

export function CoverPhotoIdentify({ onPick, onUseText }: Props) {
  const [state, setState] = useState<State>({ kind: 'idle' });
  const controller = useRef<AbortController | null>(null);

  if (!OCR_AVAILABLE) return null;

  const run = async (fromLibrary: boolean) => {
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.9 };
    const picked = fromLibrary
      ? await ImagePicker.launchImageLibraryAsync(options)
      : await ImagePicker.launchCameraAsync(options);
    if (picked.canceled || !picked.assets?.[0]) return;

    controller.current?.abort();
    const ctrl = new AbortController();
    controller.current = ctrl;
    try {
      const uri = picked.assets[0].uri;
      let firstCandidate = '';
      let firstRaw = '';
      // Erst normal lesen; findet das nichts, gedreht (Hüllenrücken steht hochkant)
      for (const [i, rotation] of OCR_ROTATIONS.entries()) {
        setState({ kind: 'reading', progress: 0, attempt: i + 1 });
        const { candidates, rawText } = await recognizeTitleCandidates(
          uri,
          (p) => setState({ kind: 'reading', progress: p, attempt: i + 1 }),
          rotation,
        );
        if (ctrl.signal.aborted) return;
        firstCandidate ||= candidates[0] ?? '';
        firstRaw ||= rawText;
        if (!candidates.length) continue;
        setState({ kind: 'searching' });
        const films = await identifyFilm(candidates, ctrl.signal);
        if (ctrl.signal.aborted) return;
        if (films.length) {
          setState({ kind: 'results', films });
          return;
        }
      }
      setState({ kind: 'none', text: firstCandidate, raw: firstRaw });
    } catch (e) {
      if (!ctrl.signal.aborted) {
        setState({ kind: 'error', message: `Das hat nicht geklappt (${(e as Error).message}). Prüfe die Internetverbindung.` });
      }
    }
  };

  const reset = () => {
    controller.current?.abort();
    setState({ kind: 'idle' });
  };

  return (
    <View style={styles.box}>
      {state.kind === 'idle' && (
        <>
          <ScanButton
            icon="📷"
            title="Cover fotografieren"
            text="Titel wird erkannt, Regie, Jahr und Plakat ergänzt"
            onPress={() => run(false)}
          />
          <Pressable onPress={() => run(true)} accessibilityRole="button" hitSlop={8}>
            <Text style={styles.link}>oder Foto aus der Mediathek wählen</Text>
          </Pressable>
        </>
      )}

      {(state.kind === 'reading' || state.kind === 'searching') && (
        <View style={styles.status}>
          <ActivityIndicator color={colors.accent} />
          <Text style={styles.statusText}>
            {state.kind === 'reading'
              ? `Lese Text auf dem Foto … ${Math.round(state.progress * 100)} %` +
                (state.attempt > 1 ? ` (gedreht, Versuch ${state.attempt} von ${OCR_ROTATIONS.length})` : '')
              : 'Suche passenden Film …'}
          </Text>
          <Pressable onPress={reset} hitSlop={8}>
            <Text style={styles.link}>Abbrechen</Text>
          </Pressable>
        </View>
      )}

      {state.kind === 'results' && (
        <View style={styles.results}>
          <Text style={styles.heading}>Welcher Film ist es?</Text>
          {state.films.map((f) => (
            <Pressable
              key={`${f.title}|${f.year}`}
              onPress={() => {
                onPick(f);
                setState({ kind: 'idle' });
              }}
              style={({ pressed }) => [styles.result, pressed && { opacity: 0.7 }]}
              accessibilityRole="button"
            >
              {f.poster ? (
                <Image source={{ uri: f.poster }} style={styles.poster} contentFit="cover" />
              ) : (
                <View style={[styles.poster, styles.noPoster]}>
                  <Text style={styles.noPosterText}>🎬</Text>
                </View>
              )}
              <View style={{ flex: 1 }}>
                <Text style={styles.resultTitle}>{f.title}</Text>
                <Text style={styles.resultMeta}>{[f.director, f.year].filter(Boolean).join(' · ')}</Text>
              </View>
            </Pressable>
          ))}
          <Pressable onPress={reset} hitSlop={8}>
            <Text style={styles.link}>Keiner davon</Text>
          </Pressable>
        </View>
      )}

      {state.kind === 'none' && (
        <View style={styles.status}>
          <Text style={styles.statusText}>Kein passender Film gefunden.</Text>
          {state.text ? (
            <Text style={styles.recognized}>Erkannt: „{state.text}“</Text>
          ) : (
            <Text style={styles.small}>
              Der Schriftzug ließ sich nicht lesen{state.raw ? ` (gelesen: ${state.raw.slice(0, 60)})` : ''}.
            </Text>
          )}
          <Text style={styles.tip}>
            Tipp: Verzierte Titel-Schriften sind schwer zu lesen. Fotografiere den Hüllenrücken oder die
            Rückseite – dort steht der Titel meist in normaler Schrift. Möglichst gerade, nah und ohne Spiegelung.
          </Text>
          <View style={styles.row}>
            <Pressable onPress={reset} style={styles.secondary} accessibilityRole="button">
              <Text style={styles.secondaryText}>Neues Foto</Text>
            </Pressable>
            {state.text ? (
              <Pressable
                onPress={() => {
                  onUseText(state.text);
                  setState({ kind: 'idle' });
                }}
                style={styles.primary}
                accessibilityRole="button"
              >
                <Text style={styles.primaryText}>Als Titel übernehmen</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      )}

      {state.kind === 'error' && (
        <View style={styles.status}>
          <Text style={styles.statusText}>{state.message}</Text>
          <Pressable onPress={reset} style={styles.secondary} accessibilityRole="button">
            <Text style={styles.secondaryText}>Nochmal versuchen</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 10 },
  link: { color: colors.accent, fontSize: 14, textAlign: 'center' },
  status: {
    alignItems: 'center',
    gap: 10,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  statusText: { color: colors.text, fontSize: 15, textAlign: 'center' },
  recognized: { color: colors.text, fontSize: 17, fontWeight: '600', textAlign: 'center' },
  small: { color: colors.muted, fontSize: 13, textAlign: 'center' },
  tip: { color: colors.muted, fontSize: 14, textAlign: 'center', lineHeight: 20 },
  results: { gap: 8 },
  heading: { fontSize: 13, fontWeight: '600', color: colors.muted, textTransform: 'uppercase', letterSpacing: 0.5 },
  result: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  poster: { width: 44, height: 66, borderRadius: 4, backgroundColor: colors.border },
  noPoster: { alignItems: 'center', justifyContent: 'center' },
  noPosterText: { fontSize: 20 },
  resultTitle: { fontSize: 16, fontWeight: '600', color: colors.text },
  resultMeta: { fontSize: 14, color: colors.muted, marginTop: 2 },
  row: { flexDirection: 'row', gap: 10 },
  primary: { backgroundColor: colors.accent, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10 },
  primaryText: { color: colors.accentText, fontSize: 15, fontWeight: '600' },
  secondary: {
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  secondaryText: { color: colors.text, fontSize: 15 },
});
