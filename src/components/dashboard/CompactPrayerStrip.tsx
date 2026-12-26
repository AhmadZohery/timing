import React, { useMemo } from 'react';
import { Check, Clock, MapPin } from 'lucide-react';
import type { PrayerLocationConfig, PrayerName, PrayerRecord } from '../../types';
import {
  calculatePrayerTimes,
  detectDefaultCityFromTimezone,
  formatPrayerTime,
  getNextPrayer,
  PRESET_CITIES,
} from '../../utils/prayerCalculator';
import { hasSavedPrayerLocation } from '../../services/onlinePrayerService';
import { soundSynth } from '../../services/soundSynthesizer';
import { haptic } from '../../services/vibrationService';
import { notify } from '../../ui/toast';
import type { PrayerKey } from './CelestialPrayerArc';

const OBLIGATORY_PRAYER_KEYS: readonly PrayerKey[] = [
  'fajr',
  'dhuhr',
  'asr',
  'maghrib',
  'isha',
];

export type CompactPrayerCellState = 'logged' | 'current' | 'due' | 'future';

function isPrayerRecordLogged(record?: PrayerRecord | null): boolean {
  return Boolean(
    record &&
      (record.status === 'on_time' ||
        record.status === 'in_group' ||
        record.status === 'late' ||
        record.status === 'excused')
  );
}

/**
 * Formats a Date into compact 12-hour Western-digit clock (`5:12`, `12:14`, `3:11`)
 * so all 5 equal columns fit comfortably on 360px viewports without wrapping.
 */
