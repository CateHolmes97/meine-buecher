import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors } from '@/lib/theme';
import { STATUS_LABELS, STATUS_ORDER, type BookStatus } from '@/lib/types';

interface Props {
  value: BookStatus;
  onChange: (value: BookStatus) => void;
}

export function StatusPicker({ value, onChange }: Props) {
  return (
    <View style={styles.row}>
      {STATUS_ORDER.map((s) => {
        const active = s === value;
        return (
          <Pressable
            key={s}
            onPress={() => onChange(s)}
            style={[styles.chip, active && { backgroundColor: colors.status[s], borderColor: colors.status[s] }]}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
          >
            <Text style={[styles.label, active && styles.labelActive]}>{STATUS_LABELS[s]}</Text>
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
