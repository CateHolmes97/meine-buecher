import { router } from 'expo-router';

/** Zurück zur vorherigen Seite – oder zur Bücherliste, falls es keine gibt (z. B. per Link geöffnet). */
export function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}
