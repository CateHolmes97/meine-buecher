import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors } from '@/lib/theme';

export interface ChipOption<T extends string> {
  value: T;
  label: string;
  /** Farbe, wenn ausgewählt (Standard: Akzentfarbe) */
  color?: string;
}

interface Props<T extends string> {
  options: ChipOption<T>[];
  value: T;
  onChange: (value: T) => void;
}

/** Auswahl einer Option als Reihe von „Chips“ (z. B. Status, Format). */
export function ChipPicker<T extends string>({ options, value, onChange }: Props<T>) {
  return (
    <View style={styles.row}>
      {options.map((o) => {
        const active = o.value === value;
        const color = o.color ?? colors.accent;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            style={[styles.chip, active && { backgroundColor: color, borderColor: color }]}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
          >
            <Text style={[styles.label, active && styles.labelActive]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  label: { color: colors.text, fontSize: 15 },
  labelActive: { color: '#FFFFFF', fontWeight: '600' },
});
