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
  addedAt: string;
}

export type BookInput = Omit<Book, 'id' | 'addedAt'>;

export const STATUS_LABELS: Record<BookStatus, string> = {
  reading: 'Lese ich',
  read: 'Gelesen',
  wishlist: 'Wunschliste',
};

export const STATUS_ORDER: BookStatus[] = ['reading', 'read', 'wishlist'];
