import { Link, Stack } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { StarRating } from '@/components/StarRating';
import { useBooks } from '@/lib/books-store';
import { colors } from '@/lib/theme';
import { STATUS_LABELS, STATUS_ORDER, type Book, type BookStatus } from '@/lib/types';

type Filter = 'all' | BookStatus;

export default function LibraryScreen() {
  const { books, loaded } = useBooks();
  const [filter, setFilter] = useState<Filter>('all');

  const visible = useMemo(
    () => (filter === 'all' ? books : books.filter((b) => b.status === filter)),
    [books, filter],
  );

  const counts = useMemo(() => {
    const c: Record<Filter, number> = { all: books.length, reading: 0, read: 0, wishlist: 0 };
    for (const b of books) c[b.status]++;
    return c;
  }, [books]);

  return (
    <View style={styles.screen}>
      <Stack.Screen
        options={{
          headerRight: () => (
            <Link href="/book/new" asChild>
              <Pressable hitSlop={10} accessibilityLabel="Buch hinzufügen">
                <Text style={styles.addButton}>＋</Text>
              </Pressable>
            </Link>
          ),
        }}
      />

      <View style={styles.filters}>
        {(['all', ...STATUS_ORDER] as Filter[]).map((f) => {
          const active = f === filter;
          return (
            <Pressable
              key={f}
              onPress={() => setFilter(f)}
              style={[styles.filter, active && styles.filterActive]}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
            >
              <Text style={[styles.filterText, active && styles.filterTextActive]}>
                {f === 'all' ? 'Alle' : STATUS_LABELS[f]} {counts[f]}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {!loaded ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={colors.accent} />
      ) : (
        <FlatList
          data={visible}
          keyExtractor={(b) => b.id}
          contentContainerStyle={styles.list}
          contentInsetAdjustmentBehavior="automatic"
          renderItem={({ item }) => <BookRow book={item} />}
          ListEmptyComponent={<EmptyState hasBooks={books.length > 0} />}
        />
      )}
    </View>
  );
}

function BookRow({ book }: { book: Book }) {
  return (
    <Link href={{ pathname: '/book/[id]', params: { id: book.id } }} asChild>
      <Pressable style={styles.card}>
        <View style={[styles.spine, { backgroundColor: colors.status[book.status] }]} />
        <View style={styles.cardBody}>
          <Text style={styles.title} numberOfLines={2}>
            {book.title}
          </Text>
          {book.author ? <Text style={styles.author}>{book.author}</Text> : null}
          <View style={styles.meta}>
            <Text style={[styles.badge, { color: colors.status[book.status] }]}>{STATUS_LABELS[book.status]}</Text>
            {book.rating > 0 ? <StarRating value={book.rating} size={14} /> : null}
          </View>
        </View>
      </Pressable>
    </Link>
  );
}

function EmptyState({ hasBooks }: { hasBooks: boolean }) {
  return (
    <View style={styles.empty}>
      <Text style={styles.emptyIcon}>📚</Text>
      <Text style={styles.emptyTitle}>{hasBooks ? 'Keine Bücher in dieser Liste' : 'Noch keine Bücher'}</Text>
      {!hasBooks && <Text style={styles.emptyText}>Tippe oben rechts auf ＋, um dein erstes Buch hinzuzufügen.</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  addButton: { fontSize: 28, color: colors.accent, paddingHorizontal: 4 },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 4 },
  filter: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  filterActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  filterText: { color: colors.text, fontSize: 14 },
  filterTextActive: { color: colors.accentText, fontWeight: '600' },
  list: { padding: 16, gap: 10, flexGrow: 1 },
  card: {
    flexDirection: 'row',
    backgroundColor: colors.card,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  spine: { width: 6 },
  cardBody: { flex: 1, padding: 14, gap: 4 },
  title: { fontSize: 17, fontWeight: '600', color: colors.text },
  author: { fontSize: 15, color: colors.muted },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 },
  badge: { fontSize: 13, fontWeight: '600' },
  empty: { alignItems: 'center', marginTop: 80, paddingHorizontal: 32, gap: 8 },
  emptyIcon: { fontSize: 48 },
  emptyTitle: { fontSize: 18, fontWeight: '600', color: colors.text },
  emptyText: { fontSize: 15, color: colors.muted, textAlign: 'center' },
});
