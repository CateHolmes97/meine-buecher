// Texterkennung im Browser mit Tesseract (kostenlos, läuft auf dem Gerät).
// Beim ersten Mal lädt Tesseract Programm und Sprachdaten (Deutsch + Englisch, einige MB) nach;
// danach liegen sie im Browser-Zwischenspeicher.
import type { Worker } from 'tesseract.js';

export const OCR_AVAILABLE = true;

/** Drehungen, die ausprobiert werden: normal, Hüllenrücken von unten/oben gelesen. */
export const OCR_ROTATIONS = [0, 90, 270] as const;
export type OcrRotation = (typeof OCR_ROTATIONS)[number];

interface Line {
  text: string;
  height: number;
  confidence: number;
}

type Bbox = { x0: number; y0: number; x1: number; y1: number };
type TLine = { text: string; bbox: Bbox; confidence: number };
type TData = { lines?: TLine[]; blocks?: { paragraphs?: { lines?: TLine[] }[] }[] | null };

function collectLines(data: TData): Line[] {
  const raw: TLine[] =
    data.lines ?? (data.blocks ?? []).flatMap((b) => (b.paragraphs ?? []).flatMap((p) => p.lines ?? []));
  return raw.map((l) => ({ text: l.text, height: l.bbox.y1 - l.bbox.y0, confidence: l.confidence }));
}

// ---------- Bild aufbereiten ----------

function loadImage(uri: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Foto konnte nicht geladen werden'));
    img.src = uri;
  });
}

/**
 * Für die Texterkennung vorbereiten: auf ~1600 px skalieren, drehen, Graustufen und Kontrast
 * strecken (die hellsten/dunkelsten 2 % werden zu Weiß/Schwarz).
 */
function prepare(img: HTMLImageElement, rotation: OcrRotation): HTMLCanvasElement {
  const scale = Math.min(2, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.round(img.naturalWidth * scale);
  const h = Math.round(img.naturalHeight * scale);
  const canvas = document.createElement('canvas');
  const sideways = rotation === 90 || rotation === 270;
  canvas.width = sideways ? h : w;
  canvas.height = sideways ? w : h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate((rotation * Math.PI) / 180);
  ctx.drawImage(img, -w / 2, -h / 2, w, h);

  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const px = image.data;
  const histogram = new Array<number>(256).fill(0);
  for (let i = 0; i < px.length; i += 4) {
    const g = Math.round(0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]);
    px[i] = g;
    histogram[g]++;
  }
  const total = px.length / 4;
  let lo = 0;
  let hi = 255;
  for (let acc = 0; lo < 255 && (acc += histogram[lo]) < total * 0.02; lo++);
  for (let acc = 0; hi > 0 && (acc += histogram[hi]) < total * 0.02; hi--);
  const range = Math.max(1, hi - lo);
  // Überwiegend dunkles Bild (helle Schrift auf dunklem Grund, typisch für DVD-Hüllen):
  // ins Negativ drehen, Tesseract liest dunkle Schrift auf hellem Grund deutlich besser.
  let sum = 0;
  for (let g = 0; g < 256; g++) sum += g * histogram[g];
  const invert = sum / total < 110;
  for (let i = 0; i < px.length; i += 4) {
    let v = Math.max(0, Math.min(255, ((px[i] - lo) * 255) / range));
    if (invert) v = 255 - v;
    px[i] = px[i + 1] = px[i + 2] = v;
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

// ---------- Text auswerten ----------

const SHORT_WORDS = new Set(['der', 'die', 'das', 'und', 'im', 'in', 'am', 'zu', 'von', 'the', 'of', 'and', 'a', 'to']);

/** Sieht ein Wort wie ein echtes Wort aus (und nicht wie Erkennungsmüll)? */
function isWordLike(word: string) {
  const w = word.toLowerCase();
  if (SHORT_WORDS.has(w)) return true;
  if (/^\d{1,4}$/.test(w)) return true; // „2“, „1999“
  return /^\p{L}[\p{L}'-]{2,}$/u.test(w) && /[aeiouäöüy]/.test(w);
}

/** Zeile säubern; nur Wörter, die nach echten Wörtern aussehen. */
function clean(text: string) {
  const words = text
    .replace(/[^\p{L}\p{N}\s'&-]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean);
  const good = words.filter(isWordLike);
  // Zeilen, die überwiegend aus Müll bestehen, ganz verwerfen
  if (!good.length || good.length < words.length * 0.5) return '';
  // Nur kurze Füllwörter („der die“) sind kein Titel
  if (good.every((w) => SHORT_WORDS.has(w.toLowerCase()))) return '';
  return good.join(' ');
}

let workerPromise: Promise<Worker> | null = null;
let progressHandler: ((p: number) => void) | undefined;

async function getWorker() {
  if (!workerPromise) {
    // Standard-Seitenaufteilung: liest Cover und Hüllenrücken zuverlässig
    // (der Modus für verstreuten Text fand im Test auf Hüllenrücken gar nichts)
    workerPromise = import('tesseract.js').then(({ createWorker }) =>
      createWorker(['deu', 'eng'], undefined, {
        logger: (m: { status: string; progress: number }) => {
          if (m.status === 'recognizing text') progressHandler?.(m.progress);
        },
      }),
    );
    workerPromise.catch(() => (workerPromise = null));
  }
  return workerPromise;
}

/**
 * Liefert mögliche Titel aus einem Foto (größte Schrift zuerst) und alle gelesenen Wörter
 * (zur Anzeige, falls nichts gefunden wird).
 */
export async function recognizeTitleCandidates(
  imageUri: string,
  onProgress?: (p: number) => void,
  rotation: OcrRotation = 0,
): Promise<{ candidates: string[]; rawText: string }> {
  const [worker, img] = await Promise.all([getWorker(), loadImage(imageUri)]);
  progressHandler = onProgress;
  const { data } = await worker.recognize(prepare(img, rotation), {}, { blocks: true, text: true });
  const all = collectLines(data as unknown as TData);
  const rawText = all
    .map((l) => l.text.trim())
    .filter(Boolean)
    .join(' · ');

  const lines = all
    .filter((l) => l.confidence >= 30)
    .map((l) => ({ ...l, text: clean(l.text) }))
    .filter((l) => l.text.length >= 3);

  // Größte Schrift zuerst (Titel), bei gleicher Größe die sicherer erkannte
  const ranked = [...lines].sort((a, b) => b.height * (b.confidence / 100) - a.height * (a.confidence / 100));
  const candidates: string[] = [];
  const add = (t: string) => {
    const c = t.trim();
    if (c.length >= 3 && !candidates.includes(c)) candidates.push(c);
  };
  ranked.slice(0, 4).forEach((l) => add(l.text));
  // Titel über zwei Zeilen („Der Herr der Ringe“ / „Die Gefährten“), in beiden Reihenfolgen
  if (ranked.length >= 2) {
    add(`${ranked[0].text} ${ranked[1].text}`);
    add(`${ranked[1].text} ${ranked[0].text}`);
  }
  return { candidates: candidates.slice(0, 6), rawText };
}
