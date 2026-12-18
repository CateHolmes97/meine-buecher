// Texterkennung von Fotos. Auf iPhone/Android (Expo Go) nicht verfügbar;
// die Web-App nutzt ocr.web.ts (Tesseract, läuft direkt im Browser).

export const OCR_AVAILABLE = false;

export const OCR_ROTATIONS = [0, 90, 270] as const;
export type OcrRotation = (typeof OCR_ROTATIONS)[number];

/** Liefert mögliche Titel (größte Schrift zuerst) und den gesamten gelesenen Text. */
export async function recognizeTitleCandidates(
  _imageUri: string,
  _onProgress?: (progress: number) => void,
  _rotation: OcrRotation = 0,
): Promise<{ candidates: string[]; rawText: string }> {
  throw new Error('Texterkennung ist nur in der Web-App verfügbar.');
}
