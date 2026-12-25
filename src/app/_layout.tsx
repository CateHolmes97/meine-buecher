import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { BooksProvider } from '@/lib/books-store';
import { FilmsProvider } from '@/lib/films-store';
import { colors } from '@/lib/theme';

export default function RootLayout() {
  return (
    // Gesten (Cover in andere Regale ziehen) funktionieren nur innerhalb dieser Wurzel
    <GestureHandlerRootView style={{ flex: 1 }}>
    <BooksProvider>
      <FilmsProvider>
        <StatusBar style="dark" />
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: colors.background },
            headerTintColor: colors.accent,
            headerTitleStyle: { color: colors.text },
            contentStyle: { backgroundColor: colors.background },
          }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false, title: 'Regal' }} />
          <Stack.Screen name="book/new" options={{ title: 'Neues Buch', presentation: 'modal' }} />
          <Stack.Screen name="book/edit" options={{ title: 'Buch' }} />
          <Stack.Screen name="film/new" options={{ title: 'Neuer Film', presentation: 'modal' }} />
          <Stack.Screen name="film/edit" options={{ title: 'Film' }} />
        </Stack>
      </FilmsProvider>
    </BooksProvider>
    </GestureHandlerRootView>
  );
}
