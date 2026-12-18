// Texterkennung im Browser mit Tesseract (kostenlos, läuft auf dem Gerät).
// Beim ersten Mal lädt Tesseract Programm und Sprachdaten (Deutsch + Englisch, einige MB) nach;
// danach liegen sie im Browser-Zwischenspeicher.

export const OCR_AVAILABLE = true;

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
  return raw.map((l) => ({
    text: l.text,
    // Bei hochkant (Hüllenrücken) ist die Breite die Schrifthöhe
    height: Math.min(l.bbox.y1 - l.bbox.y0, l.bbox.x1 - l.bbox.x0),
    confidence: l.confidence,
  }));
}

/** Zeile säubern: Sonderzeichen-Müll entfernen, sinnvolle Wörter behalten. */
function clean(text: string) {
  return text
    .replace(/[^\p{L}\p{N}\s:'&!?.,-]/gu, ' ')
    .split(/\s+/)
    .filter((w) => /\p{L}{2,}|\p{N}{1,4}/u.test(w))
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}

let workerPromise: Promise<import('tesseract.js').Worker> | null = null;
let progressHandler: ((p: number) => void) | undefined;

async function getWorker(onProgress?: (p: number) => void) {
  if (!workerPromise) {
    workerPromise = import('tesseract.js').then(({ createWorker }) =>
      createWorker(['deu', 'eng'], undefined, {
        logger: (m: { status: string; progress: number }) => {
          if (m.status === 'recognizing text') progressHandler?.(m.progress);
        },
      }),
    );
    workerPromise.catch(() => (workerPromise = null));
  }
  progressHandler = onProgress;
  return workerPromise;
}

/** Liefert mögliche Titel aus einem Foto (größte Schrift zuerst). */
export async function recognizeTitleCandidates(imageUri: string, onProgress?: (p: number) => void): Promise<string[]> {
  const worker = await getWorker(onProgress);
  const { data } = await worker.recognize(imageUri, { rotateAuto: true }, { blocks: true, text: true });
  const lines = collectLines(data as unknown as TData)
    .map((l) => ({ ...l, text: clean(l.text) }))
    .filter((l) => l.text.length >= 2 && l.confidence >= 40);

  // Größte Schrift zuerst; Titel stehen meist am größten auf dem Cover
  const byHeight = [...lines].sort((a, b) => b.height - a.height);
  const candidates: string[] = [];
  const add = (t: string) => {
    const c = t.trim();
    if (c.length >= 2 && !candidates.includes(c)) candidates.push(c);
  };
  byHeight.slice(0, 3).forEach((l) => add(l.text));
  // Titel über zwei Zeilen („Der Herr der Ringe“ / „Die Gefährten“)
  if (byHeight.length >= 2) {
    add(`${byHeight[0].text} ${byHeight[1].text}`);
    add(`${byHeight[1].text} ${byHeight[0].text}`);
  }
  return candidates;
}
