// Allgemeiner Barcode-Scanner (Kamera oder Eingabe) für Bücher (ISBN) und Filme (EAN).
import { CameraView, useCameraPermissions, type BarcodeScanningResult, type BarcodeType } from 'expo-camera';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { FriendlyError } from '@/lib/errors';
import { colors } from '@/lib/theme';

export interface BarcodeConfig<T> {
  /** „ISBN“ oder „EAN“ */
  codeName: string;
  /** „Buch“ oder „Film“ */
  itemName: string;
  /** Was man selbst eingeben kann, z. B. „Titel und Autor“ */
  manualFields: string;
  /** Kamerahinweis, z. B. „Halte den Barcode auf der Buchrückseite in den Rahmen“ */
  cameraHint: string;
  placeholder: string;
  barcodeTypes: BarcodeType[];
  clean: (raw: string) => string;
  validate: (raw: string) => boolean;
  lookup: (code: string, signal: AbortSignal) => Promise<T | null>;
}

interface Props<T> {
  config: BarcodeConfig<T>;
  onFound: (item: T) => void;
  /** Nicht gefunden oder ohne Barcode: selbst eingeben (Code wird mitgegeben) */
  onManual: (code?: string) => void;
  onCancel: () => void;
}

type State =
  | { kind: 'scanning' }
  | { kind: 'loading'; code: string }
  | { kind: 'notFound'; code: string }
  | { kind: 'error'; code: string; message?: string };

