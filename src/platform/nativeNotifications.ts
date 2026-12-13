import type {
  ActionPerformed,
  ActionType,
  LocalNotificationSchema,
} from '@capacitor/local-notifications';
import type { ScheduledAlarmItem } from '../services/autonomousNotificationScheduler';
import type { NotificationActionData } from '../services/notificationActionRouter';
import { getLocalNotifications, isNative, platform } from './native';

export const MIDMAR_NOTIFICATION_CHANNEL_ID = 'midmar-alarms';
export const MIDMAR_NOTIFICATION_ACTION_EVENT = 'midmar:notification-action';
const SNOOZE_DURATION_MS = 10 * 60 * 1000;

export const NATIVE_ACTION_TYPES: ActionType[] = [
  {
    id: 'midmar-prayer',
    actions: [
      { id: 'mark_prayed', title: 'صليت في وقتها ✔' },
      { id: 'snooze', title: 'تذكير بعد 10د ⏰' },
    ],
  },
  {
    id: 'midmar-done-snooze',
    actions: [
      { id: 'mark_done', title: 'تم بحمد الله ✔' },
      { id: 'snooze', title: 'تذكير بعد 10د ⏰' },
    ],
  },
  {
    id: 'midmar-task',
    actions: [
      { id: 'start_task', title: 'ابدأ الآن 🚀' },
      { id: 'snooze', title: 'تذكير بعد 10د ⏰' },
    ],
  },
  {
    id: 'midmar-study',
    actions: [
      { id: 'start_study', title: 'ابدأ المذاكرة 🎓' },
      { id: 'snooze', title: 'تذكير بعد 10د ⏰' },
    ],
  },
  {
    id: 'midmar-station',
    actions: [
      { id: 'start_timer', title: 'ابدأ الجلسة ⏱️' },
      { id: 'defer_to_buffer', title: 'أجّلها 📥' },
    ],
  },
  {
    id: 'midmar-late-prayer',
    actions: [
      { id: 'mark_late_prayer', title: 'صلّيتها ✔' },
      { id: 'open_prayer', title: 'افتح الصلوات' },
    ],
  },
  {
    id: 'midmar-open',
    actions: [
      { id: 'open_wird', title: 'افتح الورد' },
      { id: 'open_checkin', title: 'المراجعة اليومية' },
    ],
  },
  {
    id: 'midmar-snooze',
    actions: [{ id: 'snooze', title: 'تذكير بعد 10د ⏰' }],
  },
];

/**
 * Deterministic 32-bit FNV-1a hash mapping string tags/IDs into positive signed 32-bit integers
 * required by Android AlarmManager / LocalNotifications (1 .. 2147483647).
 */
export function tagToNotificationId(tag: string): number {
  const input = tag || 'midmar-default';
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  const positive = (hash >>> 0) % 2147483647;
  return positive === 0 ? 1 : positive;
}

/**
 * Selects the registered native actionTypeId matching an alarm's action buttons.
 */
export function resolveActionTypeId(
  actions?: Array<{ action: string; title: string }>
): string | undefined {
  if (!Array.isArray(actions) || actions.length === 0) {
    return undefined;
  }
  const ids = new Set(actions.map((a) => a.action));
  if (ids.has('mark_prayed')) return 'midmar-prayer';
  if (ids.has('mark_done')) return 'midmar-done-snooze';
  if (ids.has('start_task')) return 'midmar-task';
  if (ids.has('start_study')) return 'midmar-study';
  if (ids.has('start_timer') || ids.has('defer_to_buffer')) return 'midmar-station';
  if (ids.has('mark_late_prayer')) return 'midmar-late-prayer';
  if (ids.has('open_wird') || ids.has('open_checkin')) return 'midmar-open';
  if (ids.has('snooze')) return 'midmar-snooze';
  return undefined;
}

/**
 * Pure mapper converting a Midmar ScheduledAlarmItem into a Capacitor LocalNotificationSchema.
 * Uses `alarm.id || alarm.tag` for the numeric ID so multi-day alarms sharing a tag
 * (e.g. today & tomorrow Fajr with `tag: 'adhan-fajr'`) do not overwrite each other on Android,
 * while preserving `extra.tag` for tag-based cancellation.
 */
