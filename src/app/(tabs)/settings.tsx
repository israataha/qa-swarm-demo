import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Palette, Spacing } from '@/constants/theme';
import { getSetting, resetAll, setSetting } from '@/db';
import {
  applyThemePreference,
  parseThemePreference,
  type ThemePreference,
} from '@/lib/theme-preference';

const OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

export default function SettingsScreen() {
  const db = useSQLiteContext();
  const [theme, setTheme] = useState<ThemePreference>('system');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    getSetting(db, 'theme').then((v) => setTheme(parseThemePreference(v)));
  }, [db]);

  async function choose(value: ThemePreference) {
    setTheme(value);
    await setSetting(db, 'theme', value);
    applyThemePreference(value);
  }

  function confirmReset() {
    Alert.alert('Reset all data?', 'This deletes every habit and its history.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Reset',
        style: 'destructive',
        onPress: async () => {
          await resetAll(db);
          setNotice('All data was reset.');
        },
      },
    ]);
  }

  return (
    <Screen tab>
      <ThemedText type="subtitle">Settings</ThemedText>

      <ThemedText type="smallBold">Appearance</ThemedText>
      <View style={styles.segments}>
        {OPTIONS.map((o) => {
          const selected = theme === o.value;
          return (
            <Pressable
              key={o.value}
              accessibilityRole="button"
              accessibilityLabel={`Theme ${o.label}`}
              accessibilityState={{ selected }}
              onPress={() => choose(o.value)}
              style={styles.segmentWrap}>
              <ThemedView
                type={selected ? 'backgroundSelected' : 'backgroundElement'}
                style={[styles.segment, selected && { borderColor: Palette.accent }]}>
                <ThemedText type="smallBold">{o.label}</ThemedText>
              </ThemedView>
            </Pressable>
          );
        })}
      </View>
      <ThemedText type="small" themeColor="textSecondary">
        {`Current theme: ${OPTIONS.find((o) => o.value === theme)?.label}`}
      </ThemedText>

      <Button label="About" variant="secondary" onPress={() => router.push('/about')} />

      <ThemedText type="smallBold" style={styles.sectionGap}>
        Data
      </ThemedText>
      <Button label="Reset all data" variant="danger" onPress={confirmReset} />
      {notice !== '' && <ThemedText themeColor="textSecondary">{notice}</ThemedText>}
    </Screen>
  );
}

const styles = StyleSheet.create({
  segments: { flexDirection: 'row', gap: Spacing.two },
  segmentWrap: { flex: 1 },
  segment: {
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionGap: { marginTop: Spacing.three },
});
