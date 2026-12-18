// Filmsuche über Wikidata (deutsche Titel, Regie, Jahr) und die englische Wikipedia (Kinoplakat).
// Kostenlos, ohne Schlüssel und für Browser freigegeben (origin=*).
import { normalize, similarity, stripArticle, titleMatch, SUGGEST_THRESHOLD } from './covers';

const MAX_RESULTS = 8;
const WIKIDATA = 'https://www.wikidata.org/w/api.php';
const WIKIPEDIA_EN = 'https://en.wikipedia.org/w/api.php';

/** Film, Spielfilm, Zeichentrickfilm, Animations-Spielfilm, Fernsehfilm */
const FILM_TYPES = ['Q11424', 'Q24869', 'Q202866', 'Q29168811', 'Q506240'];

export interface FilmSuggestion {
  title: string;
  director: string;
  year: string;
}

export interface FilmSearchResult {
  covers: string[];
  suggestion: FilmSuggestion | null;
}

interface Hit {
  /** Deutscher Titel (sonst englischer) */
  title: string;
  /** Englischer Titel, zum Vergleichen */
  altTitle: string;
  director: string;
  year: string;
  poster: string | null;
}

type Claim = { mainsnak?: { datavalue?: { value?: { id?: string; time?: string } } } };
type Entity = {
  labels?: Record<string, { value: string }>;
  claims?: Record<string, Claim[]>;
  sitelinks?: Record<string, { title: string }>;
};

async function api<T>(base: string, params: Record<string, string>, signal?: AbortSignal): Promise<T> {
  const res = await fetch(`${base}?${new URLSearchParams({ ...params, format: 'json', origin: '*' })}`, { signal });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as T;
}

function label(e: Entity | undefined) {
  return e?.labels?.de?.value ?? e?.labels?.en?.value ?? '';
}

/** Kinoplakate aus der englischen Wikipedia (dort sind sie als Bild der Filmseite hinterlegt). */
async function posters(titles: string[], signal?: AbortSignal): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  if (!titles.length) return map;
  const data = await api<{
    query?: {
      normalized?: { from: string; to: string }[];
      pages?: Record<string, { title: string; thumbnail?: { source: string } }>;
    };
  }>(
    WIKIPEDIA_EN,
    {
      action: 'query',
      prop: 'pageimages',
      piprop: 'thumbnail',
      pithumbsize: '600',
      pilicense: 'any',
      titles: titles.join('|'),
    },
    signal,
  );
  const renamed = new Map((data.query?.normalized ?? []).map((n) => [n.to, n.from]));
  for (const page of Object.values(data.query?.pages ?? {})) {
    if (!page.thumbnail?.source) continue;
    const url = page.thumbnail.source.split('?')[0];
    map.set(renamed.get(page.title) ?? page.title, url);
  }
  return map;
}

async function searchHits(title: string, signal?: AbortSignal): Promise<Hit[]> {
  const search = await api<{ query?: { search?: { title: string }[] } }>(
    WIKIDATA,
    {
      action: 'query',
      list: 'search',
      srsearch: `${title} haswbstatement:${FILM_TYPES.map((t) => `P31=${t}`).join('|')}`,
      srlimit: '10',
    },
    signal,
  );
  const ids = (search.query?.search ?? []).map((s) => s.title);
  if (!ids.length) return [];

  const { entities = {} } = await api<{ entities?: Record<string, Entity> }>(
    WIKIDATA,
    {
      action: 'wbgetentities',
      ids: ids.join('|'),
      props: 'claims|sitelinks|labels',
      languages: 'de|en',
      sitefilter: 'enwiki',
    },
    signal,
  );

  // Namen der Regisseur:innen nachladen
  const directorIds = [
    ...new Set(
      Object.values(entities).flatMap((e) => (e.claims?.P57 ?? []).map((c) => c.mainsnak?.datavalue?.value?.id ?? '')),
    ),
  ].filter(Boolean);
  const [people, images] = await Promise.all([
    directorIds.length
      ? api<{ entities?: Record<string, Entity> }>(
          WIKIDATA,
          { action: 'wbgetentities', ids: directorIds.slice(0, 50).join('|'), props: 'labels', languages: 'de|en' },
          signal,
        ).then((r) => r.entities ?? {})
      : Promise.resolve({} as Record<string, Entity>),
    posters(
      Object.values(entities)
        .map((e) => e.sitelinks?.enwiki?.title)
        .filter((t): t is string => !!t),
      signal,
    ).catch(() => new Map<string, string>()),
  ]);

  return ids
    .map((id) => entities[id])
    .filter((e): e is Entity => !!e && !!label(e))
    .map((e) => {
      const directors = (e.claims?.P57 ?? [])
        .map((c) => label(people[c.mainsnak?.datavalue?.value?.id ?? '']))
        .filter(Boolean);
      const date = e.claims?.P577?.[0]?.mainsnak?.datavalue?.value?.time ?? '';
      const enwiki = e.sitelinks?.enwiki?.title;
      return {
        title: label(e),
        altTitle: e.labels?.en?.value ?? enwiki ?? '',
        director: directors.join(', '),
        year: date.match(/^[+-]?(\d{4})/)?.[1] ?? '',
        poster: enwiki ? (images.get(enwiki) ?? null) : null,
      };
    });
}

