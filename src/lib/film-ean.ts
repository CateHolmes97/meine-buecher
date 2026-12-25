// DVD-/Blu-ray-Barcode (EAN) → Film.
// Produktnamen kommen von UPCitemdb (optional zusätzlich opengtindb) über einen kleinen
// Vermittlungsdienst auf Vercel (Ordner ean-proxy/). Dessen Adresse steht in EXPO_PUBLIC_EAN_PROXY_URL.
// Ohne Vermittlungsdienst wird nur der Barcode übernommen; Titel kommt dann per Eingabe oder Foto.
import { FriendlyError } from './errors';
import { identifyFilm } from './movies';
import type { FilmFormat } from './types';

export const EAN_PROXY_URL = process.env.EXPO_PUBLIC_EAN_PROXY_URL ?? '';

export function cleanEan(raw: string) {
  const digits = raw.replace(/\D/g, '');
  return digits.length === 12 ? `0${digits}` : digits; // UPC-A → EAN-13
}

export function isValidEan(raw: string) {
  const s = cleanEan(raw);
  if (!/^\d{13}$/.test(s)) return false;
  const sum = s
    .slice(0, 12)
    .split('')
    .reduce((acc, c, i) => acc + Number(c) * (i % 2 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === Number(s[12]);
}

export interface EanFilm {
  ean: string;
  /** Leer, wenn der Barcode nicht nachgeschlagen werden konnte */
  title: string;
  director: string;
  year: string;
  format: FilmFormat;
  coverUrl: string | null;
  /** Genre aus Wikidata; null = unbekannt */
  genre: string | null;
}

function detectFormat(text: string): FilmFormat {
  const t = text.toLowerCase();
  if (/\b(4k|uhd|ultra hd)\b/.test(t)) return 'uhd';
  if (/blu-?ray|\bbd\b/.test(t)) return 'bluray';
  return 'dvd';
}

/** Produktname aus dem Handel bereinigen: „Matrix [Blu-ray] (Special Edition)“ → „Matrix“ */
function cleanProductTitle(raw: string) {
  return raw
    // Händler-Zusätze nach „|“ weglassen: „Harry Potter … (einzel-dvd) | Dvd | Condition Very Good“
    .split('|')[0]
    .replace(/\[[^\]]*\]|\([^)]*\)/g, ' ')
    .replace(
      /\b(dvd|blu-?ray|4k|uhd|ultra hd|steelbook|special edition|collector'?s edition|limited edition|extended( edition)?|director'?s cut|kinofassung|widescreen|2 dvds?|\d+ discs?|fsk \d+)\b/gi,
      ' ',
    )
    .replace(/\s*[-–|,:/]\s*$/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

interface ProxyProduct {
  name?: string;
  detailname?: string;
}

/** Schlägt den Barcode nach. `null` = unbekannt. Wirft bei Netzwerkfehlern. */
export async function lookupFilmEan(raw: string, signal?: AbortSignal): Promise<EanFilm | null> {
  const ean = cleanEan(raw);
  const empty: EanFilm = { ean, title: '', director: '', year: '', format: 'dvd', coverUrl: null, genre: null };
  if (!EAN_PROXY_URL) return empty;

  const res = await fetch(`${EAN_PROXY_URL}?ean=${ean}`, { signal });
  if (res.status === 404) return null;
  if (res.status === 429) {
    throw new FriendlyError(
      'Die Barcode-Datenbank hat ihr Tageslimit erreicht. Morgen geht es wieder – bis dahin Titel eintippen oder das Cover fotografieren.',
    );
  }
  if (!res.ok) throw new Error(`Barcode-Suche: HTTP ${res.status}`);
  const product = (await res.json()) as ProxyProduct;
  const names = [product.detailname, product.name].filter((n): n is string => !!n?.trim());
  if (!names.length) return null;

  const format = detectFormat(names.join(' '));
  const cleaned = [...new Set(names.map(cleanProductTitle).filter(Boolean))];
  const [best] = await identifyFilm(cleaned, signal).catch((e) => {
    if (signal?.aborted) throw e;
    return [];
  });

  return {
    ean,
    title: best?.title ?? cleaned[0] ?? names[0],
    director: best?.director ?? '',
    year: best?.year ?? '',
    format,
    coverUrl: best?.poster ?? null,
    genre: best?.genre ?? null,
  };
}
