// Texterkennung von Fotos. Auf iPhone/Android (Expo Go) nicht verfügbar;
// die Web-App nutzt ocr.web.ts (Tesseract, läuft direkt im Browser).

export const OCR_AVAILABLE = false;

/** Liefert mögliche Titel (größte Schrift zuerst). */
export async function recognizeTitleCandidates(
  _imageUri: string,
  _onProgress?: (progress: number) => void,
): Promise<string[]> {
  throw new Error('Texterkennung ist nur in der Web-App verfügbar.');
}
