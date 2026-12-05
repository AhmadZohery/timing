import type { PrayerLocationConfig, PrayerName, StationId } from '../types';
import { calculatePrayerTimes, type CalculatedPrayerTimes } from '../utils/prayerCalculator';

export type ObligatoryPrayerName = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';

export interface NotificationActionData {
  stationId?: StationId | string;
  prayerName?: PrayerName | string;
  /** Legacy field emitted by earlier scheduled prayer alarms */
  prayer?: PrayerName | string;
  scheduledAt?: number | string;
  reminderId?: string;
  taskId?: string;
  courseId?: string;
  type?: string;
  url?: string;
}

export type NotificationCommand =
  | { type: 'complete_station'; stationId: StationId; basePoints: number }
  | {
      type: 'award_prayer';
      prayerName: ObligatoryPrayerName;
      status: 'on_time' | 'late';
      isFriday: boolean;
    }
  | {
      type: 'navigate';
      station: StationId;
      reason?: 'missing_location' | 'missing_prayer_window' | 'action';
    }
  | { type: 'defer_to_buffer'; taskTitle: string; durationMin: number }
  | { type: 'open_modal'; modal: 'sleep_rest' | 'quick_reminder' }
  | { type: 'start_study'; station: 'WORK_MICRO_SPRINT'; courseId?: string }
  | { type: 'noop' };

export const VALID_STATION_IDS: ReadonlySet<StationId> = new Set<StationId>([
  'HOME',
  'COMMUTE_MORNING',
  'WORK_MICRO_SPRINT',
  'ONE_SEC_FRICTION',
  'SOCIAL_MEDIA_BREAK',
  'GYM_ANCHOR',
  'EVENING_SPRINT',
  'RETROSPECTIVE_CHECKIN',
  'GRAND_REWARD_STATE',
]);

export const COMPLETABLE_STATION_POINTS: Readonly<Partial<Record<StationId, number>>> = {
  COMMUTE_MORNING: 10,
  WORK_MICRO_SPRINT: 15,
  ONE_SEC_FRICTION: 10,
  SOCIAL_MEDIA_BREAK: 10,
  GYM_ANCHOR: 15,
  EVENING_SPRINT: 20,
  RETROSPECTIVE_CHECKIN: 10,
};

const OBLIGATORY_PRAYERS: ReadonlySet<ObligatoryPrayerName> = new Set<ObligatoryPrayerName>([
  'fajr',
  'dhuhr',
  'asr',
  'maghrib',
  'isha',
]);

const DAY_MS = 24 * 60 * 60 * 1000;
const SCHEDULED_STALE_TOLERANCE_MS = 2 * 60 * 60 * 1000;

export function isValidStationId(value: unknown): value is StationId {
  return typeof value === 'string' && VALID_STATION_IDS.has(value as StationId);
}

export function isObligatoryPrayer(value: unknown): value is ObligatoryPrayerName {
  return typeof value === 'string' && OBLIGATORY_PRAYERS.has(value as ObligatoryPrayerName);
}

