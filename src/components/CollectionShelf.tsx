// Regal-Ansicht mit Status-Filter für Bücher und Filme.
import { LinearGradient } from 'expo-linear-gradient';
import { Link, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { BookCover } from '@/components/BookCover';
import { colors } from '@/lib/theme';

interface ShelfItem<S extends string> {
  id: string;
  title: string;
  /** Autor oder Regie */
  byline: string;
  coverUrl?: string | null;
  status: S;
  href: Href;
}

interface Props<S extends string> {
  items: ShelfItem<S>[];
  loaded: boolean;
  statusOrder: S[];
  statusLabels: Record<S, string>;
  statusColors: Record<S, string>;
  emptyIcon: string;
  /** z. B. „Keine Bücher in dieser Liste“ */
  emptyFiltered: string;
  emptyTitle: string;
  emptyText: string;
}

const H_PADDING = 20;
const GAP = 18;

export function CollectionShelf<S extends string>({
  items,
  loaded,
  statusOrder,
  statusLabels,
  statusColors,
  emptyIcon,
  emptyFiltered,
  emptyTitle,
  emptyText,
}: Props<S>) {
  const [filter, setFilter] = useState<'all' | S>('all');
  const { width } = useWindowDimensions();

  // 3 Cover pro Regalbrett auf dem iPhone, mehr auf breiten Bildschirmen
  const columns = Math.max(3, Math.min(6, Math.floor((Math.min(width, 1000) - H_PADDING * 2) / 140)));
  const coverWidth = Math.floor((Math.min(width, 1000) - H_PADDING * 2 - GAP * (columns - 1)) / columns);

  const visible = useMemo(() => (filter === 'all' ? items : items.filter((i) => i.status === filter)), [items, filter]);

  const rows = useMemo(() => {
    const r: ShelfItem<S>[][] = [];
    for (let i = 0; i < visible.length; i += columns) r.push(visible.slice(i, i + columns));
    return r;
  }, [visible, columns]);

  const counts = useMemo(() => {
    const c = new Map<'all' | S, number>([['all', items.length]]);
    for (const i of items) c.set(i.status, (c.get(i.status) ?? 0) + 1);
    return c;
  }, [items]);

  return (
    <View style={styles.screen}>
      <View style={styles.filters}>
        {(['all', ...statusOrder] as ('all' | S)[]).map((f) => {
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
                {f === 'all' ? 'Alle' : statusLabels[f]} {counts.get(f) ?? 0}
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
          keyExtractor={(row) => row.map((i) => i.id).join('|')}
          contentContainerStyle={styles.list}
          contentInsetAdjustmentBehavior="automatic"
          renderItem={({ item: row }) => (
            <Shelf>
              {row.map((item) => (
                <Link key={item.id} href={item.href} asChild>
                  <Pressable style={{ width: coverWidth }} accessibilityLabel={`${item.title}, ${statusLabels[item.status]}`}>
                    <BookCover title={item.title} author={item.byline} coverUrl={item.coverUrl} width={coverWidth}>
                      <View style={[styles.statusDot, { backgroundColor: statusColors[item.status] }]} />
                    </BookCover>
                  </Pressable>
                </Link>
              ))}
            </Shelf>
          )}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyIcon}>{emptyIcon}</Text>
              <Text style={styles.emptyTitle}>{items.length > 0 ? emptyFiltered : emptyTitle}</Text>
              {items.length === 0 && <Text style={styles.emptyText}>{emptyText}</Text>}
            </View>
          }
        />
      )}
    </View>
  );
}

function Shelf({ children }: { children: React.ReactNode }) {
  return (
    <View style={styles.shelf}>
      <View style={styles.shelfItems}>{children}</View>
      <LinearGradient colors={['#B98A5E', '#8C603B']} style={styles.board} />
      <LinearGradient colors={['rgba(60,35,15,0.25)', 'rgba(60,35,15,0)']} style={styles.boardShadow} />
    </View>
  );
}

/** Knöpfe oben rechts: Barcode-Scan (optional) und ＋ */
export function HeaderButtons({
  scanHref,
  addHref,
  scanLabel,
  addLabel,
}: {
  scanHref?: Href;
  addHref: Href;
  scanLabel?: string;
  addLabel: string;
}) {
  return (
    <View style={styles.headerButtons}>
      {scanHref && (
        <Link href={scanHref} asChild>
          <Pressable hitSlop={10} accessibilityLabel={scanLabel}>
            <Text style={styles.scanButton}>▥</Text>
          </Pressable>
        </Link>
      )}
      <Link href={addHref} asChild>
        <Pressable hitSlop={10} accessibilityLabel={addLabel}>
          <Text style={styles.addButton}>＋</Text>
        </Pressable>
      </Link>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  headerButtons: { flexDirection: 'row', alignItems: 'center', gap: 18, paddingHorizontal: 12 },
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
  shelfItems: { flexDirection: 'row', gap: GAP, paddingHorizontal: H_PADDING, alignItems: 'flex-end' },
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
