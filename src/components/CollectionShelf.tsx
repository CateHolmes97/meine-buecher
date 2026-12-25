// Regal-Ansicht für Bücher und Filme: Suche, Status-Filter, Sortierung, Gruppierung nach Regalen,
// Regale verwalten und Titel im Verschiebe-Modus per Ziehen in ein anderes Regal stellen.
//
// Scrollen und Ziehen sind bewusst getrennt: Im normalen Modus haben die Cover keine Zieh-Geste
// (sonst blockiert sie im Browser das Scrollen). Lange drücken oder „✥ Verschieben“ startet den
// Verschiebe-Modus; dort zieht man Cover, gescrollt wird über Regalnamen, Lücken oder den Rand.
import { LinearGradient } from 'expo-linear-gradient';
import { Link, router, type Href } from 'expo-router';
import { memo, useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  FadeIn,
  LinearTransition,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  ZoomIn,
} from 'react-native-reanimated';

import { BookCover } from '@/components/BookCover';
import { normalize } from '@/lib/covers';
import { NameDialog } from '@/components/NameDialog';
import { colors } from '@/lib/theme';
import { usePersistentState } from '@/lib/use-persistent-state';

export interface ShelfItem<S extends string> {
  id: string;
  title: string;
  /** Autor oder Regie */
  byline: string;
  coverUrl?: string | null;
  status: S;
  genre: string | null | undefined;
  /** Regal, in dem der Titel steht (eigenes Regal oder Genre-Regal) */
  shelf: string;
  /** Genre wird noch gesucht und kein eigenes Regal gewählt → Bereich „Wird einsortiert …“ */
  sorting: boolean;
  addedAt: string;
  href: Href;
}

/** Interner Name des Bereichs für noch nicht einsortierte Titel (kein Ablageziel) */
const PENDING = '\u0000pending';

const SORTS = ['added', 'title', 'genre'] as const;
type SortKey = (typeof SORTS)[number];
const SORT_LABELS: Record<SortKey, string> = { added: 'Neueste', title: 'Titel', genre: 'Genre' };
const VIEWS = ['shelves', 'all'] as const;
type ViewMode = (typeof VIEWS)[number];

interface Props<S extends string> {
  items: ShelfItem<S>[];
  loaded: boolean;
  statusOrder: S[];
  statusLabels: Record<S, string>;
  statusColors: Record<S, string>;
  /** Alle Regale in Reihenfolge */
  shelves: string[];
  onMove: (id: string, shelf: string) => void;
  onAddShelf: (name: string) => void;
  onRenameShelf: (from: string, to: string) => void;
  onRemoveShelf: (name: string) => void;
  /** Schlüssel für gespeicherte Ansicht-Einstellungen, z. B. „books“ */
  viewKey: string;
  /** z. B. „Titel oder Autor suchen“ */
  searchPlaceholder: string;
  emptyIcon: string;
  /** z. B. „Keine Bücher in dieser Liste“ */
  emptyFiltered: string;
  emptyTitle: string;
  emptyText: string;
}

const H_PADDING = 20;
const GAP = 18;
const EDGE = 70; // Abstand zum Rand, ab dem beim Ziehen automatisch gescrollt wird

const collator = new Intl.Collator('de', { sensitivity: 'base', numeric: true });

// Einblend-Animationen: in der App; im Browser bleiben sie bei Reanimated teils auf dem Startwert stehen
const TILE_ENTERING = Platform.OS === 'web' ? undefined : ZoomIn.springify();
const SHELF_ENTERING = Platform.OS === 'web' ? undefined : FadeIn;

