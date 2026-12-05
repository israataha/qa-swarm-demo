import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useHabitData } from '@/hooks/use-habit-data';
import { describeDays } from '@/lib/dates';
import { currentStreak } from '@/lib/streak';

export default function HabitsScreen() {
  const { habits, done, loaded } = useHabitData();

  return (
    <Screen tab>
      <ThemedText type="subtitle">Habits</ThemedText>

      {loaded && habits.length === 0 && (
        <ThemedText themeColor="textSecondary">No habits yet. Add your first habit.</ThemedText>
      )}

      {habits.map((habit) => {
        const streak = currentStreak(habit.days, done.get(habit.id) ?? new Set());
        return (
          <Pressable
            key={habit.id}
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/habit/[id]', params: { id: String(habit.id) } })}>
            <ThemedView type="backgroundElement" style={styles.row}>
              <View style={[styles.dot, { backgroundColor: habit.color }]} />
              <View style={styles.rowText}>
                <ThemedText>{habit.name}</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {`${describeDays(habit.days)} · Streak: ${streak}`}
                </ThemedText>
              </View>
              <ThemedText themeColor="textSecondary">›</ThemedText>
            </ThemedView>
          </Pressable>
        );
      })}

      <Button label="Add habit" onPress={() => router.push('/habit-form')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: 16,
  },
  rowText: { flex: 1 },
  dot: { width: 14, height: 14, borderRadius: 7 },
});
