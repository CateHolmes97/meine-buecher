import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors } from '@/lib/theme';

interface Props {
  title: string;
  /** z. B. „Hermann Hesse“ oder „Peter Jackson (2001)“ */
  byline?: string;
  onAccept: () => void;
  onDismiss: () => void;
}

/** „Meinten Sie vielleicht „…“ von …?“ mit Ja/Nein. */
export function SuggestionBanner({ title, byline, onAccept, onDismiss }: Props) {
  return (
    <View style={styles.box} accessibilityRole="alert">
      <Text style={styles.text}>
        Meinten Sie vielleicht <Text style={styles.strong}>„{title}“</Text>
        {byline ? (
          <>
            {' '}von <Text style={styles.strong}>{byline}</Text>
          </>
        ) : null}
        ?
      </Text>
      <View style={styles.buttons}>
        <Pressable onPress={onDismiss} style={styles.no} accessibilityRole="button">
          <Text style={styles.noText}>Nein</Text>
        </Pressable>
        <Pressable onPress={onAccept} style={styles.yes} accessibilityRole="button">
          <Text style={styles.yesText}>Ja, übernehmen</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { backgroundColor: '#FFF6E5', borderColor: '#E8C98A', borderWidth: 1, borderRadius: 12, padding: 14, gap: 12 },
  text: { fontSize: 16, color: colors.text, lineHeight: 22 },
  strong: { fontWeight: '700' },
  buttons: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10 },
  no: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8 },
  noText: { color: colors.muted, fontSize: 15, fontWeight: '500' },
  yes: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8, backgroundColor: colors.accent },
  yesText: { color: colors.accentText, fontSize: 15, fontWeight: '600' },
});
