import { describe, it, expect } from 'vitest';
import type { CalculatedPrayerTimes } from '../utils/prayerCalculator';
import {
  computeNowContext,
  formatMinutesAr,
  getNextPrayer,
  type NowContextInput,
  type NowHabitFlags,
} from './nowContextEngine';

// Deterministic synthetic prayer schedule (local time) — Monday 2026-06-15.
const Y = 2026;
const MO = 5; // June
const D = 15; // Monday
const FRI = 19; // Friday

function at(h: number, m: number, day = D): Date {
  return new Date(Y, MO, day, h, m, 0, 0);
}

function times(
  overrides: Partial<Record<'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha', [number, number]>> = {},
  day = D
): CalculatedPrayerTimes {
  const base = {
    fajr: [4, 10],
    sunrise: [5, 55],
    dhuhr: [12, 55],
    asr: [16, 30],
    maghrib: [19, 58],
    isha: [21, 30],
    ...overrides,
  } as Record<string, [number, number]>;
  const mk = (k: string) => at(base[k][0], base[k][1], day);
  return {
    fajr: mk('fajr'),
    sunrise: mk('sunrise'),
    duha: at(6, 15, day),
    dhuhr: mk('dhuhr'),
    asr: mk('asr'),
    maghrib: mk('maghrib'),
    isha: mk('isha'),
    qiyam: at(1, 30, day),
    isFriday: new Date(Y, MO, day).getDay() === 5,
  };
}

const NONE_DONE: NowHabitFlags = {
  quranWirdDone: false,
  adhkarMorningDone: false,
  adhkarEveningDone: false,
  workSprintDone: false,
  gymDone: false,
  surahMulkDone: false,
  surahKahfDone: false,
};
const ALL_DONE: NowHabitFlags = {
  quranWirdDone: true,
  adhkarMorningDone: true,
  adhkarEveningDone: true,
  workSprintDone: true,
  gymDone: true,
  surahMulkDone: true,
  surahKahfDone: true,
};
const ALL_PRAYED = {
  fajr: 'on_time',
  dhuhr: 'on_time',
  asr: 'on_time',
  maghrib: 'on_time',
  isha: 'on_time',
} as const;

function input(partial: Partial<NowContextInput> & { now: Date }): NowContextInput {
  return {
    prayerTimes: times(),
    prayersLogged: {},
    habits: NONE_DONE,
    workStartHour: 9,
    workEndHour: 17,
    isFriday: false,
    ...partial,
  };
}

