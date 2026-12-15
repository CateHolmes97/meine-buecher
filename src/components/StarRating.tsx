import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors } from '@/lib/theme';

interface Props {
  value: number;
  onChange?: (value: number) => void;
  size?: number;
}

export function StarRating({ value, onChange, size = 28 }: Props) {
  return (
    <View style={styles.row} accessibilityRole="adjustable" accessibilityLabel={`${value} von 5 Sternen`}>
      {[1, 2, 3, 4, 5].map((n) => {
        const star = (
          <Text style={[styles.star, { fontSize: size, color: n <= value ? colors.star : colors.border }]}>★</Text>
        );
        if (!onChange) return <View key={n}>{star}</View>;
        return (
          <Pressable
            key={n}
            hitSlop={6}
            onPress={() => onChange(n === value ? 0 : n)}
            accessibilityLabel={`${n} Sterne`}
          >
            {star}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 4 },
  star: {},
});
