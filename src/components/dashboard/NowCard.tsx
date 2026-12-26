/**
 * NowCard (الآن) — the single most important thing to do right now, at the very top of Home.
 *
 * All decision logic lives in the pure `computeNowContext` engine; this component only owns
 * the clock (one 30s interval + visibilitychange refresh), local snooze state, and the
 * prayer-logging side effect (same `awardPrayerPoints` path as PrayerTimesBar).
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import type { PrayerLocationConfig } from '../../types';
import { calculatePrayerTimes } from '../../utils/prayerCalculator';
import { awardPrayerPoints } from '../../utils/gamification';
import { haptic } from '../../services/vibrationService';
import { notify } from '../../ui/toast';
import {
  computeNowContext,
  formatMinutesAr,
  formatMinutesEn,
  prayerNameAr,
  prayerNameEn,
  type NowAction,
  type NowActionSpec,
  type NowHabitFlags,
  type NowPrayerKey,
  type NowPrayerLogStatus,
  type NowTone,
} from '../../services/nowContextEngine';

/** Actions the parent maps onto its existing handlers (logging + snooze are handled here). */
export type NowNavigationAction = Exclude<NowAction, { type: 'log_prayer' } | { type: 'snooze_prayer' }>;

export interface NowCardProps {
  isAr: boolean;
  prayerLocation?: PrayerLocationConfig | null;
  prayersLogged: Partial<Record<NowPrayerKey, NowPrayerLogStatus | undefined>>;
  habits: NowHabitFlags;
  workStartHour: number;
  workEndHour: number;
  onAction: (action: NowNavigationAction) => void;
}

const TICK_MS = 30_000;
const SNOOZE_MS = 10 * 60_000;
const EASE_SIGNATURE = [0.16, 1, 0.3, 1] as const;

function hasValidLocation(loc?: PrayerLocationConfig | null): loc is PrayerLocationConfig {
  return Boolean(
    loc &&
      typeof loc.latitude === 'number' &&
      Number.isFinite(loc.latitude) &&
      typeof loc.longitude === 'number' &&
      Number.isFinite(loc.longitude)
  );
}

const SURFACE: Record<NowTone, string> = {
  obsidian:
    'plum-cockpit text-white border border-solar-gold/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_16px_36px_-12px_rgba(42,22,51,0.45)]',
  night:
    'plum-cockpit text-white border border-white/15 shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_16px_36px_-12px_rgba(42,22,51,0.5)]',
  gold:
    'plum-cockpit text-white border border-solar-gold/45 shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_16px_36px_-12px_rgba(42,22,51,0.48)]',
  mint:
    'plum-cockpit text-white border border-emerald-jewel/55 shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_16px_36px_-12px_rgba(18,110,85,0.38)]',
};

const AMBIENT_SHEEN: Record<NowTone, string> = {
  obsidian:
    'bg-[radial-gradient(64%_58%_at_100%_0%,rgba(212,155,53,0.24)_0%,rgba(212,155,53,0.06)_44%,transparent_72%),radial-gradient(48%_42%_at_0%_100%,rgba(255,255,255,0.05)_0%,transparent_70%)]',
  night:
    'bg-[radial-gradient(64%_58%_at_100%_0%,rgba(212,155,53,0.16)_0%,rgba(212,155,53,0.04)_44%,transparent_72%),radial-gradient(48%_42%_at_0%_100%,rgba(255,255,255,0.04)_0%,transparent_70%)]',
  gold:
    'bg-[radial-gradient(68%_62%_at_100%_0%,rgba(212,155,53,0.30)_0%,rgba(212,155,53,0.08)_46%,transparent_74%),radial-gradient(48%_42%_at_0%_100%,rgba(251,243,226,0.06)_0%,transparent_70%)]',
  mint:
    'bg-[radial-gradient(68%_62%_at_100%_0%,rgba(212,155,53,0.20)_0%,rgba(18,110,85,0.26)_46%,transparent_76%),radial-gradient(48%_42%_at_0%_100%,rgba(233,245,240,0.05)_0%,transparent_70%)]',
};

const SPECULAR_EDGE: Record<NowTone, string> = {
  obsidian: 'via-white/50',
  night: 'via-white/40',
  gold: 'via-solar-gold-soft/75',
  mint: 'via-emerald-mist/60',
};

