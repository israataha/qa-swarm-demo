import { StyleSheet, View } from 'react-native';

import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useHabitData } from '@/hooks/use-habit-data';
import { bestStreak, weekSummary } from '@/lib/streak';

export default function StatsScreen() {
  const { habits, done, loaded } = useHabitData();

  const perHabit = habits.map((h) => {
    const set = done.get(h.id) ?? new Set<string>();
    return { habit: h, week: weekSummary(h.days, set), best: bestStreak(h.days, set), total: set.size };
  });

  const scheduled = perHabit.reduce((n, p) => n + p.week.scheduled, 0);
  const completed = perHabit.reduce((n, p) => n + p.week.completed, 0);
  const percent = scheduled === 0 ? 0 : Math.round((completed / scheduled) * 100);
  const top = perHabit.reduce<(typeof perHabit)[number] | null>(
    (acc, p) => (p.best > (acc?.best ?? 0) ? p : acc),
    null,
  );
  const totalCompletions = perHabit.reduce((n, p) => n + p.total, 0);

  return (
    <Screen tab>
      <ThemedText type="subtitle">Stats</ThemedText>

      {loaded && habits.length === 0 && (
        <ThemedText themeColor="textSecondary">No data yet. Add a habit to see stats.</ThemedText>
      )}

      {habits.length > 0 && (
        <>
          <ThemedView type="backgroundElement" style={styles.card}>
            <ThemedText type="small" themeColor="textSecondary">
              This week
            </ThemedText>
            <ThemedText type="subtitle">{`${percent}% complete`}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {`${completed} of ${scheduled} check-ins`}
            </ThemedText>
          </ThemedView>

          <ThemedView type="backgroundElement" style={styles.card}>
            <ThemedText type="small" themeColor="textSecondary">
              Best streak
            </ThemedText>
            <ThemedText type="subtitle">{`${top?.best ?? 0} ${top?.best === 1 ? 'day' : 'days'}`}</ThemedText>
            {top && top.best > 0 && (
              <ThemedText type="small" themeColor="textSecondary">
                {top.habit.name}
              </ThemedText>
            )}
          </ThemedView>

          <ThemedView type="backgroundElement" style={styles.card}>
            <ThemedText type="small" themeColor="textSecondary">
              Total check-ins
            </ThemedText>
            <ThemedText type="subtitle">{String(totalCompletions)}</ThemedText>
          </ThemedView>

          <ThemedText type="smallBold">Last 7 days by habit</ThemedText>
          {perHabit.map((p) => (
            <View key={p.habit.id} style={styles.line}>
              <ThemedText>{p.habit.name}</ThemedText>
              <ThemedText themeColor="textSecondary">{`${p.week.completed}/${p.week.scheduled}`}</ThemedText>
            </View>
          ))}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { padding: Spacing.three, borderRadius: 16, gap: Spacing.one },
  line: { flexDirection: 'row', justifyContent: 'space-between' },
});
