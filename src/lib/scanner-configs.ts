import type { BarcodeConfig } from '@/components/BarcodeScanner';

import { cleanIsbn, isValidIsbn, lookupIsbn, type IsbnBook } from './isbn';

export const ISBN_SCANNER: BarcodeConfig<IsbnBook> = {
  codeName: 'ISBN',
  itemName: 'Buch',
  manualFields: 'Titel und Autor',
  cameraHint: 'Halte den Barcode auf der Buchrückseite in den Rahmen',
  placeholder: '978-3-…',
  barcodeTypes: ['ean13'],
  clean: cleanIsbn,
  validate: isValidIsbn,
  lookup: lookupIsbn,
};
