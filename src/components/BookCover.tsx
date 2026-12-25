import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { memo, useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

const SERIF = Platform.select({ ios: 'Georgia', android: 'serif', default: 'Georgia, "Times New Roman", serif' });

/** Edle Farbpaare für gestaltete Ersatzcover: [oben, unten, Akzent] */
const PALETTES: [string, string, string][] = [
  ['#1E3A5F', '#0F1F33', '#D8B26E'], // Nachtblau & Gold
  ['#6B1E2E', '#3A0E18', '#E8C98A'], // Bordeaux
  ['#2F4F3A', '#18291E', '#D9C48F'], // Waldgrün
  ['#3B2F5C', '#1D1733', '#E0B97A'], // Aubergine
  ['#8A4B2A', '#4A2614', '#F2D7A6'], // Cognac
  ['#24494F', '#0F2427', '#E6C88C'], // Petrol
  ['#4A4A4A', '#1F1F1F', '#D4AF6A'], // Anthrazit
  ['#7A2E1F', '#3E140C', '#F0C987'], // Ziegel
];

function hash(text: string) {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) | 0;
  return Math.abs(h);
}

interface Props {
  title: string;
  author: string;
  coverUrl?: string | null;
  width: number;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
}

/** Standardformat (Höhe : Breite) für Buch- und DVD-Hüllen */
const DEFAULT_RATIO = 1.5;
/** Hochkant-Bilder dürfen das Cover in diesem Rahmen höher oder niedriger machen */
const MIN_RATIO = 1.25;
const MAX_RATIO = 1.6;

/** Cover einer Kachel; nur neu zeichnen, wenn sich etwas Sichtbares ändert (entlastet das Scrollen). */
export const BookCover = memo(BookCoverInner);

