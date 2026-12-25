// Sucht passende Buchcover automatisch über Open Library und Google Books.
// Beide Dienste sind kostenlos und brauchen keinen API-Schlüssel.
// (Google Books hat ohne Schlüssel ein knappes, geteiltes Tageslimit – dann zählt nur Open Library.)
//
// Zusätzlich wird erkannt, wenn Titel/Autor einem bekannten Buch sehr ähnlich sind
// (Tippfehler wie „zu“ statt „zum“) → Vorschlag „Meinten Sie vielleicht …?“.

import { bookGenreFromSubjects } from './genres';

const MAX_RESULTS = 8;
/** Ab dieser Ähnlichkeit (0–1) gilt ein Treffer als „gemeint“. */
export const SUGGEST_THRESHOLD = 0.9;

export interface BookSuggestion {
  title: string;
  author: string;
}

export interface SearchResult {
  covers: string[];
  suggestion: BookSuggestion | null;
  /** Genre aus den Schlagwörtern der passenden Treffer; null = unbekannt */
  genre: string | null;
}

/** Ein gefundenes Buch aus einer der Quellen. */
interface Hit {
  title: string;
  authors: string[];
  coverUrl: string | null;
  german: boolean;
  /** kleineres Bild (Google) → bei Gleichstand nach hinten */
  penalty: number;
  /** Schlagwörter (Open Library „subject“, Google „categories“) */
  subjects: string[];
}

// ---------- Textvergleich ----------

export function normalize(s: string) {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9ß ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function levenshtein(a: string, b: string) {
  if (a === b) return 0;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length];
}

/** Ähnlichkeit 0–1 (1 = gleich) nach Normalisierung. */
export function similarity(a: string, b: string) {
  const x = normalize(a);
  const y = normalize(b);
  if (!x && !y) return 1;
  return 1 - levenshtein(x, y) / Math.max(x.length, y.length);
}

/** Titel ohne Zusätze wie „. ( Ab 12 J.).“ oder „: Roman“ */
function cleanTitle(title: string) {
  return title
    .replace(/\s*\(.*?\)\s*/g, ' ')
    .replace(/\s*[:;/].*$/, '')
    .replace(/[\s.,]+$/, '')
    .trim();
}

/** Artikel am Anfang weglassen: „Die Reise …“ ≙ „Reise …“ */
export function stripArticle(title: string) {
  return normalize(title).replace(/^(der|die|das|ein|eine|the|a|an|le|la|les|l) /, '');
}

export function titleMatch(found: string, wanted: string) {
  const sim = Math.max(
    similarity(found, wanted),
    similarity(cleanTitle(found), wanted),
    similarity(stripArticle(cleanTitle(found)), stripArticle(wanted)),
  );
  // „Der Steppenwolf: Roman“ passt auch, wenn der Anfang stimmt
  return normalize(found).startsWith(normalize(wanted)) ? Math.max(sim, 0.95) : sim;
}

/** Sind alle Wörter von `part` ganze Wörter in `full`? („Kafka“ in „Franz Kafka“, nicht „Vern“ in „Verne“) */
function wordsContained(part: string, full: string) {
  const words = normalize(full).split(' ');
  const p = normalize(part).split(' ').filter(Boolean);
  return p.length > 0 && p.every((w) => words.includes(w));
}

function authorMatch(found: string[], wanted: string) {
  if (!wanted.trim()) return 1;
  let best = 0;
  for (const name of found) {
    const partial = wordsContained(wanted, name) || wordsContained(name, wanted) ? 0.95 : 0;
    best = Math.max(best, similarity(name, wanted), partial);
  }
  return best;
}

// ---------- Quellen ----------

type OlDoc = { title?: string; author_name?: string[]; cover_i?: number; language?: string[]; subject?: string[] };

async function openLibrary(params: Record<string, string>, signal?: AbortSignal): Promise<Hit[]> {
  const p = new URLSearchParams({
    limit: '40',
    lang: 'de',
    fields: 'title,author_name,cover_i,language,subject',
    ...params,
  });
  const res = await fetch(`https://openlibrary.org/search.json?${p}`, { signal });
  if (!res.ok) return [];
  const data = (await res.json()) as { docs?: OlDoc[] };
  return (data.docs ?? [])
    .filter((d) => d.title)
    .map((d) => ({
      title: d.title!,
      authors: d.author_name ?? [],
      coverUrl: d.cover_i && d.cover_i > 0 ? `https://covers.openlibrary.org/b/id/${d.cover_i}-L.jpg` : null,
      german: d.language?.length === 1 && d.language[0] === 'ger',
      penalty: 0,
      subjects: (d.subject ?? []).slice(0, 30),
    }));
}