export function CollectionShelf<S extends string>(props: Props<S>) {
  const { items, loaded, statusOrder, statusLabels, statusColors, shelves, viewKey } = props;
  const [filter, setFilter] = useState<'all' | S>('all');
  const [sort, setSort] = usePersistentState<SortKey>(`${viewKey}.sort`, 'added', SORTS);
  const [view, setView] = usePersistentState<ViewMode>(`${viewKey}.view`, 'shelves', VIEWS);
  const [dialog, setDialog] = useState<{ mode: 'new' } | { mode: 'edit'; shelf: string } | null>(null);
  const { width } = useWindowDimensions();

  // 3 Cover pro Reihe auf dem iPhone, mehr auf breiten Bildschirmen
  const columns = Math.max(3, Math.min(6, Math.floor((Math.min(width, 1000) - H_PADDING * 2) / 140)));
  const coverWidth = Math.floor((Math.min(width, 1000) - H_PADDING * 2 - GAP * (columns - 1)) / columns);

  const [query, setQuery] = useState('');
  const searching = query.trim().length > 0;
  const [moveMode, setMoveMode] = useState(false);

  // Während gescrollt wird, bleibt die Anzeige stehen: Hintergrund-Ergebnisse (Cover, Genre)
  // werden erst übernommen, wenn das Scrollen kurz ruht – so springt nichts unter dem Finger.
  const [frozen, setFrozen] = useState<ShelfItem<S>[] | null>(null);
  const idleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onScrollActivity = (y: number) => {
    scrollY.current = y;
    if (moveMode) return;
    if (!frozen) setFrozen(items);
    if (idleTimer.current) clearTimeout(idleTimer.current);
    idleTimer.current = setTimeout(() => setFrozen(null), 700);
  };
  const shown = frozen ?? items;

  const visible = useMemo(() => {
    // Suche: alle eingegebenen Wörter müssen in Titel oder Autor/Regie vorkommen
    const words = normalize(query).split(' ').filter(Boolean);
    const matches = (i: ShelfItem<S>) => {
      if (!words.length) return true;
      const text = normalize(`${i.title} ${i.byline}`);
      return words.every((w) => text.includes(w));
    };
    const list = shown.filter((i) => (filter === 'all' || i.status === filter) && matches(i));
    const byTitle = (a: ShelfItem<S>, b: ShelfItem<S>) => collator.compare(a.title, b.title);
    if (sort === 'title') list.sort(byTitle);
    else if (sort === 'genre') {
      list.sort((a, b) => collator.compare(a.genre || '￿', b.genre || '￿') || byTitle(a, b));
    } else list.sort((a, b) => b.addedAt.localeCompare(a.addedAt));
    return list;
  }, [shown, filter, sort, query]);

  const sections = useMemo(() => {
    if (view === 'all') return [{ name: '', items: visible }];
    const byShelf = new Map<string, ShelfItem<S>[]>(shelves.map((s) => [s, []]));
    const pending: ShelfItem<S>[] = [];
    for (const item of visible) {
      // Noch nicht einsortiert: unten sammeln, statt später zwischen Regalen zu springen
      if (item.sorting) {
        pending.push(item);
        continue;
      }
      if (!byShelf.has(item.shelf)) byShelf.set(item.shelf, []);
      byShelf.get(item.shelf)!.push(item);
    }
    const list = [...byShelf.entries()]
      .map(([name, items]) => ({ name, items }))
      // Genre-Regale, die nur durch noch Einzusortierende entstanden wären, und bei Filter/Suche leere ausblenden
      .filter((s) => s.items.length > 0 || (filter === 'all' && !searching && shelves.includes(s.name)));
    if (pending.length) list.push({ name: PENDING, items: pending });
    return list;
  }, [visible, shelves, view, filter, searching]);

  const counts = useMemo(() => {
    const c = new Map<'all' | S, number>([['all', items.length]]);
    for (const i of items) c.set(i.status, (c.get(i.status) ?? 0) + 1);
    return c;
  }, [items]);

  const shelfSize = (name: string) => items.filter((i) => i.shelf === name).length;

  // ---------- Ziehen & Ablegen ----------
  // Gesten-Rückrufe können ältere Funktionsfassungen festhalten; deshalb liest die Ziehlogik
  // ausschließlich aus Referenzen (dragRef, latest) statt aus dem Render-Zustand.
  const [drag, setDragState] = useState<{ item: ShelfItem<S> } | null>(null);
  const dragRef = useRef<{ item: ShelfItem<S> } | null>(null);
  const latest = useRef({ view, onMove: props.onMove });
  useEffect(() => {
    latest.current = { view, onMove: props.onMove };
  });
  const [hover, setHover] = useState<string | null>(null);
  const hoverRef = useRef<string | null>(null);
  const justDragged = useRef(false);
  const containerRef = useRef<ComponentRef<typeof View>>(null);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const origin = useRef({ x: 0, y: 0 });
  const scrollTop = useRef(0); // Abstand der Scrollfläche vom oberen Rand der Ansicht
  const scrollHeight = useRef(0);
  const scrollY = useRef(0);
  const sectionLayouts = useRef(new Map<string, { y: number; h: number }>());
  const pointer = useRef({ x: 0, y: 0 });
  const autoScroll = useRef<ReturnType<typeof setInterval> | null>(null);

  const gx = useSharedValue(0);
  const gy = useSharedValue(0);
  const gScale = useSharedValue(1);
  const ghostStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: gx.get() - coverWidth / 2 },
      { translateY: gy.get() - coverWidth * 0.75 },
      { scale: gScale.get() },
      { rotate: '-4deg' },
    ],
  }));

  const updateHover = () => {
    const contentY = pointer.current.y - origin.current.y - scrollTop.current + scrollY.current;
    let found: string | null = null;
    for (const [name, l] of sectionLayouts.current) {
      if (name !== PENDING && contentY >= l.y && contentY < l.y + l.h) found = name;
    }
    if (found !== hoverRef.current) {
      hoverRef.current = found;
      setHover(found);
    }
  };

  const stopAutoScroll = () => {
    if (autoScroll.current) clearInterval(autoScroll.current);
    autoScroll.current = null;
  };

  // Stabile Rückrufe (nur Referenzen und Setter), damit die Kacheln nicht ständig neu zeichnen
  /* eslint-disable react-hooks/exhaustive-deps */
  const onDragStart = useCallback((item: ShelfItem<S>, absX: number, absY: number) => {
    if (latest.current.view !== 'shelves') return;
    pointer.current = { x: absX, y: absY };
    containerRef.current?.measureInWindow((x, y) => {
      origin.current = { x, y };
      gx.set(absX - x);
      gy.set(absY - y);
      updateHover();
    });
    gScale.set(0.9);
    gScale.set(withSpring(1.12, { damping: 12 }));
    dragRef.current = { item };
    setDragState({ item });
  }, []);

  const onDragMove = useCallback((absX: number, absY: number) => {
    if (!dragRef.current) return;
    pointer.current = { x: absX, y: absY };
    gx.set(absX - origin.current.x);
    gy.set(absY - origin.current.y);
    updateHover();

    // Am oberen/unteren Rand automatisch weiterscrollen
    const yInScroll = absY - origin.current.y - scrollTop.current;
    const dir = yInScroll < EDGE ? -1 : yInScroll > scrollHeight.current - EDGE ? 1 : 0;
    if (dir && !autoScroll.current) {
      autoScroll.current = setInterval(() => {
        const y = pointer.current.y - origin.current.y - scrollTop.current;
        const d = y < EDGE ? -1 : y > scrollHeight.current - EDGE ? 1 : 0;
        if (!d) return stopAutoScroll();
        scrollY.current = Math.max(0, scrollY.current + d * 14);
        scrollRef.current?.scrollTo({ y: scrollY.current, animated: false });
        updateHover();
      }, 16);
    } else if (!dir) stopAutoScroll();
  }, []);

  const onDragEnd = useCallback(() => {
    stopAutoScroll();
    const current = dragRef.current;
    if (!current) return;
    const target = hoverRef.current;
    if (target && target !== current.item.shelf) latest.current.onMove(current.item.id, target);
    gScale.set(withTiming(0.6, { duration: 150 }));
    justDragged.current = true;
    setTimeout(() => (justDragged.current = false), 350);
    hoverRef.current = null;
    setHover(null);
    dragRef.current = null;
    setDragState(null);
  }, []);

  const open = useCallback((href: Href) => {
    if (!justDragged.current) router.push(href);
  }, []);

  const startMoveMode = useCallback(() => setMoveMode(true), []);
  /* eslint-enable react-hooks/exhaustive-deps */

  // ---------- Darstellung ----------
  const renderRows = (list: ShelfItem<S>[]) => {
    const rows: ShelfItem<S>[][] = [];
    for (let i = 0; i < list.length; i += columns) rows.push(list.slice(i, i + columns));
    return rows.map((row) => (
      <Shelf key={row.map((i) => i.id).join('|')} animate={moveMode}>
        {row.map((item) => (
          <Tile
            key={item.id}
            item={item}
            width={coverWidth}
            moveMode={moveMode && view === 'shelves' && !item.sorting}
            canMove={view === 'shelves'}
            dragging={drag?.item.id === item.id}
            statusColor={statusColors[item.status]}
            statusLabel={statusLabels[item.status]}
            onOpen={open}
            onLongPress={startMoveMode}
            onDragStart={onDragStart}
            onDragMove={onDragMove}
            onDragEnd={onDragEnd}
          />
        ))}
      </Shelf>
    ));
  };

  const existsShelf = (name: string, except?: string) =>
    shelves.some((s) => s !== except && collator.compare(s, name) === 0);

  /** Lage eines Regals in der Scrollfläche merken (für das Ablegen beim Ziehen) */
  function recordLayout(name: string, e: LayoutChangeEvent) {
    if (name) sectionLayouts.current.set(name, { y: e.nativeEvent.layout.y, h: e.nativeEvent.layout.height });
  }

  return (
    <View style={styles.screen} ref={containerRef} collapsable={false}>
      <View style={styles.searchRow}>
        <Text style={styles.searchIcon}>⌕</Text>
        <TextInput
          style={styles.searchInput}
          value={query}
          onChangeText={setQuery}
          placeholder={props.searchPlaceholder}
          placeholderTextColor={colors.muted}
          returnKeyType="search"
          autoCorrect={false}
          clearButtonMode="while-editing"
          accessibilityLabel="Suchen"
        />
        {searching && (
          <Pressable onPress={() => setQuery('')} hitSlop={10} accessibilityLabel="Suche löschen">
            <Text style={styles.searchClear}>✕</Text>
          </Pressable>
        )}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters} style={styles.filterBar}>
        {(['all', ...statusOrder] as ('all' | S)[]).map((f) => (
          <Chip
            key={f}
            label={`${f === 'all' ? 'Alle' : statusLabels[f]} ${counts.get(f) ?? 0}`}
            active={f === filter}
            onPress={() => setFilter(f)}
          />
        ))}
      </ScrollView>
      <View style={styles.toolbar}>
        <Text style={styles.toolbarLabel} accessibilityLabel="Sortieren">
          ↕
        </Text>
        {SORTS.map((s) => (
          <Chip key={s} small label={SORT_LABELS[s]} active={sort === s} onPress={() => setSort(s)} />
        ))}
        <View style={{ flex: 1 }} />
        <Chip
          small
          label={view === 'shelves' ? '▤ Regale' : '▦ Alle'}
          active={view === 'shelves'}
          onPress={() => {
            setMoveMode(false);
            setView(view === 'shelves' ? 'all' : 'shelves');
          }}
        />
      </View>

      {view === 'shelves' && items.length > 0 && (
        <View style={[styles.moveBar, moveMode && styles.moveBarActive]}>
          {moveMode ? (
            <>
              <Text style={styles.moveText}>
                Cover ziehen und über einem Regal loslassen. Scrollen über Regalnamen und Lücken.
              </Text>
              <Pressable onPress={() => setMoveMode(false)} style={styles.moveDone} accessibilityRole="button">
                <Text style={styles.moveDoneText}>Fertig</Text>
              </Pressable>
            </>
          ) : (
            <>
              <Text style={styles.moveHint}>Cover lange drücken zum Verschieben</Text>
              <Pressable onPress={() => setMoveMode(true)} style={styles.moveStart} accessibilityRole="button">
                <Text style={styles.moveStartText}>✥ Verschieben</Text>
              </Pressable>
            </>
          )}
        </View>
      )}

      {!loaded ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={colors.accent} />
      ) : items.length === 0 ? (
        <Empty icon={props.emptyIcon} title={props.emptyTitle} text={props.emptyText} />
      ) : (
        <ScrollView
          ref={scrollRef}
          scrollEnabled={!drag}
          scrollEventThrottle={32}
          onScroll={(e) => onScrollActivity(e.nativeEvent.contentOffset.y)}
          onLayout={(e: LayoutChangeEvent) => {
            scrollTop.current = e.nativeEvent.layout.y;
            scrollHeight.current = e.nativeEvent.layout.height;
          }}
          contentContainerStyle={styles.list}
        >
          {visible.length === 0 && (
            <Empty
              icon={searching ? '🔍' : props.emptyIcon}
              title={searching ? `Nichts gefunden für „${query.trim()}“` : props.emptyFiltered}
            />
          )}
          {sections.map((section) => (
            <View
              key={section.name || 'all'}
              onLayout={(e) => recordLayout(section.name, e)}
              style={[styles.section, hover === section.name && drag && styles.sectionHover]}
            >
              {view === 'shelves' && section.name === PENDING && (
                <View style={styles.sectionHeader}>
                  <ActivityIndicator size="small" color={colors.muted} />
                  <Text style={[styles.sectionTitle, styles.pendingTitle]} numberOfLines={1}>
                    Wird einsortiert …
                  </Text>
                  <Text style={styles.sectionCount}>{section.items.length}</Text>
                </View>
              )}
              {view === 'shelves' && section.name !== PENDING && (
                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionTitle} numberOfLines={1}>
                    {section.name}
                  </Text>
                  <Text style={styles.sectionCount}>{section.items.length}</Text>
                  <Pressable
                    hitSlop={10}
                    onPress={() => setDialog({ mode: 'edit', shelf: section.name })}
                    accessibilityLabel={`Regal ${section.name} bearbeiten`}
                  >
                    <Text style={styles.sectionMenu}>⋯</Text>
                  </Pressable>
                </View>
              )}
              {section.items.length ? (
                renderRows(section.items)
              ) : (
                <View style={[styles.dropZone, hover === section.name && styles.dropZoneHover]}>
                  <Text style={styles.dropZoneText}>
                    {moveMode ? 'Leer – Cover hierher ziehen' : 'Leer – zum Befüllen „✥ Verschieben“ antippen'}
                  </Text>
                </View>
              )}
            </View>
          ))}
          {view === 'shelves' && (
            <Pressable onPress={() => setDialog({ mode: 'new' })} style={styles.newShelf} accessibilityRole="button">
              <Text style={styles.newShelfText}>＋ Neues Regal</Text>
            </Pressable>
          )}
        </ScrollView>
      )}

      {drag && (
        <Animated.View pointerEvents="none" style={[styles.ghost, ghostStyle]}>
          <BookCover
            title={drag.item.title}
            author={drag.item.byline}
            coverUrl={drag.item.coverUrl}
            width={coverWidth}
          />
          {hover && hover !== drag.item.shelf ? (
            <View style={styles.ghostBadge}>
              <Text style={styles.ghostBadgeText} numberOfLines={1}>
                → {hover}
              </Text>
            </View>
          ) : null}
        </Animated.View>
      )}

      {dialog?.mode === 'new' && (
        <NameDialog
          title="Neues Regal"
          confirmLabel="Anlegen"
          validate={(n) => (existsShelf(n) ? 'Dieses Regal gibt es schon.' : null)}
          onCancel={() => setDialog(null)}
          onConfirm={(name) => {
            props.onAddShelf(name);
            setDialog(null);
          }}
        />
      )}
      {dialog?.mode === 'edit' && (
        <NameDialog
          title="Regal bearbeiten"
          initial={dialog.shelf}
          confirmLabel="Speichern"
          validate={(n) => (existsShelf(n, dialog.shelf) ? 'Dieses Regal gibt es schon.' : null)}
          onCancel={() => setDialog(null)}
          onConfirm={(name) => {
            props.onRenameShelf(dialog.shelf, name);
            setDialog(null);
          }}
          onDelete={
            shelfSize(dialog.shelf) === 0
              ? () => {
                  props.onRemoveShelf(dialog.shelf);
                  setDialog(null);
                }
              : undefined
          }
          deleteHint={
            shelfSize(dialog.shelf) > 0
              ? 'Löschen geht nur bei leeren Regalen. Ziehe die Titel vorher in andere Regale.'
              : undefined
          }
        />
      )}
    </View>
  );
}

