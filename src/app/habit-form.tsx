import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { HABIT_COLORS, Palette, Spacing } from '@/constants/theme';
import { createHabit, getHabit, updateHabit } from '@/db';
import { useTheme } from '@/hooks/use-theme';
import { ALL_DAYS, WEEKDAYS } from '@/lib/dates';

export default function HabitFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const editing = id !== undefined;
  const db = useSQLiteContext();
  const theme = useTheme();

  const [name, setName] = useState('');
  const [color, setColor] = useState<string>(HABIT_COLORS[0].value);
  const [days, setDays] = useState<Set<string>>(new Set([...ALL_DAYS]));
  const [error, setError] = useState('');

  useEffect(() => {
    if (!editing) return;
    getHabit(db, Number(id)).then((h) => {
      if (!h) return;
      setName(h.name);
      setColor(h.color);
      setDays(new Set([...h.days]));
    });
  }, [db, editing, id]);

  function toggleDay(index: number) {
    const next = new Set(days);
    const key = String(index);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    setDays(next);
    setError('');
  }

  async function save() {
    const trimmed = name.trim();
    if (trimmed === '') {
      setError('Name is required');
      return;
    }
    if (days.size === 0) {
      setError('Pick at least one day');
      return;
    }
    const value = { name: trimmed, color, days: [...days].sort().join('') };
    if (editing) await updateHabit(db, { id: Number(id), ...value });
    else await createHabit(db, value);
    router.back();
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: editing ? 'Edit habit' : 'New habit' }} />

      <ThemedText type="smallBold">Name</ThemedText>
      <TextInput
        accessibilityLabel="Habit name"
        placeholder="Habit name"
        placeholderTextColor={theme.textSecondary}
        value={name}
        onChangeText={(t) => {
          setName(t);
          setError('');
        }}
        maxLength={40}
        returnKeyType="done"
        style={[styles.input, { color: theme.text, backgroundColor: theme.backgroundElement }]}
      />

      <ThemedText type="smallBold">Color</ThemedText>
      <View style={styles.row}>
        {HABIT_COLORS.map((c) => {
          const selected = color === c.value;
          return (
            <Pressable
              key={c.value}
              accessibilityRole="button"
              accessibilityLabel={`Color ${c.name}`}
              accessibilityState={{ selected }}
              onPress={() => setColor(c.value)}
              style={[
                styles.swatch,
                { backgroundColor: c.value },
                selected && { borderColor: theme.text },
              ]}
            />
          );
        })}
      </View>

      <ThemedText type="smallBold">Repeat on</ThemedText>
      <View style={styles.row}>
        {WEEKDAYS.map((d, i) => {
          const selected = days.has(String(i));
          return (
            <Pressable
              key={d.long}
              accessibilityRole="button"
              accessibilityLabel={d.long}
              accessibilityState={{ selected }}
              onPress={() => toggleDay(i)}>
              <ThemedView
                type={selected ? 'backgroundSelected' : 'backgroundElement'}
                style={[styles.day, selected && { borderColor: Palette.accent }]}>
                <ThemedText type="smallBold">{d.short}</ThemedText>
              </ThemedView>
            </Pressable>
          );
        })}
      </View>

      {error !== '' && (
        <ThemedText accessibilityRole="alert" style={{ color: Palette.danger }}>
          {error}
        </ThemedText>
      )}

      <Button label="Save" onPress={save} />
      <Button label="Cancel" variant="secondary" onPress={() => router.back()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  input: {
    minHeight: 48,
    borderRadius: 12,
    paddingHorizontal: Spacing.three,
    fontSize: 16,
  },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  swatch: { width: 40, height: 40, borderRadius: 20, borderWidth: 3, borderColor: 'transparent' },
  day: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
