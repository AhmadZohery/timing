import React, { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  BookOpen,
  Sun,
  Moon,
  Sparkles,
  CheckCircle2,
  Star,
  Heart,
  Sliders,
  Clock,
} from 'lucide-react';
import { db } from '../../db/db';
import {
  awardSpiritualHabitPoints,
  formatLocalDate,
  getBiologicalDate,
} from '../../utils/gamification';
import { soundSynth } from '../../services/soundSynthesizer';
import { haptic } from '../../services/vibrationService';
import { useTranslation } from '../../i18n/LanguageContext';
import type { DailyLog, UserState, SpiritualWirdItem } from '../../types';
import {
  getActiveSpiritualWirds,
  updateDailyWirdProgress,
  calculateWirdEstimatedMinutes,
  SPIRITUAL_WIRD_PRESETS,
} from '../../utils/spiritualWirdEngine';
import {
  checkIsFridaySalawatWindow,
  updateDailyTasbihProgress,
  TASBIH_PRESETS,
  type TasbihPresetId,
} from '../../utils/tasbihEngine';
import { WirdCustomizerModal } from './WirdCustomizerModal';
import { ResonantAyaCapsule } from './ResonantAyaCapsule';

interface SpiritualDailyProtocolProps {
  todayLog: DailyLog | undefined;
  userState?: UserState | undefined;
  onRewardToast?: (msg: string) => void;
  onOpenSmartTasbih?: (mode?: TasbihPresetId) => void;
  className?: string;
}

function isBaqarahCompletedOn(log: DailyLog | undefined): boolean {
  return Boolean(
    log?.baqarahProgress?.completed ||
      log?.customWirdProgress?.['wird_baqarah']?.completed
  );
}

