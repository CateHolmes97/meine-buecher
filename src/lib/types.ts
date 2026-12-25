export type BookStatus = 'wishlist' | 'reading' | 'read';

export interface Book {
  id: string;
  title: string;
  author: string;
  status: BookStatus;
  /** 0 = nicht bewertet, sonst 1–5 Sterne */
  rating: number;
  notes: string;
  /**
   * URL des Covers.
   * undefined = noch nicht gesucht, null = bewusst/kein Cover → gestaltetes Ersatzcover.
   */
  coverUrl?: string | null;
  /** ISBN, falls per Barcode gescannt oder eingegeben */
  isbn?: string;
  /** Genre (z. B. „Fantasy“). undefined = noch nicht gesucht, null = unbekannt */
  genre?: string | null;
  /** Selbst gewähltes Regal; leer = Regal des Genres */
  shelf?: string;
  addedAt: string;
}

export type BookInput = Omit<Book, 'id' | 'addedAt'>;

export const STATUS_LABELS: Record<BookStatus, string> = {
  reading: 'Lese ich',
  read: 'Gelesen',
  wishlist: 'Wunschliste',
};

export const STATUS_ORDER: BookStatus[] = ['reading', 'read', 'wishlist'];

// ---------- Filme / DVDs ----------

export type FilmStatus = 'toWatch' | 'watched' | 'wishlist';
export type FilmFormat = 'dvd' | 'bluray' | 'uhd' | 'digital';

export interface Film {
  id: string;
  title: string;
  /** Regie */
  director: string;
  /** Erscheinungsjahr, z. B. „1999“ */
  year: string;
  format: FilmFormat;
  status: FilmStatus;
  /** 0 = nicht bewertet, sonst 1–5 Sterne */
  rating: number;
  notes: string;
  /** Poster/Cover. undefined = noch nicht gesucht, null = gestaltetes Ersatzcover */
  coverUrl?: string | null;
  /** EAN-Barcode der DVD/Blu-ray, falls gescannt */
  ean?: string;
  /** Genre (z. B. „Fantasy“). undefined = noch nicht gesucht, null = unbekannt */
  genre?: string | null;
  /** Selbst gewähltes Regal; leer = Regal des Genres */
  shelf?: string;
  addedAt: string;
}

export type FilmInput = Omit<Film, 'id' | 'addedAt'>;

export const FILM_STATUS_LABELS: Record<FilmStatus, string> = {
  toWatch: 'Noch ansehen',
  watched: 'Gesehen',
  wishlist: 'Wunschliste',
};

export const FILM_STATUS_ORDER: FilmStatus[] = ['toWatch', 'watched', 'wishlist'];

export const FILM_FORMAT_LABELS: Record<FilmFormat, string> = {
  dvd: 'DVD',
  bluray: 'Blu-ray',
  uhd: '4K UHD',
  digital: 'Digital',
};

export const FILM_FORMAT_ORDER: FilmFormat[] = ['dvd', 'bluray', 'uhd', 'digital'];
