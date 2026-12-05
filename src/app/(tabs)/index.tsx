import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Palette, Spacing } from '@/constants/theme';
import { setCompleted, type Habit } from '@/db';
import { useHabitData } from '@/hooks/use-habit-data';
import { dateKey } from '@/lib/dates';
import { currentStreak, isScheduled } from '@/lib/streak';

export default function TodayScreen() {
  const { habits, done, loaded, reload, db } = useHabitData();
  const today = new Date();
  const key = dateKey(today);

  const scheduled = habits.filter((h) => isScheduled(h.days, today));
  const completedCount = scheduled.filter((h) => done.get(h.id)?.has(key)).length;
  const progress = scheduled.length === 0 ? 0 : completedCount / scheduled.length;

  const allDone = scheduled.length > 0 && completedCount === scheduled.length;
  const hasIncomplete = scheduled.some((h) => !done.get(h.id)?.has(key));

  async function toggle(habit: Habit, isDone: boolean) {
    await setCompleted(db, habit.id, key, !isDone);
    await reload();
  }

  async function completeAll() {
    for (const habit of scheduled) {
      if (!done.get(habit.id)?.has(key)) {
        await setCompleted(db, habit.id, key, true);
      }
    }
    await reload();
  }

  return (
    <Screen tab>
      <View>
        <ThemedText type="subtitle">Today</ThemedText>
        <ThemedText themeColor="textSecondary">
          {today.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}
        </ThemedText>
      </View>

      {loaded && scheduled.length > 0 && (
        <ThemedView type="backgroundElement" style={styles.progressCard}>
          <ThemedText type="smallBold">{`${completedCount}/${scheduled.length} done`}</ThemedText>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${Math.round(progress * 100)}%` }]} />
          </View>
        </ThemedView>
      )}

      {loaded && allDone && (
        <ThemedView type="backgroundElement" style={styles.celebration} accessibilityRole="summary">
          <ThemedText type="smallBold">All done for today!</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            Every habit on your list is checked off.
          </ThemedText>
        </ThemedView>
      )}

      {loaded && scheduled.length === 0 && (
        <ThemedText themeColor="textSecondary">
          {habits.length === 0 ? 'No habits yet. Add your first habit.' : 'Nothing is scheduled for today.'}
        </ThemedText>
      )}

      {scheduled.map((habit) => {
        const isDone = done.get(habit.id)?.has(key) ?? false;
        const streak = currentStreak(habit.days, done.get(habit.id) ?? new Set());
        return (
          <Pressable
            key={habit.id}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: isDone }}
            onPress={() => toggle(habit, isDone)}>
            <ThemedView type="backgroundElement" style={styles.row}>
              <View
                style={[
                  styles.box,
                  { borderColor: habit.color },
                  isDone && { backgroundColor: habit.color },
                ]}>
                {isDone && <ThemedText style={styles.tick}>✓</ThemedText>}
              </View>
              <View style={styles.rowText}>
                <ThemedText>{habit.name}</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {`Streak: ${streak} ${streak === 1 ? 'day' : 'days'}`}
                </ThemedText>
              </View>
              <ThemedText type="smallBold" themeColor={isDone ? 'text' : 'textSecondary'}>
                {isDone ? 'Done' : 'To do'}
              </ThemedText>
            </ThemedView>
          </Pressable>
        );
      })}

      {hasIncomplete && <Button label="Complete all" onPress={completeAll} />}
      <Button label="Add habit" variant="secondary" onPress={() => router.push('/habit-form')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  progressCard: { padding: Spacing.three, borderRadius: 16, gap: Spacing.two },
  celebration: {
    padding: Spacing.three,
    borderRadius: 16,
    gap: Spacing.one,
    borderWidth: 2,
    borderColor: Palette.success,
  },
  track: { height: 8, borderRadius: 4, backgroundColor: '#8884', overflow: 'hidden' },
  fill: { height: 8, backgroundColor: Palette.success },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: 16,
  },
  rowText: { flex: 1 },
  box: {
    width: 28,
    height: 28,
    borderRadius: 8,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tick: { color: '#fff', fontSize: 16, lineHeight: 20, fontWeight: 700 },
});
