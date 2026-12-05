import type { SQLiteDatabase } from 'expo-sqlite';

export type Habit = {
  id: number;
  name: string;
  color: string;
  /** Scheduled weekdays as digits, 0 = Sunday ... 6 = Saturday. "0123456" = every day. */
  days: string;
};

export type Completion = { habit_id: number; date: string };

const DB_VERSION = 1;

/** Runs on every launch (SQLiteProvider onInit). Creates the schema and seeds first-run data. */
export async function migrate(db: SQLiteDatabase) {
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const version = row?.user_version ?? 0;
  if (version >= DB_VERSION) return;

  if (version === 0) {
    await db.execAsync(`
      CREATE TABLE habits (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        color TEXT NOT NULL,
        days TEXT NOT NULL DEFAULT '0123456'
      );
      CREATE TABLE completions (
        habit_id INTEGER NOT NULL REFERENCES habits(id) ON DELETE CASCADE,
        date TEXT NOT NULL,
        PRIMARY KEY (habit_id, date)
      );
      CREATE TABLE settings (
        key TEXT PRIMARY KEY NOT NULL,
        value TEXT NOT NULL
      );
    `);
    // Deterministic seed data: every lane starts from the same state.
    // All seeded habits are scheduled every day so results don't depend on the weekday.
    const seed: [string, string][] = [
      ['Drink water', '#3c87f7'],
      ['Read 10 pages', '#af52de'],
      ['Stretch', '#34c759'],
    ];
    for (const [name, color] of seed) {
      await db.runAsync('INSERT INTO habits (name, color, days) VALUES (?, ?, ?)', name, color, '0123456');
    }
  }

  await db.execAsync(`PRAGMA user_version = ${DB_VERSION}`);
}

export function listHabits(db: SQLiteDatabase) {
  return db.getAllAsync<Habit>('SELECT id, name, color, days FROM habits ORDER BY id');
}

export function getHabit(db: SQLiteDatabase, id: number) {
  return db.getFirstAsync<Habit>('SELECT id, name, color, days FROM habits WHERE id = ?', id);
}

export async function createHabit(db: SQLiteDatabase, h: Omit<Habit, 'id'>) {
  await db.runAsync('INSERT INTO habits (name, color, days) VALUES (?, ?, ?)', h.name, h.color, h.days);
}

export async function updateHabit(db: SQLiteDatabase, h: Habit) {
  await db.runAsync('UPDATE habits SET name = ?, color = ?, days = ? WHERE id = ?', h.name, h.color, h.days, h.id);
}

export async function deleteHabit(db: SQLiteDatabase, id: number) {
  await db.runAsync('DELETE FROM completions WHERE habit_id = ?', id);
  await db.runAsync('DELETE FROM habits WHERE id = ?', id);
}

export function listCompletions(db: SQLiteDatabase) {
  return db.getAllAsync<Completion>('SELECT habit_id, date FROM completions');
}

export async function setCompleted(db: SQLiteDatabase, habitId: number, date: string, done: boolean) {
  if (done) {
    await db.runAsync('INSERT OR IGNORE INTO completions (habit_id, date) VALUES (?, ?)', habitId, date);
  } else {
    await db.runAsync('DELETE FROM completions WHERE habit_id = ? AND date = ?', habitId, date);
  }
}

/** Deletes every habit and its history. Settings (such as the theme) are kept. */
export async function resetAll(db: SQLiteDatabase) {
  await db.runAsync('DELETE FROM completions');
  await db.runAsync('DELETE FROM habits');
}

export async function getSetting(db: SQLiteDatabase, key: string) {
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM settings WHERE key = ?', key);
  return row?.value ?? null;
}

export async function setSetting(db: SQLiteDatabase, key: string, value: string) {
  await db.runAsync('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', key, value);
}
