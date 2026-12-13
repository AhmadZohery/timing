// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';

const { mockState, localNotificationsMock } = vi.hoisted(() => {
  const listeners = new Map<string, Array<(payload: any) => void>>();
  const state = {
    isNative: true,
    platform: 'android' as 'android' | 'ios' | 'web',
    listeners,
  };
  const mock = {
    checkPermissions: vi.fn(async () => ({ display: 'granted' })),
    requestPermissions: vi.fn(async () => ({ display: 'granted' })),
    checkExactNotificationSetting: vi.fn(async () => ({ exact_alarm: 'granted' })),
    changeExactNotificationSetting: vi.fn(async () => ({ exact_alarm: 'granted' })),
    registerActionTypes: vi.fn(async () => {}),
    createChannel: vi.fn(async () => {}),
    schedule: vi.fn(async ({ notifications }: { notifications: any[] }) => ({
      notifications: notifications.map((n) => ({ id: n.id })),
    })),
    getPending: vi.fn(async () => ({ notifications: [] as any[] })),
    cancel: vi.fn(async () => {}),
    getDeliveredNotifications: vi.fn(async () => ({ notifications: [] as any[] })),
    removeDeliveredNotifications: vi.fn(async () => {}),
    removeAllDeliveredNotifications: vi.fn(async () => {}),
    addListener: vi.fn(async (eventName: string, fn: (payload: any) => void) => {
      const arr = listeners.get(eventName) ?? [];
      arr.push(fn);
      listeners.set(eventName, arr);
      return {
        remove: async () => {
          listeners.set(
            eventName,
            (listeners.get(eventName) ?? []).filter((f) => f !== fn)
          );
        },
      };
    }),
  };
  return { mockState: state, localNotificationsMock: mock };
});

vi.mock('./native', () => ({
  isNative: () => mockState.isNative,
  platform: () => mockState.platform,
  getLocalNotifications: async () => (mockState.isNative ? { LocalNotifications: localNotificationsMock } : null),
}));

import {
  tagToNotificationId,
  resolveActionTypeId,
  mapAlarmToLocalNotification,
  parseActionPerformed,
  nativeNotifications,
  MIDMAR_NOTIFICATION_ACTION_EVENT,
  MIDMAR_NOTIFICATION_CHANNEL_ID,
  NATIVE_ACTION_TYPES,
} from './nativeNotifications';
import { routeNotificationAction } from '../services/notificationActionRouter';
import { calculatePrayerTimes } from '../utils/prayerCalculator';
import type { ScheduledAlarmItem } from '../services/autonomousNotificationScheduler';

