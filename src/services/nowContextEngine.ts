/**
 * Now Context Engine (الآن) — pure, deterministic "single most important thing right now".
 *
 * No React, no Dexie, no side effects: the Home "Now" card feeds it the clock, today's prayer
 * times and today's log flags, and renders whatever it returns. First matching rule wins.
 *
 * Priority (see `computeNowContext`):
 *  0. no saved location           → set_location
 *  a. current prayer unlogged, ≤ 90 min since adhan (and not snoozed) → prayer_check
 *  b. next prayer ≤ 15 min away    → pre_prayer
 *  c. Friday, sunrise → Dhuhr, Al-Kahf not done → friday_kahf
 *  d. sunrise → 10:00, morning adhkar not done  → morning_adhkar
 *  e. inside work hours, focus sprint not done  → focus_sprint
 *  f. Asr → Isha + 90 min, evening adhkar not done → evening_adhkar
 *  g. night (≥ Isha + 90 min or < Fajr − 30 min) → night_mulk / sleep_prep
 *  h. fallbacks: quran_wird → gym → day_complete (everything done) → on_track
 */
import type { CalculatedPrayerTimes } from '../utils/prayerCalculator';
import {
  getCurrentPrayerWindow,
  isWithinPrayerWindow,
  type ObligatoryPrayerName,
} from './notificationActionRouter';

export type NowPrayerKey = ObligatoryPrayerName;
export type NowPrayerLogStatus = 'pending' | 'on_time' | 'in_group' | 'late' | 'missed' | 'excused';

export const NOW_PRAYER_ORDER: readonly NowPrayerKey[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];

/** Minutes after the adhan during which we still ask "did you pray?" */
export const PRAYER_CHECK_WINDOW_MIN = 90;
/** Minutes before the adhan during which the pre-prayer prep card shows */
export const PRE_PRAYER_LEAD_MIN = 15;
/** Morning adhkar card shows from sunrise until this local hour */
export const MORNING_ADHKAR_END_HOUR = 10;
/** Night routine starts this many minutes after Isha */
export const NIGHT_AFTER_ISHA_MIN = 90;
/** Night routine ends this many minutes before Fajr */
export const NIGHT_BEFORE_FAJR_MIN = 30;

const MIN_MS = 60_000;
const DAY_MS = 24 * 60 * MIN_MS;

export interface NowHabitFlags {
  quranWirdDone: boolean;
  adhkarMorningDone: boolean;
  adhkarEveningDone: boolean;
  workSprintDone: boolean;
  gymDone: boolean;
  surahMulkDone: boolean;
  surahKahfDone: boolean;
}

export interface NowContextInput {
  now: Date;
  /** Today's prayer times from the user's saved location; `null` when no location is saved. */
  prayerTimes: CalculatedPrayerTimes | null;
  prayersLogged: Partial<Record<NowPrayerKey, NowPrayerLogStatus | undefined>>;
  habits: NowHabitFlags;
  workStartHour: number;
  workEndHour: number;
  isFriday: boolean;
  /** Local snooze state: a prayer check is hidden until this instant. */
  snoozedUntil?: Partial<Record<NowPrayerKey, Date>>;
}

export type NowAction =
  | { type: 'log_prayer'; prayer: NowPrayerKey; status: 'on_time' | 'late' }
  | { type: 'snooze_prayer'; prayer: NowPrayerKey }
  | { type: 'open_adhkar'; period: 'morning' | 'evening' }
  | { type: 'open_tasbih'; preset: 'istighfar' }
  | { type: 'open_station'; station: 'WORK_MICRO_SPRINT' | 'GYM_ANCHOR' }
  | { type: 'open_kahf' }
  | { type: 'open_mulk' }
  | { type: 'open_sleep' }
  | { type: 'open_quran' }
  | { type: 'open_location' }
  | { type: 'open_weekly_report' }
  | { type: 'scroll_routine' };

export interface NowActionSpec {
  labelAr: string;
  labelEn: string;
  action: NowAction;
}