export function mapAlarmToLocalNotification(
  alarm: ScheduledAlarmItem,
  options?: { channelId?: string; isSnooze?: boolean; immediate?: boolean }
): LocalNotificationSchema {
  const uniqueKey = alarm.id && alarm.id.trim().length > 0 ? alarm.id : alarm.tag;
  const actionTypeId = resolveActionTypeId(alarm.actions);

  const schema: LocalNotificationSchema = {
    id: tagToNotificationId(uniqueKey),
    title: alarm.title,
    body: alarm.body,
    largeBody: alarm.body,
    autoCancel: true,
    extra: {
      ...(alarm.data ?? {}),
      url: alarm.url ?? '/?station=HOME',
      tag: alarm.tag,
      alarmId: alarm.id,
      title: alarm.title,
      body: alarm.body,
      midmarAlarm: true,
      ...(options?.isSnooze ? { isSnooze: true } : {}),
    },
  };

  if (!options?.immediate) {
    schema.schedule = {
      at: new Date(alarm.timestampMs),
      allowWhileIdle: true,
    };
  }
  if (actionTypeId) {
    schema.actionTypeId = actionTypeId;
  }
  if (options?.channelId) {
    schema.channelId = options.channelId;
  }

  return schema;
}

export type ParsedNativeNotificationAction =
  | { kind: 'snooze'; alarm: ScheduledAlarmItem }
  | { kind: 'dispatch'; action: string; data: NotificationActionData }
  | { kind: 'ignore' };

function pickActionData(extra: Record<string, unknown>): NotificationActionData {
  const data: NotificationActionData = {};
  if (typeof extra.stationId === 'string') data.stationId = extra.stationId;
  if (typeof extra.prayerName === 'string') data.prayerName = extra.prayerName;
  if (typeof extra.prayer === 'string') data.prayer = extra.prayer;
  if (typeof extra.scheduledAt === 'number' || typeof extra.scheduledAt === 'string') {
    data.scheduledAt = extra.scheduledAt;
  }
  if (typeof extra.reminderId === 'string') data.reminderId = extra.reminderId;
  if (typeof extra.taskId === 'string') data.taskId = extra.taskId;
  if (typeof extra.courseId === 'string') data.courseId = extra.courseId;
  if (typeof extra.type === 'string') data.type = extra.type;
  if (typeof extra.url === 'string') data.url = extra.url;
  return data;
}

/**
 * Pure parser converting Capacitor LocalNotifications `ActionPerformed` into either
 * a 10-minute snooze reschedule or a `notificationActionRouter`-compatible dispatch payload.
 */
export function parseActionPerformed(
  event: ActionPerformed,
  nowMs: number = Date.now()
): ParsedNativeNotificationAction {
  const rawAction = typeof event.actionId === 'string' ? event.actionId.trim() : '';
  if (rawAction === 'dismiss') {
    return { kind: 'ignore' };
  }

  const extra = (event.notification?.extra ?? {}) as Record<string, unknown>;
  const data = pickActionData(extra);

  if (rawAction === 'snooze') {
    const baseTag =
      typeof extra.tag === 'string' && extra.tag.trim().length > 0 ? extra.tag.trim() : 'midmar-alarm';
    const snoozeTag = baseTag.endsWith('-snooze') ? baseTag : `${baseTag}-snooze`;
    const baseTitle = String(event.notification?.title || extra.title || 'مِضمار');
    const title = baseTitle.includes('(تذكير مؤجل)') ? baseTitle : `${baseTitle} (تذكير مؤجل)`;
    const body = String(event.notification?.body || extra.body || '');
    const timestampMs = nowMs + SNOOZE_DURATION_MS;

    return {
      kind: 'snooze',
      alarm: {
        id: `${snoozeTag}_${timestampMs}`,
        tag: snoozeTag,
        title,
        body,
        timestampMs,
        url: data.url,
        data: { ...data },
      },
    };
  }

  return {
    kind: 'dispatch',
    action: rawAction === 'tap' ? '' : rawAction,
    data,
  };
}

export interface QueuedNotificationAction {
  action: string;
  data: NotificationActionData | null;
}

export type ExactAlarmStatus = 'granted' | 'denied' | 'unsupported';

class NativeNotificationsAdapter {
  private initialized = false;
  private initPromise: Promise<void> | null = null;
  private channelReady = false;
  private actionListenerReady = false;
  private pendingActions: QueuedNotificationAction[] = [];

  public markActionListenerReady(ready: boolean): void {
    this.actionListenerReady = ready;
  }

  public consumePendingActions(): QueuedNotificationAction[] {
    if (this.pendingActions.length === 0) return [];
    const copy = [...this.pendingActions];
    this.pendingActions = [];
    return copy;
  }

