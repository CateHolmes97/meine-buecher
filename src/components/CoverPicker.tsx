import { Image } from 'expo-image';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { BookCover } from '@/components/BookCover';
import { colors } from '@/lib/theme';

interface Props {
  title: string;
  author: string;
  coverUrl: string | null | undefined;
  candidates: string[];
  searching: boolean;
  onPick: (url: string | null) => void;
}

const THUMB = 54;

export function CoverPicker({ title, author, coverUrl, candidates: all, searching, onPick }: Props) {
  // Bilder, die nicht laden, ausblenden
  const [broken, setBroken] = useState<Set<string>>(() => new Set());
  const candidates = all.filter((u) => !broken.has(u));
  const markBroken = (url: string) => setBroken((prev) => new Set(prev).add(url));

  return (
    <View style={styles.container}>
      <BookCover title={title} author={author} coverUrl={coverUrl} width={150} />

      <View style={styles.statusRow}>
        {searching ? (
          <>
            <ActivityIndicator size="small" color={colors.accent} />
            <Text style={styles.hint}>Suche passende Cover …</Text>
          </>
        ) : candidates.length > 0 ? (
          <Text style={styles.hint}>
            {candidates.length} Cover gefunden – tippe zum Auswählen
          </Text>
        ) : title.trim().length >= 2 ? (
          <Text style={styles.hint}>Kein Cover gefunden – es wird ein eigenes gestaltet</Text>
        ) : (
          <Text style={styles.hint}>Gib einen Titel ein, das Cover wird automatisch gesucht</Text>
        )}
      </View>

      {(candidates.length > 0 || coverUrl) && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.thumbs}>
          {candidates.map((url) => (
            <Pressable
              key={url}
              onPress={() => onPick(url)}
              style={[styles.thumb, url === coverUrl && styles.thumbActive]}
              accessibilityRole="button"
              accessibilityState={{ selected: url === coverUrl }}
              accessibilityLabel="Dieses Cover wählen"
            >
              <Image
                source={{ uri: url }}
                style={styles.thumbImage}
                contentFit="cover"
                onError={() => markBroken(url)}
                onLoad={(e) => {
                  // Google liefert bei fehlendem Cover ein winziges Platzhalterbild
                  if (e.source.width < 20 || e.source.height < 20) markBroken(url);
                }}
              />
            </Pressable>
          ))}
          <Pressable
            onPress={() => onPick(null)}
            style={[styles.thumb, coverUrl === null && styles.thumbActive]}
            accessibilityRole="button"
            accessibilityState={{ selected: coverUrl === null }}
            accessibilityLabel="Gestaltetes Cover wählen"
          >
            <BookCover title={title} author={author} coverUrl={null} width={THUMB - 4} style={styles.designedThumb} />
          </Pressable>
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', gap: 12 },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 20 },
  hint: { color: colors.muted, fontSize: 14, textAlign: 'center' },
  thumbs: { gap: 10, paddingHorizontal: 4, paddingVertical: 4 },
  thumb: {
    width: THUMB,
    height: THUMB * 1.5,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: 'transparent',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbActive: { borderColor: colors.accent },
  thumbImage: { width: '100%', height: '100%' },
  designedThumb: { shadowOpacity: 0 },
});
