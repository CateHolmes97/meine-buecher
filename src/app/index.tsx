import { LinearGradient } from 'expo-linear-gradient';
import { Link, Stack } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { BookCover } from '@/components/BookCover';
import { useBooks } from '@/lib/books-store';
import { colors } from '@/lib/theme';
import { STATUS_LABELS, STATUS_ORDER, type Book, type BookStatus } from '@/lib/types';

type Filter = 'all' | BookStatus;

const H_PADDING = 20;
const GAP = 18;

export default function LibraryScreen() {
  const { books, loaded } = useBooks();
  const [filter, setFilter] = useState<Filter>('all');
  const { width } = useWindowDimensions();

  // 3 Bücher pro Regalbrett auf dem iPhone, mehr auf breiten Bildschirmen
  const columns = Math.max(3, Math.min(6, Math.floor((Math.min(width, 1000) - H_PADDING * 2) / 140)));
  const coverWidth = Math.floor((Math.min(width, 1000) - H_PADDING * 2 - GAP * (columns - 1)) / columns);

  const visible = useMemo(
    () => (filter === 'all' ? books : books.filter((b) => b.status === filter)),
    [books, filter],
  );

  const rows = useMemo(() => {
    const r: Book[][] = [];
    for (let i = 0; i < visible.length; i += columns) r.push(visible.slice(i, i + columns));
    return r;
  }, [visible, columns]);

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
            <View style={styles.headerButtons}>
              <Link href={{ pathname: '/book/new', params: { scan: '1' } }} asChild>
                <Pressable hitSlop={10} accessibilityLabel="ISBN-Barcode scannen">
                  <Text style={styles.scanButton}>▥</Text>
                </Pressable>
              </Link>
              <Link href="/book/new" asChild>
                <Pressable hitSlop={10} accessibilityLabel="Buch hinzufügen">
                  <Text style={styles.addButton}>＋</Text>
                </Pressable>
              </Link>
            </View>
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
          data={rows}
          keyExtractor={(row) => row.map((b) => b.id).join('|')}
          contentContainerStyle={styles.list}
          contentInsetAdjustmentBehavior="automatic"
          renderItem={({ item }) => (
            <Shelf>
              {item.map((book) => (
                <BookTile key={book.id} book={book} width={coverWidth} />
              ))}
            </Shelf>
          )}
          ListEmptyComponent={<EmptyState hasBooks={books.length > 0} />}
        />
      )}
    </View>
  );
}

function Shelf({ children }: { children: React.ReactNode }) {
  return (
    <View style={styles.shelf}>
      <View style={styles.shelfBooks}>{children}</View>
      <LinearGradient colors={['#B98A5E', '#8C603B']} style={styles.board} />
      <LinearGradient colors={['rgba(60,35,15,0.25)', 'rgba(60,35,15,0)']} style={styles.boardShadow} />
    </View>
  );
}

function BookTile({ book, width }: { book: Book; width: number }) {
  return (
    <Link href={{ pathname: '/book/edit', params: { id: book.id } }} asChild>
      <Pressable style={{ width }} accessibilityLabel={`${book.title}, ${STATUS_LABELS[book.status]}`}>
        <BookCover title={book.title} author={book.author} coverUrl={book.coverUrl} width={width}>
          <View style={[styles.statusDot, { backgroundColor: colors.status[book.status] }]} />
        </BookCover>
      </Pressable>
    </Link>
  );
}

function EmptyState({ hasBooks }: { hasBooks: boolean }) {
  return (
    <View style={styles.empty}>
      <Text style={styles.emptyIcon}>📚</Text>
      <Text style={styles.emptyTitle}>{hasBooks ? 'Keine Bücher in dieser Liste' : 'Dein Regal ist noch leer'}</Text>
      {!hasBooks && (
        <Text style={styles.emptyText}>
          Tippe oben rechts auf ＋. Das passende Cover wird automatisch gesucht.
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  headerButtons: { flexDirection: 'row', alignItems: 'center', gap: 18 },
  addButton: { fontSize: 28, color: colors.accent, paddingHorizontal: 4 },
  scanButton: { fontSize: 24, color: colors.accent, paddingHorizontal: 4 },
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
  list: { paddingTop: 20, paddingBottom: 40, flexGrow: 1 },
  shelf: { marginBottom: 28, width: '100%', maxWidth: 1000, alignSelf: 'center' },
  shelfBooks: { flexDirection: 'row', gap: GAP, paddingHorizontal: H_PADDING, alignItems: 'flex-end' },
  board: {
    height: 12,
    marginTop: -2,
    marginHorizontal: 8,
    borderRadius: 2,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 2 },
  },
  boardShadow: { height: 10, marginHorizontal: 12 },
  statusDot: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: '#fff',
  },
  empty: { alignItems: 'center', marginTop: 80, paddingHorizontal: 32, gap: 8 },
  emptyIcon: { fontSize: 48 },
  emptyTitle: { fontSize: 18, fontWeight: '600', color: colors.text },
  emptyText: { fontSize: 15, color: colors.muted, textAlign: 'center' },
});