/** Filmtitel vergleichen; „Herr der Ringe“ passt auch zu „Der Herr der Ringe: Die Gefährten“. */
function filmTitleMatch(found: string, wanted: string) {
  if (!found) return 0;
  const base = Math.max(titleMatch(found, wanted), similarity(stripArticle(found), stripArticle(wanted)));
  const f = stripArticle(found);
  const w = stripArticle(wanted);
  if (w.length >= 4 && f.includes(w)) return Math.max(base, 0.9);
  // Alle eingegebenen Wörter kommen im Titel vor: „Herr der Ringe Gefährten“ ≙ „… Ringe: Die Gefährten“
  const words = new Set(f.split(' '));
  const needed = w.split(' ').filter(Boolean);
  return needed.length >= 2 && needed.every((x) => words.has(x)) ? Math.max(base, 0.9) : base;
}

function directorMatch(found: string, wanted: string) {
  if (!wanted.trim()) return 1;
  // Mehrere Regisseur:innen („Lana Wachowski, Lilly Wachowski“): beste Übereinstimmung zählt
  return Math.max(
    0,
    ...found.split(',').map((name) => {
      const f = normalize(name);
      const w = normalize(wanted);
      const words = f.split(' ');
      const contained = w.split(' ').every((x) => words.includes(x));
      return Math.max(similarity(f, w), contained ? 0.95 : 0);
    }),
  );
}

export async function searchFilm(title: string, director: string, signal?: AbortSignal): Promise<FilmSearchResult> {
  const t = title.trim();
  const d = director.trim();
  if (t.length < 2) return { covers: [], suggestion: null };

  const scored = (await searchHits(t, signal))
    .map((h, i) => ({
      ...h,
      tSim: Math.max(filmTitleMatch(h.title, t), filmTitleMatch(h.altTitle, t)),
      dSim: directorMatch(h.director, d),
      i,
    }))
    .filter((h) => h.tSim >= SUGGEST_THRESHOLD && h.dSim >= 0.8);

  const score = (h: (typeof scored)[number]) => h.tSim * 10 + h.dSim * 3 - h.i * 0.01;
  const covers = scored
    .filter((h) => h.poster)
    .sort((x, y) => score(y) - score(x))
    .map((h) => h.poster!);

  return { covers: [...new Set(covers)].slice(0, MAX_RESULTS), suggestion: makeSuggestion(scored, t, d) };
}

function makeSuggestion(hits: (Hit & { tSim: number; dSim: number; i: number })[], title: string, director: string) {
  const best = hits
    .filter((h) => h.dSim >= SUGGEST_THRESHOLD)
    .map((h) => ({ ...h, exact: Math.max(similarity(h.title, title), similarity(h.altTitle, title)) }))
    // Bester Titeltreffer; bei Gleichstand der ähnlichste Wortlaut, dann die Suchreihenfolge
    .sort((x, y) => y.tSim - x.tSim || y.exact - x.exact || x.i - y.i)[0];
  if (!best || best.tSim < SUGGEST_THRESHOLD) return null;

  // Vorschlag, wenn sich der Titel unterscheidet oder Regie noch fehlt/abweicht
  const sameTitle = normalize(best.title) === normalize(title);
  const sameDirector = !!director && directorMatch(best.director, director) >= 0.95;
  if (sameTitle && (sameDirector || !best.director)) return null;
  return { title: best.title, director: sameDirector ? director : best.director, year: best.year };
}

export interface IdentifiedFilm extends FilmSuggestion {
  poster: string | null;
}

/**
 * Findet Filme zu unsicheren Texten (Texterkennung eines Covers, Produktname zu einem Barcode).
 * Jeder Kandidat wird gesucht; Ergebnis: passende Filme, bester zuerst, ohne Doppelte.
 */
export async function identifyFilm(candidates: string[], signal?: AbortSignal): Promise<IdentifiedFilm[]> {
  const found = new Map<string, IdentifiedFilm & { score: number }>();
  // Alle gelesenen Wörter: je mehr davon im Filmtitel stehen, desto wahrscheinlicher ist es der Film
  // („Harry Potter“ + „und der Halbblutprinz“ → „Harry Potter und der Halbblutprinz“, nicht „… Anniversary“)
  // Nur aussagekräftige Wörter (ab 4 Buchstaben, also ohne „und“, „der“, „the“), jedes nur einmal
  const seenWords = new Set(
    candidates.flatMap((c) => normalize(c).split(' ')).filter((w) => w.length >= 4),
  );
  const wordBonus = (title: string) => [...new Set(normalize(title).split(' '))].filter((w) => seenWords.has(w)).length;
  for (const candidate of candidates.slice(0, 5)) {
    const text = candidate.trim();
    if (text.length < 2) continue;
    const hits = await searchHits(text, signal).catch((e) => {
      if (signal?.aborted) throw e;
      return [] as Hit[];
    });
    hits.forEach((h, i) => {
      // Texterkennung ist ungenau: etwas großzügiger als bei getippten Titeln
      const sim = Math.max(filmTitleMatch(h.title, text), filmTitleMatch(h.altTitle, text));
      if (sim < 0.75) return;
      const key = `${normalize(h.title)}|${h.year}`;
      const score = sim * 10 + Math.max(wordBonus(h.title), wordBonus(h.altTitle)) * 2 - i * 0.1;
      if ((found.get(key)?.score ?? -1) >= score) return;
      found.set(key, { title: h.title, director: h.director, year: h.year, poster: h.poster, score });
    });
  }
  return [...found.values()]
    .sort((a, b) => b.score - a.score)
    .slice(0, 4)
    .map(({ score: _score, ...film }) => film);
}

/** Nur die Plakate (für die Hintergrundsuche im Speicher). */
export async function findPosters(title: string, director: string, signal?: AbortSignal) {
  return (await searchFilm(title, director, signal)).covers;
}
