import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { BooksProvider } from '@/lib/books-store';
import { colors } from '@/lib/theme';

export default function RootLayout() {
  return (
    <BooksProvider>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.background },
          headerTintColor: colors.accent,
          headerTitleStyle: { color: colors.text },
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="index" options={{ title: 'Meine Bücher', headerLargeTitle: true }} />
        <Stack.Screen name="book/new" options={{ title: 'Neues Buch', presentation: 'modal' }} />
        <Stack.Screen name="book/edit" options={{ title: 'Buch' }} />
      </Stack>
    </BooksProvider>
  );
}
