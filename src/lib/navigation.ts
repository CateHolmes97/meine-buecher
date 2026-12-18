import { router, type Href } from 'expo-router';

/** Zurück zur vorherigen Seite – oder zur Liste, falls es keine gibt (z. B. per Link geöffnet). */
// '/' ist die Bücherliste ((tabs)/index); die erzeugten Routen-Typen führen sie nur als '/index'.
export function goBack(fallback: Href = '/' as Href) {
  if (router.canGoBack()) router.back();
  else router.replace(fallback);
}