// ---------- Teile ----------

interface TileProps<S extends string> {
  item: ShelfItem<S>;
  width: number;
  /** Verschiebe-Modus: Cover sofort ziehbar (scrollen dann über Lücken/Regalnamen) */
  moveMode: boolean;
  /** Ob Verschieben in dieser Ansicht überhaupt möglich ist (nur „Regale“) */
  canMove: boolean;
  dragging: boolean;
  statusColor: string;
  statusLabel: string;
  onOpen: (href: Href) => void;
  onLongPress: () => void;
  onDragStart: (item: ShelfItem<S>, x: number, y: number) => void;
  onDragMove: (x: number, y: number) => void;
  onDragEnd: () => void;
}

/** Kachel; nur neu zeichnen, wenn sich ihre Daten ändern (entlastet das Scrollen). */
const Tile = memo(function Tile<S extends string>(props: TileProps<S>) {
  const { item, width, moveMode, canMove, dragging, statusColor, statusLabel, onOpen, onLongPress } = props;
  const cover = (
    <BookCover title={item.title} author={item.byline} coverUrl={item.coverUrl} width={width}>
      <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
      {moveMode && (
        <View style={styles.moveBadge} pointerEvents="none">
          <Text style={styles.moveBadgeText}>✥</Text>
        </View>
      )}
    </BookCover>
  );

  return (
    <Animated.View
      layout={moveMode ? LinearTransition.springify().damping(18) : undefined}
      entering={moveMode ? TILE_ENTERING : undefined}
      style={{ width }}
    >
      {moveMode ? (
        <DragHandle {...props}>
          <View style={[styles.tile, styles.tileMovable, dragging && styles.tileDragging]}>{cover}</View>
        </DragHandle>
      ) : (
        // Normaler Modus: keine Zieh-Geste → Scrollen bleibt frei. Lange drücken startet das Verschieben.
        <Pressable
          onPress={() => onOpen(item.href)}
          onLongPress={canMove ? onLongPress : undefined}
          delayLongPress={450}
          accessibilityLabel={`${item.title}, ${statusLabel}`}
          accessibilityRole="link"
          accessibilityHint={canMove ? 'Lange drücken zum Verschieben' : undefined}
        >
          {cover}
        </Pressable>
      )}
    </Animated.View>
  );
}) as <S extends string>(props: TileProps<S>) => React.ReactElement;

