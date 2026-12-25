// Genres erkennen und Regale zuordnen.

/** Regal für Titel ohne erkanntes Genre */
export const NO_GENRE = 'Ohne Genre';

/** Regal eines Titels: selbst gewähltes Regal, sonst das Genre-Regal. */
export function shelfOf(item: { shelf?: string; genre?: string | null }) {
  return item.shelf || item.genre || NO_GENRE;
}

// ---------- Filme (Wikidata-Genres, deutsche Bezeichnungen) ----------

/** Bezeichnungen, die kein Genre im Sinne eines Regals sind */
const FILM_NON_GENRES = /^(literaturverfilmung|spielfilm|film|kinofilm|fernsehfilm|langfilm|kurzfilm|independentfilm|tonfilm|farbfilm)$/i;

// Reihenfolge = Vorrang, wenn ein Film mehrere Genres hat (Animation zuerst: Shrek → Animation)
const FILM_RENAMES: [RegExp, string][] = [
  [/(zeichentrick|animations|computeranimations)/i, 'Animation'],
  [/science.?fiction/i, 'Science-Fiction'],
  [/fantasy/i, 'Fantasy'],
  [/kriminal|krimi|neo-noir|film noir/i, 'Krimi'],
  [/thriller/i, 'Thriller'],
  [/horror/i, 'Horror'],
  [/kom(ö|oe)die|comedy/i, 'Komödie'],
  [/drama/i, 'Drama'],
  [/abenteuer/i, 'Abenteuer'],
  [/action|martial/i, 'Action'],
  [/liebes|romanze|romantisch/i, 'Liebesfilm'],
  [/kriegs/i, 'Kriegsfilm'],
  [/western/i, 'Western'],
  [/dokumentar/i, 'Dokumentarfilm'],
  [/musical|musikfilm/i, 'Musik & Musical'],
  [/familie|kinderfilm/i, 'Familie'],
  [/biografi|biopic/i, 'Biografie'],
  [/histori|monumental/i, 'Historienfilm'],
];

/** „Fantasyfilm“ → „Fantasy“; `null`, wenn die Bezeichnung kein Regal-Genre ist. */
export function normalizeFilmGenre(label: string): string | null {
  const l = label.trim();
  if (!l || FILM_NON_GENRES.test(l)) return null;
  for (const [pattern, name] of FILM_RENAMES) if (pattern.test(l)) return name;
  // Sonst: „…film“ abschneiden und groß schreiben
  const base = l.replace(/-?film$/i, '').trim();
  return base ? base[0].toUpperCase() + base.slice(1) : null;
}

/**
 * Prägendstes Genre aus einer Liste von Wikidata-Bezeichnungen: Wikidata nennt oft mehrere
 * (Matrix: Action, Science-Fiction, Thriller …). Bevorzugt wird die Reihenfolge in FILM_RENAMES,
 * sonst die erste Bezeichnung.
 */
export function pickFilmGenre(labels: string[]): string | null {
  const genres = labels.map(normalizeFilmGenre).filter((g): g is string => !!g);
  if (!genres.length) return null;
  const rank = (g: string) => {
    const i = FILM_RENAMES.findIndex(([, name]) => name === g);
    return i < 0 ? FILM_RENAMES.length : i;
  };
  return [...genres].sort((a, b) => rank(a) - rank(b))[0];
}

// ---------- Bücher (Schlagwörter von Open Library, Google Books, DNB) ----------

/** Reihenfolge = Vorrang (Harry Potter: „Fantasy“ vor „Kinderbuch“) */
const BOOK_GENRES: [string, RegExp][] = [
  ['Fantasy', /fantasy|magic|wizard|dragon|zauber|magie|drachen/i],
  ['Science-Fiction', /science.?fiction|dystop|space opera|zukunftsroman/i],
  ['Horror', /horror|grusel|vampir|vampire|ghost stor/i],
  ['Thriller', /thriller|suspense|spannung/i],
  ['Krimi', /detective|mystery|crime|police|murder|krimi|kriminal|mord|ermittl/i],
  ['Liebesroman', /romance|love stor|liebesroman|liebe/i],
  ['Biografie', /biograph|autobiograph|memoir|biografie|lebenserinnerung/i],
  ['Kinder- & Jugendbuch', /juvenile|children|young adult|kinderbuch|jugendbuch|bilderbuch/i],
  ['Geschichte', /^history|histor(y|ical) (?!fiction)|geschichte(?! .*roman)/i],
  ['Sachbuch', /philosoph|psycholog|science(?!.?fiction)|cook|kochbuch|ratgeber|sachbuch|self-help|business|wirtschaft|politik|politics|reise|travel/i],
  ['Klassiker', /classic|klassiker|weltliteratur/i],
  ['Roman', /fiction|novel|roman|erzählung|literature|literatur/i],
];

/** Genre aus Schlagwörtern ableiten; `null`, wenn nichts passt. */
export function bookGenreFromSubjects(subjects: string[]): string | null {
  const text = subjects.map((s) => s.trim()).filter(Boolean);
  if (!text.length) return null;
  for (const [genre, pattern] of BOOK_GENRES) {
    if (text.some((s) => pattern.test(s))) return genre;
  }
  return null;
}
