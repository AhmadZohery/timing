import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';
import { db, DEFAULT_REAL_LIFE_REWARDS, initializeDatabaseSeed } from './db';
import type {
  BookProgress,
  BufferItem,
  CustomHabit,
  DailyLog,
  Goal,
  Lead,
  OutreachTemplate,
  QuranProgress,
  StudyCourse,
  UserState,
  WorkdayTask,
} from '../types';

const EXPECTED_V12_TABLES = [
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

// Exact v1 stores spec copied from src/db/db.ts
const V1_STORES = {
  goals: 'id, category',
  quran_progress: '++id, surah',
  book_progress: '++id, title',
  daily_logs: 'date',
  buffer_queue: 'id, status, originalDate',
  leads: 'id, status, channel',
  templates: 'id',
  user_state: 'id',
} as const;

// Exact v1..v11 stores spec derived from src/db/db.ts (20 tables)
const V11_STORES = {
  goals: 'id, category',
  quran_progress: '++id, surah',
  book_progress: '++id, title',
  daily_logs: 'date',
  buffer_queue: 'id, status, originalDate',
  leads: 'id, status, channel',
  templates: 'id',
  user_state: 'id',
  workday_tasks: 'id, date, profileId, completed, [date+completed], [date+profileId]',
  profiles: 'id, isDefault',
  custom_habits: 'id, date, category, recurrence, completed',
  custom_rewards: 'id, category, pointsCost',
  redeemed_rewards: 'id, rewardId, category, redeemedAt',
  workout_logs: 'id, date, splitType, category, routineType, [date+routineType]',
  match_logs: 'id, date, sportType, [date+sportType]',
  language_progress: 'wordId, lang, box, nextReviewDate, status, [lang+status]',
  auth_accounts: 'id, username',
  tasbih_counters: 'id, presetId, date, [date+presetId], lastUpdated',
  custom_reminders: 'id, date, time, recurrence, enabled, category',
  study_courses: 'id, title, category, status, startDate, targetEndDate, createdAt',
} as const;

async function resetAppDatabase(): Promise<void> {
  if (db.isOpen()) {
    db.close();
  }
  await Dexie.delete(db.name);
}

function makeSeedUserState(): UserState {
  return {
    id: 'current_user',
    activeProfileId: 'profile_default',
    streakDays: 14,
    streakShields: 2,
    totalPoints: 640,
    spentPoints: 120,
    activeStation: 'WORK_MICRO_SPRINT',
    survivalMode: false,
    lastActiveDate: '2026-09-18',
    weeklyBufferCount: 1,
    resilienceBadges: 3,
    criticalBonusesWon: 2,
    energyLevel: 'high',
    energyDate: '2026-09-18',
    settings: {
      soundEnabled: true,
      vibrationEnabled: false,
      wakeLockEnabled: true,
      ambientSound: 'rain',
      volume: 0.65,
      oledBurnInProtect: true,
      fajrGracePeriodActive: true,
    },
  };
}

function makeSeedDailyLog(date = '2026-09-18'): DailyLog {
  return {
    date,
    completedStations: ['COMMUTE_MORNING', 'WORK_MICRO_SPRINT'],
    pointsEarned: 95,
    survivalModeActive: false,
    voiceNotes: 'Completed morning adhkar and sprint 1',
    goldenNugget: 'Start before motivation arrives.',
    mvdTasksDone: ['task-mvd-1'],
  };
}

describe('LifeOSDatabase Dexie upgrade paths (v1->v12 & v11->v12)', () => {
  beforeEach(async () => {
    await resetAppDatabase();
  });

  afterEach(async () => {
    await resetAppDatabase();
  });

  afterAll(async () => {
    await resetAppDatabase();
  });

  it('upgrades a populated v1 database to v12 preserving all v1 rows and creating all 23 tables', async () => {
    const seedUser = makeSeedUserState();
    const seedLog = makeSeedDailyLog('2026-09-18');
    const seedQuran: QuranProgress = {
      surah: 'سورة البقرة',
      surahNumber: 2,
      totalPages: 604,
      currentPage: 19,
      currentAyah: 120,
      lastUpdated: '2026-09-18',
      history: [{ date: '2026-09-18', page: 19, ayah: 120, surah: 'سورة البقرة' }],
    };
    const seedBook: BookProgress = {
      title: 'Deep Work',
      totalPages: 296,
      currentPage: 110,
      lastUpdated: '2026-09-18',
    };
    const seedGoal: Goal = {
      id: 'goal-v1-custom',
      title: 'حفظ ومراجعة جزء عم',
      category: 'spiritual',
      targetValue: 30,
      currentValue: 18,
      unit: 'صفحة',
      startDate: '2026-09-01',
      etaDate: '2026-10-01',
      milestones: [{ id: 'm-1', title: 'إتمام النصف الأول', completed: true }],
      microSteps: [{ id: 'ms-1', title: 'صفحة يومياً بعد الفجر', durationMin: 15, completed: false }],
    };
    const seedBuffer: BufferItem = {
      id: 'buf-v1-1',
      originalDate: '2026-09-17',
      taskTitle: 'Review PR architecture',
      durationMin: 30,
      status: 'pending',
    };
    const seedLead: Lead = {
      id: 'lead-v1-1',
      name: 'Nadia Mansour',
      channel: 'LinkedIn',
      status: 'Replied',
      notes: 'Interested in local-first PWA audit',
      lastContactDate: '2026-09-18',
    };
    const seedTemplate: OutreachTemplate = {
      id: 'tpl-v1-1',
      title: 'Custom v1 outreach',
      body: 'Hello from v1 database',
    };

    const rawV1 = new Dexie(db.name);
    rawV1.version(1).stores(V1_STORES);
    let quranId = 0;
    let bookId = 0;
    try {
      await rawV1.open();
      await rawV1.table('user_state').add(seedUser);
      await rawV1.table('daily_logs').add(seedLog);
      quranId = Number(await rawV1.table('quran_progress').add(seedQuran));
      bookId = Number(await rawV1.table('book_progress').add(seedBook));
      await rawV1.table('goals').add(seedGoal);
      await rawV1.table('buffer_queue').add(seedBuffer);
      await rawV1.table('leads').add(seedLead);
      await rawV1.table('templates').add(seedTemplate);
    } finally {
      rawV1.close();
    }

    await db.open();

    expect(db.isOpen()).toBe(true);
    expect(db.verno).toBe(12);
    expect(db.tables.map((t) => t.name).sort()).toEqual([...EXPECTED_V12_TABLES].sort());

    // Seeded v1 rows remain intact and queryable by primary key & index
    expect(await db.user_state.get('current_user')).toEqual(seedUser);
    expect(await db.daily_logs.get('2026-09-18')).toEqual(seedLog);
    expect(await db.quran_progress.where('surah').equals('سورة البقرة').first()).toEqual({
      ...seedQuran,
      id: quranId,
    });
    expect(await db.book_progress.where('title').equals('Deep Work').first()).toEqual({
      ...seedBook,
      id: bookId,
    });
    expect(await db.goals.where('category').equals('spiritual').toArray()).toEqual([seedGoal]);
    expect(await db.buffer_queue.where('status').equals('pending').toArray()).toEqual([seedBuffer]);
    expect(await db.leads.where('channel').equals('LinkedIn').toArray()).toEqual([seedLead]);
    expect(await db.templates.get('tpl-v1-1')).toEqual(seedTemplate);

    // Tables added in v2..v12 exist and are empty immediately after db.open()
    const newTables = EXPECTED_V12_TABLES.filter(
      (name) => !(name in V1_STORES)
    );
    for (const tableName of newTables) {
      expect(await db.table(tableName).count()).toBe(0);
    }

    // Account for initializeDatabaseSeed() side effects when user_state is already populated:
    // preserves v1 user_state/goals/quran/book/leads/templates while seeding profiles, workday_tasks, custom_rewards, and today's daily_log.
    await initializeDatabaseSeed();

    expect(await db.user_state.count()).toBe(1);
    expect((await db.user_state.get('current_user'))?.totalPoints).toBe(640);
    expect(await db.goals.toArray()).toEqual([seedGoal]);
    expect(await db.leads.toArray()).toEqual([seedLead]);
    expect(await db.templates.toArray()).toEqual([seedTemplate]);

    expect(await db.profiles.count()).toBe(1);
    expect((await db.profiles.get('profile_default'))?.isDefault).toBe(true);
    expect(await db.workday_tasks.count()).toBe(3);
    expect(await db.custom_rewards.count()).toBe(DEFAULT_REAL_LIFE_REWARDS.length);
    const todayStr = new Date().toISOString().split('T')[0];
    expect(await db.daily_logs.get(todayStr)).toBeDefined();
    // Tables without bootstrap seeds remain empty
    expect(await db.custom_habits.count()).toBe(0);
    expect(await db.external_calendar_events.count()).toBe(0);
    expect(await db.custom_decks.count()).toBe(0);
    expect(await db.custom_vocabulary_words.count()).toBe(0);
  });

  it('accounts for initializeDatabaseSeed() demo-data seeding when v1 user_state is empty after v1->v12 upgrade', async () => {
    const rawV1 = new Dexie(db.name);
    rawV1.version(1).stores(V1_STORES);
    try {
      await rawV1.open();
      // Deliberately leave user_state empty, only seed an old daily log
      await rawV1.table('daily_logs').add(makeSeedDailyLog('2026-09-10'));
    } finally {
      rawV1.close();
    }

    await db.open();
    expect(db.verno).toBe(12);
    expect(await db.user_state.count()).toBe(0);

    await initializeDatabaseSeed();

    expect(await db.user_state.count()).toBe(1);
    expect((await db.user_state.get('current_user'))?.streakDays).toBe(0);
    expect(await db.quran_progress.count()).toBe(1);
    expect(await db.book_progress.count()).toBe(1);
    expect(await db.goals.count()).toBe(3);
    expect(await db.leads.count()).toBe(3);
    expect(await db.templates.count()).toBe(3);
    expect(await db.profiles.count()).toBe(1);
    expect(await db.workday_tasks.count()).toBe(3);
    expect(await db.custom_rewards.count()).toBe(DEFAULT_REAL_LIFE_REWARDS.length);
    // Original v1 log is still preserved alongside today's seeded log
    expect(await db.daily_logs.get('2026-09-10')).toBeDefined();
  });

  it('upgrades v11 -> v12 (exact v11 stores), backfilling updatedAt/isDeleted on workday_tasks and custom_habits', async () => {
    const legacyTask: WorkdayTask = {
      id: 'wt-v11-legacy',
      title: 'Legacy v11 task without sync fields',
      estimatedMinutes: 25,
      actualMinutes: 10,
      completed: false,
      priority: 'high',
      date: '2026-09-29',
      profileId: 'profile_default',
    };
    const existingTask: WorkdayTask = {
      id: 'wt-v11-tombstone',
      title: 'Task already carrying sync fields',
      estimatedMinutes: 15,
      actualMinutes: 0,
      completed: false,
      priority: 'normal',
      date: '2026-09-29',
      profileId: 'profile_default',
      updatedAt: 1700000000000,
      isDeleted: true,
    };
    const legacyHabit: CustomHabit = {
      id: 'ch-v11-legacy',
      title: 'أذكار النوم',
      category: 'spiritual',
      recurrence: 'daily',
      points: 15,
      completed: true,
      date: '2026-09-29',
    };
    const seedCourse: StudyCourse = {
      id: 'course-v11-1',
      title: 'TypeScript Systems',
      category: 'programming',
      unitType: 'lesson',
      totalUnits: 12,
      completedUnits: 4,
      startDate: '2026-09-01',
      targetEndDate: '2026-10-01',
      plannedUnitsPerDay: 1,
      studyDaysPerWeek: [0, 1, 2, 3, 4],
      currentPaceStatus: 'on_track',
      backlogUnits: 0,
      surplusUnits: 0,
      recommendedDailyUnits: 1,
      lessons: [],
      dailyLogs: [],
      status: 'active',
      createdAt: '2026-09-01T08:00:00.000Z',
      updatedAt: '2026-09-29T08:00:00.000Z',
    };

    const rawV11 = new Dexie(db.name);
    rawV11.version(11).stores(V11_STORES);
    try {
      await rawV11.open();
      await rawV11.table('user_state').add(makeSeedUserState());
      await rawV11.table('workday_tasks').bulkAdd([legacyTask, existingTask]);
      await rawV11.table('custom_habits').add(legacyHabit);
      await rawV11.table('study_courses').add(seedCourse);
    } finally {
      rawV11.close();
    }

    const beforeUpgradeTs = Date.now();
    await db.open();
    const afterUpgradeTs = Date.now();

    expect(db.verno).toBe(12);
    expect(await db.study_courses.get('course-v11-1')).toEqual(seedCourse);

    const upgradedTask = await db.workday_tasks.get('wt-v11-legacy');
    expect(upgradedTask?.updatedAt).toBeTypeOf('number');
    expect(upgradedTask?.updatedAt).toBeGreaterThanOrEqual(beforeUpgradeTs);
    expect(upgradedTask?.updatedAt).toBeLessThanOrEqual(afterUpgradeTs);
    expect(upgradedTask?.isDeleted).toBe(false);

    // Existing updatedAt & isDeleted values must not be overwritten
    const preservedTask = await db.workday_tasks.get('wt-v11-tombstone');
    expect(preservedTask?.updatedAt).toBe(1700000000000);
    expect(preservedTask?.isDeleted).toBe(true);

    const upgradedHabit = await db.custom_habits.get('ch-v11-legacy');
    expect(upgradedHabit?.updatedAt).toBeTypeOf('number');
    expect(upgradedHabit?.updatedAt).toBeGreaterThanOrEqual(beforeUpgradeTs);
    expect(upgradedHabit?.updatedAt).toBeLessThanOrEqual(afterUpgradeTs);
    expect(upgradedHabit?.isDeleted).toBe(false);

    // Compound and updatedAt indexes added through v12 are queryable
    const syncedTasks = await db.workday_tasks.where('updatedAt').above(0).toArray();
    expect(syncedTasks.map((t) => t.id).sort()).toEqual(['wt-v11-legacy', 'wt-v11-tombstone']);
    const syncedHabits = await db.custom_habits.where('updatedAt').above(0).toArray();
    expect(syncedHabits.map((h) => h.id)).toEqual(['ch-v11-legacy']);

    // New v12 tables exist and are empty
    expect(await db.external_calendar_events.count()).toBe(0);
    expect(await db.custom_decks.count()).toBe(0);
    expect(await db.custom_vocabulary_words.count()).toBe(0);
  });

  it('upgrades v11 -> v12 across all 5 v12-indexed tables and documents the missing backfill gap on the last three', async () => {
    const rawV11WithExtraStores = new Dexie(db.name);
    rawV11WithExtraStores.version(11).stores({
      ...V11_STORES,
      // Simulate pre-v12 object stores existing without the v12 `updatedAt` index
      external_calendar_events: 'id, startTime, endTime, status',
      custom_decks: 'id, userId, targetLanguage, createdAt',
      custom_vocabulary_words: 'id, deckId, userId, box, nextReviewDate, createdAt',
    });

    try {
      await rawV11WithExtraStores.open();
      await rawV11WithExtraStores.table('user_state').add(makeSeedUserState());
      await rawV11WithExtraStores.table('workday_tasks').add({
        id: 'wt-gap-1',
        title: 'Backfilled workday task',
        estimatedMinutes: 30,
        actualMinutes: 0,
        completed: false,
        priority: 'medium',
        date: '2026-09-30',
        profileId: 'profile_default',
      });
      await rawV11WithExtraStores.table('custom_habits').add({
        id: 'ch-gap-1',
        title: 'Backfilled custom habit',
        category: 'health',
        recurrence: 'daily',
        points: 10,
        completed: false,
        date: '2026-09-30',
      });
      await rawV11WithExtraStores.table('external_calendar_events').add({
        id: 'cal-gap-1',
        summary: 'Team Sync',
        startTime: 1790755200000,
        endTime: 1790758800000,
        isAllDay: false,
        status: 'CONFIRMED',
      });
      await rawV11WithExtraStores.table('custom_decks').add({
        id: 'deck-gap-1',
        userId: 'profile_default',
        title: 'Arabic Roots',
        description: 'Core vocabulary',
        sourceLanguage: 'ar',
        targetLanguage: 'en',
        cardCount: 1,
        tags: ['core'],
        isBuiltIn: false,
        createdAt: 1790750000000,
      });
      await rawV11WithExtraStores.table('custom_vocabulary_words').add({
        id: 'word-gap-1',
        deckId: 'deck-gap-1',
        userId: 'profile_default',
        term: 'صبر',
        translation: 'Patience',
        box: 1,
        nextReviewDate: '2026-09-30',
        createdAt: 1790750000000,
      });
    } finally {
      rawV11WithExtraStores.close();
    }

    await db.open();
    expect(db.verno).toBe(12);

    // workday_tasks and custom_habits ARE backfilled by v12 .upgrade()
    const task = await db.workday_tasks.get('wt-gap-1');
    expect(task?.updatedAt).toBeTypeOf('number');
    expect(task?.isDeleted).toBe(false);
    expect(await db.workday_tasks.where('updatedAt').above(0).count()).toBe(1);

    const habit = await db.custom_habits.get('ch-gap-1');
    expect(habit?.updatedAt).toBeTypeOf('number');
    expect(habit?.isDeleted).toBe(false);
    expect(await db.custom_habits.where('updatedAt').above(0).count()).toBe(1);

    // KNOWN GAP (RFC-001 3.7): v12 adds an `updatedAt` index to external_calendar_events,
    // custom_decks, and custom_vocabulary_words without backfilling in .upgrade().
    // Moreover, db.ts first introduces these three tables in v12 (omitting them from v11),
    // so if pre-v12 object stores already exist under those names, Dexie drops and recreates
    // them empty during v11 -> v12 rather than preserving or backfilling their rows.
    // A future v13 schema/backfill fix should preserve and backfill updatedAt so these assertions flip.
    const calEvent = await db.external_calendar_events.get('cal-gap-1');
    const deck = await db.custom_decks.get('deck-gap-1');
    const word = await db.custom_vocabulary_words.get('word-gap-1');
    expect(calEvent).toBeUndefined();
    expect(deck).toBeUndefined();
    expect(word).toBeUndefined();
    expect(await db.external_calendar_events.where('updatedAt').above(0).toArray()).toEqual([]);
    expect(await db.custom_decks.where('updatedAt').above(0).toArray()).toEqual([]);
    expect(await db.custom_vocabulary_words.where('updatedAt').above(0).toArray()).toEqual([]);
  });
});
