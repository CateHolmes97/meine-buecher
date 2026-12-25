// Gemeinsame Logik der Formulare: Cover/Poster automatisch suchen, auswählen, Vorschläge anbieten.
import { useEffect, useRef, useState } from 'react';

export interface CoverSearchResult<S> {
  covers: string[];
  suggestion: S | null;
  /** Erkanntes Genre; null = unbekannt */
  genre?: string | null;
}

interface Options<S> {
  /** Suchbegriffe (z. B. Titel und Autor); bei jeder Änderung wird neu gesucht */
  title: string;
  subtitle: string;
  /** Cover beim Öffnen des Formulars (bestehender Eintrag oder Barcode-Scan) */
  initialCover: string | null | undefined;
  /** true bei bestehendem Eintrag: Cover erst nach Änderung von Titel/Untertitel automatisch wechseln */
  editing: boolean;
  search: (title: string, subtitle: string, signal: AbortSignal) => Promise<CoverSearchResult<S>>;
}

export function useCoverSearch<S>({ title, subtitle, initialCover, editing, search }: Options<S>) {
  const [coverUrl, setCoverUrl] = useState<string | null | undefined>(initialCover);
  // Ergebnis der letzten Suche, mit dem Suchbegriff, zu dem es gehört
  const [result, setResult] = useState<(CoverSearchResult<S> & { key: string }) | null>(null);
  const [dismissed, setDismissed] = useState<string[]>([]);

  const active = title.trim().length >= 2;
  const key = `${title}\u0000${subtitle}`;
  const searching = active && result?.key !== key;

  // Neuer Eintrag: gefundenes Cover automatisch übernehmen, bis selbst eins gewählt wurde.
  const autoPick = useRef(initialCover === undefined);
  const firstSearch = useRef(true);

  useEffect(() => {
    if (firstSearch.current) firstSearch.current = false;
    else if (editing) autoPick.current = true;
    if (!active) return;

    const controller = new AbortController();
    const timer = setTimeout(() => {
      search(title, subtitle, controller.signal)
        .then(({ covers, suggestion, genre }) => {
          setResult({ key, covers, suggestion, genre });
          if (autoPick.current) setCoverUrl(covers[0] ?? null);
        })
        .catch(() => {
          if (!controller.signal.aborted) setResult({ key, covers: [], suggestion: null, genre: undefined });
        });
    }, 600);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
    // Nur bei geänderten Suchbegriffen neu suchen
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  // Das ursprüngliche Cover (z. B. aus dem Barcode-Scan) bleibt immer wählbar
  const found = active ? (result?.covers ?? []) : [];
  const candidates = initialCover ? [initialCover, ...found.filter((c) => c !== initialCover)] : found;

  const suggestion = active && result?.key === key ? result.suggestion : null;
  const suggestionKey = suggestion ? JSON.stringify(suggestion) : '';

  return {
    coverUrl,
    candidates,
    searching,
    /** Genre zum aktuellen Suchbegriff; undefined = (noch) nicht bekannt */
    genre: active && result?.key === key ? result.genre : undefined,
    pickCover: (url: string | null) => {
      autoPick.current = false;
      setCoverUrl(url);
    },
    /** Cover zum Speichern: noch während der Suche → undefined, dann sucht der Speicher weiter */
    coverForSave: () => (searching && autoPick.current ? undefined : coverUrl),
    suggestion: suggestion && !dismissed.includes(suggestionKey) ? suggestion : null,
    dismissSuggestion: () => setDismissed((d) => [...d, suggestionKey]),
    /** Nach dem Übernehmen ausblenden (die neue Suche liefert ggf. einen neuen Vorschlag) */
    clearSuggestion: () => setDismissed((d) => [...d, suggestionKey]),
  };
}
