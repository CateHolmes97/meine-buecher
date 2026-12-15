import { Stack, useLocalSearchParams } from 'expo-router';
import { Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { BookForm } from '@/components/BookForm';
import { useBooks } from '@/lib/books-store';
import { goBack } from '@/lib/navigation';
import { colors } from '@/lib/theme';

export default function BookDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { books, loaded, updateBook, deleteBook } = useBooks();
  const book = books.find((b) => b.id === id);

  if (!loaded) return null;

  if (!book) {
    return (
      <View style={styles.missing}>
        <Text style={styles.missingText}>Dieses Buch gibt es nicht mehr.</Text>
      </View>
    );
  }

  const confirmDelete = () => {
    const remove = () => {
      deleteBook(book.id);
      goBack();
    };
    const message = `„${book.title}“ wirklich löschen?`;
    if (Platform.OS === 'web') {
      if (window.confirm(message)) remove();
      return;
    }
    Alert.alert('Buch löschen', message, [
      { text: 'Abbrechen', style: 'cancel' },
      { text: 'Löschen', style: 'destructive', onPress: remove },
    ]);
  };

  return (
    <>
      <Stack.Screen options={{ title: book.title }} />
      <BookForm
        key={book.id}
        initial={book}
        submitLabel="Speichern"
        onSubmit={(input) => {
          updateBook(book.id, input);
          goBack();
        }}
        footer={
          <Pressable onPress={confirmDelete} style={styles.delete} accessibilityRole="button">
            <Text style={styles.deleteText}>Buch löschen</Text>
          </Pressable>
        }
      />
    </>
  );
}

const styles = StyleSheet.create({
  missing: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  missingText: { fontSize: 16, color: colors.muted },
  delete: { alignItems: 'center', paddingVertical: 14 },
  deleteText: { color: colors.danger, fontSize: 16, fontWeight: '500' },
});