/** Zieh-Geste für den Verschiebe-Modus: Berühren und Bewegen zieht sofort. */
function DragHandle<S extends string>({
  item,
  onDragStart,
  onDragMove,
  onDragEnd,
  children,
}: TileProps<S> & { children: React.ReactNode }) {
  const pan = usePanGesture({
    minDistance: 4,
    runOnJS: true,
    onActivate: (e) => onDragStart(item, e.absoluteX, e.absoluteY),
    onUpdate: (e) => onDragMove(e.absoluteX, e.absoluteY),
    onFinalize: () => onDragEnd(),
  });
  return <GestureDetector gesture={pan}>{children}</GestureDetector>;
}

function Chip({ label, active, onPress, small }: { label: string; active: boolean; onPress: () => void; small?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.chip, small && styles.chipSmall, active && styles.chipActive]}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
    >
      <Text style={[styles.chipText, small && styles.chipTextSmall, active && styles.chipTextActive]}>{label}</Text>
    </Pressable>
  );
}

function Shelf({ children, animate }: { children: React.ReactNode; animate: boolean }) {
  return (
    <Animated.View
      style={styles.shelf}
      layout={animate ? LinearTransition : undefined}
      entering={animate ? SHELF_ENTERING : undefined}
    >
      <View style={styles.shelfItems}>{children}</View>
      <LinearGradient colors={['#B98A5E', '#8C603B']} style={styles.board} />
      <LinearGradient colors={['rgba(60,35,15,0.25)', 'rgba(60,35,15,0)']} style={styles.boardShadow} />
    </Animated.View>
  );
}