export type NowContextKind =
  | 'set_location'
  | 'prayer_check'
  | 'pre_prayer'
  | 'friday_kahf'
  | 'morning_adhkar'
  | 'focus_sprint'
  | 'evening_adhkar'
  | 'night_mulk'
  | 'sleep_prep'
  | 'quran_wird'
  | 'gym'
  | 'day_complete'
  | 'on_track';

export type NowTone = 'obsidian' | 'mint' | 'gold' | 'night';

export interface NowContext {
  kind: NowContextKind;
  /** Small overline above the title */
  eyebrowAr: string;
  eyebrowEn: string;
  titleAr: string;
  titleEn: string;
  subtitleAr?: string;
  subtitleEn?: string;
  /** When set, the card renders a live "{countdownLabel} {N min}" line. */
  countdownTarget?: Date;
  countdownLabelAr?: string;
  countdownLabelEn?: string;
  primaryAction: NowActionSpec;
  secondaryAction?: NowActionSpec;
  tone: NowTone;
}

const PRAYER_NAME_AR: Record<NowPrayerKey, string> = {
  fajr: 'الفجر',
  dhuhr: 'الظهر',
  asr: 'العصر',
  maghrib: 'المغرب',
  isha: 'العشاء',
};
const PRAYER_NAME_EN: Record<NowPrayerKey, string> = {
  fajr: 'Fajr',
  dhuhr: 'Dhuhr',
  asr: 'Asr',
  maghrib: 'Maghrib',
  isha: 'Isha',
};

export function prayerNameAr(prayer: NowPrayerKey, isFriday = false): string {
  return prayer === 'dhuhr' && isFriday ? 'الجمعة' : PRAYER_NAME_AR[prayer];
}
export function prayerNameEn(prayer: NowPrayerKey, isFriday = false): string {
  return prayer === 'dhuhr' && isFriday ? "Jumu'ah" : PRAYER_NAME_EN[prayer];
}

/** Arabic minute phrase with correct dual/plural agreement (Latin digits for tabular display). */
export function formatMinutesAr(totalMinutes: number): string {
  const m = Math.max(0, Math.round(totalMinutes));
  if (m >= 60) {
    const h = Math.floor(m / 60);
    const rest = m % 60;
    const hours = h === 1 ? 'ساعة' : h === 2 ? 'ساعتين' : `${h} ساعات`;
    return rest === 0 ? hours : `${hours} و${formatMinutesAr(rest)}`;
  }
  if (m <= 1) return 'دقيقة';
  if (m === 2) return 'دقيقتين';
  if (m <= 10) return `${m} دقائق`;
  return `${m} دقيقة`;
}

export function formatMinutesEn(totalMinutes: number): string {
  const m = Math.max(0, Math.round(totalMinutes));
  if (m >= 60) {
    const h = Math.floor(m / 60);
    const rest = m % 60;
    return rest === 0 ? `${h} h` : `${h} h ${rest} min`;
  }
  return `${Math.max(1, m)} min`;
}

function isLogged(status: NowPrayerLogStatus | undefined): boolean {
  return Boolean(status && status !== 'pending' && status !== 'missed');
}

/** Adhan instant of the prayer whose window currently contains `now` (Isha before Fajr = last night). */
function currentAdhanMs(prayer: NowPrayerKey, nowMs: number, t: CalculatedPrayerTimes): number {
  const ms = t[prayer].getTime();
  if (prayer === 'isha' && nowMs < t.fajr.getTime()) return ms - DAY_MS;
  return ms;
}

/** Next obligatory adhan strictly after `now` (rolls to tomorrow's Fajr ≈ today's Fajr + 24h). */
export function getNextPrayer(
  now: Date,
  t: CalculatedPrayerTimes
): { prayer: NowPrayerKey; at: Date } {
  const nowMs = now.getTime();
  for (const p of NOW_PRAYER_ORDER) {
    if (t[p].getTime() > nowMs) return { prayer: p, at: t[p] };
  }
  return { prayer: 'fajr', at: new Date(t.fajr.getTime() + DAY_MS) };
}