export function BarcodeScanner<T>({ config, onFound, onManual, onCancel }: Props<T>) {
  const [permission, requestPermission] = useCameraPermissions();
  const [state, setState] = useState<State>({ kind: 'scanning' });
  const [typed, setTyped] = useState('');
  const busy = useRef(false);
  const controller = useRef<AbortController | null>(null);

  useEffect(() => () => controller.current?.abort(), []);

  const search = async (raw: string) => {
    const code = config.clean(raw);
    if (busy.current || !config.validate(code)) return;
    busy.current = true;
    controller.current = new AbortController();
    setState({ kind: 'loading', code });
    try {
      const item = await config.lookup(code, controller.current.signal);
      if (item) onFound(item);
      else setState({ kind: 'notFound', code });
    } catch (e) {
      if (!controller.current.signal.aborted) {
        setState({ kind: 'error', code, message: e instanceof FriendlyError ? e.message : undefined });
      }
    }
  };

  const retry = () => {
    busy.current = false;
    setState({ kind: 'scanning' });
  };

  const onScanned = (result: BarcodeScanningResult) => {
    if (state.kind === 'scanning') search(result.data);
  };

  const typedValid = config.validate(typed);
  const { codeName, itemName } = config;

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.cameraBox}>
        {!permission ? (
          <ActivityIndicator color="#fff" />
        ) : permission.granted ? (
          <>
            <CameraView
              style={StyleSheet.absoluteFill}
              facing="back"
              barcodeScannerSettings={{ barcodeTypes: config.barcodeTypes }}
              onBarcodeScanned={state.kind === 'scanning' ? onScanned : undefined}
            />
            <View style={styles.frame} pointerEvents="none" />
            <Text style={styles.cameraHint}>{config.cameraHint}</Text>
          </>
        ) : (
          <View style={styles.permission}>
            <Text style={styles.permissionText}>Für den Barcode-Scan braucht die App Zugriff auf die Kamera.</Text>
            {permission.canAskAgain ? (
              <Pressable onPress={requestPermission} style={styles.primary} accessibilityRole="button">
                <Text style={styles.primaryText}>Kamera erlauben</Text>
              </Pressable>
            ) : (
              <Text style={styles.permissionText}>
                Bitte erlaube den Kamerazugriff in den iPhone-Einstellungen. Du kannst die {codeName} auch unten
                eintippen.
              </Text>
            )}
          </View>
        )}

        {state.kind !== 'scanning' && (
          <View style={styles.overlay}>
            {state.kind === 'loading' && (
              <>
                <ActivityIndicator color={colors.accent} size="large" />
                <Text style={styles.overlayTitle}>
                  Suche {codeName} {state.code} …
                </Text>
              </>
            )}
            {(state.kind === 'notFound' || state.kind === 'error') && (
              <>
                <Text style={styles.overlayTitle}>
                  {state.kind === 'notFound' ? `${itemName} nicht gefunden` : 'Suche fehlgeschlagen'}
                </Text>
                <Text style={styles.overlayText}>
                  {state.kind === 'notFound'
                    ? `Zur ${codeName} ${state.code} gibt es keinen Eintrag. Du kannst ${config.manualFields} selbst eingeben.`
                    : (state.message ??
                      'Die Daten konnten nicht geladen werden. Prüfe die Internetverbindung oder gib die Daten selbst ein.')}
                </Text>
                <View style={styles.row}>
                  <Pressable onPress={retry} style={styles.secondary} accessibilityRole="button">
                    <Text style={styles.secondaryText}>Erneut scannen</Text>
                  </Pressable>
                  <Pressable onPress={() => onManual(state.code)} style={styles.primary} accessibilityRole="button">
                    <Text style={styles.primaryText}>Selbst eingeben</Text>
                  </Pressable>
                </View>
              </>
            )}
          </View>
        )}
      </View>

      <View style={styles.bottom}>
        <Text style={styles.label}>{codeName} eintippen</Text>
        <View style={styles.row}>
          <TextInput
            style={styles.input}
            value={typed}
            onChangeText={setTyped}
            placeholder={config.placeholder}
            placeholderTextColor={colors.muted}
            keyboardType="number-pad"
            returnKeyType="search"
            onSubmitEditing={() => search(typed)}
            editable={state.kind === 'scanning'}
          />
          <Pressable
            onPress={() => search(typed)}
            disabled={!typedValid || state.kind !== 'scanning'}
            style={[styles.primary, (!typedValid || state.kind !== 'scanning') && { opacity: 0.4 }]}
            accessibilityRole="button"
          >
            <Text style={styles.primaryText}>Suchen</Text>
          </Pressable>
        </View>
        {typed.replace(/\D/g, '').length >= 10 && !typedValid && (
          <Text style={styles.invalid}>Das ist keine gültige {codeName}.</Text>
        )}

        <View style={styles.row}>
          <Pressable onPress={onCancel} style={styles.secondary} accessibilityRole="button">
            <Text style={styles.secondaryText}>Abbrechen</Text>
          </Pressable>
          <Pressable onPress={() => onManual()} style={styles.secondary} accessibilityRole="button">
            <Text style={styles.secondaryText}>Ohne {codeName} eingeben</Text>
          </Pressable>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  cameraBox: { flex: 1, backgroundColor: '#111', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  frame: { width: '75%', aspectRatio: 2.2, borderWidth: 3, borderColor: '#fff', borderRadius: 14, opacity: 0.9 },
  cameraHint: {
    position: 'absolute',
    bottom: 20,
    left: 20,
    right: 20,
    color: '#fff',
    textAlign: 'center',
    fontSize: 15,
    textShadowColor: 'rgba(0,0,0,0.7)',
    textShadowRadius: 4,
  },
  permission: { padding: 24, gap: 16, alignItems: 'center' },
  permissionText: { color: '#fff', fontSize: 16, textAlign: 'center' },
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
    gap: 14,
  },
  overlayTitle: { fontSize: 19, fontWeight: '700', color: colors.text, textAlign: 'center' },
  overlayText: { fontSize: 15, color: colors.muted, textAlign: 'center', lineHeight: 21 },
  bottom: { padding: 20, gap: 12 },
  label: { fontSize: 13, fontWeight: '600', color: colors.muted, textTransform: 'uppercase', letterSpacing: 0.5 },
  row: { flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'center' },
  input: {
    flex: 1,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 17,
    color: colors.text,
  },
  invalid: { color: colors.danger, fontSize: 14 },
  primary: { backgroundColor: colors.accent, borderRadius: 10, paddingHorizontal: 16, paddingVertical: 12 },
  primaryText: { color: colors.accentText, fontSize: 16, fontWeight: '600' },
  secondary: {
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  secondaryText: { color: colors.text, fontSize: 15 },
});