describe('nowContextEngine — computeNowContext', () => {
  it('asks the user to set a location when no prayer times are available', () => {
    const ctx = computeNowContext(input({ now: at(13, 0), prayerTimes: null }));
    expect(ctx.kind).toBe('set_location');
    expect(ctx.primaryAction.action).toEqual({ type: 'open_location' });
  });

  it('(a) asks "did you pray Dhuhr?" inside the window when unlogged (on time + snooze)', () => {
    const ctx = computeNowContext(input({ now: at(13, 20) }));
    expect(ctx.kind).toBe('prayer_check');
    expect(ctx.titleAr).toBe('صلّيت الظهر؟');
    expect(ctx.primaryAction.action).toEqual({ type: 'log_prayer', prayer: 'dhuhr', status: 'on_time' });
    expect(ctx.secondaryAction?.action).toEqual({ type: 'snooze_prayer', prayer: 'dhuhr' });
  });

  it('(a) skips the prayer check when the current prayer is already logged', () => {
    const ctx = computeNowContext(input({ now: at(13, 20), prayersLogged: { dhuhr: 'in_group' } }));
    expect(ctx.kind).toBe('focus_sprint');
  });

  it('(a) treats pending/missed as not logged', () => {
    const ctx = computeNowContext(input({ now: at(13, 20), prayersLogged: { dhuhr: 'pending' } }));
    expect(ctx.kind).toBe('prayer_check');
  });

  it('(a) boundary: exactly 90 min after adhan still asks, 91 min does not', () => {
    expect(computeNowContext(input({ now: at(14, 25) })).kind).toBe('prayer_check');
    expect(computeNowContext(input({ now: at(14, 26) })).kind).toBe('focus_sprint');
  });

  it('(a) Fajr after sunrise (still ≤ 90 min) is offered as late (qada)', () => {
    const t = times({ fajr: [4, 10], sunrise: [5, 20] });
    const ctx = computeNowContext(input({ now: at(5, 30), prayerTimes: t }));
    expect(ctx.kind).toBe('prayer_check');
    expect(ctx.primaryAction.action).toEqual({ type: 'log_prayer', prayer: 'fajr', status: 'late' });
  });

  it('(a) Isha after midnight within 90 min of last night’s adhan is still asked on time', () => {
    const t = times({ isha: [23, 30] });
    const ctx = computeNowContext(input({ now: at(0, 15), prayerTimes: t }));
    expect(ctx.kind).toBe('prayer_check');
    expect(ctx.primaryAction.action).toEqual({ type: 'log_prayer', prayer: 'isha', status: 'on_time' });
  });

  it('(g) Isha after midnight beyond 90 min falls to the night routine (Al-Mulk)', () => {
    const ctx = computeNowContext(input({ now: at(0, 30) }));
    expect(ctx.kind).toBe('night_mulk');
    expect(ctx.countdownTarget?.getTime()).toBe(at(4, 10).getTime());
  });

  it('(a) snoozed prayer is hidden until the snooze expires', () => {
    const snoozedUntil = { dhuhr: at(13, 30) };
    expect(computeNowContext(input({ now: at(13, 20), snoozedUntil })).kind).toBe('focus_sprint');
    expect(computeNowContext(input({ now: at(13, 31), snoozedUntil })).kind).toBe('prayer_check');
  });

  it('(b) shows pre-prayer prep with a countdown when next adhan ≤ 15 min', () => {
    const ctx = computeNowContext(input({ now: at(12, 40) }));
    expect(ctx.kind).toBe('pre_prayer');
    expect(ctx.countdownTarget?.getTime()).toBe(at(12, 55).getTime());
    expect(ctx.primaryAction.action).toEqual({ type: 'open_tasbih', preset: 'istighfar' });
    // 16 minutes before → not yet
    expect(computeNowContext(input({ now: at(12, 39) })).kind).toBe('focus_sprint');
  });

  it('(a) beats (b): unlogged Maghrib wins over an imminent Isha', () => {
    const t = times({ maghrib: [19, 58], isha: [20, 10] });
    const ctx = computeNowContext(input({ now: at(20, 0), prayerTimes: t }));
    expect(ctx.kind).toBe('prayer_check');
    expect(ctx.primaryAction.action).toMatchObject({ prayer: 'maghrib' });
  });

  it('(c) Friday morning before Dhuhr suggests Al-Kahf, even during work hours', () => {
    const t = times({}, FRI);
    const ctx = computeNowContext(input({ now: at(9, 30, FRI), prayerTimes: t, isFriday: true }));
    expect(ctx.kind).toBe('friday_kahf');
    expect(ctx.primaryAction.action).toEqual({ type: 'open_kahf' });
  });

  it('(c) Friday: Kahf done falls through; Dhuhr is named الجمعة', () => {
    const t = times({}, FRI);
    const habits = { ...NONE_DONE, surahKahfDone: true };
    const morning = computeNowContext(input({ now: at(7, 0, FRI), prayerTimes: t, isFriday: true, habits }));
    expect(morning.kind).toBe('morning_adhkar');
    const check = computeNowContext(input({ now: at(13, 10, FRI), prayerTimes: t, isFriday: true, habits }));
    expect(check.titleAr).toBe('صلّيت الجمعة؟');
  });

  it('(d) morning adhkar after sunrise until 10:00 only', () => {
    expect(computeNowContext(input({ now: at(7, 0) })).kind).toBe('morning_adhkar');
    expect(computeNowContext(input({ now: at(10, 0) })).kind).toBe('focus_sprint');
    const done = { ...NONE_DONE, adhkarMorningDone: true };
    expect(computeNowContext(input({ now: at(7, 0), habits: done })).kind).toBe('quran_wird');
  });

  it('(e) work hours with sprint pending → focus sprint; sprint done → Quran wird fallback', () => {
    const ctx = computeNowContext(input({ now: at(10, 30), habits: { ...NONE_DONE, adhkarMorningDone: true } }));
    expect(ctx.kind).toBe('focus_sprint');
    expect(ctx.titleAr).toBe('ابدأ جلسة تركيز ٢٠ دقيقة');
    expect(ctx.primaryAction.action).toEqual({ type: 'open_station', station: 'WORK_MICRO_SPRINT' });
    const done = computeNowContext(
      input({ now: at(10, 30), habits: { ...NONE_DONE, adhkarMorningDone: true, workSprintDone: true } })
    );
    expect(done.kind).toBe('quran_wird');
  });

  it('(f) evening adhkar after Asr, but focus sprint wins while still inside work hours', () => {
    const prayed = { asr: 'on_time' as const };
    expect(computeNowContext(input({ now: at(16, 50), prayersLogged: prayed })).kind).toBe('focus_sprint');
    const ctx = computeNowContext(input({ now: at(17, 30), prayersLogged: prayed }));
    expect(ctx.kind).toBe('evening_adhkar');
    expect(ctx.primaryAction.action).toEqual({ type: 'open_adhkar', period: 'evening' });
  });

  it('(g) night after Isha + 90: Al-Mulk, then sleep prep once Mulk is done; countdown to tomorrow’s Fajr', () => {
    const mulk = computeNowContext(input({ now: at(23, 30), prayersLogged: ALL_PRAYED }));
    expect(mulk.kind).toBe('night_mulk');
    expect(mulk.countdownTarget?.getTime()).toBe(at(4, 10, D + 1).getTime());
    const sleep = computeNowContext(
      input({ now: at(23, 30), prayersLogged: ALL_PRAYED, habits: { ...NONE_DONE, surahMulkDone: true } })
    );
    expect(sleep.kind).toBe('sleep_prep');
    expect(sleep.primaryAction.action).toEqual({ type: 'open_sleep' });
  });

  it('(g) pre-dawn boundary: Fajr − 30 is no longer night', () => {
    expect(computeNowContext(input({ now: at(3, 39) })).kind).toBe('night_mulk');
    expect(computeNowContext(input({ now: at(3, 40) })).kind).not.toMatch(/night_mulk|sleep_prep/);
  });

  it('(h) everything done → calm "اكتمل يومك" with the weekly report', () => {
    const ctx = computeNowContext(input({ now: at(15, 0), prayersLogged: ALL_PRAYED, habits: ALL_DONE }));
    expect(ctx.kind).toBe('day_complete');
    expect(ctx.titleAr).toBe('اكتمل يومك');
    expect(ctx.tone).toBe('mint');
    expect(ctx.primaryAction.action).toEqual({ type: 'open_weekly_report' });
  });

  it('(h) Friday requires Kahf for day_complete; otherwise on_track', () => {
    const t = times({}, FRI);
    const habits = { ...ALL_DONE, surahKahfDone: false };
    const ctx = computeNowContext(
      input({ now: at(15, 0, FRI), prayerTimes: t, isFriday: true, prayersLogged: ALL_PRAYED, habits })
    );
    expect(ctx.kind).toBe('on_track');
    expect(ctx.primaryAction.action).toEqual({ type: 'scroll_routine' });
  });

  it('(h) gym fallback after work hours when other anchors are handled', () => {
    const habits = { ...ALL_DONE, gymDone: false };
    const ctx = computeNowContext(input({ now: at(18, 0), prayersLogged: ALL_PRAYED, habits }));
    expect(ctx.kind).toBe('gym');
    expect(ctx.primaryAction.action).toEqual({ type: 'open_station', station: 'GYM_ANCHOR' });
  });

  it('respects custom work hours', () => {
    const habits = { ...NONE_DONE, adhkarMorningDone: true };
    const ctx = computeNowContext(input({ now: at(10, 30), habits, workStartHour: 13, workEndHour: 21 }));
    expect(ctx.kind).toBe('quran_wird');
  });
});

describe('nowContextEngine — helpers', () => {
  it('getNextPrayer rolls over to tomorrow’s Fajr after Isha', () => {
    const next = getNextPrayer(at(22, 0), times());
    expect(next.prayer).toBe('fajr');
    expect(next.at.getTime()).toBe(at(4, 10, D + 1).getTime());
  });

  it('formatMinutesAr uses correct Arabic number agreement', () => {
    expect(formatMinutesAr(1)).toBe('دقيقة');
    expect(formatMinutesAr(2)).toBe('دقيقتين');
    expect(formatMinutesAr(5)).toBe('5 دقائق');
    expect(formatMinutesAr(14)).toBe('14 دقيقة');
    expect(formatMinutesAr(60)).toBe('ساعة');
    expect(formatMinutesAr(125)).toBe('ساعتين و5 دقائق');
  });
});
