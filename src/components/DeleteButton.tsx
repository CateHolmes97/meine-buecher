import { Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { colors } from '@/lib/theme';

/** „Buch löschen“ / „Film löschen“ mit Sicherheitsabfrage. */
export function DeleteButton({ noun, title, onConfirm }: { noun: string; title: string; onConfirm: () => void }) {
  const ask = () => {
    const message = `„${title}“ wirklich löschen?`;
    if (Platform.OS === 'web') {
      if (window.confirm(message)) onConfirm();
      return;
    }
    Alert.alert(`${noun} löschen`, message, [
      { text: 'Abbrechen', style: 'cancel' },
      { text: 'Löschen', style: 'destructive', onPress: onConfirm },
    ]);
  };

  return (
    <Pressable onPress={ask} style={styles.delete} accessibilityRole="button">
      <Text style={styles.deleteText}>{noun} löschen</Text>
    </Pressable>
  );
}

export function MissingItem({ text }: { text: string }) {
  return (
    <View style={styles.missing}>
      <Text style={styles.missingText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  delete: { alignItems: 'center', paddingVertical: 14 },
  deleteText: { color: colors.danger, fontSize: 16, fontWeight: '500' },
  missing: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  missingText: { fontSize: 16, color: colors.muted },
});