describe('nativeNotifications adapter', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockState.isNative = true;
    mockState.platform = 'android';
    mockState.listeners.clear();
    localNotificationsMock.checkPermissions.mockResolvedValue({ display: 'granted' });
    localNotificationsMock.requestPermissions.mockResolvedValue({ display: 'granted' });
    localNotificationsMock.checkExactNotificationSetting.mockResolvedValue({ exact_alarm: 'granted' });
    localNotificationsMock.changeExactNotificationSetting.mockResolvedValue({ exact_alarm: 'granted' });
    localNotificationsMock.getPending.mockResolvedValue({ notifications: [] });
    localNotificationsMock.getDeliveredNotifications.mockResolvedValue({ notifications: [] });
  });

  describe('tagToNotificationId hash stability', () => {
    it('returns the exact same positive 32-bit integer for the same tag across calls', () => {
      const tags = [
        'adhan-fajr',
        'adhan-dhuhr',
        'follow1-asr',
        'custom-rem-123',
        'task-abc',
        'course-xyz',
        '',
      ];

      for (const tag of tags) {
        const first = tagToNotificationId(tag);
        const second = tagToNotificationId(tag);
        expect(first).toBe(second);
        expect(Number.isInteger(first)).toBe(true);
        expect(first).toBeGreaterThanOrEqual(1);
        expect(first).toBeLessThanOrEqual(2147483647);
      }
    });

    it('produces distinct IDs for distinct tags/alarm IDs', () => {
      const ids = new Set([
        tagToNotificationId('adhan_fajr_2026-06-15'),
        tagToNotificationId('adhan_fajr_2026-06-16'),
        tagToNotificationId('adhan_dhuhr_2026-06-15'),
        tagToNotificationId('follow1-fajr'),
        tagToNotificationId('custom_1_2026-06-15'),
      ]);
      expect(ids.size).toBe(5);
    });
  });

  describe('alarm -> LocalNotificationSchema mapping', () => {
    it('maps prayer alarm fields with allowWhileIdle: true and prayer actionTypeId', () => {
      const ts = Date.now() + 60 * 60 * 1000;
      const alarm: ScheduledAlarmItem = {
        id: 'adhan_dhuhr_2026-06-15',
        tag: 'adhan-dhuhr',
        title: 'الله أكبر، حان الآن موعد صلاة الظهر 🕌',
        body: 'حيّ على الصلاة، حيّ على الفلاح.',
        timestampMs: ts,
        url: '/?station=HOME',
        actions: [
          { action: 'mark_prayed', title: 'صليت في وقتها ✔' },
          { action: 'snooze', title: 'سأصلي الآن 🤲' },
        ],
        data: { prayerName: 'dhuhr', scheduledAt: ts },
      };

      const mapped = mapAlarmToLocalNotification(alarm, {
        channelId: MIDMAR_NOTIFICATION_CHANNEL_ID,
      });

      expect(mapped.id).toBe(tagToNotificationId('adhan_dhuhr_2026-06-15'));
      expect(mapped.title).toBe(alarm.title);
      expect(mapped.body).toBe(alarm.body);
      expect(mapped.autoCancel).toBe(true);
      expect(mapped.channelId).toBe(MIDMAR_NOTIFICATION_CHANNEL_ID);
      expect(mapped.actionTypeId).toBe('midmar-prayer');
      expect(mapped.schedule).toEqual({
        at: new Date(ts),
        allowWhileIdle: true,
      });
      expect(mapped.extra).toMatchObject({
        prayerName: 'dhuhr',
        scheduledAt: ts,
        tag: 'adhan-dhuhr',
        alarmId: 'adhan_dhuhr_2026-06-15',
        url: '/?station=HOME',
        midmarAlarm: true,
      });
    });

    it('prevents ID collisions between today and tomorrow alarms sharing the same tag', () => {
      const baseTime = Date.now() + 3600_000;
      const todayFajr = mapAlarmToLocalNotification({
        id: 'adhan_fajr_2026-06-15',
        tag: 'adhan-fajr',
        title: 'Fajr Today',
        body: 'Prayer time',
        timestampMs: baseTime,
      });
      const tomorrowFajr = mapAlarmToLocalNotification({
        id: 'adhan_fajr_2026-06-16',
        tag: 'adhan-fajr',
        title: 'Fajr Tomorrow',
        body: 'Prayer time',
        timestampMs: baseTime + 86_400_000,
      });

      expect(todayFajr.id).not.toBe(tomorrowFajr.id);
      expect(todayFajr.extra.tag).toBe('adhan-fajr');
      expect(tomorrowFajr.extra.tag).toBe('adhan-fajr');
    });

    it('resolves action types for mark_prayed, mark_done, start_task, start_study, snooze', () => {
      expect(resolveActionTypeId([{ action: 'mark_prayed', title: 'Prayed' }])).toBe('midmar-prayer');
      expect(resolveActionTypeId([{ action: 'mark_done', title: 'Done' }])).toBe('midmar-done-snooze');
      expect(resolveActionTypeId([{ action: 'start_task', title: 'Start' }])).toBe('midmar-task');
      expect(resolveActionTypeId([{ action: 'start_study', title: 'Study' }])).toBe('midmar-study');
      expect(resolveActionTypeId([{ action: 'snooze', title: 'Snooze' }])).toBe('midmar-snooze');
      expect(resolveActionTypeId(undefined)).toBeUndefined();
    });
  });

  describe('actionPerformed parsing & routing through notificationActionRouter', () => {
    const testDay = new Date(2026, 5, 15, 12, 0, 0, 0);
    const prayerTimes = calculatePrayerTimes(testDay, 30.0444, 31.2357, 'egyptian');

    it('routes mark_prayed action to award_prayer command', () => {
      const duringDhuhr = new Date(prayerTimes.dhuhr.getTime() + 15 * 60_000);
      const parsed = parseActionPerformed({
        actionId: 'mark_prayed',
        notification: {
          id: 101,
          title: 'Dhuhr',
          body: 'Adhan',
          extra: {
            prayerName: 'dhuhr',
            scheduledAt: prayerTimes.dhuhr.getTime(),
            tag: 'adhan-dhuhr',
          },
        },
      });

      expect(parsed.kind).toBe('dispatch');
      if (parsed.kind === 'dispatch') {
        const command = routeNotificationAction(parsed.action, parsed.data, duringDhuhr, prayerTimes);
        expect(command).toEqual({
          type: 'award_prayer',
          prayerName: 'dhuhr',
          status: 'on_time',
          isFriday: prayerTimes.isFriday,
        });
      }
    });

    it('routes mark_done action with stationId to complete_station command', () => {
      const parsed = parseActionPerformed({
        actionId: 'mark_done',
        notification: {
          id: 102,
          title: 'Gym',
          body: 'Workout',
          extra: { stationId: 'GYM_ANCHOR', tag: 'station-gym' },
        },
      });

      expect(parsed.kind).toBe('dispatch');
      if (parsed.kind === 'dispatch') {
        expect(routeNotificationAction(parsed.action, parsed.data, testDay, prayerTimes)).toEqual({
          type: 'complete_station',
          stationId: 'GYM_ANCHOR',
          basePoints: 15,
        });
      }
    });

    it('normalizes Android tap actionId to body navigation without completing station', () => {
      const parsed = parseActionPerformed({
        actionId: 'tap',
        notification: {
          id: 103,
          title: 'Evening Sprint',
          body: 'Focus',
          extra: { stationId: 'EVENING_SPRINT', tag: 'station-evening' },
        },
      });

      expect(parsed.kind).toBe('dispatch');
      if (parsed.kind === 'dispatch') {
        expect(parsed.action).toBe('');
        expect(routeNotificationAction(parsed.action, parsed.data, testDay, prayerTimes)).toEqual({
          type: 'navigate',
          station: 'EVENING_SPRINT',
          reason: 'action',
        });
      }
    });

    it('builds a 10-minute snooze alarm on snooze action', () => {
      const fixedNow = 1_780_000_000_000;
      const parsed = parseActionPerformed(
        {
          actionId: 'snooze',
          notification: {
            id: 104,
            title: 'صلاة العصر',
            body: 'حان وقت الصلاة',
            extra: { tag: 'adhan-asr', prayerName: 'asr', url: '/?station=HOME' },
          },
        },
        fixedNow
      );

      expect(parsed.kind).toBe('snooze');
      if (parsed.kind === 'snooze') {
        expect(parsed.alarm.tag).toBe('adhan-asr-snooze');
        expect(parsed.alarm.timestampMs).toBe(fixedNow + 10 * 60 * 1000);
        expect(parsed.alarm.data?.prayerName).toBe('asr');
      }
    });
  });

  describe('plugin orchestration (mocked @capacitor/local-notifications)', () => {
    it('requests permission, checks exact alarm setting, and links to settings if denied', async () => {
      localNotificationsMock.checkPermissions.mockResolvedValueOnce({ display: 'prompt' });
      localNotificationsMock.requestPermissions.mockResolvedValueOnce({ display: 'granted' });
      localNotificationsMock.checkExactNotificationSetting.mockResolvedValueOnce({
        exact_alarm: 'denied',
      });

      const perm = await nativeNotifications.requestPermission();

      expect(perm).toBe('granted');
      expect(localNotificationsMock.requestPermissions).toHaveBeenCalledTimes(1);
      expect(localNotificationsMock.registerActionTypes).toHaveBeenCalledWith({
        types: NATIVE_ACTION_TYPES,
      });
      expect(localNotificationsMock.createChannel).toHaveBeenCalledWith(
        expect.objectContaining({ id: MIDMAR_NOTIFICATION_CHANNEL_ID })
      );
      expect(localNotificationsMock.checkExactNotificationSetting).toHaveBeenCalledTimes(1);
      expect(localNotificationsMock.changeExactNotificationSetting).toHaveBeenCalledTimes(1);
    });

    it('cancels previous pending notifications by tag and schedules future alarms with allowWhileIdle', async () => {
      const futureMs = Date.now() + 60_000;
      const pastMs = Date.now() - 60_000;
      localNotificationsMock.getPending.mockResolvedValueOnce({
        notifications: [
          { id: 999, title: 'Old Fajr', body: 'old', extra: { tag: 'adhan-fajr', midmarAlarm: true } },
          { id: 888, title: 'Snoozed', body: 'keep', extra: { tag: 'adhan-isha-snooze', midmarAlarm: true, isSnooze: true } },
        ],
      });

      const count = await nativeNotifications.schedule(
        [
          {
            id: 'past_item',
            tag: 'past-tag',
            title: 'Past',
            body: 'Should skip',
            timestampMs: pastMs,
          },
          {
            id: 'adhan_fajr_2026-06-15',
            tag: 'adhan-fajr',
            title: 'Fajr',
            body: 'Adhan',
            timestampMs: futureMs,
            actions: [{ action: 'mark_prayed', title: 'Prayed' }],
            data: { prayerName: 'fajr', scheduledAt: futureMs },
          },
        ],
        { replaceAll: true }
      );

      expect(count).toBe(1);
      expect(localNotificationsMock.cancel).toHaveBeenCalledWith({
        notifications: [{ id: 999 }],
      });
      expect(localNotificationsMock.schedule).toHaveBeenCalledTimes(1);
      const scheduledPayload = localNotificationsMock.schedule.mock.calls[0][0].notifications;
      expect(scheduledPayload).toHaveLength(1);
      expect(scheduledPayload[0].schedule.allowWhileIdle).toBe(true);
    });

    it('dispatches midmar:notification-action event when handleActionPerformed fires', async () => {
      const received: Array<{ action: string; data: any }> = [];
      const listener = (e: Event) => {
        received.push((e as CustomEvent).detail);
      };
      window.addEventListener(MIDMAR_NOTIFICATION_ACTION_EVENT, listener);
      nativeNotifications.markActionListenerReady(true);

      await nativeNotifications.handleActionPerformed({
        actionId: 'mark_done',
        notification: {
          id: 55,
          title: 'Task',
          body: 'Work',
          extra: { stationId: 'WORK_MICRO_SPRINT', tag: 'task-1' },
        },
      });

      window.removeEventListener(MIDMAR_NOTIFICATION_ACTION_EVENT, listener);

      expect(received).toEqual([
        {
          action: 'mark_done',
          data: { stationId: 'WORK_MICRO_SPRINT' },
        },
      ]);
    });
  });
});