const EYEBROW: Record<NowTone, string> = {
  obsidian: 'text-solar-gold-soft border-solar-gold/30 bg-plum-deep/70',
  night: 'text-solar-gold-soft border-white/20 bg-plum-deep/70',
  gold: 'text-solar-gold-soft border-solar-gold/45 bg-plum-deep/70',
  mint: 'text-emerald-mist border-emerald-mist/35 bg-emerald-jewel/45',
};

export const NowCard: React.FC<NowCardProps> = ({
  isAr,
  prayerLocation,
  prayersLogged,
  habits,
  workStartHour,
  workEndHour,
  onAction,
}) => {
  const reduceMotion = useReducedMotion();
  const [now, setNow] = useState(() => new Date());
  const [snoozedUntil, setSnoozedUntil] = useState<Partial<Record<NowPrayerKey, Date>>>({});
  // Optimistic overlay so the card advances immediately while Dexie live queries catch up.
  const [optimisticLogged, setOptimisticLogged] = useState<Partial<Record<NowPrayerKey, NowPrayerLogStatus>>>({});
  const [busy, setBusy] = useState(false);
  // Synchronous guard: React state updates are async, so two taps in the same frame could both pass `busy`.
  const busyRef = useRef(false);
  const mountedRef = useRef(true);

  // Single low-frequency clock: one 30s interval + immediate refresh when the app returns to foreground.
  useEffect(() => {
    mountedRef.current = true;
    const refresh = () => setNow(new Date());
    const id = window.setInterval(refresh, TICK_MS);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      mountedRef.current = false;
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  const dateKey = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}`;
  const prayerTimes = useMemo(() => {
    if (!hasValidLocation(prayerLocation)) return null;
    const [y, m, d] = dateKey.split('-').map(Number);
    return calculatePrayerTimes(
      new Date(y, m, d, 12, 0, 0, 0),
      prayerLocation.latitude,
      prayerLocation.longitude,
      prayerLocation.calculationMethod
    );
  }, [dateKey, prayerLocation]);

  const isFriday = now.getDay() === 5;
  const mergedLogged = useMemo(() => ({ ...prayersLogged, ...optimisticLogged }), [prayersLogged, optimisticLogged]);

  const ctx = useMemo(
    () =>
      computeNowContext({
        now,
        prayerTimes,
        prayersLogged: mergedLogged,
        habits,
        workStartHour,
        workEndHour,
        isFriday,
        snoozedUntil,
      }),
    [now, prayerTimes, mergedLogged, habits, workStartHour, workEndHour, isFriday, snoozedUntil]
  );

  const handleAction = useCallback(
    async (action: NowAction) => {
      haptic.vibrateLight();
      if (action.type === 'snooze_prayer') {
        setSnoozedUntil((prev) => ({ ...prev, [action.prayer]: new Date(Date.now() + SNOOZE_MS) }));
        setNow(new Date());
        return;
      }
      if (action.type === 'log_prayer') {
        if (busyRef.current) return;
        busyRef.current = true;
        setBusy(true);
        try {
          const res = await awardPrayerPoints(action.prayer, action.status, isFriday);
          if (!mountedRef.current) return;
          setOptimisticLogged((prev) => ({ ...prev, [action.prayer]: action.status }));
          const fallback = isAr
            ? `تقبّل الله · ${prayerNameAr(action.prayer, isFriday)}`
            : `May Allah accept · ${prayerNameEn(action.prayer, isFriday)}`;
          // No Undo: awardPrayerPoints mutates points/streak with no clean reversal path.
          notify.reward(res.message || fallback);
        } catch {
          notify.error(isAr ? 'تعذّر تسجيل الصلاة، حاول مرة أخرى' : 'Could not log the prayer, try again');
        } finally {
          busyRef.current = false;
          if (mountedRef.current) setBusy(false);
        }
        return;
      }
      onAction(action);
    },
    [isAr, isFriday, onAction]
  );

  // Drop optimistic entries once the real log reflects them (keeps the overlay from going stale across days).
  useEffect(() => {
    setOptimisticLogged((prev) => {
      const keys = Object.keys(prev) as NowPrayerKey[];
      if (keys.length === 0) return prev;
      const next = { ...prev };
      let changed = false;
      for (const k of keys) {
        const real = prayersLogged[k];
        if (real && real !== 'pending' && real !== 'missed') {
          delete next[k];
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [prayersLogged]);

  const minutesLeft = ctx.countdownTarget
    ? Math.max(1, Math.ceil((ctx.countdownTarget.getTime() - now.getTime()) / 60_000))
    : null;

  const title = isAr ? ctx.titleAr : ctx.titleEn;
  const eyebrow = isAr ? ctx.eyebrowAr : ctx.eyebrowEn;
  const subtitle = isAr ? ctx.subtitleAr : ctx.subtitleEn;
  const countdownLabel = isAr ? ctx.countdownLabelAr : ctx.countdownLabelEn;

  const isSpiritualCompletion =
    ctx.primaryAction.action.type === 'log_prayer' || ctx.tone === 'mint';
  const primaryClass = isSpiritualCompletion
    ? 'bg-emerald-jewel text-white hover:brightness-110 shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]'
    : 'bg-solar-gold text-plum-deep hover:brightness-105 shadow-[inset_0_1px_0_rgba(255,255,255,0.3)]';
  const secondaryClass =
    'bg-white/12 hover:bg-white/18 text-white border border-white/15';

  const renderButton = (spec: NowActionSpec, cls: string, testId: string) => (
    <motion.button
      type="button"
      data-testid={testId}
      whileTap={reduceMotion ? undefined : { scale: 0.97 }}
      disabled={busy && spec.action.type === 'log_prayer'}
      onClick={() => {
        void handleAction(spec.action);
      }}
      className={`w-full min-h-12 rounded-full px-5 py-3 text-sm font-bold cursor-pointer transition-colors active:scale-[0.97] motion-reduce:active:scale-100 disabled:opacity-60 ${cls}`}
    >
      {isAr ? spec.labelAr : spec.labelEn}
    </motion.button>
  );

  const transition = reduceMotion ? { duration: 0 } : { duration: 0.28, ease: EASE_SIGNATURE };

  return (
    <section aria-label={isAr ? 'الآن' : 'Now'} className="space-y-2">
      <h2 className="px-1 text-xs font-bold text-plum-royal/75 dark:text-white/70">{isAr ? 'الآن' : 'Now'}</h2>
      <div
        className={`relative overflow-hidden rounded-[26px] p-5 min-h-44 flex flex-col justify-between ${SURFACE[ctx.tone]}`}
        aria-live="polite"
        aria-atomic="true"
      >
        {/* Sculpted Liquid-Glass top-edge specular light sheen + gentle solar-gold corner highlight (GPU-cheap CSS gradients) */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-x-5 top-0 h-px bg-gradient-to-r from-transparent ${SPECULAR_EDGE[ctx.tone]} to-transparent`}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-10 bg-gradient-to-b from-white/[0.08] via-white/[0.02] to-transparent"
        />
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 ${AMBIENT_SHEEN[ctx.tone]}`}
        />
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={`${ctx.kind}-${ctx.primaryAction.action.type}-${'prayer' in ctx.primaryAction.action ? ctx.primaryAction.action.prayer : ''}`}
            initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? { opacity: 1 } : { opacity: 0, y: -8 }}
            transition={transition}
            className="relative z-10 flex flex-col justify-between gap-4 flex-1"
          >
            <div className="space-y-1.5 flex flex-col">
              <p
                className={`inline-flex items-center self-start px-2.5 py-0.5 rounded-full border text-xs font-semibold tabular-nums ${EYEBROW[ctx.tone]}`}
              >
                {eyebrow}
              </p>
              <p className="text-2xl font-bold leading-snug text-white">{title}</p>
              {subtitle && (
                <p className="text-sm leading-relaxed text-white/80">{subtitle}</p>
              )}
              {minutesLeft !== null && countdownLabel && (
                <p className="text-sm font-semibold text-white/80 flex flex-wrap items-baseline gap-1.5">
                  <span>{countdownLabel}</span>
                  <span className="text-solar-gold font-bold tabular-nums">
                    {isAr ? formatMinutesAr(minutesLeft) : formatMinutesEn(minutesLeft)}
                  </span>
                </p>
              )}
            </div>

            {ctx.secondaryAction ? (
              <div className="grid grid-cols-2 gap-2">
                {renderButton(ctx.primaryAction, primaryClass, 'now-card-primary')}
                {renderButton(ctx.secondaryAction, secondaryClass, 'now-card-secondary')}
              </div>
            ) : (
              renderButton(ctx.primaryAction, primaryClass, 'now-card-primary')
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  );
};

export default NowCard;
