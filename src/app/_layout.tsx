import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { SQLiteProvider, useSQLiteContext } from 'expo-sqlite';
import { useEffect } from 'react';
import { useColorScheme } from 'react-native';

import { getSetting, migrate } from '@/db';
import { applyThemePreference, parseThemePreference } from '@/lib/theme-preference';

/** Applies the saved theme preference once the database is ready. */
function ThemeBoot() {
  const db = useSQLiteContext();
  useEffect(() => {
    getSetting(db, 'theme').then((value) => applyThemePreference(parseThemePreference(value)));
  }, [db]);
  return null;
}

export default function RootLayout() {
  const scheme = useColorScheme();

  return (
    <SQLiteProvider databaseName="habits.db" onInit={migrate}>
      <ThemeBoot />
      <ThemeProvider value={scheme === 'dark' ? DarkTheme : DefaultTheme}>
        <Stack>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="habit/[id]" options={{ title: 'Habit' }} />
          <Stack.Screen name="habit-form" options={{ presentation: 'modal', title: 'Habit' }} />
          <Stack.Screen name="about" options={{ title: 'About' }} />
        </Stack>
      </ThemeProvider>
    </SQLiteProvider>
  );
}