function formatCompactPrayerClock(date: Date): string {
  const hours24 = date.getHours();
  const hours12 = hours24 % 12 || 12;
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${hours12}:${minutes}`;
}

function formatCompactCountdown(minutesRemaining: number, isAr: boolean): string {
  const safeMinutes = Math.max(0, Math.round(minutesRemaining));
  const hours = Math.floor(safeMinutes / 60);
  const mins = safeMinutes % 60;
  if (hours > 0) {
    return isAr ? `بعد ${hours}س ${mins}د` : `in ${hours}h ${mins}m`;
  }
  return isAr ? `بعد ${mins}د` : `in ${mins}m`;
}

export interface CompactPrayerStripProps {
  isAr: boolean;
  now?: Date;
  prayerLocation?: PrayerLocationConfig | null;
  prayers?: Partial<Record<PrayerName, PrayerRecord>>;
  onSelectPrayer: (prayer: PrayerKey) => void;
  onOpenLocationModal?: () => void;
}

interface PrayerColumnItem {
  key: PrayerKey;
  label: string;
  compactTime: string;
  fullTime: string;
  state: CompactPrayerCellState;
}

/**
 * Compact single-row 5-prayer strip positioned directly beneath `NowCard`.
 * Uses real `calculatePrayerTimes` with saved `prayerLocation` (or an in-memory
 * timezone fallback — zero persisted fallback writes and zero hardcoded coords).
 */
export const CompactPrayerStrip: React.FC<CompactPrayerStripProps> = ({
  isAr,
  now: nowProp,
  prayerLocation,
  prayers,
  onSelectPrayer,
  onOpenLocationModal,
}) => {
  const now = useMemo(() => nowProp ?? new Date(), [nowProp]);
  const hasSavedLocation = hasSavedPrayerLocation(prayerLocation);

  const resolvedLocation = useMemo(() => {
    if (hasSavedLocation) {
      const matchedPreset = PRESET_CITIES.find((c) => c.id === prayerLocation.city);
      const cityLabel = matchedPreset
        ? isAr
          ? matchedPreset.nameAr.split('،')[0]
          : matchedPreset.nameEn.split(',')[0]
        : prayerLocation.city;
      return {
        latitude: prayerLocation.latitude,
        longitude: prayerLocation.longitude,
        method: prayerLocation.calculationMethod,
        cityLabel,
      };
    }
    const fallbackCity = detectDefaultCityFromTimezone();
    return {
      latitude: fallbackCity.lat,
      longitude: fallbackCity.lng,
      method: fallbackCity.defaultMethod,
      cityLabel: isAr
        ? fallbackCity.nameAr.split('،')[0]
        : fallbackCity.nameEn.split(',')[0],
    };
  }, [hasSavedLocation, isAr, prayerLocation]);

  const times = useMemo(
    () =>
      calculatePrayerTimes(
        now,
        resolvedLocation.latitude,
        resolvedLocation.longitude,
        resolvedLocation.method
      ),
    [now, resolvedLocation.latitude, resolvedLocation.longitude, resolvedLocation.method]
  );

  const nextPrayer = useMemo(() => getNextPrayer(times, now, isAr), [times, now, isAr]);

  const items = useMemo<PrayerColumnItem[]>(() => {
    const nowMs = now.getTime();
    let activeWindowKey: PrayerKey | null = null;
    for (const key of OBLIGATORY_PRAYER_KEYS) {
      if (times[key].getTime() <= nowMs) {
        activeWindowKey = key;
      }
    }

    const labelFor = (key: PrayerKey): string => {
      switch (key) {
        case 'fajr':
          return isAr ? 'الفجر' : 'Fajr';
        case 'dhuhr':
          return times.isFriday
            ? isAr
              ? 'الجمعة'
              : "Jumu'ah"
            : isAr
            ? 'الظهر'
            : 'Dhuhr';
        case 'asr':
          return isAr ? 'العصر' : 'Asr';
        case 'maghrib':
          return isAr ? 'المغرب' : 'Maghrib';
        case 'isha':
          return isAr ? 'العشاء' : 'Isha';
      }
    };

    return OBLIGATORY_PRAYER_KEYS.map((key) => {
      const prayerDate = times[key];
      const logged = isPrayerRecordLogged(prayers?.[key]);
      let state: CompactPrayerCellState;
      if (logged) {
        state = 'logged';
      } else if (key === activeWindowKey) {
        state = 'current';
      } else if (prayerDate.getTime() <= nowMs) {
        state = 'due';
      } else {
        state = 'future';
      }

      return {
        key,
        label: labelFor(key),
        compactTime: formatCompactPrayerClock(prayerDate),
        fullTime: formatPrayerTime(prayerDate, isAr),
        state,
      };
    });
  }, [isAr, now, prayers, times]);

  const loggedCount = useMemo(
    () => items.filter((item) => item.state === 'logged').length,
    [items]
  );

  const handleTapPrayer = (item: PrayerColumnItem) => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();

    if (!hasSavedLocation && onOpenLocationModal) {
      onOpenLocationModal();
      return;
    }

    if (item.state === 'future') {
      notify.info(
        isAr
          ? `لم يحن وقت صلاة ${item.label} بعد (${item.compactTime})`
          : `${item.label} is not due yet (${item.compactTime})`
      );
      return;
    }

    onSelectPrayer(item.key);
  };

  const buildAriaLabel = (item: PrayerColumnItem): string => {
    if (!hasSavedLocation && onOpenLocationModal) {
      return isAr
        ? `${item.label} ${item.fullTime} — اضغط لتحديد موقعك`
        : `${item.label} ${item.fullTime} — Tap to set location`;
    }
    switch (item.state) {
      case 'logged':
        return isAr
          ? `${item.label} ${item.fullTime} — تم التسجيل`
          : `${item.label} ${item.fullTime} — Logged`;
      case 'current':
        return isAr
          ? `${item.label} ${item.fullTime} — الصلاة الحالية، اضغط للتسجيل`
          : `${item.label} ${item.fullTime} — Current prayer, tap to log`;
      case 'due':
        return isAr
          ? `${item.label} ${item.fullTime} — حان وقتها، اضغط للتسجيل`
          : `${item.label} ${item.fullTime} — Due, tap to log`;
      case 'future':
        return isAr
          ? `${item.label} ${item.fullTime} — لم يحن وقتها بعد`
          : `${item.label} ${item.fullTime} — Not due yet`;
    }
  };

  return (
    <div
      data-testid="compact-prayer-strip"
      className="opaline-glass rounded-[24px] dark:border-white/10 px-3 py-2.5 space-y-2.5"
    >
      {/* Slim Live Status & Next-Prayer Countdown Header */}
      <div className="flex items-center justify-between gap-2 px-0.5">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="text-xs font-bold text-plum-deep dark:text-zinc-100 truncate">
            {isAr ? 'الصلوات الخمس' : 'Five Prayers'}
          </span>
          <span className="px-2 py-0.5 rounded-full bg-emerald-mist dark:bg-emerald-jewel/30 text-emerald-jewel dark:text-emerald-mist text-xs font-bold tabular-nums shrink-0">
            <bdi dir="ltr">{loggedCount}/5</bdi>
          </span>
        </div>

        <div className="flex items-center gap-1.5 min-w-0 shrink-0">
          <span className="inline-flex items-center gap-1 text-xs font-medium text-zinc-600 dark:text-zinc-300 tabular-nums">
            <Clock className="w-3.5 h-3.5 text-solar-gold-ink dark:text-solar-gold shrink-0" aria-hidden="true" />
            <span className="truncate max-w-28 sm:max-w-none">
              {isAr ? nextPrayer.arabicName : nextPrayer.englishName}
            </span>
            <span aria-hidden="true">·</span>
            <bdi dir={isAr ? 'rtl' : 'ltr'} className="font-semibold text-plum-deep dark:text-zinc-100">
              {formatCompactCountdown(nextPrayer.minutesRemaining, isAr)}
            </bdi>
          </span>

          {onOpenLocationModal && (
            <button
              type="button"
              onClick={() => {
                soundSynth.playTactileClick();
                haptic.vibrateLight();
                onOpenLocationModal();
              }}
              aria-label={
                hasSavedLocation
                  ? isAr
                    ? `الموقع الحالي: ${resolvedLocation.cityLabel}، اضغط للتعديل`
                    : `Current location: ${resolvedLocation.cityLabel}, tap to change`
                  : isAr
                  ? 'تحديد موقع مواقيت الصلاة'
                  : 'Set prayer times location'
              }
              className={`touch-target-y inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold cursor-pointer transition-transform active:scale-[0.97] ${
                hasSavedLocation
                  ? 'bg-plum-soft dark:bg-white/10 text-plum-royal dark:text-zinc-200 border border-plum-border/70 dark:border-white/10'
                  : 'bg-solar-gold-soft dark:bg-solar-gold/20 text-solar-gold-ink dark:text-solar-gold border border-solar-gold/30'
              }`}
            >
              <MapPin className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span className="max-w-20 truncate">
                {hasSavedLocation
                  ? resolvedLocation.cityLabel
                  : isAr
                  ? 'الموقع'
                  : 'Location'}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* 5 Equal Prayer Columns */}
      <div
        role="group"
        aria-label={isAr ? 'شريط الصلوات الخمس' : 'Five daily prayers strip'}
        className="grid grid-cols-5 gap-1"
      >
        {items.map((item) => {
          const isFuture = item.state === 'future';
          const isCurrent = item.state === 'current';
          const isLogged = item.state === 'logged';
          const isDue = item.state === 'due';

          return (
            <button
              key={item.key}
              type="button"
              data-testid={`compact-prayer-${item.key}`}
              data-prayer-state={item.state}
              aria-disabled={hasSavedLocation && isFuture ? 'true' : undefined}
              aria-label={buildAriaLabel(item)}
              onClick={() => handleTapPrayer(item)}
              className={`min-h-[56px] rounded-2xl px-1 pt-2 pb-1.5 flex flex-col items-center justify-start gap-1 cursor-pointer select-none transition-transform duration-150 active:scale-[0.97] ${
                isCurrent
                  ? 'bg-plum-royal text-white ring-1 ring-solar-gold/55 shadow-sm'
                  : isLogged
                  ? 'bg-emerald-mist/85 dark:bg-emerald-jewel/20 border border-emerald-jewel/20 dark:border-emerald-jewel/35 hover:bg-emerald-mist dark:hover:bg-emerald-jewel/30'
                  : isDue
                  ? 'bg-solar-gold-soft/80 dark:bg-solar-gold/15 border border-solar-gold/30 hover:bg-solar-gold-soft dark:hover:bg-solar-gold/25'
                  : 'bg-white/75 dark:bg-white/[0.04] border border-plum-border/60 dark:border-white/10 hover:bg-plum-soft/45 dark:hover:bg-white/[0.08]'
              }`}
            >
              <span
                className={`w-7 h-7 rounded-full flex items-center justify-center transition-colors shrink-0 ${
                  isLogged
                    ? 'bg-white/90 dark:bg-emerald-jewel/35 text-emerald-jewel dark:text-emerald-mist ring-1 ring-emerald-jewel/25'
                    : isCurrent
                    ? 'bg-plum-deep/75 ring-1 ring-solar-gold text-solar-gold'
                    : isDue
                    ? 'bg-white/90 dark:bg-plum-deep/70 ring-1 ring-solar-gold text-solar-gold-ink dark:text-solar-gold'
                    : 'border border-plum-border dark:border-white/20 bg-opaline-canvas/70 dark:bg-transparent'
                }`}
              >
                {isLogged ? (
                  <Check className="w-4 h-4 stroke-[2.75]" aria-hidden="true" />
                ) : isCurrent ? (
                  <span
                    className="w-2 h-2 rounded-full bg-solar-gold"
                    aria-hidden="true"
                  />
                ) : isDue ? (
                  <span
                    className="w-2 h-2 rounded-full bg-solar-gold-ink dark:bg-solar-gold"
                    aria-hidden="true"
                  />
                ) : null}
              </span>

              <span
                className={`text-xs leading-tight max-w-full truncate ${
                  isCurrent
                    ? 'font-bold text-white'
                    : isLogged
                    ? 'font-bold text-emerald-jewel dark:text-emerald-mist'
                    : isFuture
                    ? 'font-medium text-zinc-600 dark:text-zinc-300'
                    : 'font-bold text-plum-deep dark:text-zinc-100'
                }`}
              >
                {item.label}
              </span>

              <bdi
                dir="ltr"
                className={`text-xs leading-tight tabular-nums ${
                  isCurrent
                    ? 'font-semibold text-white/90'
                    : isLogged
                    ? 'font-medium text-emerald-jewel dark:text-emerald-mist'
                    : isDue
                    ? 'font-medium text-plum-royal dark:text-solar-gold'
                    : 'text-zinc-600 dark:text-zinc-400'
                }`}
              >
                {item.compactTime}
              </bdi>

              {isCurrent && (
                <span className="mt-0.5 px-1.5 py-px rounded-full bg-plum-deep/80 text-solar-gold border border-solar-gold/45 text-[11px] font-semibold leading-snug whitespace-nowrap">
                  {isAr ? 'الآن' : 'Now'}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default CompactPrayerStrip;
