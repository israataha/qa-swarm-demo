import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';

import { listCompletions, listHabits, type Habit } from '@/db';

type State = {
  loaded: boolean;
  habits: Habit[];
  /** habit id -> set of completed YYYY-MM-DD dates */
  done: Map<number, Set<string>>;
};

/** Loads habits and completions, and reloads whenever the screen regains focus. */
export function useHabitData() {
  const db = useSQLiteContext();
  const [state, setState] = useState<State>({ loaded: false, habits: [], done: new Map() });

  const reload = useCallback(async () => {
    const [habits, rows] = await Promise.all([listHabits(db), listCompletions(db)]);
    const done = new Map<number, Set<string>>();
    for (const r of rows) {
      const set = done.get(r.habit_id) ?? new Set<string>();
      set.add(r.date);
      done.set(r.habit_id, set);
    }
    setState({ loaded: true, habits, done });
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );

  return { ...state, reload, db };
}
