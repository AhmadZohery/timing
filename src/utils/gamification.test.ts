import 'fake-indexeddb/auto';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('canvas-confetti', () => ({ default: vi.fn() }));
vi.mock('../services/soundSynthesizer', () => ({
  soundSynth: {
    playCompletionChime: vi.fn(),
    playTactileClick: vi.fn(),
  },
}));
vi.mock('../services/vibrationService', () => ({
  haptic: {
    vibrateLight: vi.fn(),
    vibrateSprintCelebration: vi.fn(),
  },
}));

import { db } from '../db/db';
import {
  formatLocalDate,
  getBiologicalDate,
  rollDopamineLottery,
  getSpendablePoints,
  awardSpiritualHabitPoints,
  completeQuickStationHabit,
  revertHabitCompletion,
} from './gamification';
import type { UserState } from '../types';

describe('gamification utils', () => {
  describe('formatLocalDate', () => {
    it('should format a date correctly into YYYY-MM-DD', () => {
      const date = new Date(2026, 4, 15); // May 15, 2026
      expect(formatLocalDate(date)).toBe('2026-05-15');
    });

    it('should pad single-digit months and days with leading zeros', () => {
      const date = new Date(2026, 0, 7); // Jan 07, 2026
      expect(formatLocalDate(date)).toBe('2026-01-07');
    });
  });

  describe('getBiologicalDate', () => {
    it('should return a valid YYYY-MM-DD formatted string', () => {
      const bioDate = getBiologicalDate(false);
      expect(bioDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    });

    it('should treat early morning before 04:30 as previous day when grace period is active', () => {
      const mockEarlyDate = new Date(2026, 5, 20, 3, 15, 0); // 03:15 AM
      vi.useFakeTimers();
      vi.setSystemTime(mockEarlyDate);

      const bioDateWithGrace = getBiologicalDate(true);
      expect(bioDateWithGrace).toBe('2026-06-19'); // Yesterday

      const bioDateWithoutGrace = getBiologicalDate(false);
      expect(bioDateWithoutGrace).toBe('2026-06-20'); // Today

      vi.useRealTimers();
    });
  });

  describe('rollDopamineLottery', () => {
    it('should return standard reward with zero bonus on regular roll', () => {
      vi.spyOn(Math, 'random').mockReturnValue(0.5); // >= 0.20 -> standard roll

      const result = rollDopamineLottery(25);
      expect(result.basePoints).toBe(25);
      expect(result.bonusPoints).toBe(0);
      expect(result.wonShield).toBe(false);
      expect(result.message).toContain('+25');

      vi.restoreAllMocks();
    });

    it('should award critical bonus (+10 points) on critical roll', () => {
      vi.spyOn(Math, 'random')
        .mockReturnValueOnce(0.1) // < 0.20 -> critical hit!
        .mockReturnValueOnce(0.8); // >= 0.4 -> +10 points

      const result = rollDopamineLottery(20);
      expect(result.basePoints).toBe(20);
      expect(result.bonusPoints).toBe(10);
      expect(result.wonShield).toBe(false);
      expect(result.message).toContain('Critical Bonus');

      vi.restoreAllMocks();
    });

    it('should award streak shield on lucky shield roll', () => {
      vi.spyOn(Math, 'random')
        .mockReturnValueOnce(0.05) // < 0.20 -> critical hit!
        .mockReturnValueOnce(0.2); // < 0.4 -> won shield

      const result = rollDopamineLottery(15);
      expect(result.basePoints).toBe(15);
      expect(result.wonShield).toBe(true);
      expect(result.bonusPoints).toBe(0);
      expect(result.message).toContain('درع حماية');

      vi.restoreAllMocks();
    });
  });

  describe('getSpendablePoints', () => {
    it('should return 0 when user is null or undefined', () => {
      expect(getSpendablePoints(null)).toBe(0);
      expect(getSpendablePoints(undefined)).toBe(0);
    });

    it('should calculate totalPoints - spentPoints correctly', () => {
      const user = {
        totalPoints: 500,
        spentPoints: 120,
      } as UserState;
      expect(getSpendablePoints(user)).toBe(380);
    });

    it('should never return negative spendable points', () => {
      const user = {
        totalPoints: 100,
        spentPoints: 150,
      } as UserState;
      expect(getSpendablePoints(user)).toBe(0);
    });
  });

  describe('habit completion undo (fake-indexeddb)', () => {
    const seedUser = async (overrides: Partial<UserState> = {}) => {
      await db.user_state.clear();
      await db.daily_logs.clear();
      const base: UserState = {
        id: 'current_user',
        streakDays: 5,
        streakShields: 2,
        totalPoints: 100,
        spentPoints: 0,
        activeStation: 'HOME',
        survivalMode: false,
        lastActiveDate: '2026-06-19',
        weeklyBufferCount: 0,
        resilienceBadges: 1,
        criticalBonusesWon: 3,
        settings: {
          soundEnabled: false,
          vibrationEnabled: false,
          wakeLockEnabled: false,
          ambientSound: 'none',
          volume: 0,
          oledBurnInProtect: false,
          fajrGracePeriodActive: true,
        },
        ...overrides,
      };
      await db.user_state.put(base);
      return base;
    };

    beforeEach(async () => {
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(new Date(2026, 5, 20, 10, 0, 0));
      await seedUser();
    });

    afterEach(() => {
      vi.useRealTimers();
      vi.restoreAllMocks();
    });

    it('reverts spiritual habit completion (standard roll) and restores exact point totals', async () => {
      vi.spyOn(Math, 'random').mockReturnValue(0.5); // no critical bonus

      const beforeUser = await db.user_state.get('current_user');
      const res = await awardSpiritualHabitPoints('adhkar_morning', 'أذكار الصباح');
      expect(res.awarded).toBe(true);
      expect(res.basePoints).toBe(15);
      expect(res.date).toBe('2026-06-20');

      const midLog = await db.daily_logs.get('2026-06-20');
      expect(midLog?.adhkarMorningDone).toBe(true);
      expect(midLog?.habitAwards?.adhkar_morning?.pointsAwarded).toBe(15);
      expect(midLog?.pointsEarned).toBe(15);

      const midUser = await db.user_state.get('current_user');
      expect(midUser?.totalPoints).toBe(115);

      const undo = await revertHabitCompletion('adhkar_morning', res.date);
      expect(undo.reverted).toBe(true);
      expect(undo.pointsRemoved).toBe(15);

      const afterUser = await db.user_state.get('current_user');
      const afterLog = await db.daily_logs.get('2026-06-20');
      expect(afterUser?.totalPoints).toBe(beforeUser?.totalPoints);
      expect(afterUser?.streakShields).toBe(beforeUser?.streakShields);
      expect(afterUser?.criticalBonusesWon).toBe(beforeUser?.criticalBonusesWon);
      // Streak fields intentionally remain untouched after revert.
      expect(afterUser?.streakDays).toBe(midUser?.streakDays);
      expect(afterUser?.lastActiveDate).toBe(midUser?.lastActiveDate);
      expect(afterLog?.pointsEarned).toBe(0);
      expect(afterLog?.adhkarMorningDone).toBe(false);
      expect(afterLog?.habitAwards?.adhkar_morning).toBeUndefined();
    });

    it('reverts critical +10 bonus points and criticalBonusesWon accurately', async () => {
      vi.spyOn(Math, 'random')
        .mockReturnValueOnce(0.05) // critical hit
        .mockReturnValueOnce(0.8); // +10 bonus

      const res = await awardSpiritualHabitPoints('fasting', 'صيام التطوع');
      expect(res.awarded).toBe(true);
      expect(res.basePoints + res.bonusPoints).toBe(35);

      const midUser = await db.user_state.get('current_user');
      expect(midUser?.totalPoints).toBe(135);
      expect(midUser?.criticalBonusesWon).toBe(4);

      const undo = await revertHabitCompletion('fasting', res.date);
      expect(undo.reverted).toBe(true);
      expect(undo.pointsRemoved).toBe(35);

      const afterUser = await db.user_state.get('current_user');
      const afterLog = await db.daily_logs.get('2026-06-20');
      expect(afterUser?.totalPoints).toBe(100);
      expect(afterUser?.criticalBonusesWon).toBe(3);
      expect(afterLog?.pointsEarned).toBe(0);
      expect(afterLog?.fastingDone).toBe(false);
    });

    it('reverts lottery streakShield win so complete→undo cannot farm shields', async () => {
      vi.spyOn(Math, 'random')
        .mockReturnValueOnce(0.05) // critical hit
        .mockReturnValueOnce(0.1); // won shield

      const res = await awardSpiritualHabitPoints('mulk', 'سورة الملك');
      expect(res.wonShield).toBe(true);

      const midUser = await db.user_state.get('current_user');
      expect(midUser?.streakShields).toBe(3);
      expect(midUser?.criticalBonusesWon).toBe(4);

      const undo = await revertHabitCompletion('mulk', res.date);
      expect(undo.reverted).toBe(true);
      expect(undo.pointsRemoved).toBe(15);

      const afterUser = await db.user_state.get('current_user');
      expect(afterUser?.totalPoints).toBe(100);
      expect(afterUser?.streakShields).toBe(2);
      expect(afterUser?.criticalBonusesWon).toBe(3);
    });

    it('completes and cleanly reverts quick station habits (WORK_MICRO_SPRINT, GYM_ANCHOR)', async () => {
      const workRes = await completeQuickStationHabit('WORK_MICRO_SPRINT', 15);
      const gymRes = await completeQuickStationHabit('GYM_ANCHOR', 20);
      expect(workRes.awarded).toBe(true);
      expect(gymRes.awarded).toBe(true);

      // Idempotent duplicate tap should not add extra points
      const dupRes = await completeQuickStationHabit('WORK_MICRO_SPRINT', 15);
      expect(dupRes.awarded).toBe(false);

      const midUser = await db.user_state.get('current_user');
      expect(midUser?.totalPoints).toBe(135);

      const undoWork = await revertHabitCompletion('WORK_MICRO_SPRINT', workRes.date);
      expect(undoWork.reverted).toBe(true);
      expect(undoWork.pointsRemoved).toBe(15);

      const midLog = await db.daily_logs.get('2026-06-20');
      expect(midLog?.completedStations).toEqual(['GYM_ANCHOR']);
      expect(midLog?.pointsEarned).toBe(20);

      const undoGym = await revertHabitCompletion('GYM_ANCHOR', gymRes.date);
      expect(undoGym.reverted).toBe(true);
      expect(undoGym.pointsRemoved).toBe(20);

      const afterUser = await db.user_state.get('current_user');
      const afterLog = await db.daily_logs.get('2026-06-20');
      expect(afterUser?.totalPoints).toBe(100);
      expect(afterLog?.completedStations).toEqual([]);
      expect(afterLog?.pointsEarned).toBe(0);
      expect(afterLog?.habitAwards).toBeUndefined();
    });

    it('prevents double-revert and refuses legacy entries missing stored habitAwards', async () => {
      vi.spyOn(Math, 'random').mockReturnValue(0.5);

      const res = await awardSpiritualHabitPoints('adhkar_evening', 'أذكار المساء');
      expect((await revertHabitCompletion('adhkar_evening', res.date)).reverted).toBe(true);
      const secondUndo = await revertHabitCompletion('adhkar_evening', res.date);
      expect(secondUndo.reverted).toBe(false);
      expect(secondUndo.pointsRemoved).toBe(0);

      const afterDoubleUndo = await db.user_state.get('current_user');
      expect(afterDoubleUndo?.totalPoints).toBe(100);

      // Legacy log entry with done flag but no recorded habitAwards
      await db.daily_logs.put({
        date: '2026-06-20',
        completedStations: [],
        pointsEarned: 15,
        survivalModeActive: false,
        voiceNotes: '',
        goldenNugget: '',
        mvdTasksDone: [],
        surahMulkDone: true,
      });

      const legacyUndo = await revertHabitCompletion('mulk', '2026-06-20');
      expect(legacyUndo.reverted).toBe(false);
      const legacyLog = await db.daily_logs.get('2026-06-20');
      expect(legacyLog?.surahMulkDone).toBe(true);
      expect(legacyLog?.pointsEarned).toBe(15);
    });
  });
});
