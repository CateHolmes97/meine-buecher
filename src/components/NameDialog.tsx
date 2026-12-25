// Kleiner Dialog zum Benennen eines Regals (neu anlegen oder umbenennen), optional mit „Löschen“.
import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { colors } from '@/lib/theme';

interface Props {
  title: string;
  initial?: string;
  confirmLabel: string;
  /** Prüft den Namen; Rückgabe = Fehlermeldung oder null */
  validate?: (name: string) => string | null;
  onConfirm: (name: string) => void;
  onCancel: () => void;
  /** Optionaler Löschen-Knopf (z. B. nur für leere Regale) */
  onDelete?: () => void;
  deleteHint?: string;
}

export function NameDialog({ title, initial = '', confirmLabel, validate, onConfirm, onCancel, onDelete, deleteHint }: Props) {
  const [name, setName] = useState(initial);
  const error = name.trim() ? (validate?.(name.trim()) ?? null) : null;
  const canConfirm = !!name.trim() && !error;

  return (
    <Modal transparent animationType="fade" onRequestClose={onCancel}>
      <KeyboardAvoidingView style={styles.backdrop} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onCancel} accessibilityLabel="Schließen" />
        <View style={styles.card}>
          <Text style={styles.title}>{title}</Text>
          <TextInput
            style={styles.input}
            value={name}
            onChangeText={setName}
            placeholder="Name des Regals"
            placeholderTextColor={colors.muted}
            autoFocus
            returnKeyType="done"
            onSubmitEditing={() => canConfirm && onConfirm(name.trim())}
          />
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <View style={styles.row}>
            {onDelete ? (
              <Pressable onPress={onDelete} style={styles.delete} accessibilityRole="button">
                <Text style={styles.deleteText}>Löschen</Text>
              </Pressable>
            ) : (
              <View style={{ flex: 1 }} />
            )}
            <Pressable onPress={onCancel} style={styles.secondary} accessibilityRole="button">
              <Text style={styles.secondaryText}>Abbrechen</Text>
            </Pressable>
            <Pressable
              onPress={() => canConfirm && onConfirm(name.trim())}
              disabled={!canConfirm}
              style={[styles.primary, !canConfirm && { opacity: 0.4 }]}
              accessibilityRole="button"
            >
              <Text style={styles.primaryText}>{confirmLabel}</Text>
            </Pressable>
          </View>
          {deleteHint ? <Text style={styles.hint}>{deleteHint}</Text> : null}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: { width: '100%', maxWidth: 420, backgroundColor: colors.card, borderRadius: 16, padding: 20, gap: 14 },
  title: { fontSize: 18, fontWeight: '700', color: colors.text },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 17,
    color: colors.text,
    backgroundColor: colors.background,
  },
  error: { color: colors.danger, fontSize: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  primary: { backgroundColor: colors.accent, borderRadius: 10, paddingHorizontal: 16, paddingVertical: 10 },
  primaryText: { color: colors.accentText, fontSize: 16, fontWeight: '600' },
  secondary: { borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10 },
  secondaryText: { color: colors.text, fontSize: 16 },
  delete: { flex: 1, paddingVertical: 10 },
  deleteText: { color: colors.danger, fontSize: 16, fontWeight: '500' },
  hint: { color: colors.muted, fontSize: 13 },
});
