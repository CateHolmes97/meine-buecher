// Sucht passende Buchcover automatisch über Open Library und Google Books.
// Beide Dienste sind kostenlos und brauchen keinen API-Schlüssel.
// (Google Books hat ohne Schlüssel ein knappes, geteiltes Tageslimit – dann zählt nur Open Library.)

const MAX_RESULTS = 8;

interface Candidate {
  url: string;
  score: number;
}

function normalize(s: string) {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9ß ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Wie gut passt der gefundene Titel zum gesuchten? Exakt > beginnt damit > enthält. */
function titleScore(found: string | undefined, wanted: string) {
  if (!found) return 0;
  const f = normalize(found);
  const w = normalize(wanted);
  if (f === w) return 3;
  if (f.startsWith(w)) return 2;
  if (f.includes(w)) return 1;
  return 0;
}

async function fromOpenLibrary(title: string, author: string, signal?: AbortSignal): Promise<Candidate[]> {
  const params = new URLSearchParams({ title, limit: '20', lang: 'de', fields: 'title,cover_i,language' });
  if (author) params.set('author', author);
  const res = await fetch(`https://openlibrary.org/search.json?${params}`, { signal });
  if (!res.ok) return [];
  const data = (await res.json()) as { docs?: { title?: string; cover_i?: number; language?: string[] }[] };
  return (data.docs ?? [])
    .filter((d) => typeof d.cover_i === 'number' && d.cover_i > 0)
    .map((d, i) => ({
      url: `https://covers.openlibrary.org/b/id/${d.cover_i}-L.jpg`,
      score:
        titleScore(d.title, title) * 10 +
        (d.language?.length === 1 && d.language[0] === 'ger' ? 3 : 0) -
        i * 0.1, // Originalreihenfolge als Gleichstand-Brecher
    }));
}

async function fromGoogleBooks(title: string, author: string, signal?: AbortSignal): Promise<Candidate[]> {
  let q = `intitle:${title}`;
  if (author) q += `+inauthor:${author}`;
  const params = new URLSearchParams({ q, maxResults: '15', printType: 'books' });
  const res = await fetch(`https://www.googleapis.com/books/v1/volumes?${params}`, { signal });
  if (!res.ok) return [];
  const data = (await res.json()) as {
    items?: {
      volumeInfo?: {
        title?: string;
        language?: string;
        imageLinks?: { thumbnail?: string; smallThumbnail?: string };
      };
    }[];
  };
  return (data.items ?? []).flatMap((item, i) => {
    const v = item.volumeInfo;
    const link = v?.imageLinks?.thumbnail ?? v?.imageLinks?.smallThumbnail;
    if (!link) return [];
    return [
      {
        url: link.replace(/^http:/, 'https:').replace('&edge=curl', ''),
        // Google-Bilder sind kleiner → leicht hinter gleich guten Open-Library-Treffern
        score: titleScore(v?.title, title) * 10 + (v?.language === 'de' ? 3 : 0) - 1 - i * 0.1,
      },
    ];
  });
}

/** Liefert eine Liste möglicher Cover-URLs (beste zuerst). Leere Liste = nichts gefunden. */
export async function findCovers(title: string, author: string, signal?: AbortSignal): Promise<string[]> {
  const t = title.trim();
  const a = author.trim();
  if (t.length < 2) return [];

  const results = await Promise.allSettled([fromOpenLibrary(t, a, signal), fromGoogleBooks(t, a, signal)]);
  const all = results.flatMap((r) => (r.status === 'fulfilled' ? r.value : []));
  all.sort((x, y) => y.score - x.score);
  return [...new Set(all.map((c) => c.url))].slice(0, MAX_RESULTS);
}
