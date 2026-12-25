// ISBN prüfen und Buchdaten dazu nachschlagen (Open Library, DNB, ersatzweise Google Books).
import { bookGenreFromSubjects } from './genres';

export interface IsbnBook {
  isbn: string;
  title: string;
  author: string;
  coverUrl: string | null;
  /** Genre aus Schlagwörtern; null = unbekannt */
  genre: string | null;
}

/** Nur Ziffern (und X bei ISBN-10) behalten. */
export function cleanIsbn(raw: string) {
  return raw.toUpperCase().replace(/[^0-9X]/g, '');
}

/** Prüft ISBN-10 bzw. ISBN-13 (Buch-EAN, beginnt mit 978/979) samt Prüfziffer. */
export function isValidIsbn(raw: string) {
  const s = cleanIsbn(raw);
  if (/^\d{13}$/.test(s)) {
    if (!/^97[89]/.test(s)) return false;
    const sum = s
      .slice(0, 12)
      .split('')
      .reduce((acc, d, i) => acc + Number(d) * (i % 2 ? 3 : 1), 0);
    return (10 - (sum % 10)) % 10 === Number(s[12]);
  }
  if (/^\d{9}[\dX]$/.test(s)) {
    const sum = s.split('').reduce((acc, c, i) => acc + (c === 'X' ? 10 : Number(c)) * (10 - i), 0);
    return sum % 11 === 0;
  }
  return false;
}

async function fromOpenLibrary(isbn: string, signal?: AbortSignal): Promise<IsbnBook | null> {
  const res = await fetch(`https://openlibrary.org/api/books?bibkeys=ISBN:${isbn}&format=json&jscmd=data`, {
    signal,
  });
  if (!res.ok) return null;
  const data = (await res.json()) as Record<
    string,
    {
      title?: string;
      authors?: { name?: string }[];
      cover?: { large?: string; medium?: string };
      subjects?: { name?: string }[];
    }
  >;
  const book = data[`ISBN:${isbn}`];
  if (!book?.title) return null;
  return {
    isbn,
    title: book.title,
    author: (book.authors ?? [])
      .map((a) => a.name)
      .filter(Boolean)
      .join(', '),
    coverUrl: book.cover?.large ?? book.cover?.medium ?? null,
    genre: bookGenreFromSubjects((book.subjects ?? []).map((s) => s.name ?? '')),
  };
}

async function fromGoogleBooks(isbn: string, signal?: AbortSignal): Promise<IsbnBook | null> {
  const res = await fetch(`https://www.googleapis.com/books/v1/volumes?q=isbn:${isbn}`, { signal });
  if (!res.ok) return null;
  const data = (await res.json()) as {
    items?: {
      volumeInfo?: { title?: string; authors?: string[]; categories?: string[]; imageLinks?: { thumbnail?: string } };
    }[];
  };
  const v = data.items?.[0]?.volumeInfo;
  if (!v?.title) return null;
  const thumb = v.imageLinks?.thumbnail;
  return {
    isbn,
    title: v.title,
    author: (v.authors ?? []).join(', '),
    coverUrl: thumb ? thumb.replace(/^http:/, 'https:').replace('&edge=curl', '') : null,
    genre: bookGenreFromSubjects(v.categories ?? []),
  };
}

// ---------- Deutsche Nationalbibliothek (DNB) ----------
// Kennt praktisch alle deutschsprachigen Bücher. Kostenlos, ohne Schlüssel.
// Antwort ist MARC21-XML; React Native hat keinen XML-Parser, daher gezielte reguläre Ausdrücke.

function decodeXml(s: string) {
  return s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/[\u0098\u009c]/g, '') // MARC-Sortiermarken um Artikel („¬Der¬ Steppenwolf“)
    .normalize('NFC')
    .trim();
}