function BookCoverInner({ title, author, coverUrl, width, style, children }: Props) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  // Seitenverhältnis des geladenen Bildes (Höhe/Breite), je Bild-Adresse
  const [loaded, setLoaded] = useState<{ url: string; ratio: number } | null>(null);
  const showImage = !!coverUrl && coverUrl !== failedUrl;
  const ratio = showImage && loaded?.url === coverUrl ? loaded.ratio : null;

  // Quer- oder fast quadratische Bilder (z. B. manche Kinoplakate): ganz zeigen statt abschneiden
  const wide = ratio !== null && ratio < MIN_RATIO;
  const shape = ratio === null || wide ? DEFAULT_RATIO : Math.min(MAX_RATIO, Math.max(MIN_RATIO, ratio));
  const height = Math.round(width * shape);

  return (
    <View style={[styles.shadow, { width, height }, style]}>
      <View style={[styles.cover, { width, height }]}>
        {/* Noch kein Cover gesucht, oder das Bild lädt noch: deutlich als „lädt …“ zeigen.
            Gestaltetes Cover nur, wenn es wirklich kein Bild gibt (oder es nicht lädt). */}
        {coverUrl === undefined ? (
          <LoadingCover title={title} width={width} label="Cover wird gesucht" spinning />
        ) : showImage ? (
          // Bleibt unter dem Bild liegen (keine graue Lücke bis es gezeichnet ist);
          // der Ladekreis läuft nur, bis das Bild geladen ist
          !wide && <LoadingCover title={title} width={width} label="lädt …" spinning={ratio === null} />
        ) : (
          <DesignedCover title={title} author={author} width={width} />
        )}
        {showImage && wide && (
          // Hintergrund: dasselbe Bild unscharf und abgedunkelt, füllt die Hülle
          <>
            <Image
              source={{ uri: coverUrl }}
              // etwas größer als die Hülle, damit die weichgezeichneten Ränder nicht durchscheinen
              style={[StyleSheet.absoluteFill, styles.blurBackground]}
              contentFit="cover"
              blurRadius={Math.max(8, width / 10)}
              cachePolicy="disk"
            />
            <View style={[StyleSheet.absoluteFill, styles.dim]} />
          </>
        )}
        {showImage && (
          <Image
            source={{ uri: coverUrl }}
            style={StyleSheet.absoluteFill}
            contentFit={wide ? 'contain' : 'cover'}
            transition={300}
            cachePolicy="disk"
            onLoad={(e) => {
              const { width: w, height: h } = e.source;
              if (w > 0 && h > 0) setLoaded({ url: coverUrl, ratio: h / w });
            }}
            onError={() => setFailedUrl(coverUrl)}
            accessibilityLabel={`Cover von ${title}`}
          />
        )}

        {/* Buchrücken: dunkle Kante links mit feiner Lichtkante */}
        <LinearGradient
          colors={['rgba(0,0,0,0.45)', 'rgba(0,0,0,0.12)', 'rgba(255,255,255,0.10)', 'rgba(0,0,0,0)']}
          locations={[0, 0.45, 0.6, 1]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={[styles.spine, { width: Math.max(8, width * 0.09) }]}
          pointerEvents="none"
        />
        {/* Leichter Glanz über dem Einband */}
        <LinearGradient
          colors={['rgba(255,255,255,0.14)', 'rgba(255,255,255,0)', 'rgba(0,0,0,0.10)']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
        {children}
      </View>
    </View>
  );
}

/** Platzhalter, solange ein Cover gesucht wird oder das Bild noch lädt. */
function LoadingCover({
  title,
  width,
  label,
  spinning,
}: {
  title: string;
  width: number;
  label: string;
  spinning: boolean;
}) {
  const small = width < 80;
  return (
    <View style={[StyleSheet.absoluteFill, styles.loading]} accessibilityLabel={spinning ? `${title}: ${label}` : undefined}>
      {!small && (
        <Text style={[styles.loadingTitle, { fontSize: Math.max(10, Math.min(15, width * 0.1)) }]} numberOfLines={4}>
          {title}
        </Text>
      )}
      {spinning && <ActivityIndicator size="small" color="#8A7A68" />}
      {spinning && !small && <Text style={styles.loadingLabel}>{label}</Text>}
    </View>
  );
}

function DesignedCover({ title, author, width }: { title: string; author: string; width: number }) {
  const [top, bottom, accent] = PALETTES[hash(title + author) % PALETTES.length];
  const inset = width * 0.07;
  // Schrift so wählen, dass das längste Wort in eine Zeile passt (keine Trennung mitten im Wort)
  const innerWidth = width - inset * 2 - width * 0.05 - 14;
  const longestWord = Math.max(4, ...title.split(/\s+/).map((w) => w.length));
  const titleSize = Math.max(6, Math.min(width * 0.12, 30, innerWidth / (longestWord * 0.72)));

  if (width < 80) {
    // Mini-Vorschau: nur Farbe, Rahmen und Initiale
    return (
      <LinearGradient colors={[top, bottom]} style={[StyleSheet.absoluteFill, styles.mini]}>
        <View style={[styles.frame, { top: 4, bottom: 4, left: 6, right: 4, borderColor: accent }]} />
        <Text style={[styles.title, { color: accent, fontSize: width * 0.45 }]}>
          {(title.trim()[0] ?? '?').toUpperCase()}
        </Text>
      </LinearGradient>
    );
  }

  return (
    <LinearGradient colors={[top, bottom]} style={StyleSheet.absoluteFill}>
      <View
        style={[
          styles.frame,
          { top: inset, bottom: inset, left: inset + width * 0.05, right: inset, borderColor: accent },
        ]}
      >
        <Text style={[styles.ornament, { color: accent, fontSize: titleSize * 0.8 }]}>❦</Text>
        <Text
          style={[styles.title, { color: '#FBF6EC', fontSize: titleSize, lineHeight: titleSize * 1.2 }]}
          numberOfLines={5}
          adjustsFontSizeToFit
          minimumFontScale={0.6}
        >
          {title || 'Ohne Titel'}
        </Text>
        <View style={[styles.rule, { backgroundColor: accent }]} />
        {author ? (
          <Text
            style={[styles.author, { color: accent, fontSize: Math.max(8, titleSize * 0.5) }]}
            numberOfLines={2}
          >
            {author.toUpperCase()}
          </Text>
        ) : null}
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  shadow: {
    borderRadius: 4,
    backgroundColor: '#fff',
    shadowColor: '#3A2A1A',
    shadowOpacity: 0.35,
    shadowRadius: 6,
    shadowOffset: { width: 2, height: 4 },
    elevation: 6,
  },
  cover: {
    borderTopLeftRadius: 2,
    borderBottomLeftRadius: 2,
    borderTopRightRadius: 5,
    borderBottomRightRadius: 5,
    overflow: 'hidden',
    backgroundColor: '#ddd',
  },
  spine: { position: 'absolute', left: 0, top: 0, bottom: 0 },
  dim: { backgroundColor: 'rgba(0,0,0,0.35)' },
  blurBackground: { transform: [{ scale: 1.3 }] },
  frame: {
    position: 'absolute',
    borderWidth: StyleSheet.hairlineWidth * 2,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
    gap: 6,
  },
  mini: { alignItems: 'center', justifyContent: 'center' },
  loading: {
    backgroundColor: '#E9E2D6',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 10,
  },
  loadingTitle: { fontFamily: SERIF, color: '#6E6255', textAlign: 'center', fontWeight: '600' },
  loadingLabel: { fontSize: 11, color: '#8A7A68', textAlign: 'center' },
  ornament: { opacity: 0.9 },
  title: { fontFamily: SERIF, textAlign: 'center', fontWeight: '600' },
  rule: { width: '30%', height: 1, opacity: 0.8 },
  author: { fontFamily: SERIF, textAlign: 'center', letterSpacing: 1.5 },
});