async function googleBooks(title: string, author: string, signal?: AbortSignal): Promise<Hit[]> {
  let q = `intitle:${title}`;
  if (author) q += `+inauthor:${author}`;
  const p = new URLSearchParams({ q, maxResults: '15', printType: 'books' });
  const res = await fetch(`https://www.googleapis.com/books/v1/volumes?${p}`, { signal });
  if (!res.ok) return [];
  const data = (await res.json()) as {
    items?: {
      volumeInfo?: {
        title?: string;
        authors?: string[];
        categories?: string[];
        language?: string;
        imageLinks?: { thumbnail?: string; smallThumbnail?: string };
      };
    }[];
  };
  return (data.items ?? []).flatMap((item) => {
    const v = item.volumeInfo;
    if (!v?.title) return [];
    const link = v.imageLinks?.thumbnail ?? v.imageLinks?.smallThumbnail;
    return [
      {
        title: v.title,
        authors: v.authors ?? [],
        coverUrl: link ? link.replace(/^http:/, 'https:').replace('&edge=curl', '') : null,
        german: v.language === 'de',
        penalty: 0.5,
        subjects: v.categories ?? [],
      },
    ];
  });
}

/** Wichtige Wörter des Titels (ohne „die“, „zu“, „der“ …) – macht die Suche tolerant für kleine Wörter. */
function keywords(title: string) {
  return normalize(title)
    .split(' ')
    .filter((w) => w.length >= 4);
}

// ---------- Suche ----------

export async function searchBook(title: string, author: string, signal?: AbortSignal): Promise<SearchResult> {
  const t = title.trim();
  const a = author.trim();
  if (t.length < 2) return { covers: [], suggestion: null, genre: null };

  const kw = keywords(t);
  const requests: Promise<Hit[]>[] = [
    // 1. genaue Suche nach Titel (+ Autor)
    openLibrary(a ? { title: t, author: a } : { title: t }, signal),
    // 2. nur wichtige Titelwörter – findet Treffer trotz Fehler in kleinen Wörtern oder im Autor
    kw.length ? openLibrary({ q: kw.join(' ') }, signal) : Promise.resolve([]),
    // 3. alle Werke des Autors – findet Treffer trotz Tippfehler im Titel
    a ? openLibrary({ author: a, limit: '100', sort: 'editions' }, signal) : Promise.resolve([]),
    googleBooks(t, a, signal),
  ];
  const settled = await Promise.allSettled(requests);
  const hits = settled.flatMap((r) => (r.status === 'fulfilled' ? r.value : []));

  const scored = hits
    .map((h) => ({ ...h, tSim: titleMatch(h.title, t), aSim: authorMatch(h.authors, a) }))
    .filter((h) => h.tSim >= SUGGEST_THRESHOLD && h.aSim >= 0.8);

  // Cover: passende Treffer, beste zuerst (deutsche Ausgaben bevorzugt)
  const covers = scored
    .filter((h) => h.coverUrl)
    .map((h, i) => ({ url: h.coverUrl!, score: h.tSim * 10 + h.aSim * 3 + (h.german ? 2 : 0) - h.penalty - i * 0.01 }))
    .sort((x, y) => y.score - x.score)
    .map((c) => c.url);

  // Genre: Schlagwörter der besten (bis zu 5) passenden Treffer
  const best = [...scored].sort((x, y) => y.tSim + y.aSim - (x.tSim + x.aSim)).slice(0, 5);
  const genre = bookGenreFromSubjects(best.flatMap((h) => h.subjects));

  return { covers: [...new Set(covers)].slice(0, MAX_RESULTS), suggestion: makeSuggestion(scored, t, a), genre };
}

function makeSuggestion(
  hits: (Hit & { tSim: number; aSim: number })[],
  title: string,
  author: string,
): BookSuggestion | null {
  const candidates = hits.filter((h) => h.aSim >= SUGGEST_THRESHOLD && h.authors.length > 0);
  if (!candidates.length) return null;

  // Bester Treffer: ähnlichster bereinigter Titel, dann Autor, dann deutsche Ausgabe
  const best = candidates
    .map((h) => ({ ...h, clean: cleanTitle(h.title), cleanSim: similarity(cleanTitle(h.title), title) }))
    .sort((x, y) => y.cleanSim - x.cleanSim || y.aSim - x.aSim || Number(y.german) - Number(x.german))[0];

  if (best.cleanSim < SUGGEST_THRESHOLD) return null;

  const bestAuthor = author
    ? best.authors.reduce((p, c) => (similarity(c, author) > similarity(p, author) ? c : p))
    : best.authors[0];

  const sameTitle = normalize(best.clean) === normalize(title);
  const sameAuthor = !author || wordsContained(author, bestAuthor);
  if (sameTitle && sameAuthor) return null;

  return { title: best.clean, author: author && sameAuthor ? author : bestAuthor };
}

/** Cover und Genre für die Hintergrund-Ergänzung im Speicher. */
export async function lookupBookExtras(title: string, author: string, signal?: AbortSignal) {
  const { covers, genre } = await searchBook(title, author, signal);
  return { coverUrl: covers[0] ?? null, genre };
}
