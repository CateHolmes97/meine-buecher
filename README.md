# Bücher

iPhone-App zum Verwalten der eigenen Bücher und Filme (DVD, Blu-ray, 4K, digital),
gebaut mit Expo (React Native) und Expo Router. Unten wechselt man per Tab zwischen
**Bücher** und **Filme**.

## Funktionen

### Filme
- Filme mit Titel, Regie, Jahr, Format (DVD, Blu-ray, 4K UHD, Digital), Status
  (**Noch ansehen**, **Gesehen**, **Wunschliste**), Sternen und Notizen erfassen
- Regie, Jahr und Kinoplakat werden automatisch über Wikidata und die englische Wikipedia
  gesucht; deutsche Titel werden erkannt, Tippfehler und Kurzformen („Herr der Ringe
  Gefährten“) führen zum Vorschlag „Meinten Sie vielleicht …?“
- Kein DVD-Barcode-Scan: Es gibt keine kostenlose, für Web-Apps freigegebene
  Barcode-Datenbank für Filme

### Bücher

- Bücher mit Titel, Autor:in, Status, 1–5 Sternen und Notizen erfassen
- Status: **Lese ich**, **Gelesen**, **Wunschliste**, oben in der Liste filterbar
- Bücher bearbeiten und löschen
- Bücherregal-Ansicht mit Covern; Cover werden automatisch über Open Library und Google Books gesucht
  (bis zu 8 Vorschläge zur Auswahl). Ohne Treffer wird ein eigenes Cover gestaltet.
- Tippfehler-Hilfe: „Meinten Sie vielleicht … von …?“ ab 90 % Ähnlichkeit
- ISBN-Barcode-Scan mit der iPhone-Kamera (oder ISBN eintippen): Titel, Autor und Cover
  werden über Open Library (ersatzweise Google Books) automatisch ausgefüllt
- Daten bleiben lokal auf dem Gerät gespeichert (`expo-sqlite/kv-store`, im Web `localStorage`)

## Auf dem iPhone testen (ohne Mac)

1. Auf dem iPhone die App **Expo Go** aus dem App Store installieren.
2. Am PC im Projektordner starten:
   ```powershell
   npx expo start
   ```
3. Den angezeigten QR-Code mit der iPhone-Kamera scannen. Die App öffnet sich in Expo Go.
   PC und iPhone müssen im selben WLAN sein. Wenn das nicht klappt: `npx expo start --tunnel`.

## Im Browser ansehen

```powershell
npx expo start --web
```

## Prüfen

```powershell
npm run typecheck
npx expo-doctor
```

## Web-App: https://cateholmes97.github.io/meine-buecher/

Die App wird bei jedem Push auf `master` automatisch über GitHub Actions gebaut und auf
GitHub Pages veröffentlicht (`.github/workflows/pages.yml`). Nach 2–3 Minuten ist die neue
Version online.

Auf dem iPhone: Adresse in **Safari** öffnen → Teilen-Symbol → **Zum Home-Bildschirm**.

## Alternative: Expo Hosting

Die App lässt sich als Web-App (PWA) über Expo Hosting veröffentlichen und dann
in Safari zum Home-Bildschirm hinzufügen – mit eigenem Symbol und ohne Browserleiste.

Einmalig: kostenloses Konto auf https://expo.dev anlegen und anmelden:

```powershell
npx eas-cli@latest login
```

Veröffentlichen (auch für jedes spätere Update):

```powershell
npm run web:deploy
```

Beim ersten Mal fragt der Befehl, ob ein Expo-Projekt angelegt werden soll, und nach
einem Namen für die Adresse. Danach erscheint die Adresse, z. B. `https://buecher.expo.app`.

Auf dem iPhone: Adresse in **Safari** öffnen → Teilen-Symbol → **Zum Home-Bildschirm**.

Hinweise zur Web-App:
- Daten liegen im Speicher dieser Web-App auf dem iPhone (nicht in der Cloud). Sie sind
  getrennt von Expo Go und von Safari-Tabs.
- Der Barcode-Scan nutzt im Browser eine eingebaute Erkennung; die ISBN lässt sich
  immer auch eintippen.

Lokal testen, wie es veröffentlicht aussieht:

```powershell
npm run web:build
npx expo serve
```

## Für den App Store bauen

Das geht ohne Mac über EAS Build in der Cloud. Dafür brauchst du ein Apple-Developer-Konto (99 $/Jahr):

```powershell
npx eas-cli@latest build --platform ios
```

## Projektaufbau

```
src/app/            Bildschirme (Expo Router)
  _layout.tsx       Navigation
  index.tsx         Bücherliste mit Filter
  book/new.tsx      Neues Buch (Modal)
  book/[id].tsx     Buch bearbeiten / löschen
src/components/     BookForm, StarRating, StatusPicker
src/lib/            Datenspeicher, Typen, Farben
```