export function computeNowContext(input: NowContextInput): NowContext {
  const { now, prayerTimes: t, prayersLogged, habits, isFriday } = input;
  const nowMs = now.getTime();
  const hourFloat = now.getHours() + now.getMinutes() / 60;

  // 0. Missing location — every other rule depends on prayer times.
  if (!t) {
    return {
      kind: 'set_location',
      eyebrowAr: 'خطوة واحدة',
      eyebrowEn: 'One quick step',
      titleAr: 'حدّد موقعك لمواقيت الصلاة',
      titleEn: 'Set your location for prayer times',
      subtitleAr: 'عشان نذكّرك بالصلاة في وقتها ونرتّب يومك حواليها',
      subtitleEn: 'So we can time your prayers and plan your day around them',
      primaryAction: {
        labelAr: 'تحديد الموقع',
        labelEn: 'Set location',
        action: { type: 'open_location' },
      },
      tone: 'obsidian',
    };
  }

  // (a) Did you pray? — current window, not logged, ≤ 90 min since adhan, not snoozed.
  const current = getCurrentPrayerWindow(now, t);
  const adhanMs = currentAdhanMs(current, nowMs, t);
  const sinceAdhanMin = (nowMs - adhanMs) / MIN_MS;
  const snoozeUntil = input.snoozedUntil?.[current];
  const isSnoozed = Boolean(snoozeUntil && snoozeUntil.getTime() > nowMs);
  if (
    !isLogged(prayersLogged[current]) &&
    sinceAdhanMin >= 0 &&
    sinceAdhanMin <= PRAYER_CHECK_WINDOW_MIN &&
    !isSnoozed
  ) {
    const onTime = isWithinPrayerWindow(current, now, t);
    const nameAr = prayerNameAr(current, isFriday);
    const nameEn = prayerNameEn(current, isFriday);
    const mins = Math.max(1, Math.floor(sinceAdhanMin));
    return {
      kind: 'prayer_check',
      eyebrowAr: `أُذّن ${nameAr} منذ ${formatMinutesAr(mins)}`,
      eyebrowEn: `${nameEn} adhan was ${formatMinutesEn(mins)} ago`,
      titleAr: `صلّيت ${nameAr}؟`,
      titleEn: `Did you pray ${nameEn}?`,
      subtitleAr: onTime ? undefined : 'خرج وقتها — سجّلها قضاءً',
      subtitleEn: onTime ? undefined : 'Its time has passed — log it as late',
      primaryAction: {
        labelAr: onTime ? 'في وقتها' : 'صلّيتها قضاءً',
        labelEn: onTime ? 'On time' : 'Prayed (late)',
        action: { type: 'log_prayer', prayer: current, status: onTime ? 'on_time' : 'late' },
      },
      secondaryAction: {
        labelAr: 'لسه · ذكّرني',
        labelEn: 'Not yet · remind me',
        action: { type: 'snooze_prayer', prayer: current },
      },
      tone: 'obsidian',
    };
  }

  // (b) Pre-prayer prep — next adhan within 15 minutes.
  const next = getNextPrayer(now, t);
  const untilNextMin = (next.at.getTime() - nowMs) / MIN_MS;
  if (untilNextMin > 0 && untilNextMin <= PRE_PRAYER_LEAD_MIN) {
    const nameAr = prayerNameAr(next.prayer, isFriday);
    const nameEn = prayerNameEn(next.prayer, isFriday);
    return {
      kind: 'pre_prayer',
      eyebrowAr: 'استعد',
      eyebrowEn: 'Get ready',
      titleAr: `${nameAr} قرّب`,
      titleEn: `${nameEn} is close`,
      subtitleAr: 'وضوء، وأذكار ما قبل الصلاة',
      subtitleEn: 'Wudu, then pre-prayer dhikr',
      countdownTarget: next.at,
      countdownLabelAr: `${nameAr} بعد`,
      countdownLabelEn: `${nameEn} in`,
      primaryAction: {
        labelAr: 'ابدأ أذكار ما قبل الصلاة',
        labelEn: 'Start pre-prayer dhikr',
        action: { type: 'open_tasbih', preset: 'istighfar' },
      },
      tone: 'obsidian',
    };
  }

  const sunriseMs = t.sunrise.getTime();
  const dhuhrMs = t.dhuhr.getTime();
  const nextLine = {
    countdownTarget: next.at,
    countdownLabelAr: `${prayerNameAr(next.prayer, isFriday)} بعد`,
    countdownLabelEn: `${prayerNameEn(next.prayer, isFriday)} in`,
  };

  // (c) Friday before Dhuhr — Surah Al-Kahf.
  if (isFriday && !habits.surahKahfDone && nowMs >= sunriseMs && nowMs < dhuhrMs) {
    return {
      kind: 'friday_kahf',
      eyebrowAr: 'يوم الجمعة',
      eyebrowEn: 'Friday',
      titleAr: 'سورة الكهف',
      titleEn: 'Surah Al-Kahf',
      subtitleAr: 'نورٌ لك ما بين الجمعتين',
      subtitleEn: 'A light for you between the two Fridays',
      ...nextLine,
      primaryAction: {
        labelAr: 'اقرأ الكهف',
        labelEn: 'Read Al-Kahf',
        action: { type: 'open_kahf' },
      },
      tone: 'gold',
    };
  }

  // (d) Morning adhkar — sunrise until ~10:00.
  if (!habits.adhkarMorningDone && nowMs >= sunriseMs && hourFloat < MORNING_ADHKAR_END_HOUR) {
    return {
      kind: 'morning_adhkar',
      eyebrowAr: 'بداية اليوم',
      eyebrowEn: 'Start of the day',
      titleAr: 'أذكار الصباح',
      titleEn: 'Morning adhkar',
      subtitleAr: '٥ دقائق تبدأ بيها يومك',
      subtitleEn: 'Five minutes to open your day',
      primaryAction: {
        labelAr: 'ابدأ الآن',
        labelEn: 'Start now',
        action: { type: 'open_adhkar', period: 'morning' },
      },
      tone: 'obsidian',
    };
  }

  // (e) Work hours — one focus sprint.
  if (
    !habits.workSprintDone &&
    hourFloat >= input.workStartHour &&
    hourFloat < input.workEndHour
  ) {
    return {
      kind: 'focus_sprint',
      eyebrowAr: 'أهم حاجة دلوقتي',
      eyebrowEn: 'Most important now',
      titleAr: 'ابدأ جلسة تركيز ٢٠ دقيقة',
      titleEn: 'Start a 20-minute focus sprint',
      subtitleAr: 'مهمة واحدة، بدون تشتيت',
      subtitleEn: 'One task, no distractions',
      ...nextLine,
      primaryAction: {
        labelAr: 'ابدأ جلسة تركيز ٢٠ دقيقة',
        labelEn: 'Start 20-min focus',
        action: { type: 'open_station', station: 'WORK_MICRO_SPRINT' },
      },
      tone: 'obsidian',
    };
  }

  const ishaMs = t.isha.getTime();
  const fajrMs = t.fajr.getTime();
  const nightStartMs = ishaMs + NIGHT_AFTER_ISHA_MIN * MIN_MS;
  const nightEndMs = fajrMs - NIGHT_BEFORE_FAJR_MIN * MIN_MS;

  // (f) Evening adhkar — Asr until the night routine starts.
  if (!habits.adhkarEveningDone && nowMs >= t.asr.getTime() && nowMs < nightStartMs) {
    return {
      kind: 'evening_adhkar',
      eyebrowAr: 'المساء',
      eyebrowEn: 'Evening',
      titleAr: 'أذكار المساء',
      titleEn: 'Evening adhkar',
      subtitleAr: 'حصّن ليلتك في ٥ دقائق',
      subtitleEn: 'Five minutes to guard your evening',
      primaryAction: {
        labelAr: 'ابدأ الآن',
        labelEn: 'Start now',
        action: { type: 'open_adhkar', period: 'evening' },
      },
      tone: 'obsidian',
    };
  }

  // (g) Night — after Isha + 90 min, or before Fajr − 30 min (covers after-midnight).
  if (nowMs >= nightStartMs || nowMs < nightEndMs) {
    const fajrAt = nowMs >= nightStartMs ? new Date(fajrMs + DAY_MS) : t.fajr;
    if (!habits.surahMulkDone) {
      return {
        kind: 'night_mulk',
        eyebrowAr: 'ختام اليوم',
        eyebrowEn: 'Closing the day',
        titleAr: 'سورة الملك قبل النوم',
        titleEn: 'Surah Al-Mulk before sleep',
        subtitleAr: 'المانعة من عذاب القبر',
        subtitleEn: 'The protector — recite before you sleep',
        countdownTarget: fajrAt,
        countdownLabelAr: 'الفجر بعد',
        countdownLabelEn: 'Fajr in',
        primaryAction: {
          labelAr: 'اقرأ سورة الملك',
          labelEn: 'Recite Al-Mulk',
          action: { type: 'open_mulk' },
        },
        secondaryAction: {
          labelAr: 'الاستعداد للنوم',
          labelEn: 'Wind down',
          action: { type: 'open_sleep' },
        },
        tone: 'night',
      };
    }
    return {
      kind: 'sleep_prep',
      eyebrowAr: 'ختام اليوم',
      eyebrowEn: 'Closing the day',
      titleAr: 'وقت الراحة',
      titleEn: 'Time to rest',
      subtitleAr: 'نم مبكرًا لتستيقظ للفجر',
      subtitleEn: 'Sleep early to wake for Fajr',
      countdownTarget: fajrAt,
      countdownLabelAr: 'الفجر بعد',
      countdownLabelEn: 'Fajr in',
      primaryAction: {
        labelAr: 'الاستعداد للنوم',
        labelEn: 'Wind down',
        action: { type: 'open_sleep' },
      },
      tone: 'night',
    };
  }

  // (h) Fallbacks — the remaining daily anchors, then calm completion.
  if (!habits.quranWirdDone) {
    return {
      kind: 'quran_wird',
      eyebrowAr: 'وقت مناسب',
      eyebrowEn: 'Good moment',
      titleAr: 'وردك القرآني',
      titleEn: 'Your Quran wird',
      subtitleAr: 'صفحتين قبل الصلاة الجاية',
      subtitleEn: 'Two pages before the next prayer',
      ...nextLine,
      primaryAction: {
        labelAr: 'افتح الورد',
        labelEn: 'Open wird',
        action: { type: 'open_quran' },
      },
      tone: 'obsidian',
    };
  }

  if (!habits.gymDone && hourFloat >= input.workEndHour) {
    return {
      kind: 'gym',
      eyebrowAr: 'بعد الشغل',
      eyebrowEn: 'After work',
      titleAr: 'وقت الرياضة',
      titleEn: 'Time to move',
      subtitleAr: '٣٠ دقيقة لجسمك',
      subtitleEn: '30 minutes for your body',
      ...nextLine,
      primaryAction: {
        labelAr: 'ابدأ التمرين',
        labelEn: 'Start workout',
        action: { type: 'open_station', station: 'GYM_ANCHOR' },
      },
      tone: 'obsidian',
    };
  }

  const allDone =
    habits.quranWirdDone &&
    habits.adhkarMorningDone &&
    habits.adhkarEveningDone &&
    habits.workSprintDone &&
    habits.gymDone &&
    habits.surahMulkDone &&
    (!isFriday || habits.surahKahfDone);

  if (allDone) {
    return {
      kind: 'day_complete',
      eyebrowAr: 'الحمد لله',
      eyebrowEn: 'Alhamdulillah',
      titleAr: 'اكتمل يومك',
      titleEn: 'Your day is complete',
      subtitleAr: 'شوف حصاد أسبوعك',
      subtitleEn: 'See how your week went',
      ...nextLine,
      primaryAction: {
        labelAr: 'تقرير الأسبوع',
        labelEn: 'Weekly report',
        action: { type: 'open_weekly_report' },
      },
      tone: 'mint',
    };
  }

  return {
    kind: 'on_track',
    eyebrowAr: 'الآن',
    eyebrowEn: 'Right now',
    titleAr: 'أنت على المسار',
    titleEn: "You're on track",
    subtitleAr: 'لا شيء عاجل — راجع روتين اليوم',
    subtitleEn: "Nothing urgent — review today's routine",
    ...nextLine,
    primaryAction: {
      labelAr: 'روتين اليوم',
      labelEn: "Today's routine",
      action: { type: 'scroll_routine' },
    },
    tone: 'obsidian',
  };
}