/** Erstes Unterfeld `code` des MARC-Feldes `tag`. */
function marcField(xml: string, tag: string, code: string) {
  const field = xml.match(new RegExp(`<datafield tag="${tag}"[^>]*>([\\s\\S]*?)</datafield>`));
  const sub = field?.[1].match(new RegExp(`<subfield code="${code}">([\\s\\S]*?)</subfield>`));
  return sub ? decodeXml(sub[1]) : '';
}

/** Alle Unterfelder `code` aller MARC-Felder `tag` (z. B. Schlagwörter). */
function marcAll(xml: string, tag: string, code: string) {
  const out: string[] = [];
  for (const field of xml.matchAll(new RegExp(`<datafield tag="${tag}"[^>]*>([\\s\\S]*?)</datafield>`, 'g'))) {
    for (const sub of field[1].matchAll(new RegExp(`<subfield code="${code}">([\\s\\S]*?)</subfield>`, 'g'))) {
      out.push(decodeXml(sub[1]));
    }
  }
  return out;
}

/** „Verne, Jules“ → „Jules Verne“ */
function flipName(name: string) {
  const m = name.match(/^([^,]+),\s*(.+)$/);
  return m ? `${m[2]} ${m[1]}` : name;
}

async function fromDnb(isbn: string, signal?: AbortSignal): Promise<IsbnBook | null> {
  const params = new URLSearchParams({
    version: '1.1',
    operation: 'searchRetrieve',
    query: `num=${isbn}`,
    recordSchema: 'MARC21-xml',
    maximumRecords: '1',
  });
  const res = await fetch(`https://services.dnb.de/sru/dnb?${params}`, { signal });
  if (!res.ok) return null;
  const xml = await res.text();
  if (!/<numberOfRecords>[1-9]/.test(xml)) return null;

  const title = marcField(xml, '245', 'a').replace(/\s*[/:;]\s*$/, '');
  if (!title) return null;
  // Autor aus Feld 100; sonst aus der Verantwortlichkeitsangabe (245 $c, Teil vor „;“)
  const author = flipName(marcField(xml, '100', 'a')) || marcField(xml, '245', 'c').split(';')[0].trim();

  // Kein Cover von der DNB: deren Bildserver ist gegen automatische Zugriffe gesperrt.
  // Das Formular sucht das Cover anschließend automatisch über Titel und Autor.
  // Genre aus Schlagwörtern (650 Sachschlagwort, 655 Form/Genre, 689 Schlagwortkette)
  const subjects = [...marcAll(xml, '650', 'a'), ...marcAll(xml, '655', 'a'), ...marcAll(xml, '689', 'a')];
  return { isbn, title, author, coverUrl: null, genre: bookGenreFromSubjects(subjects) };
}

/** Sucht ein Buch zur ISBN. `null` = unbekannt. Wirft bei Netzwerkfehlern. */
export async function lookupIsbn(raw: string, signal?: AbortSignal): Promise<IsbnBook | null> {
  const isbn = cleanIsbn(raw);
  const safe = <T,>(p: Promise<T>) =>
    p.catch((e) => {
      if (signal?.aborted) throw e;
      return null;
    });

  // Open Library und DNB parallel; Google Books nur, wenn beide nichts haben
  const [ol, dnb] = await Promise.all([safe(fromOpenLibrary(isbn, signal)), safe(fromDnb(isbn, signal))]);

  // Deutsche ISBN (978-3 …): DNB-Daten sind dort am genauesten
  const german = /^(9783|3)/.test(isbn);
  const primary = german ? (dnb ?? ol) : (ol ?? dnb);
  if (primary) {
    const other = primary === dnb ? ol : dnb;
    return {
      ...primary,
      author: primary.author || other?.author || '',
      genre: primary.genre ?? other?.genre ?? null,
      // Cover genau dieser Ausgabe (Open Library); sonst sucht das Formular per Titel
      coverUrl: ol?.coverUrl ?? null,
    };
  }

  const gb = await fromGoogleBooks(isbn, signal).catch(() => null);
  return gb;
}