function parseScheduledAtMs(value: unknown): number | null {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value === 'string' && value.trim().length > 0) {
    const asNumber = Number(value);
    if (Number.isFinite(asNumber)) return asNumber;
    const parsed = Date.parse(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

/**
 * Resolve which obligatory prayer's slot currently contains `now`.
 * Never uses the upcoming/next prayer; before today's Fajr maps to the ongoing night window (Isha).
 */
export function getCurrentPrayerWindow(
  now: Date,
  prayerTimes: CalculatedPrayerTimes
): ObligatoryPrayerName {
  const nowMs = now.getTime();
  if (nowMs < prayerTimes.fajr.getTime()) return 'isha';
  if (nowMs < prayerTimes.dhuhr.getTime()) return 'fajr';
  if (nowMs < prayerTimes.asr.getTime()) return 'dhuhr';
  if (nowMs < prayerTimes.maghrib.getTime()) return 'asr';
  if (nowMs < prayerTimes.isha.getTime()) return 'maghrib';
  return 'isha';
}

/**
 * Determine whether `now` falls inside `prayerName`'s valid on-time window (before the next boundary).
 * Fajr ends at Sunrise; Dhuhr ends at Asr; Asr ends at Maghrib; Maghrib ends at Isha; Isha runs until Fajr.
 * If `scheduledAt` is supplied from an earlier day's cycle, marks as not on-time (late).
 */
export function isWithinPrayerWindow(
  prayerName: ObligatoryPrayerName,
  now: Date,
  prayerTimes: CalculatedPrayerTimes,
  scheduledAt?: number | string
): boolean {
  const nowMs = now.getTime();
  if (!Number.isFinite(nowMs)) return false;

  let windowStartMs: number;
  let inWindow: boolean;

  switch (prayerName) {
    case 'fajr': {
      windowStartMs = prayerTimes.fajr.getTime();
      inWindow = nowMs >= windowStartMs && nowMs < prayerTimes.sunrise.getTime();
      break;
    }
    case 'dhuhr': {
      windowStartMs = prayerTimes.dhuhr.getTime();
      inWindow = nowMs >= windowStartMs && nowMs < prayerTimes.asr.getTime();
      break;
    }
    case 'asr': {
      windowStartMs = prayerTimes.asr.getTime();
      inWindow = nowMs >= windowStartMs && nowMs < prayerTimes.maghrib.getTime();
      break;
    }
    case 'maghrib': {
      windowStartMs = prayerTimes.maghrib.getTime();
      inWindow = nowMs >= windowStartMs && nowMs < prayerTimes.isha.getTime();
      break;
    }
    case 'isha': {
      const ishaMs = prayerTimes.isha.getTime();
      const fajrMs = prayerTimes.fajr.getTime();
      if (nowMs >= ishaMs) {
        windowStartMs = ishaMs;
        inWindow = true;
      } else if (nowMs < fajrMs) {
        windowStartMs = ishaMs - DAY_MS;
        inWindow = true;
      } else {
        windowStartMs = ishaMs;
        inWindow = false;
      }
      break;
    }
  }

  if (!inWindow) return false;

  const scheduledMs = parseScheduledAtMs(scheduledAt);
  if (scheduledMs !== null && scheduledMs < windowStartMs - SCHEDULED_STALE_TOLERANCE_MS) {
    return false;
  }

  return true;
}

export type QuickPrayerLogDecision =
  | {
      ok: true;
      prayerName: ObligatoryPrayerName;
      status: 'on_time' | 'late';
      isFriday: boolean;
    }
  | {
      ok: false;
      reason: 'missing_location';
    };

/**
 * Resolve whether quick-logging a prayer is on_time or late using the user's saved prayerLocation.
 * Returns `{ ok: false, reason: 'missing_location' }` when no saved coordinates exist.
 */
export function resolveQuickPrayerLog(
  prayer: PrayerName | string | null | undefined,
  prayerLocation: PrayerLocationConfig | null | undefined,
  now: Date = new Date()
): QuickPrayerLogDecision {
  const hasSavedLocation = Boolean(
    prayerLocation &&
      typeof prayerLocation.latitude === 'number' &&
      Number.isFinite(prayerLocation.latitude) &&
      typeof prayerLocation.longitude === 'number' &&
      Number.isFinite(prayerLocation.longitude)
  );
  if (!hasSavedLocation || !prayerLocation) {
    return { ok: false, reason: 'missing_location' };
  }

  const prayerTimes = calculatePrayerTimes(
    now,
    prayerLocation.latitude,
    prayerLocation.longitude,
    prayerLocation.calculationMethod
  );
  const prayerName: ObligatoryPrayerName = isObligatoryPrayer(prayer)
    ? prayer
    : getCurrentPrayerWindow(now, prayerTimes);
  const status: 'on_time' | 'late' = isWithinPrayerWindow(prayerName, now, prayerTimes)
    ? 'on_time'
    : 'late';

  return {
    ok: true,
    prayerName,
    status,
    isFriday: prayerTimes.isFriday,
  };
}

/**
 * Pure router mapping a notification action + payload + clock + calculated prayer times
 * into a deterministic command executed by App.tsx.
 */
export function routeNotificationAction(
  action: string | null | undefined,
  data: NotificationActionData | Record<string, unknown> | null | undefined,
  now: Date,
  prayerTimes: CalculatedPrayerTimes | null | undefined
): NotificationCommand {
  const payload = (data ?? {}) as NotificationActionData;
  const normalizedAction = typeof action === 'string' ? action.trim() : '';

  switch (normalizedAction) {
    case 'mark_done': {
      if (isValidStationId(payload.stationId)) {
        const basePoints = COMPLETABLE_STATION_POINTS[payload.stationId];
        if (typeof basePoints === 'number') {
          return {
            type: 'complete_station',
            stationId: payload.stationId,
            basePoints,
          };
        }
        return { type: 'navigate', station: payload.stationId, reason: 'action' };
      }
      return { type: 'noop' };
    }

    case 'mark_prayed':
    case 'mark_late_prayer': {
      if (!prayerTimes) {
        return { type: 'navigate', station: 'HOME', reason: 'missing_location' };
      }
      if (!now || Number.isNaN(now.getTime())) {
        return { type: 'navigate', station: 'HOME', reason: 'missing_prayer_window' };
      }

      const rawPrayer = payload.prayerName ?? payload.prayer;
      const hasExplicitPrayer = typeof rawPrayer === 'string' && rawPrayer.trim().length > 0;

      if (hasExplicitPrayer && !isObligatoryPrayer(rawPrayer)) {
        return { type: 'navigate', station: 'HOME', reason: 'missing_prayer_window' };
      }

      const prayerName: ObligatoryPrayerName = isObligatoryPrayer(rawPrayer)
        ? rawPrayer
        : getCurrentPrayerWindow(now, prayerTimes);

      const status: 'on_time' | 'late' =
        normalizedAction === 'mark_late_prayer'
          ? 'late'
          : isWithinPrayerWindow(prayerName, now, prayerTimes, payload.scheduledAt)
          ? 'on_time'
          : 'late';

      return {
        type: 'award_prayer',
        prayerName,
        status,
        isFriday: prayerTimes.isFriday,
      };
    }

    case 'start_timer': {
      const targetStation = isValidStationId(payload.stationId)
        ? payload.stationId
        : 'WORK_MICRO_SPRINT';
      return { type: 'navigate', station: targetStation, reason: 'action' };
    }

    case 'start_task': {
      const targetStation = isValidStationId(payload.stationId)
        ? payload.stationId
        : 'WORK_MICRO_SPRINT';
      return { type: 'navigate', station: targetStation, reason: 'action' };
    }

    case 'start_study': {
      return {
        type: 'start_study',
        station: 'WORK_MICRO_SPRINT',
        courseId: typeof payload.courseId === 'string' ? payload.courseId : undefined,
      };
    }

    case 'defer_to_buffer': {
      return {
        type: 'defer_to_buffer',
        taskTitle: 'مهمة عبر الإشعار التفاعلي',
        durationMin: 20,
      };
    }

    case 'open_sleep': {
      return { type: 'open_modal', modal: 'sleep_rest' };
    }

    case 'quick_reminder': {
      return { type: 'open_modal', modal: 'quick_reminder' };
    }

    case 'open_wird': {
      return { type: 'navigate', station: 'COMMUTE_MORNING', reason: 'action' };
    }

    case 'open_prayer': {
      return { type: 'navigate', station: 'HOME', reason: 'action' };
    }

    case 'open_checkin': {
      return { type: 'navigate', station: 'RETROSPECTIVE_CHECKIN', reason: 'action' };
    }

    default: {
      if (isValidStationId(payload.stationId)) {
        return { type: 'navigate', station: payload.stationId, reason: 'action' };
      }
      const rawPrayer = payload.prayerName ?? payload.prayer;
      if (isObligatoryPrayer(rawPrayer)) {
        return { type: 'navigate', station: 'HOME', reason: 'action' };
      }
      return { type: 'noop' };
    }
  }
}

const NOTIFICATION_QUERY_KEYS = [
  'action',
  'stationId',
  'prayerName',
  'prayer',
  'scheduledAt',
  'reminderId',
  'taskId',
  'courseId',
  'type',
] as const;

/**
 * Extract notification action and payload from a cold-boot URL search string.
 */
export function parseBootNotificationAction(
  search: string
): { action: string; data: NotificationActionData } | null {
  if (!search) return null;
  const params = new URLSearchParams(search);
  const action = params.get('action')?.trim();
  if (!action) return null;

  const scheduledAtRaw = params.get('scheduledAt');
  let scheduledAt: number | string | undefined;
  if (scheduledAtRaw && scheduledAtRaw.trim().length > 0) {
    const asNumber = Number(scheduledAtRaw);
    scheduledAt = Number.isFinite(asNumber) ? asNumber : scheduledAtRaw;
  }

  return {
    action,
    data: {
      stationId: params.get('stationId') || undefined,
      prayerName: params.get('prayerName') || undefined,
      prayer: params.get('prayer') || undefined,
      scheduledAt,
      reminderId: params.get('reminderId') || undefined,
      taskId: params.get('taskId') || undefined,
      courseId: params.get('courseId') || undefined,
      type: params.get('type') || undefined,
    },
  };
}

/**
 * Strip notification action query params from `href` for history.replaceState.
 * Returns null if no notification query params were present.
 */
export function stripNotificationQueryParams(href: string): string | null {
  try {
    const url = new URL(href);
    const hasParam = NOTIFICATION_QUERY_KEYS.some((key) => url.searchParams.has(key));
    if (!hasParam) return null;

    for (const key of NOTIFICATION_QUERY_KEYS) {
      url.searchParams.delete(key);
    }
    const nextSearch = url.searchParams.toString();
    return `${url.pathname}${nextSearch ? `?${nextSearch}` : ''}${url.hash}`;
  } catch {
    return null;
  }
}