  public dispatchActionEvent(action: string, data: NotificationActionData | null): void {
    if (!this.actionListenerReady) {
      this.pendingActions.push({ action, data });
    }
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(
        new CustomEvent(MIDMAR_NOTIFICATION_ACTION_EVENT, {
          detail: { action, data },
        })
      );
    }
  }

  public async ensureInitialized(): Promise<void> {
    if (!isNative()) return;
    if (this.initialized) return;
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      try {
        const mod = await getLocalNotifications();
        if (!mod) return;
        const { LocalNotifications } = mod;

        try {
          await LocalNotifications.registerActionTypes({ types: NATIVE_ACTION_TYPES });
        } catch (err) {
          console.warn('[NativeNotifications] registerActionTypes notice:', err);
        }

        if (platform() === 'android') {
          try {
            await LocalNotifications.createChannel({
              id: MIDMAR_NOTIFICATION_CHANNEL_ID,
              name: 'تنبيهات الأذان والمهام',
              description: 'تنبيهات أوقات الصلاة والأذكار والتذكيرات المجدولة في مِضمار',
              importance: 4,
              visibility: 1,
              vibration: true,
              lights: true,
            });
            this.channelReady = true;
          } catch (err) {
            console.warn('[NativeNotifications] createChannel notice:', err);
          }
        }

        await LocalNotifications.addListener('localNotificationActionPerformed', (event) => {
          void this.handleActionPerformed(event);
        });

        this.initialized = true;
      } catch (err) {
        console.warn('[NativeNotifications] init notice:', err);
      } finally {
        this.initPromise = null;
      }
    })();

    return this.initPromise;
  }

  public async handleActionPerformed(event: ActionPerformed): Promise<void> {
    const parsed = parseActionPerformed(event);
    if (parsed.kind === 'ignore') return;

    if (parsed.kind === 'snooze') {
      await this.schedule([parsed.alarm], { isSnooze: true });
      return;
    }

    this.dispatchActionEvent(parsed.action, parsed.data);
  }

  public async checkPermission(): Promise<NotificationPermission> {
    if (!isNative()) {
      if (typeof window === 'undefined' || !('Notification' in window)) return 'denied';
      return window.Notification.permission;
    }
    try {
      const mod = await getLocalNotifications();
      if (!mod) return 'denied';
      const status = await mod.LocalNotifications.checkPermissions();
      if (status.display === 'granted') return 'granted';
      if (status.display === 'denied') return 'denied';
      return 'default';
    } catch {
      return 'denied';
    }
  }

  public async hasPermission(): Promise<boolean> {
    return (await this.checkPermission()) === 'granted';
  }

  public async checkExactNotificationSetting(): Promise<ExactAlarmStatus> {
    if (!isNative() || platform() !== 'android') return 'unsupported';
    try {
      const mod = await getLocalNotifications();
      if (!mod) return 'unsupported';
      const res = await mod.LocalNotifications.checkExactNotificationSetting();
      return res.exact_alarm === 'granted' ? 'granted' : 'denied';
    } catch {
      return 'unsupported';
    }
  }

  public async openExactAlarmSettings(): Promise<ExactAlarmStatus> {
    if (!isNative() || platform() !== 'android') return 'unsupported';
    try {
      const mod = await getLocalNotifications();
      if (!mod) return 'unsupported';
      const res = await mod.LocalNotifications.changeExactNotificationSetting();
      return res.exact_alarm === 'granted' ? 'granted' : 'denied';
    } catch {
      return 'unsupported';
    }
  }

  public async requestPermission(options?: {
    openSettingsIfDenied?: boolean;
  }): Promise<NotificationPermission> {
    if (!isNative()) return 'denied';

    try {
      const mod = await getLocalNotifications();
      if (!mod) return 'denied';
      const { LocalNotifications } = mod;

      let status = await LocalNotifications.checkPermissions();
      if (status.display !== 'granted') {
        status = await LocalNotifications.requestPermissions();
      }

      if (status.display !== 'granted') {
        return status.display === 'denied' ? 'denied' : 'default';
      }

      await this.ensureInitialized();

      if (platform() === 'android' && options?.openSettingsIfDenied !== false) {
        const exact = await this.checkExactNotificationSetting();
        if (exact === 'denied') {
          await this.openExactAlarmSettings();
        }
      }

      return 'granted';
    } catch (err) {
      console.warn('[NativeNotifications] requestPermission failed:', err);
      return 'denied';
    }
  }

  public async schedule(
    alarms: ScheduledAlarmItem[],
    options?: { replaceAll?: boolean; isSnooze?: boolean }
  ): Promise<number> {
    if (!isNative()) return 0;

    try {
      const mod = await getLocalNotifications();
      if (!mod) return 0;
      await this.ensureInitialized();

      const { LocalNotifications } = mod;
      const now = Date.now();
      const futureAlarms = alarms.filter((alarm) => alarm.timestampMs > now);
      const incomingTags = new Set(futureAlarms.map((alarm) => alarm.tag).filter(Boolean));

      // Cancel previous pending notifications matching incoming tags (or all non-snooze scheduled alarms)
      try {
        const pending = await LocalNotifications.getPending();
        const toCancel = pending.notifications
          .filter((item) => {
            const extra = (item.extra ?? {}) as Record<string, unknown>;
            const tag = typeof extra.tag === 'string' ? extra.tag : '';
            if (incomingTags.has(tag)) return true;
            if (options?.replaceAll && extra.midmarAlarm === true && extra.isSnooze !== true) {
              return true;
            }
            return false;
          })
          .map((item) => ({ id: item.id }));

        if (toCancel.length > 0) {
          await LocalNotifications.cancel({ notifications: toCancel });
        }
      } catch (err) {
        console.warn('[NativeNotifications] cancel previous notice:', err);
      }

      if (futureAlarms.length === 0) return 0;

      const channelId =
        platform() === 'android' && this.channelReady ? MIDMAR_NOTIFICATION_CHANNEL_ID : undefined;

      const notifications = futureAlarms.map((alarm) =>
        mapAlarmToLocalNotification(alarm, { channelId, isSnooze: options?.isSnooze })
      );

      await LocalNotifications.schedule({ notifications });
      return notifications.length;
    } catch (err) {
      console.warn('[NativeNotifications] schedule failed:', err);
      return 0;
    }
  }

  public async showImmediate(
    alarm: Omit<ScheduledAlarmItem, 'timestampMs'>
  ): Promise<boolean> {
    if (!isNative()) return false;
    try {
      const mod = await getLocalNotifications();
      if (!mod) return false;
      await this.ensureInitialized();

      const channelId =
        platform() === 'android' && this.channelReady ? MIDMAR_NOTIFICATION_CHANNEL_ID : undefined;

      const notification = mapAlarmToLocalNotification(
        { ...alarm, timestampMs: Date.now() },
        { channelId, immediate: true }
      );
      await mod.LocalNotifications.schedule({ notifications: [notification] });
      return true;
    } catch (err) {
      console.warn('[NativeNotifications] showImmediate failed:', err);
      return false;
    }
  }

  public async cancelByTags(tags: string[]): Promise<void> {
    if (!isNative() || tags.length === 0) return;
    try {
      const mod = await getLocalNotifications();
      if (!mod) return;
      const { LocalNotifications } = mod;
      const tagSet = new Set(tags);

      const pending = await LocalNotifications.getPending();
      const cancelIds = new Set<number>(tags.map((t) => tagToNotificationId(t)));
      for (const item of pending.notifications) {
        const extra = (item.extra ?? {}) as Record<string, unknown>;
        if (typeof extra.tag === 'string' && tagSet.has(extra.tag)) {
          cancelIds.add(item.id);
        }
      }

      if (cancelIds.size > 0) {
        await LocalNotifications.cancel({
          notifications: Array.from(cancelIds).map((id) => ({ id })),
        });
      }

      const delivered = await LocalNotifications.getDeliveredNotifications();
      const matchingDelivered = delivered.notifications.filter((item) => {
        const data = (item.data ?? item.extra ?? {}) as Record<string, unknown>;
        const itemTag = item.tag || (typeof data.tag === 'string' ? data.tag : '');
        return tagSet.has(itemTag) || cancelIds.has(item.id);
      });
      if (matchingDelivered.length > 0) {
        await LocalNotifications.removeDeliveredNotifications({
          notifications: matchingDelivered,
        });
      }
    } catch (err) {
      console.warn('[NativeNotifications] cancelByTags notice:', err);
    }
  }

  public async dismissDeliveredContaining(substring: string): Promise<void> {
    if (!isNative() || !substring) return;
    try {
      const mod = await getLocalNotifications();
      if (!mod) return;
      const { LocalNotifications } = mod;
      const delivered = await LocalNotifications.getDeliveredNotifications();
      const matching = delivered.notifications.filter((item) => {
        const data = (item.data ?? item.extra ?? {}) as Record<string, unknown>;
        const tag = item.tag || (typeof data.tag === 'string' ? data.tag : '');
        return tag.includes(substring) || data.prayerName === substring;
      });
      if (matching.length > 0) {
        await LocalNotifications.removeDeliveredNotifications({ notifications: matching });
      }
    } catch {}
  }

  public async cancelAll(): Promise<void> {
    if (!isNative()) return;
    try {
      const mod = await getLocalNotifications();
      if (!mod) return;
      const { LocalNotifications } = mod;
      const pending = await LocalNotifications.getPending();
      if (pending.notifications.length > 0) {
        await LocalNotifications.cancel({
          notifications: pending.notifications.map((n) => ({ id: n.id })),
        });
      }
      await LocalNotifications.removeAllDeliveredNotifications();
    } catch (err) {
      console.warn('[NativeNotifications] cancelAll notice:', err);
    }
  }
}

export const nativeNotifications = new NativeNotificationsAdapter();
