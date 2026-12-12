import { describe, it, expect } from 'vitest';
import { calculatePrayerTimes } from '../utils/prayerCalculator';
import {
  routeNotificationAction,
  getCurrentPrayerWindow,
  isWithinPrayerWindow,
  resolveQuickPrayerLog,
  parseBootNotificationAction,
  stripNotificationQueryParams,
} from './notificationActionRouter';

// Fixed date (2026-06-15, Monday) in Cairo coordinates for deterministic prayer windows
const TEST_DAY = new Date(2026, 5, 15, 12, 0, 0, 0);
const PRAYER_TIMES = calculatePrayerTimes(TEST_DAY, 30.0444, 31.2357, 'egyptian');

function atOffsetFrom(base: Date, deltaMinutes: number): Date {
  return new Date(base.getTime() + deltaMinutes * 60 * 1000);
}

describe('notificationActionRouter', () => {
  describe('mark_done (generic reminders vs valid station reminders)', () => {
    it('does NOT credit GYM_ANCHOR or any points for generic reminders without stationId', () => {
      expect(routeNotificationAction('mark_done', {}, TEST_DAY, PRAYER_TIMES)).toEqual({
        type: 'noop',
      });
      expect(
        routeNotificationAction('mark_done', { reminderId: 'rem_123' }, TEST_DAY, PRAYER_TIMES)
      ).toEqual({ type: 'noop' });
      expect(routeNotificationAction('mark_done', null, TEST_DAY, PRAYER_TIMES)).toEqual({
        type: 'noop',
      });
    });

    it('does NOT credit points when stationId is invalid or non-completable', () => {
      expect(
        routeNotificationAction(
          'mark_done',
          { stationId: 'UNKNOWN_STATION' },
          TEST_DAY,
          PRAYER_TIMES
        )
      ).toEqual({ type: 'noop' });

      expect(
        routeNotificationAction('mark_done', { stationId: 'HOME' }, TEST_DAY, PRAYER_TIMES)
      ).toEqual({ type: 'navigate', station: 'HOME', reason: 'action' });
    });

    it('completes the exact valid station from data.stationId with its base points', () => {
      expect(
        routeNotificationAction(
          'mark_done',
          { stationId: 'GYM_ANCHOR' },
          TEST_DAY,
          PRAYER_TIMES
        )
      ).toEqual({
        type: 'complete_station',
        stationId: 'GYM_ANCHOR',
        basePoints: 15,
      });

      expect(
        routeNotificationAction(
          'mark_done',
          { stationId: 'EVENING_SPRINT' },
          TEST_DAY,
          PRAYER_TIMES
        )
      ).toEqual({
        type: 'complete_station',
        stationId: 'EVENING_SPRINT',
        basePoints: 20,
      });

      expect(
        routeNotificationAction(
          'mark_done',
          { stationId: 'WORK_MICRO_SPRINT' },
          TEST_DAY,
          PRAYER_TIMES
        )
      ).toEqual({
        type: 'complete_station',
        stationId: 'WORK_MICRO_SPRINT',
        basePoints: 15,
      });
    });
  });

  describe('mark_prayed & mark_late_prayer (prayer attribution & window timing)', () => {
    it('credits Dhuhr (not Asr) as on_time when tapped after Dhuhr adhan and before Asr', () => {
      const duringDhuhr = atOffsetFrom(PRAYER_TIMES.dhuhr, 20);
      const command = routeNotificationAction(
        'mark_prayed',
        { prayerName: 'dhuhr', scheduledAt: PRAYER_TIMES.dhuhr.getTime() },
        duringDhuhr,
        PRAYER_TIMES
      );

      expect(command).toEqual({
        type: 'award_prayer',
        prayerName: 'dhuhr',
        status: 'on_time',
        isFriday: PRAYER_TIMES.isFriday,
      });
    });

    it('supports legacy data.prayer field from earlier scheduled alarms', () => {
      const duringDhuhr = atOffsetFrom(PRAYER_TIMES.dhuhr, 10);
      const command = routeNotificationAction(
        'mark_prayed',
        { prayer: 'dhuhr' },
        duringDhuhr,
        PRAYER_TIMES
      );

      expect(command).toEqual({
        type: 'award_prayer',
        prayerName: 'dhuhr',
        status: 'on_time',
        isFriday: PRAYER_TIMES.isFriday,
      });
    });

    it('records mark_prayed as late once the next prayer window has started', () => {
      const afterAsrStarts = atOffsetFrom(PRAYER_TIMES.asr, 5);
      const command = routeNotificationAction(
        'mark_prayed',
        { prayerName: 'dhuhr', scheduledAt: PRAYER_TIMES.dhuhr.getTime() },
        afterAsrStarts,
        PRAYER_TIMES
      );

      expect(command).toEqual({
        type: 'award_prayer',
        prayerName: 'dhuhr',
        status: 'late',
        isFriday: PRAYER_TIMES.isFriday,
      });
    });

    it('treats Fajr tapped after Sunrise (before Dhuhr) as late, not on_time', () => {
      const afterSunrise = atOffsetFrom(PRAYER_TIMES.sunrise, 15);
      const command = routeNotificationAction(
        'mark_prayed',
        { prayerName: 'fajr', scheduledAt: PRAYER_TIMES.fajr.getTime() },
        afterSunrise,
        PRAYER_TIMES
      );

      expect(command).toEqual({
        type: 'award_prayer',
        prayerName: 'fajr',
        status: 'late',
        isFriday: PRAYER_TIMES.isFriday,
      });
    });

    it('marks a stale previous-day notification as late even during today same prayer window', () => {
      const duringTodayDhuhr = atOffsetFrom(PRAYER_TIMES.dhuhr, 20);
      const yesterdayDhuhrMs = PRAYER_TIMES.dhuhr.getTime() - 24 * 60 * 60 * 1000;

      const command = routeNotificationAction(
        'mark_prayed',
        { prayerName: 'dhuhr', scheduledAt: yesterdayDhuhrMs },
        duringTodayDhuhr,
        PRAYER_TIMES
      );

      expect(command).toEqual({
        type: 'award_prayer',
        prayerName: 'dhuhr',
        status: 'late',
        isFriday: PRAYER_TIMES.isFriday,
      });
    });

    it('always records mark_late_prayer as late even inside the window', () => {
      const duringAsr = atOffsetFrom(PRAYER_TIMES.asr, 10);
      const command = routeNotificationAction(
        'mark_late_prayer',
        { prayerName: 'asr' },
        duringAsr,
        PRAYER_TIMES
      );

      expect(command).toEqual({
        type: 'award_prayer',
        prayerName: 'asr',
        status: 'late',
        isFriday: PRAYER_TIMES.isFriday,
      });
    });

    it('keeps Isha on_time in the pre-Fajr night window when scheduled for that night', () => {
      const afterMidnightBeforeFajr = atOffsetFrom(PRAYER_TIMES.fajr, -90);
      const lastNightIshaMs = PRAYER_TIMES.isha.getTime() - 24 * 60 * 60 * 1000;

      expect(
        isWithinPrayerWindow('isha', afterMidnightBeforeFajr, PRAYER_TIMES, lastNightIshaMs)
      ).toBe(true);

      const command = routeNotificationAction(
        'mark_prayed',
        { prayerName: 'isha', scheduledAt: lastNightIshaMs },
        afterMidnightBeforeFajr,
        PRAYER_TIMES
      );

      expect(command).toEqual({
        type: 'award_prayer',
        prayerName: 'isha',
        status: 'on_time',
        isFriday: PRAYER_TIMES.isFriday,
      });
    });
  });

  describe('missing-data & missing-location fallbacks', () => {
    it('uses the prayer whose window contains now (current, not next) when prayerName is missing', () => {
      const duringDhuhr = atOffsetFrom(PRAYER_TIMES.dhuhr, 30);
      expect(getCurrentPrayerWindow(duringDhuhr, PRAYER_TIMES)).toBe('dhuhr');

      expect(routeNotificationAction('mark_prayed', {}, duringDhuhr, PRAYER_TIMES)).toEqual({
        type: 'award_prayer',
        prayerName: 'dhuhr',
        status: 'on_time',
        isFriday: PRAYER_TIMES.isFriday,
      });

      const afterSunriseBeforeDhuhr = atOffsetFrom(PRAYER_TIMES.sunrise, 45);
      expect(getCurrentPrayerWindow(afterSunriseBeforeDhuhr, PRAYER_TIMES)).toBe('fajr');
      expect(
        routeNotificationAction('mark_prayed', {}, afterSunriseBeforeDhuhr, PRAYER_TIMES)
      ).toEqual({
        type: 'award_prayer',
        prayerName: 'fajr',
        status: 'late',
        isFriday: PRAYER_TIMES.isFriday,
      });

      const duringAsr = atOffsetFrom(PRAYER_TIMES.asr, 20);
      expect(
        routeNotificationAction('mark_late_prayer', undefined, duringAsr, PRAYER_TIMES)
      ).toEqual({
        type: 'award_prayer',
        prayerName: 'asr',
        status: 'late',
        isFriday: PRAYER_TIMES.isFriday,
      });
    });

    it('skips awarding and opens prayer station when prayerTimes is null (no saved location)', () => {
      const duringDhuhr = atOffsetFrom(PRAYER_TIMES.dhuhr, 15);
      expect(
        routeNotificationAction('mark_prayed', { prayerName: 'dhuhr' }, duringDhuhr, null)
      ).toEqual({
        type: 'navigate',
        station: 'HOME',
        reason: 'missing_location',
      });

      expect(routeNotificationAction('mark_late_prayer', {}, duringDhuhr, null)).toEqual({
        type: 'navigate',
        station: 'HOME',
        reason: 'missing_location',
      });
    });

    it('skips awarding when explicit prayerName is invalid (e.g. sunrise)', () => {
      const duringDhuhr = atOffsetFrom(PRAYER_TIMES.dhuhr, 15);
      expect(
        routeNotificationAction('mark_prayed', { prayerName: 'sunrise' }, duringDhuhr, PRAYER_TIMES)
      ).toEqual({
        type: 'navigate',
        station: 'HOME',
        reason: 'missing_prayer_window',
      });
    });
  });

  describe('navigation, study, modal, and body-click actions', () => {
    it('routes non-prayer actions accurately without false station completion', () => {
      expect(routeNotificationAction('open_prayer', {}, TEST_DAY, PRAYER_TIMES)).toEqual({
        type: 'navigate',
        station: 'HOME',
        reason: 'action',
      });
      expect(routeNotificationAction('open_wird', {}, TEST_DAY, PRAYER_TIMES)).toEqual({
        type: 'navigate',
        station: 'COMMUTE_MORNING',
        reason: 'action',
      });
      expect(routeNotificationAction('open_checkin', {}, TEST_DAY, PRAYER_TIMES)).toEqual({
        type: 'navigate',
        station: 'RETROSPECTIVE_CHECKIN',
        reason: 'action',
      });
      expect(routeNotificationAction('open_sleep', {}, TEST_DAY, PRAYER_TIMES)).toEqual({
        type: 'open_modal',
        modal: 'sleep_rest',
      });
      expect(routeNotificationAction('quick_reminder', {}, TEST_DAY, PRAYER_TIMES)).toEqual({
        type: 'open_modal',
        modal: 'quick_reminder',
      });
      expect(
        routeNotificationAction('start_timer', { stationId: 'GYM_ANCHOR' }, TEST_DAY, PRAYER_TIMES)
      ).toEqual({
        type: 'navigate',
        station: 'GYM_ANCHOR',
        reason: 'action',
      });
      expect(routeNotificationAction('start_timer', {}, TEST_DAY, PRAYER_TIMES)).toEqual({
        type: 'navigate',
        station: 'WORK_MICRO_SPRINT',
        reason: 'action',
      });
      expect(
        routeNotificationAction('start_study', { courseId: 'c1' }, TEST_DAY, PRAYER_TIMES)
      ).toEqual({
        type: 'start_study',
        station: 'WORK_MICRO_SPRINT',
        courseId: 'c1',
      });
      expect(routeNotificationAction('defer_to_buffer', {}, TEST_DAY, PRAYER_TIMES)).toEqual({
        type: 'defer_to_buffer',
        taskTitle: 'مهمة عبر الإشعار التفاعلي',
        durationMin: 20,
      });
      expect(
        routeNotificationAction('', { stationId: 'EVENING_SPRINT' }, TEST_DAY, PRAYER_TIMES)
      ).toEqual({
        type: 'navigate',
        station: 'EVENING_SPRINT',
        reason: 'action',
      });
    });
  });

  describe('cold-boot query parameter helpers', () => {
    it('parses ?action=... and notification payload params from location search', () => {
      expect(parseBootNotificationAction('')).toBeNull();
      expect(parseBootNotificationAction('?station=HOME')).toBeNull();

      expect(
        parseBootNotificationAction(
          '?station=HOME&action=mark_prayed&prayerName=dhuhr&scheduledAt=1781524800000'
        )
      ).toEqual({
        action: 'mark_prayed',
        data: {
          stationId: undefined,
          prayerName: 'dhuhr',
          prayer: undefined,
          scheduledAt: 1781524800000,
          reminderId: undefined,
          taskId: undefined,
          courseId: undefined,
          type: undefined,
        },
      });
    });

    it('strips notification query params cleanly while preserving pathname, non-notif params, and hash', () => {
      expect(stripNotificationQueryParams('https://midmar.app/#home')).toBeNull();
      expect(
        stripNotificationQueryParams('https://midmar.app/?action=quick_reminder')
      ).toBe('/');
      expect(
        stripNotificationQueryParams(
          'https://midmar.app/?station=HOME&action=mark_prayed&prayerName=dhuhr&scheduledAt=123#home'
        )
      ).toBe('/?station=HOME#home');
    });
  });

  describe('resolveQuickPrayerLog (command palette decision)', () => {
    const SAVED_RIYADH_LOC = {
      city: 'riyadh',
      latitude: 24.7136,
      longitude: 46.6753,
      calculationMethod: 'umm_al_qura' as const,
    };

    it('returns missing_location when prayerLocation is absent or lacks finite coordinates', () => {
      expect(resolveQuickPrayerLog('dhuhr', undefined, TEST_DAY)).toEqual({
        ok: false,
        reason: 'missing_location',
      });
      expect(resolveQuickPrayerLog('fajr', null, TEST_DAY)).toEqual({
        ok: false,
        reason: 'missing_location',
      });
      expect(
        resolveQuickPrayerLog(
          'asr',
          { city: 'bad', latitude: Number.NaN, longitude: 46.6753, calculationMethod: 'umm_al_qura' },
          TEST_DAY
        )
      ).toEqual({
        ok: false,
        reason: 'missing_location',
      });
    });

    it('awards on_time inside the prayer window using saved prayerLocation (not Cairo fallback)', () => {
      const riyadhTimes = calculatePrayerTimes(TEST_DAY, 24.7136, 46.6753, 'umm_al_qura');
      const duringDhuhr = atOffsetFrom(riyadhTimes.dhuhr, 15);

      expect(resolveQuickPrayerLog('dhuhr', SAVED_RIYADH_LOC, duringDhuhr)).toEqual({
        ok: true,
        prayerName: 'dhuhr',
        status: 'on_time',
        isFriday: false,
      });
    });

    it('marks prayer as late once its window has ended (e.g. Fajr after sunrise, Dhuhr after Asr)', () => {
      const riyadhTimes = calculatePrayerTimes(TEST_DAY, 24.7136, 46.6753, 'umm_al_qura');

      expect(
        resolveQuickPrayerLog('fajr', SAVED_RIYADH_LOC, atOffsetFrom(riyadhTimes.sunrise, 10))
      ).toEqual({
        ok: true,
        prayerName: 'fajr',
        status: 'late',
        isFriday: false,
      });

      expect(
        resolveQuickPrayerLog('dhuhr', SAVED_RIYADH_LOC, atOffsetFrom(riyadhTimes.asr, 5))
      ).toEqual({
        ok: true,
        prayerName: 'dhuhr',
        status: 'late',
        isFriday: false,
      });
    });

    it('keeps Isha on_time in the pre-Fajr night window and preserves Friday flag', () => {
      const riyadhTimes = calculatePrayerTimes(TEST_DAY, 24.7136, 46.6753, 'umm_al_qura');
      const beforeFajr = atOffsetFrom(riyadhTimes.fajr, -45);

      expect(resolveQuickPrayerLog('isha', SAVED_RIYADH_LOC, beforeFajr)).toEqual({
        ok: true,
        prayerName: 'isha',
        status: 'on_time',
        isFriday: false,
      });

      const fridayDay = new Date(2026, 5, 19, 12, 0, 0, 0);
      const fridayTimes = calculatePrayerTimes(fridayDay, 24.7136, 46.6753, 'umm_al_qura');
      expect(
        resolveQuickPrayerLog('dhuhr', SAVED_RIYADH_LOC, atOffsetFrom(fridayTimes.dhuhr, 10))
      ).toEqual({
        ok: true,
        prayerName: 'dhuhr',
        status: 'on_time',
        isFriday: true,
      });
    });
  });
});