function Empty({ icon, title, text }: { icon: string; title: string; text?: string }) {
  return (
    <View style={styles.empty}>
      <Text style={styles.emptyIcon}>{icon}</Text>
      <Text style={styles.emptyTitle}>{title}</Text>
      {text ? <Text style={styles.emptyText}>{text}</Text> : null}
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
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    marginTop: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  searchIcon: { fontSize: 18, color: colors.muted },
  searchInput: { flex: 1, paddingVertical: 10, fontSize: 16, color: colors.text },
  searchClear: { fontSize: 15, color: colors.muted, paddingHorizontal: 4 },
  filterBar: { flexGrow: 0, flexShrink: 0 },
  filters: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 2 },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 4,
  },
  toolbarLabel: { fontSize: 16, color: colors.muted, marginRight: 2 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  chipSmall: { paddingHorizontal: 10, paddingVertical: 4 },
  chipActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipText: { color: colors.text, fontSize: 14 },
  chipTextSmall: { fontSize: 13 },
  chipTextActive: { color: colors.accentText, fontWeight: '600' },
  list: { paddingTop: 8, paddingBottom: 60, flexGrow: 1 },
  hint: { color: colors.muted, fontSize: 12, textAlign: 'center', marginBottom: 4 },
  section: {
    width: '100%',
    maxWidth: 1000,
    alignSelf: 'center',
    paddingTop: 8,
    marginBottom: 6,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  sectionHover: { borderColor: colors.accent, backgroundColor: 'rgba(138,75,42,0.07)' },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: H_PADDING, marginBottom: 10 },
  sectionTitle: { fontSize: 17, fontWeight: '700', color: colors.text, flexShrink: 1 },
  sectionCount: { fontSize: 13, color: colors.muted, flex: 1 },
  sectionMenu: { fontSize: 22, color: colors.muted, paddingHorizontal: 6 },
  dropZone: {
    marginHorizontal: H_PADDING,
    marginBottom: 18,
    paddingVertical: 22,
    borderRadius: 10,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.border,
    alignItems: 'center',
  },
  dropZoneHover: { borderColor: colors.accent },
  dropZoneText: { color: colors.muted, fontSize: 14 },
  newShelf: {
    alignSelf: 'center',
    marginTop: 8,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.accent,
  },
  newShelfText: { color: colors.accent, fontSize: 15, fontWeight: '600' },
  shelf: { marginBottom: 22, width: '100%' },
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
  tile: {},
  tileMovable: { transform: [{ rotate: '-1.5deg' }], opacity: 0.95 },
  tileDragging: { opacity: 0.25 },
  moveBadge: {
    position: 'absolute',
    left: 6,
    bottom: 6,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(138,75,42,0.9)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  moveBadgeText: { color: '#fff', fontSize: 13 },
  moveBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginHorizontal: 16,
    marginTop: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  moveBarActive: { backgroundColor: '#FFF1DE', borderWidth: 1, borderColor: '#E8C98A', paddingVertical: 10 },
  moveHint: { flex: 1, fontSize: 12, color: colors.muted },
  moveText: { flex: 1, fontSize: 13, color: colors.text, lineHeight: 18 },
  moveStart: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, borderWidth: 1, borderColor: colors.accent },
  moveStartText: { color: colors.accent, fontSize: 13, fontWeight: '600' },
  moveDone: { backgroundColor: colors.accent, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 7 },
  moveDoneText: { color: colors.accentText, fontSize: 14, fontWeight: '700' },
  pendingTitle: { color: colors.muted },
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
  ghost: {
    position: 'absolute',
    left: 0,
    top: 0,
    zIndex: 100,
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 10 },
    elevation: 12,
  },
  ghostBadge: {
    position: 'absolute',
    bottom: -12,
    left: -10,
    right: -10,
    alignItems: 'center',
  },
  ghostBadgeText: {
    backgroundColor: colors.accent,
    color: colors.accentText,
    fontSize: 12,
    fontWeight: '700',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    overflow: 'hidden',
  },
  empty: { alignItems: 'center', marginTop: 60, paddingHorizontal: 32, gap: 8 },
  emptyIcon: { fontSize: 48 },
  emptyTitle: { fontSize: 18, fontWeight: '600', color: colors.text },
  emptyText: { fontSize: 15, color: colors.muted, textAlign: 'center' },
});
