// Gemeinsame Formular-Bausteine für Bücher und Filme.
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

import { colors } from '@/lib/theme';

export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      {children}
    </View>
  );
}

export function TextField({ multiline, style, ...props }: TextInputProps) {
  return (
    <TextInput
      style={[styles.input, multiline && styles.multiline, style]}
      placeholderTextColor={colors.muted}
      multiline={multiline}
      textAlignVertical={multiline ? 'top' : undefined}
      {...props}
    />
  );
}

export function SubmitButton({ label, disabled, onPress }: { label: string; disabled?: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [styles.button, disabled && styles.buttonDisabled, pressed && { opacity: 0.8 }]}
      accessibilityRole="button"
    >
      <Text style={styles.buttonText}>{label}</Text>
    </Pressable>
  );
}

export function ScanButton({
  title,
  text,
  onPress,
  icon = '▥',
}: {
  title: string;
  text: string;
  onPress: () => void;
  icon?: string;
}) {
  return (
    <Pressable onPress={onPress} style={styles.scanButton} accessibilityRole="button">
      <Text style={styles.scanIcon}>{icon}</Text>
      <View style={{ flex: 1 }}>
        <Text style={styles.scanTitle}>{title}</Text>
        <Text style={styles.scanText}>{text}</Text>
      </View>
    </Pressable>
  );
}

export function Hint({ children }: { children: React.ReactNode }) {
  return <Text style={styles.hint}>{children}</Text>;
}

export const formStyles = StyleSheet.create({
  container: { padding: 20, gap: 20, backgroundColor: colors.background, flexGrow: 1 },
  row: { flexDirection: 'row', gap: 12 },
});

const styles = StyleSheet.create({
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
  multiline: { minHeight: 120 },
  button: {
    backgroundColor: colors.accent,
    borderRadius: 12,
    paddingVertical: 15,
    alignItems: 'center',
    marginTop: 4,
  },
  buttonDisabled: { opacity: 0.4 },
  buttonText: { color: colors.accentText, fontSize: 17, fontWeight: '600' },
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
  hint: { textAlign: 'center', color: colors.muted, fontSize: 13, letterSpacing: 0.5 },
});
