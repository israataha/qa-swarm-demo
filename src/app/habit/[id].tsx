import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Alert, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { deleteHabit } from '@/db';
import { useHabitData } from '@/hooks/use-habit-data';
import { addDays, dateKey, describeDays } from '@/lib/dates';
import { bestStreak, currentStreak, isScheduled } from '@/lib/streak';

const GRID_DAYS = 30;

export default function HabitDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { habits, done, loaded, db } = useHabitData();
  const habit = habits.find((h) => String(h.id) === id);

  if (!habit) {
    return (
      <Screen>
        <Stack.Screen options={{ title: 'Habit' }} />
        {loaded && <ThemedText themeColor="textSecondary">This habit no longer exists.</ThemedText>}
      </Screen>
    );
  }

  const set = done.get(habit.id) ?? new Set<string>();
  const streak = currentStreak(habit.days, set);
  const best = bestStreak(habit.days, set);

  const today = new Date();
  const cells = Array.from({ length: GRID_DAYS }, (_, i) => addDays(today, -(GRID_DAYS - 1 - i)));
  const scheduledCells = cells.filter((d) => isScheduled(habit.days, d));
  const completedCells = scheduledCells.filter((d) => set.has(dateKey(d)));

  function confirmDelete() {
    if (!habit) return;
    Alert.alert('Delete habit?', `"${habit.name}" and its history will be removed.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteHabit(db, habit.id);
          router.back();
        },
      },
    ]);
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: habit.name }} />

      <View style={styles.titleRow}>
        <View style={[styles.dot, { backgroundColor: habit.color }]} />
        <ThemedText type="subtitle">{habit.name}</ThemedText>
      </View>

      <ThemedView type="backgroundElement" style={styles.card}>
        <ThemedText>{`Current streak: ${streak} ${streak === 1 ? 'day' : 'days'}`}</ThemedText>
        <ThemedText>{`Best streak: ${best} ${best === 1 ? 'day' : 'days'}`}</ThemedText>
        <ThemedText>{`Schedule: ${describeDays(habit.days)}`}</ThemedText>
      </ThemedView>

      <ThemedText type="smallBold">Last 30 days</ThemedText>
      <View style={styles.grid}>
        {cells.map((d) => {
          const k = dateKey(d);
          const isDone = set.has(k);
          const scheduled = isScheduled(habit.days, d);
          return (
            <View
              key={k}
              style={[
                styles.cell,
                scheduled ? { borderColor: habit.color } : { borderColor: '#8884' },
                isDone && { backgroundColor: habit.color },
              ]}
            />
          );
        })}
      </View>
      <ThemedText type="small" themeColor="textSecondary">
        {`Completed ${completedCells.length} of ${scheduledCells.length} scheduled days`}
      </ThemedText>

      <Button
        label="Edit"
        variant="secondary"
        onPress={() => router.push({ pathname: '/habit-form', params: { id: String(habit.id) } })}
      />
      <Button label="Delete" variant="danger" onPress={confirmDelete} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  dot: { width: 18, height: 18, borderRadius: 9 },
  card: { padding: Spacing.three, borderRadius: 16, gap: Spacing.one },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  cell: { width: 24, height: 24, borderRadius: 6, borderWidth: 2 },
});
