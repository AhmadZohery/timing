import 'fake-indexeddb/auto';
import { afterAll, describe, expect, it } from 'vitest';
import { db } from './db';

const EXPECTED_TABLES = [
  'auth_accounts',
  'book_progress',
  'buffer_queue',
  'custom_decks',
  'custom_habits',
  'custom_reminders',
  'custom_rewards',
  'custom_vocabulary_words',
  'daily_logs',
  'external_calendar_events',
  'goals',
  'language_progress',
  'leads',
  'match_logs',
  'profiles',
  'quran_progress',
  'redeemed_rewards',
  'study_courses',
  'tasbih_counters',
  'templates',
  'user_state',
  'workday_tasks',
  'workout_logs',
] as const;

describe('LifeOSDatabase Dexie schema & migrations smoke test', () => {
  afterAll(() => {
    db.close();
  });

  it('opens at version 12 with all 23 expected tables', async () => {
    await db.open();

    expect(db.isOpen()).toBe(true);
    expect(db.verno).toBe(12);

    const tableNames = db.tables.map((t) => t.name).sort();
    expect(tableNames).toHaveLength(23);
    expect(tableNames).toEqual([...EXPECTED_TABLES].sort());
  });
});