export const SpiritualDailyProtocol: React.FC<SpiritualDailyProtocolProps> = ({
  todayLog,
  userState,
  onRewardToast,
  onOpenSmartTasbih,
  className = '',
}) => {
  const { language } = useTranslation();
  const isAr = language === 'ar';

  const [isCustomizerOpen, setIsCustomizerOpen] = useState(false);

  const graceActive = userState?.settings?.fajrGracePeriodActive ?? true;
  const bioToday = getBiologicalDate(graceActive);
  const last3Dates = useMemo(() => {
    const [year, month, day] = bioToday.split('-').map(Number);
    return [0, 1, 2].map((offset) =>
      formatLocalDate(new Date(year, (month || 1) - 1, (day || 1) - offset))
    );
  }, [bioToday]);

  const recentBaqarahLogs = useLiveQuery(
    () => db.daily_logs.bulkGet(last3Dates),
    [last3Dates[0], last3Dates[1], last3Dates[2]]
  );

  const baqarahCadence = useMemo(() => {
    const completedToday =
      isBaqarahCompletedOn(recentBaqarahLogs?.[0]) ||
      (todayLog?.date === last3Dates[0] && isBaqarahCompletedOn(todayLog));

    if (completedToday) {
      return {
        label: isAr ? 'البقرة: تمت اليوم ✓' : 'Al-Baqarah: Done today ✓',
        className: 'bg-emerald-mist text-emerald-jewel border border-emerald-jewel/25',
      };
    }

    if (recentBaqarahLogs === undefined) {
      return null;
    }

    const daysAgo = isBaqarahCompletedOn(recentBaqarahLogs[1])
      ? 1
      : isBaqarahCompletedOn(recentBaqarahLogs[2])
        ? 2
        : null;

    if (daysAgo !== null) {
      return {
        label: isAr
          ? `البقرة: ضمن آخر 3 أيام (منذ ${daysAgo} يوم)`
          : `Al-Baqarah: Within 3 days (${daysAgo}d ago)`,
        className: 'bg-solar-gold-soft text-solar-gold-ink border border-solar-gold/35',
      };
    }

    return {
      label: isAr
        ? 'البقرة: موعدها اليوم (كل 3 أيام)'
        : 'Al-Baqarah: Due today (every 3 days)',
      className: 'bg-plum-soft text-plum-royal border border-plum-border',
    };
  }, [isAr, last3Dates, recentBaqarahLogs, todayLog]);

  const activeWirds = getActiveSpiritualWirds(userState?.settings?.spiritualWirdConfig);
  const activePresetKey = userState?.settings?.spiritualWirdConfig?.activePreset || 'baqarah_only';
  const activePresetInfo = SPIRITUAL_WIRD_PRESETS[activePresetKey] || SPIRITUAL_WIRD_PRESETS.baqarah_only;

  // Daily Sunan completion states
  const yasinDone = todayLog?.surahYasinDone ?? false;
  const mulkDone = todayLog?.surahMulkDone ?? false;
  const qiyamDone = todayLog?.qiyamNightDone ?? false;
  const adhkarMorningDone = todayLog?.adhkarMorningDone ?? false;
  const adhkarEveningDone = todayLog?.adhkarEveningDone ?? false;
  const adhkarSleepDone = todayLog?.adhkarSleepDone ?? false;

  const handleCompleteHabit = async (
    key: 'yasin' | 'mulk' | 'qiyam' | 'adhkar_morning' | 'adhkar_evening' | 'adhkar_sleep',
    title: string
  ) => {
    const res = await awardSpiritualHabitPoints(key, title);
    if (onRewardToast && res.message) {
      onRewardToast(res.message);
    }
  };

  const handleWirdIncrement = async (wird: SpiritualWirdItem, pagesToAdd: number) => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();

    const res = await updateDailyWirdProgress(wird, pagesToAdd, todayLog);
    if (res.message && onRewardToast) {
      onRewardToast(res.message);
    }
  };

  // Calculate totals
  const totalTargetPages = activeWirds.reduce((acc, w) => acc + w.targetPages, 0);
  const totalPagesRead = activeWirds.reduce((acc, w) => {
    const item = todayLog?.customWirdProgress?.[w.id];
    const pages =
      item?.pagesRead ??
      (w.id === 'wird_baqarah' ? (todayLog?.baqarahProgress?.pagesRead ?? 0) : 0);
    return acc + pages;
  }, 0);
  const overallPct =
    totalTargetPages > 0 ? Math.min(100, Math.round((totalPagesRead / totalTargetPages) * 100)) : 0;
  const allWirdsCompleted = activeWirds.every((w) => {
    const item = todayLog?.customWirdProgress?.[w.id];
    return item?.completed || (w.id === 'wird_baqarah' && todayLog?.baqarahProgress?.completed);
  });

  const fridayStatus = checkIsFridaySalawatWindow(
    new Date(),
    userState?.settings?.prayerLocation
  );

  return (
    <div className={`space-y-4 ${className}`}>
      {/* Harmonic Aya Contextual Resonance Capsule */}
      <ResonantAyaCapsule onRewardToast={onRewardToast} />

      {/* 1. Master Spiritual Wird Cockpit Header & Cards */}
      <div className="rounded-[24px] opaline-glass overflow-hidden">
        {/* Cockpit Top Bar (Edition 3 Plum Cockpit) */}
        <div className="plum-cockpit border-0 border-b border-solar-gold/25 p-4 sm:p-5 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-[14px] bg-white/10 border border-solar-gold/35 text-solar-gold flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5" />
            </div>
            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm sm:text-base font-bold text-white">
                  {isAr ? activePresetInfo.titleAr : activePresetInfo.titleEn}
                </h3>
                <span className="px-2.5 py-0.5 rounded-full bg-white/12 text-solar-gold-soft border border-solar-gold/30 text-[11px] font-semibold">
                  {activePresetInfo.badge}
                </span>
                {baqarahCadence && (
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold tabular-nums ${baqarahCadence.className}`}
                  >
                    {baqarahCadence.label}
                  </span>
                )}
              </div>
              <p className="text-xs text-plum-soft/90 tashkeel-text">
                {activePresetInfo.hadithAr || activePresetInfo.descriptionAr}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-end sm:self-center shrink-0 flex-wrap justify-end">
            {/* Wird Customizer Trigger Button */}
            <button
              type="button"
              onClick={() => setIsCustomizerOpen(true)}
              className="min-h-[44px] flex items-center gap-1.5 px-3.5 py-2 rounded-[14px] bg-white/12 hover:bg-white/20 border border-solar-gold/30 text-white text-xs font-bold transition-all cursor-pointer active:scale-[0.97]"
              title={isAr ? 'تخصيص السور والأوراد' : 'Customize Quran Wird'}
            >
              <Sliders className="w-4 h-4 text-solar-gold shrink-0" />
              <span>{isAr ? 'تخصيص الورد' : 'Customize'}</span>
            </button>

            {allWirdsCompleted && (
              <span className="min-h-[44px] flex items-center gap-1.5 px-3.5 py-2 rounded-[14px] bg-emerald-mist text-emerald-jewel border border-emerald-jewel/25 text-xs font-bold shrink-0">
                <CheckCircle2 className="w-4 h-4 text-emerald-jewel shrink-0" />
                <span>{isAr ? 'أُنجز الورد اليوم' : 'Done today'}</span>
              </span>
            )}
          </div>
        </div>

        {/* Cockpit Body */}
        <div className="p-4 sm:p-5 space-y-4">
          {/* Global Progress Pill */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-plum-royal dark:text-plum-soft bg-plum-soft/70 dark:bg-white/5 border border-plum-border/75 dark:border-white/10 px-3.5 py-2.5 rounded-[14px]">
            <div className="flex items-center gap-2">
              <span className="text-[11px]">
                {isAr ? 'إجمالي الصفحات المنجزة اليوم:' : 'Total Pages Today:'}
              </span>
              <span className="font-mono text-emerald-jewel dark:text-emerald-mist text-xs font-bold tabular-nums">
                {totalPagesRead} / {totalTargetPages} {isAr ? 'صفحة' : 'pages'}
              </span>
            </div>

            <div className="flex items-center gap-2.5">
              <span className="text-[11px] font-mono font-bold text-plum-deep dark:text-zinc-100 tabular-nums">
                {overallPct}%
              </span>
              <div className="w-24 sm:w-32 h-2 rounded-full bg-plum-border/80 dark:bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-emerald-jewel dark:bg-emerald-mist rounded-full transition-all duration-300"
                  style={{ width: `${overallPct}%` }}
                />
              </div>
            </div>
          </div>

          {/* Individual Wird Cards Grid (Al-Baqarah, Al-Imran, Custom Surahs) */}
          <div className="space-y-3">
            {activeWirds.map((wird) => {
              const currentItem = todayLog?.customWirdProgress?.[wird.id];
              const pages =
                currentItem?.pagesRead ??
                (wird.id === 'wird_baqarah' ? (todayLog?.baqarahProgress?.pagesRead ?? 0) : 0);
              const isDone =
                currentItem?.completed ??
                (wird.id === 'wird_baqarah' ? (todayLog?.baqarahProgress?.completed ?? false) : false);

              const pct = Math.min(100, Math.round((pages / wird.targetPages) * 100));
              const pagesLeft = Math.max(0, wird.targetPages - pages);
              const estMinLeft = calculateWirdEstimatedMinutes(pagesLeft);

              // Step chunks for quick increments
              const stepChunk = Math.max(1, Math.round(wird.targetPages / 4));

              return (
                <div
                  key={wird.id}
                  className={`p-3.5 sm:p-4 rounded-[14px] border transition-colors ${
                    isDone
                      ? 'bg-emerald-mist/75 dark:bg-emerald-jewel/20 border-emerald-jewel/35 dark:border-emerald-mist/25'
                      : 'bg-white/75 dark:bg-plum-deep/40 border-plum-border dark:border-white/10'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="w-2 h-2 rounded-full bg-emerald-jewel dark:bg-emerald-mist shrink-0" />
                      <span className="text-xs sm:text-sm font-bold text-plum-deep dark:text-zinc-100">
                        {wird.name}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-mist dark:bg-emerald-jewel/30 text-emerald-jewel dark:text-emerald-mist border border-emerald-jewel/20 text-[11px] font-semibold tabular-nums">
                        +{wird.pointsReward} {isAr ? 'نقطة' : 'pts'}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 text-xs">
                      {!isDone && (
                        <span className="text-[11px] text-plum-royal/75 dark:text-zinc-400 font-mono tabular-nums hidden sm:inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            ~{estMinLeft} {isAr ? 'دقيقة متبقية' : 'min left'}
                          </span>
                        </span>
                      )}

                      {isDone ? (
                        <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-mist dark:bg-emerald-jewel/30 text-emerald-jewel dark:text-emerald-mist border border-emerald-jewel/25 text-xs font-bold">
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                          <span>{isAr ? 'مكتملة اليوم' : 'Done'}</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleWirdIncrement(wird, wird.targetPages)}
                          className="min-h-[44px] px-3.5 py-2 rounded-[14px] bg-emerald-jewel hover:brightness-110 text-white text-xs font-bold cursor-pointer transition-all active:scale-[0.97]"
                        >
                          {isAr ? 'تمت كاملة' : 'Mark Full'}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Progress Bar */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs text-plum-royal/80 dark:text-zinc-300 font-medium">
                      <span className="text-[11px]">{isAr ? 'صفحات القراءة:' : 'Progress:'}</span>
                      <span className="font-bold text-emerald-jewel dark:text-emerald-mist font-mono text-xs tabular-nums">
                        {pages} / {wird.targetPages} {isAr ? 'صفحة' : 'pages'} ({pct}%)
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-plum-soft dark:bg-white/10 overflow-hidden">
                      <div
                        className="h-full bg-emerald-jewel dark:bg-emerald-mist rounded-full transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>

                    {/* Quick Increment Buttons */}
                    {!isDone && (
                      <div className="flex flex-wrap gap-2 pt-1.5">
                        <button
                          type="button"
                          onClick={() => handleWirdIncrement(wird, 1)}
                          className="min-h-[44px] px-3.5 py-2 rounded-[14px] bg-plum-soft/85 hover:bg-emerald-mist dark:bg-white/10 dark:hover:bg-emerald-jewel/25 border border-plum-border dark:border-white/12 text-xs font-semibold text-plum-deep dark:text-zinc-200 cursor-pointer transition-colors active:scale-[0.97] tabular-nums"
                        >
                          +1 {isAr ? 'صفحة' : 'p'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleWirdIncrement(wird, 5)}
                          className="min-h-[44px] px-3.5 py-2 rounded-[14px] bg-plum-soft/85 hover:bg-emerald-mist dark:bg-white/10 dark:hover:bg-emerald-jewel/25 border border-plum-border dark:border-white/12 text-xs font-semibold text-plum-deep dark:text-zinc-200 cursor-pointer transition-colors active:scale-[0.97] tabular-nums"
                        >
                          +5 {isAr ? 'صفحات' : 'pages'}
                        </button>
                        {stepChunk > 5 && (
                          <button
                            type="button"
                            onClick={() => handleWirdIncrement(wird, stepChunk)}
                            className="min-h-[44px] px-3.5 py-2 rounded-[14px] bg-plum-soft/85 hover:bg-emerald-mist dark:bg-white/10 dark:hover:bg-emerald-jewel/25 border border-plum-border dark:border-white/12 text-xs font-semibold text-plum-deep dark:text-zinc-200 cursor-pointer transition-colors active:scale-[0.97] tabular-nums"
                          >
                            +{stepChunk} {isAr ? 'صفحة (ربع)' : 'quarter'}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* 2. Surah Yasin, Surah Al-Mulk, Qiyam Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {/* Surah Yasin (Morning) */}
        <div
          className={`p-4 rounded-[24px] opaline-glass border transition-colors flex flex-col justify-between gap-3 ${
            yasinDone
              ? 'bg-solar-gold-soft/80 dark:bg-solar-gold/15 border-solar-gold/40 dark:border-solar-gold/30'
              : 'border-plum-border/80 dark:border-white/10'
          }`}
        >
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="p-2 rounded-[14px] bg-solar-gold-soft dark:bg-solar-gold/20 text-solar-gold-ink dark:text-solar-gold border border-solar-gold/25 shrink-0">
                  <Sun className="w-4 h-4" />
                </div>
                <span className="text-xs sm:text-sm font-bold text-plum-deep dark:text-zinc-100">
                  {isAr ? 'سورة يس (صباحاً)' : 'Surah Yasin (Morning)'}
                </span>
              </div>
              <span className="text-[11px] font-semibold text-solar-gold-ink dark:text-solar-gold bg-solar-gold-soft dark:bg-solar-gold/15 border border-solar-gold/25 px-2 py-0.5 rounded-full tabular-nums shrink-0">
                +15 {isAr ? 'نقطة' : 'pts'}
              </span>
            </div>
            <p className="text-[11px] text-plum-royal/80 dark:text-zinc-300 leading-relaxed">
              {isAr
                ? 'قلب القرآن وتيسير شؤون اليوم والبركة.'
                : 'Heart of Quran for morning ease & barakah.'}
            </p>
          </div>
          {yasinDone ? (
            <div className="min-h-[44px] w-full py-2 rounded-[14px] bg-solar-gold-soft dark:bg-solar-gold/20 text-solar-gold-ink dark:text-solar-gold border border-solar-gold/35 text-center text-xs font-bold flex items-center justify-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{isAr ? 'أُنجزت اليوم' : 'Completed'}</span>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => handleCompleteHabit('yasin', isAr ? 'سورة يس' : 'Surah Yasin')}
              className="min-h-[44px] w-full py-2 rounded-[14px] bg-solar-gold-ink hover:brightness-110 text-white text-xs font-bold cursor-pointer transition-all active:scale-[0.97]"
            >
              {isAr ? 'تمت القراءة' : 'Mark Read'}
            </button>
          )}
        </div>

        {/* Surah Al-Mulk (Night) */}
        <div
          className={`p-4 rounded-[24px] opaline-glass border transition-colors flex flex-col justify-between gap-3 ${
            mulkDone
              ? 'bg-emerald-mist/80 dark:bg-emerald-jewel/20 border-emerald-jewel/35 dark:border-emerald-mist/25'
              : 'border-plum-border/80 dark:border-white/10'
          }`}
        >
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="p-2 rounded-[14px] bg-emerald-mist dark:bg-emerald-jewel/25 text-emerald-jewel dark:text-emerald-mist border border-emerald-jewel/20 shrink-0">
                  <Moon className="w-4 h-4" />
                </div>
                <span className="text-xs sm:text-sm font-bold text-plum-deep dark:text-zinc-100">
                  {isAr ? 'سورة الملك (ليلاً)' : 'Surah Al-Mulk (Night)'}
                </span>
              </div>
              <span className="text-[11px] font-semibold text-emerald-jewel dark:text-emerald-mist bg-emerald-mist dark:bg-emerald-jewel/25 border border-emerald-jewel/20 px-2 py-0.5 rounded-full tabular-nums shrink-0">
                +15 {isAr ? 'نقطة' : 'pts'}
              </span>
            </div>
            <p className="text-[11px] text-plum-royal/80 dark:text-zinc-300 leading-relaxed">
              {isAr
                ? 'المانعة والمنجية من عذاب القبر والشفيعة لصاحبها.'
                : 'Protection in the grave & night peace.'}
            </p>
          </div>
          {mulkDone ? (
            <div className="min-h-[44px] w-full py-2 rounded-[14px] bg-emerald-mist dark:bg-emerald-jewel/30 text-emerald-jewel dark:text-emerald-mist border border-emerald-jewel/30 text-center text-xs font-bold flex items-center justify-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{isAr ? 'أُنجزت اليوم' : 'Completed'}</span>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => handleCompleteHabit('mulk', isAr ? 'سورة الملك' : 'Surah Al-Mulk')}
              className="min-h-[44px] w-full py-2 rounded-[14px] bg-emerald-jewel hover:brightness-110 text-white text-xs font-bold cursor-pointer transition-all active:scale-[0.97]"
            >
              {isAr ? 'تمت القراءة' : 'Mark Read'}
            </button>
          )}
        </div>

        {/* Qiyam Al-Layl & Witr */}
        <div
          className={`p-4 rounded-[24px] opaline-glass border transition-colors flex flex-col justify-between gap-3 ${
            qiyamDone
              ? 'bg-plum-soft/90 dark:bg-plum-royal/35 border-plum-royal/30 dark:border-plum-soft/25'
              : 'border-plum-border/80 dark:border-white/10'
          }`}
        >
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="p-2 rounded-[14px] bg-plum-soft dark:bg-plum-royal/40 text-plum-royal dark:text-plum-soft border border-plum-border dark:border-white/12 shrink-0">
                  <Sparkles className="w-4 h-4" />
                </div>
                <span className="text-xs sm:text-sm font-bold text-plum-deep dark:text-zinc-100">
                  {isAr ? 'قيام الليل والوتر' : 'Qiyam & Witr'}
                </span>
              </div>
              <span className="text-[11px] font-semibold text-plum-royal dark:text-plum-soft bg-plum-soft dark:bg-plum-royal/40 border border-plum-border dark:border-white/15 px-2 py-0.5 rounded-full tabular-nums shrink-0">
                +30 {isAr ? 'نقطة' : 'pts'}
              </span>
            </div>
            <p className="text-[11px] text-plum-royal/80 dark:text-zinc-300 leading-relaxed">
              {isAr
                ? 'شرف المؤمن وساعة الاستجابة في الثلث الأخير.'
                : 'The honor of believers in the night.'}
            </p>
          </div>
          {qiyamDone ? (
            <div className="min-h-[44px] w-full py-2 rounded-[14px] bg-plum-soft dark:bg-plum-royal/40 text-plum-royal dark:text-plum-soft border border-plum-border dark:border-white/15 text-center text-xs font-bold flex items-center justify-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{isAr ? 'تقبل الله قيامك' : 'Accepted'}</span>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => handleCompleteHabit('qiyam', isAr ? 'قيام الليل والوتر' : 'Qiyam Al-Layl')}
              className="min-h-[44px] w-full py-2 rounded-[14px] bg-plum-royal hover:bg-plum-deep text-white text-xs font-bold cursor-pointer transition-all active:scale-[0.97]"
            >
              {isAr ? 'صليت القيام' : 'Mark Prayed'}
            </button>
          )}
        </div>
      </div>

      {/* 3. Core Daily Tasbih & Baqiyat Salihat Cards ("أوراد التسبيح الكبرى والباقيات الصالحات") */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="text-base" aria-hidden="true">
              📿
            </span>
            <div>
              <h3 className="text-xs sm:text-sm font-bold text-plum-deep dark:text-zinc-100">
                {isAr ? 'أوراد التسبيح الكبرى والباقيات الصالحات' : 'Core Daily Tasbih & Virtues'}
              </h3>
              <p className="text-[11px] text-plum-royal/75 dark:text-zinc-400">
                {isAr
                  ? 'حرز اليوم الأكبر، خفيفتان ثقيلتان، الباقيات الصالحات، والصلاة الإبراهيمية'
                  : 'Daily 100x Tahlil, Baqiyat Salihat, and Salawat'}
              </p>
            </div>
          </div>

          {onOpenSmartTasbih && (
            <button
              type="button"
              onClick={() => onOpenSmartTasbih()}
              className="min-h-[44px] px-3.5 py-2 rounded-[14px] bg-emerald-mist hover:brightness-95 dark:bg-emerald-jewel/25 dark:hover:bg-emerald-jewel/35 border border-emerald-jewel/25 dark:border-emerald-mist/25 text-xs font-bold text-emerald-jewel dark:text-emerald-mist transition-all cursor-pointer active:scale-[0.97] flex items-center gap-1.5 shrink-0"
            >
              <span>{isAr ? 'فتح المسبحة اللمسية' : 'Open Masbaha'}</span>
            </button>
          )}
        </div>

        {/* Friday Celebration Banner if active */}
        {fridayStatus.isWindow && (
          <div className="p-3.5 sm:p-4 rounded-[24px] bg-solar-gold-soft/85 dark:bg-solar-gold/15 border border-solar-gold/35 flex flex-wrap items-center justify-between gap-3 animate-fade-in">
            <div className="flex items-start sm:items-center gap-2.5 min-w-0 flex-1">
              <span className="text-xl shrink-0" aria-hidden="true">
                🕌
              </span>
              <div className="min-w-0">
                <span className="text-xs font-bold text-solar-gold-ink dark:text-solar-gold block">
                  {fridayStatus.titleAr}
                </span>
                <span className="text-[11px] text-plum-deep/85 dark:text-zinc-200 block tashkeel-text">
                  {fridayStatus.descriptionAr}
                </span>
              </div>
            </div>
            {onOpenSmartTasbih && (
              <button
                type="button"
                onClick={() => onOpenSmartTasbih('salawat_ibrahimiyyah')}
                className="min-h-[44px] px-3.5 py-2 rounded-[14px] bg-plum-royal hover:bg-plum-deep text-white text-xs font-bold shrink-0 transition-all active:scale-[0.97] cursor-pointer"
              >
                {isAr ? 'الورد الإبراهيمي' : 'Salawat'}
              </button>
            )}
          </div>
        )}

        {/* 4 Core Dhikr Cards Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {(
            [
              'tahlil_100',
              'tasbih_khafifatan',
              'baqiyat_salihat',
              'salawat_ibrahimiyyah',
            ] as TasbihPresetId[]
          ).map((presetKey) => {
            const preset = TASBIH_PRESETS[presetKey];
            const target = preset.stages[0]?.target || 100;
            const record = todayLog?.tasbihDailyProgress?.[presetKey];
            const isDone = record?.completed ?? false;
            const currentCount = record?.count || 0;

            return (
              <div
                key={presetKey}
                className={`p-4 rounded-[24px] opaline-glass border transition-colors flex flex-col justify-between gap-3 ${
                  isDone
                    ? 'bg-emerald-mist/75 dark:bg-emerald-jewel/20 border-emerald-jewel/35 dark:border-emerald-mist/25'
                    : 'border-plum-border/80 dark:border-white/10'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-lg shrink-0" aria-hidden="true">
                        {preset.icon}
                      </span>
                      <div className="min-w-0">
                        <h4 className="text-xs font-bold text-plum-deep dark:text-zinc-100">
                          {isAr ? preset.titleAr : preset.titleEn}
                        </h4>
                        <span className="text-[11px] font-semibold text-solar-gold-ink dark:text-solar-gold">
                          {preset.badgeAr}
                        </span>
                      </div>
                    </div>
                    {isDone ? (
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-mist dark:bg-emerald-jewel/30 text-emerald-jewel dark:text-emerald-mist border border-emerald-jewel/25 text-[11px] font-semibold flex items-center gap-1 shrink-0">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        <span>{isAr ? 'تم الورد' : 'Done'}</span>
                      </span>
                    ) : (
                      <span className="text-[11px] font-mono tabular-nums text-plum-royal/75 dark:text-zinc-400 shrink-0">
                        {currentCount > 0 ? `${currentCount} / ${target}` : isAr ? `الهدف: ${target}` : `Target: ${target}`}
                      </span>
                    )}
                  </div>

                  <p className="mt-2 text-[11px] text-plum-deep/80 dark:text-zinc-300 tashkeel-text">
                    {preset.descriptionAr}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between pt-2.5 border-t border-plum-border/70 dark:border-white/10 gap-2">
                  <span className="text-[11px] font-semibold text-emerald-jewel dark:text-emerald-mist tabular-nums">
                    +{preset.pointsReward} XP
                  </span>

                  <div className="flex items-center gap-2">
                    {/* Launch in Tactile Masbaha */}
                    {onOpenSmartTasbih && (
                      <button
                        type="button"
                        onClick={() => onOpenSmartTasbih(presetKey)}
                        className="min-h-[44px] px-3.5 py-2 rounded-[14px] bg-plum-soft hover:bg-plum-border/75 dark:bg-white/10 dark:hover:bg-white/15 border border-plum-border/80 dark:border-white/12 text-plum-royal dark:text-zinc-100 text-xs font-semibold transition-all cursor-pointer active:scale-[0.97] flex items-center gap-1.5"
                      >
                        <span>{isAr ? 'السبحة' : 'Masbaha'}</span>
                      </button>
                    )}

                    {/* Quick Direct Mark Done */}
                    <button
                      type="button"
                      onClick={async () => {
                        soundSynth.playCompletionChime();
                        haptic.vibrateSprintCelebration();
                        const res = await updateDailyTasbihProgress(presetKey, target, target);
                        if (onRewardToast && res.message) {
                          onRewardToast(res.message);
                        }
                      }}
                      className={`min-h-[44px] px-3.5 py-2 rounded-[14px] text-xs font-bold transition-all cursor-pointer active:scale-[0.97] flex items-center gap-1.5 ${
                        isDone
                          ? 'bg-emerald-jewel text-white'
                          : 'bg-emerald-mist hover:brightness-95 dark:bg-emerald-jewel/25 dark:hover:bg-emerald-jewel/35 text-emerald-jewel dark:text-emerald-mist border border-emerald-jewel/30 dark:border-emerald-mist/25'
                      }`}
                    >
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>{isDone ? (isAr ? 'مكتمل' : 'Done') : isAr ? 'تم الورد' : 'Mark'}</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 4. Daily Adhkar Ribbon */}
      <div className="p-4 rounded-[24px] opaline-glass flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Heart className="w-4 h-4 text-solar-gold-ink dark:text-solar-gold shrink-0" />
          <span className="text-xs font-bold text-plum-deep dark:text-zinc-100">
            {isAr ? 'حصن المسلم والأذكار اليومية:' : 'Daily Adhkar & Remembrances:'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Morning Adhkar */}
          <button
            type="button"
            onClick={() => handleCompleteHabit('adhkar_morning', isAr ? 'أذكار الصباح' : 'Morning Adhkar')}
            className={`min-h-[44px] px-3.5 py-2 rounded-[14px] text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all active:scale-[0.97] border ${
              adhkarMorningDone
                ? 'bg-solar-gold-soft text-solar-gold-ink dark:bg-solar-gold/20 dark:text-solar-gold border-solar-gold/35'
                : 'bg-white/80 dark:bg-white/8 border-plum-border dark:border-white/12 text-plum-deep dark:text-zinc-200 hover:border-solar-gold/50'
            }`}
          >
            {adhkarMorningDone ? (
              <CheckCircle2 className="w-4 h-4 text-solar-gold-ink dark:text-solar-gold shrink-0" />
            ) : (
              <Sun className="w-4 h-4 text-solar-gold shrink-0" />
            )}
            <span>{isAr ? 'أذكار الصباح' : 'Morning'}</span>
            <span className="text-[11px] text-solar-gold-ink dark:text-solar-gold font-semibold tabular-nums">
              +15
            </span>
          </button>

          {/* Evening Adhkar */}
          <button
            type="button"
            onClick={() => handleCompleteHabit('adhkar_evening', isAr ? 'أذكار المساء' : 'Evening Adhkar')}
            className={`min-h-[44px] px-3.5 py-2 rounded-[14px] text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all active:scale-[0.97] border ${
              adhkarEveningDone
                ? 'bg-emerald-mist text-emerald-jewel dark:bg-emerald-jewel/25 dark:text-emerald-mist border-emerald-jewel/30'
                : 'bg-white/80 dark:bg-white/8 border-plum-border dark:border-white/12 text-plum-deep dark:text-zinc-200 hover:border-emerald-jewel/45'
            }`}
          >
            {adhkarEveningDone ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-jewel dark:text-emerald-mist shrink-0" />
            ) : (
              <Moon className="w-4 h-4 text-emerald-jewel dark:text-emerald-mist shrink-0" />
            )}
            <span>{isAr ? 'أذكار المساء' : 'Evening'}</span>
            <span className="text-[11px] text-emerald-jewel dark:text-emerald-mist font-semibold tabular-nums">
              +15
            </span>
          </button>

          {/* Sleep Adhkar */}
          <button
            type="button"
            onClick={() => handleCompleteHabit('adhkar_sleep', isAr ? 'أذكار النوم' : 'Sleep Adhkar')}
            className={`min-h-[44px] px-3.5 py-2 rounded-[14px] text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all active:scale-[0.97] border ${
              adhkarSleepDone
                ? 'bg-plum-soft text-plum-royal dark:bg-plum-royal/40 dark:text-plum-soft border-plum-border dark:border-plum-soft/20'
                : 'bg-white/80 dark:bg-white/8 border-plum-border dark:border-white/12 text-plum-deep dark:text-zinc-200 hover:border-plum-royal/45'
            }`}
          >
            {adhkarSleepDone ? (
              <CheckCircle2 className="w-4 h-4 text-plum-royal dark:text-plum-soft shrink-0" />
            ) : (
              <Star className="w-4 h-4 text-plum-royal dark:text-plum-soft shrink-0" />
            )}
            <span>{isAr ? 'أذكار النوم' : 'Sleep'}</span>
            <span className="text-[11px] text-plum-royal dark:text-plum-soft font-semibold tabular-nums">
              +15
            </span>
          </button>
        </div>
      </div>

      {/* Wird Customizer Modal */}
      <WirdCustomizerModal
        isOpen={isCustomizerOpen}
        onClose={() => setIsCustomizerOpen(false)}
        userState={userState}
        onRewardToast={onRewardToast}
      />
    </div>
  );
};
