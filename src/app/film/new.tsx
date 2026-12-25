import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, Platform } from 'react-native';

import { BarcodeScanner, type BarcodeConfig } from '@/components/BarcodeScanner';
import { FilmForm } from '@/components/FilmForm';
import { cleanEan, isValidEan, lookupFilmEan, type EanFilm } from '@/lib/film-ean';
import { useFilms } from '@/lib/films-store';
import { goBack } from '@/lib/navigation';
import type { Film, FilmInput } from '@/lib/types';

type ScanResult = EanFilm & { existing?: Film };

export default function NewFilmScreen() {
  const { films, addFilm, shelves } = useFilms();
  // /film/new?scan=1 öffnet direkt den Scanner (Barcode-Knopf in der Filmliste)
  const { scan } = useLocalSearchParams<{ scan?: string }>();
  const [scanning, setScanning] = useState(scan === '1');
  // Vorbefüllung aus dem Scan; `version` erzwingt ein neues Formular mit den Daten
  const [prefill, setPrefill] = useState<{ version: number; data?: Partial<FilmInput> }>({ version: 0 });

  const config = useMemo<BarcodeConfig<ScanResult>>(
    () => ({
      codeName: 'EAN',
      itemName: 'Film',
      manualFields: 'Titel und Regie',
      cameraHint: 'Halte den Barcode auf der Rückseite der DVD/Blu-ray in den Rahmen',
      placeholder: '4 0…',
      barcodeTypes: ['ean13', 'upc_a'],
      clean: cleanEan,
      validate: isValidEan,
      lookup: async (ean, signal) => {
        // Schon im Regal? Dann gar nicht erst nachschlagen.
        const existing = films.find((f) => f.ean === ean);
        if (existing) {
          return {
            ean,
            title: existing.title,
            director: '',
            year: '',
            format: existing.format,
            coverUrl: null,
            genre: null,
            existing,
          };
        }
        return lookupFilmEan(ean, signal);
      },
    }),
    [films],
  );

  const showExisting = (film: Film) => {
    const message = `„${film.title}“ steht schon in deinem Regal.`;
    const open = () => router.replace({ pathname: '/film/edit', params: { id: film.id } });
    if (Platform.OS === 'web') {
      window.alert(message);
      open();
      return;
    }
    Alert.alert('Den hast du schon', message, [{ text: 'Anzeigen', onPress: open }]);
  };

  if (scanning) {
    return (
      <>
        <Stack.Screen options={{ title: 'Barcode scannen' }} />
        <BarcodeScanner
          config={config}
          onFound={(film) => {
            if (film.existing) return showExisting(film.existing);
            setPrefill((p) => ({
              version: p.version + 1,
              data: {
                title: film.title,
                director: film.director,
                year: film.year,
                format: film.format,
                ean: film.ean,
                coverUrl: film.coverUrl ?? undefined,
                genre: film.genre ?? undefined,
              },
            }));
            setScanning(false);
          }}
          onManual={(ean) => {
            setPrefill((p) => ({ version: p.version + 1, data: ean ? { ean } : undefined }));
            setScanning(false);
          }}
          onCancel={() => (prefill.version === 0 && scan === '1' ? goBack('/filme') : setScanning(false))}
        />
      </>
    );
  }

  return (
    <>
      <Stack.Screen options={{ title: 'Neuer Film' }} />
      <FilmForm
        shelves={shelves}
        key={prefill.version}
        initial={prefill.data}
        submitLabel="Hinzufügen"
        onScan={() => setScanning(true)}
        onSubmit={(input) => {
          addFilm(input);
          goBack('/filme');
        }}
      />
    </>
  );
}
