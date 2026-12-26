import React, { useState, useMemo } from 'react';
import {
  X,
  Flame,
  Copy,
  ShieldCheck,
} from 'lucide-react';
import { useTranslation } from '../../i18n/LanguageContext';
import { soundSynth } from '../../services/soundSynthesizer';
import { haptic } from '../../services/vibrationService';
import type { DailyLog, UserState } from '../../types';
import { PERSONA_CONFIGS } from '../../utils/lifestyleEngine';
import { notify } from '../../ui/toast';

export interface WeeklyBarakahReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  userState?: UserState;
  dailyLogs: DailyLog[];
  todayLog?: DailyLog;
}

export const WeeklyBarakahReportModal: React.FC<WeeklyBarakahReportModalProps> = ({
  isOpen,
  onClose,
  userState,
  dailyLogs,
  todayLog,
}) => {
  const { language } = useTranslation();
  const isAr = language === 'ar';

  const [hideWorshipDetails, setHideWorshipDetails] = useState(false);

  // 1. Sort logs descending by date, combining todayLog if not yet persisted
  const sortedLogs = useMemo(() => {
    const list = [...(dailyLogs || [])];
    if (todayLog && !list.some((l) => l.date === todayLog.date)) {
      list.push(todayLog);
    }
    return list.sort((a, b) => b.date.localeCompare(a.date));
  }, [dailyLogs, todayLog]);

  // 2. Compute true last 7 days metrics
  const weeklyData = useMemo(() => {
    const last7 = sortedLogs.slice(0, 7);
    const prayerNames = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const;

    let totalFocusMins = 0;
    let totalFocusSessions = 0;
    let totalQuranPages = 0;
    let totalPrayersOnTime = 0;
    let totalPrayersInGroup = 0;
    let totalPrayersExcused = 0;
    let totalSunnahRakats = 0;
    let totalWorkouts = 0;
    let totalSleepSum = 0;
    let sleepDaysCount = 0;

    last7.forEach((log) => {
      // Focus
      totalFocusMins += log.totalFocusMinutes || (log.focusSessionsCount || 0) * 20;
      totalFocusSessions += log.focusSessionsCount || (log.totalFocusMinutes ? Math.round(log.totalFocusMinutes / 20) : 0);

      // Quran
      const pages =
        (log.customWirdProgress
          ? Object.values(log.customWirdProgress).reduce((acc, it) => acc + (it.pagesRead || 0), 0)
          : 0) ||
        log.baqarahProgress?.pagesRead ||
        0;
      totalQuranPages += pages;

      // Prayers
      const prs = log.prayers || {};
      prayerNames.forEach((pn) => {
        const pRec = prs[pn];
        if (pRec) {
          if (pRec.status === 'in_group') totalPrayersInGroup += 1;
          if (pRec.status === 'on_time' || pRec.status === 'in_group') totalPrayersOnTime += 1;
          if (pRec.status === 'excused') totalPrayersExcused += 1;
          totalSunnahRakats += (pRec.sunnahQabliyahRakats || 0) + (pRec.sunnahBadiyahRakats || 0) + (pRec.witrRakats || 0);
        }
      });

      // Workouts
      if (log.workoutLog && log.workoutLog.length > 0) totalWorkouts += 1;

      // Sleep
      if (log.sleepHours && log.sleepHours > 0) {
        totalSleepSum += log.sleepHours;
        sleepDaysCount += 1;
      }
    });

    const daysCount = Math.max(1, last7.length);
    const possiblePrayers = daysCount * 5;
    const prayerConsistencyPct = Math.round((totalPrayersOnTime / possiblePrayers) * 100);
    const avgSleep = sleepDaysCount > 0 ? (totalSleepSum / sleepDaysCount).toFixed(1) : '7.0';
    const totalHasanat = totalQuranPages * 5500;
    const focusHours = (totalFocusMins / 60).toFixed(1);

    // Composite Barakah Index: 35% Prayer & Wird, 30% Deep Work, 20% Physical, 15% Sleep
    const prayerScore = Math.min(100, Math.round((totalPrayersOnTime / possiblePrayers) * 100));
    const workScore = Math.min(100, Math.round((totalFocusMins / (daysCount * 45)) * 100));
    const physicalScore = Math.min(100, Math.round((totalWorkouts / Math.min(5, daysCount)) * 100));
    const sleepScore = Math.min(100, Math.round((Number(avgSleep) / 7.5) * 100));

    const barakahIndex = Math.min(
      100,
      Math.max(
        15,
        Math.round(prayerScore * 0.35 + workScore * 0.3 + physicalScore * 0.2 + sleepScore * 0.15)
      )
    );

    return {
      daysCount,
      totalFocusMins,
      totalFocusSessions,
      focusHours,
      totalQuranPages,
      totalHasanat,
      totalPrayersOnTime,
      totalPrayersInGroup,
      totalPrayersExcused,
      totalSunnahRakats,
      prayerConsistencyPct,
      totalWorkouts,
      avgSleep,
      barakahIndex,
    };
  }, [sortedLogs]);

  if (!isOpen) return null;

  const personaId = userState?.settings?.lifestylePersona || 'builder_exec';
  const persona = PERSONA_CONFIGS[personaId] || PERSONA_CONFIGS.builder_exec;
  const streakDays = userState?.streakDays || 1;
  const shields = userState?.streakShields || 0;

  // Formatted Ticket Copy
  const copyWeeklyTicket = () => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();

    const worshipTxt = hideWorshipDetails
      ? (isAr ? '🌿 الركيزة الإيمانية: مستمرة بحمد الله وفضله (سرائر مباركة بين العبد وربه 🤍)' : '🌿 Spiritual Core: Fulfilled with gratitude & sincere devotions 🤍')
      : (isAr
          ? `🕌 الصلوات المكتوبة: ${weeklyData.totalPrayersOnTime} صلاة في وقتها (${weeklyData.totalPrayersInGroup} في جماعة)\n📖 الورد القرآني: ${weeklyData.totalQuranPages} صفحة (+~${weeklyData.totalHasanat.toLocaleString()} حسنة مضاعفة مقدرة)`
          : `🕌 Prayers: ${weeklyData.totalPrayersOnTime} on-time (${weeklyData.totalPrayersInGroup} in congregation)\n📖 Quran Wird: ${weeklyData.totalQuranPages} pages (~${weeklyData.totalHasanat.toLocaleString()} estimated Hasanat)`);

    const text = isAr
      ? `📊 بطاقة حصاد البركة الأسبوعي من «مِضمار»
👤 نمط المسار: ${persona.titleAr}
🔥 شعلة الاستمرارية: ${streakDays} أيام متواصلة (دروع حماية: ${shields})
💎 مؤشر نقاء وبركة الأسبوع: ${weeklyData.barakahIndex}%

🏆 حصاد الأيام السبعة:
${worshipTxt}
⚡ ساعات العمل العميق: ${weeklyData.focusHours} ساعة تركيز صافية (${weeklyData.totalFocusSessions} جلسة)
🏋️ النشاط البدني والقوة: ${weeklyData.totalWorkouts} حصص تدريبية
🌙 متوسط النوم والاستشفاء: ${weeklyData.avgSleep} ساعة / ليلة

«اللَّهُمَّ بَارِكْ لَنَا فِي أَوْقَاتِنَا وَأَعْمَالِنَا وَسَعْيِنَا»
#مِضمار #إتقان_وبركة`
      : `📊 Weekly Barakah & Velocity Harvest Report (Midmar)
👤 Lifestyle Persona: ${persona.titleEn}
🔥 Consistency Streak: ${streakDays} days active (Shields: ${shields})
💎 Weekly Barakah Index: ${weeklyData.barakahIndex}%

🏆 7-Day Harvest:
${worshipTxt}
⚡ Deep Focus Work: ${weeklyData.focusHours} hours (${weeklyData.totalFocusSessions} sprints)
🏋️ Strength & Movement: ${weeklyData.totalWorkouts} workout sessions
🌙 Rest & Recovery: ${weeklyData.avgSleep} hrs avg sleep / night

#Midmar #Barakah`;

    navigator.clipboard
      .writeText(text)
      .then(() => {
        notify.success(isAr ? 'تم نسخ التقرير الأسبوعي بنجاح!' : 'Copied to Clipboard!', {
          duration: 2500,
        });
      })
      .catch(() => {
        notify.error(isAr ? 'تعذر النسخ إلى الحافظة' : 'Failed to copy to clipboard');
      });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-plum-deep/70 backdrop-blur-xs animate-fade-in"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={isAr ? 'تقرير حصاد البركة والسرعة الأسبوعي' : 'Weekly Barakah & Velocity Harvest Report'}
        className="w-full max-w-2xl max-h-[92dvh] rounded-[28px] bg-opaline-canvas dark:bg-zinc-950 border border-plum-border/80 dark:border-white/10 flex flex-col overflow-hidden shadow-2xl animate-scale-in"
        onClick={(e) => e.stopPropagation()}
        dir={isAr ? 'rtl' : 'ltr'}
      >
        {/* Header */}
        <div className="p-4 sm:p-5 plum-cockpit border-0 border-b border-solar-gold/25 text-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-solar-gold/20 text-solar-gold flex items-center justify-center text-xl shadow-inner font-bold shrink-0 border border-solar-gold/35">
              📊
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base sm:text-lg font-bold text-white">
                  {isAr ? 'تقرير حصاد البركة والسرعة الأسبوعي' : 'Weekly Barakah & Velocity Harvest Report'}
                </h3>
                <span className="text-[11px] font-mono tabular-nums font-bold px-2.5 py-0.5 rounded-full bg-solar-gold/20 text-solar-gold-soft border border-solar-gold/35">
                  {isAr ? 'آخر 7 أيام' : 'Last 7 Days'}
                </span>
              </div>
              <p className="text-xs text-white/75 mt-0.5">
                {isAr
                  ? 'رؤية شمولية تزن الإيمان والعمل العميق والجسد دون لوم أو إجهاد'
                  : 'Holistic evaluation synthesizing Deen, Deep Work, and Physical Vitality'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? 'إغلاق' : 'Close'}
            className="touch-target w-11 h-11 rounded-full bg-white/10 text-white/80 hover:text-white hover:bg-white/20 flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 scrollbar-thin">
          {/* Top Hero: Weekly Barakah Index Score */}
          <div className="p-5 rounded-3xl plum-cockpit border border-solar-gold/30 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-md relative overflow-hidden">
            <div className="space-y-1.5 z-10">
              <span className="text-[11px] font-mono text-solar-gold font-bold uppercase block">
                {isAr ? 'مؤشر التزكية وبركة الأسبوع' : 'Weekly Barakah Velocity Score'}
              </span>
              <h4 className="text-2xl sm:text-3xl font-bold text-white flex items-center gap-2 flex-wrap tabular-nums">
                <span><bdi dir="ltr">{weeklyData.barakahIndex}%</bdi></span>
                <span className="text-sm font-bold text-emerald-mist">
                  {weeklyData.barakahIndex >= 85
                    ? (isAr ? '🌟 بركة وإتقان استثنائي' : 'Exceptional Flow')
                    : weeklyData.barakahIndex >= 65
                    ? (isAr ? '⚡ وتيرة قوية واستمرار مبارك' : 'Strong Momentum')
                    : (isAr ? '🛡️ ثبات مع الحفاظ على الأصول' : 'Resilient Baseline')}
                </span>
              </h4>
              <p className="text-xs text-white/80 leading-relaxed max-w-md">
                {isAr
                  ? 'يجمع المؤشر التزامك بالصلوات وتلاوة القرآن، وساعات التركيز الصافية، والنشاط البدني ونقاء الاستشفاء.'
                  : 'Weighted composite tracking on-time prayers, Quran wird, deep work hours, and physical vitality.'}
              </p>
            </div>

            {/* Streak & Shields Mini Pills */}
            <div className="flex sm:flex-col items-center sm:items-end gap-2 shrink-0 z-10">
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-solar-gold/20 text-solar-gold border border-solar-gold/35 font-bold text-xs font-mono tabular-nums">
                <Flame className="w-3.5 h-3.5 fill-solar-gold text-solar-gold animate-pulse" />
                <span>{streakDays} {isAr ? 'أيام شعلة' : 'Days Streak'}</span>
              </div>
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-jewel/35 text-emerald-mist border border-emerald-mist/30 font-bold text-xs font-mono tabular-nums">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-mist" />
                <span>{shields} {isAr ? 'دروع حماية' : 'Shields'}</span>
              </div>
            </div>
          </div>

          {/* 4 Pillars Stat Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {/* Pillar 1: Quran & Hasanat */}
            <div className="p-3.5 sm:p-4 rounded-2xl bg-emerald-mist dark:bg-emerald-jewel/20 border border-emerald-jewel/25 dark:border-emerald-jewel/40 space-y-1.5">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-emerald-jewel/15 dark:bg-emerald-jewel/35 text-emerald-jewel dark:text-emerald-mist flex items-center justify-center text-sm font-bold">
                  📖
                </div>
                <span className="text-[11px] font-bold text-plum-deep dark:text-zinc-200">
                  {isAr ? 'الورد القرآني' : 'Quran Wird'}
                </span>
              </div>
              <div className="pt-1 tabular-nums">
                <span className="text-lg sm:text-xl font-bold text-plum-deep dark:text-white font-mono block">
                  {weeklyData.totalQuranPages} <span className="text-xs font-sans font-bold text-zinc-600 dark:text-zinc-400">{isAr ? 'صفحة' : 'pages'}</span>
                </span>
                <span className="text-[11px] text-emerald-jewel dark:text-emerald-mist font-mono font-bold block truncate">
                  +{(weeklyData.totalHasanat).toLocaleString()} {isAr ? 'حسنة مقدرة' : 'Hasanat'}
                </span>
              </div>
            </div>

            {/* Pillar 2: Prayers On-Time & Group */}
            <div className="p-3.5 sm:p-4 rounded-2xl bg-solar-gold-soft dark:bg-solar-gold/15 border border-solar-gold/30 dark:border-solar-gold/40 space-y-1.5">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-solar-gold/20 text-solar-gold-ink dark:text-solar-gold flex items-center justify-center text-sm font-bold">
                  🕌
                </div>
                <span className="text-[11px] font-bold text-plum-deep dark:text-zinc-200">
                  {isAr ? 'الصلوات والسنن' : 'Prayers & Sunnah'}
                </span>
              </div>
              <div className="pt-1 tabular-nums">
                <span className="text-lg sm:text-xl font-bold text-plum-deep dark:text-white font-mono block">
                  {weeklyData.totalPrayersOnTime} <span className="text-xs font-sans font-bold text-zinc-600 dark:text-zinc-400">/ {weeklyData.daysCount * 5}</span>
                </span>
                <span className="text-[11px] text-solar-gold-ink dark:text-solar-gold font-mono font-bold block truncate">
                  {weeklyData.totalPrayersInGroup} {isAr ? 'في جماعة' : 'group'} • {weeklyData.totalSunnahRakats} {isAr ? 'ركعة سنة' : 'rakats'}
                </span>
              </div>
            </div>

            {/* Pillar 3: Deep Work Hours */}
            <div className="p-3.5 sm:p-4 rounded-2xl bg-plum-soft dark:bg-plum-royal/30 border border-plum-border dark:border-plum-royal/50 space-y-1.5">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-plum-royal/15 dark:bg-plum-royal/45 text-plum-royal dark:text-plum-soft flex items-center justify-center text-sm font-bold">
                  ⚡
                </div>
                <span className="text-[11px] font-bold text-plum-deep dark:text-zinc-200">
                  {isAr ? 'العمل والتركيز' : 'Deep Work'}
                </span>
              </div>
              <div className="pt-1 tabular-nums">
                <span className="text-lg sm:text-xl font-bold text-plum-deep dark:text-white font-mono block">
                  {weeklyData.focusHours} <span className="text-xs font-sans font-bold text-zinc-600 dark:text-zinc-400">{isAr ? 'ساعة' : 'hours'}</span>
                </span>
                <span className="text-[11px] text-plum-royal dark:text-plum-soft font-mono font-bold block truncate">
                  {weeklyData.totalFocusSessions} {isAr ? 'شوط تركيز عميق' : 'sprints'}
                </span>
              </div>
            </div>

            {/* Pillar 4: Physical Strength & Workouts */}
            <div className="p-3.5 sm:p-4 rounded-2xl opaline-glass space-y-1.5">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-plum-soft dark:bg-plum-royal/40 text-plum-royal dark:text-solar-gold flex items-center justify-center text-sm font-bold">
                  🏋️
                </div>
                <span className="text-[11px] font-bold text-plum-deep dark:text-zinc-200">
                  {isAr ? 'القوة واللياقة' : 'Physical Health'}
                </span>
              </div>
              <div className="pt-1 tabular-nums">
                <span className="text-lg sm:text-xl font-bold text-plum-deep dark:text-white font-mono block">
                  {weeklyData.totalWorkouts} <span className="text-xs font-sans font-bold text-zinc-600 dark:text-zinc-400">{isAr ? 'جلسات' : 'sessions'}</span>
                </span>
                <span className="text-[11px] text-emerald-jewel dark:text-emerald-mist font-mono font-bold block truncate">
                  {isAr ? `متوسط النوم ${weeklyData.avgSleep}س` : `${weeklyData.avgSleep}h avg sleep`}
                </span>
              </div>
            </div>
          </div>

          {/* Saturday Buffer Safety Valve Check */}
          {(() => {
            const bufferUsed = userState?.weeklyBufferCount || 0;
            const isBufferClear = bufferUsed === 0;
            return (
              <div className="p-4 rounded-2xl bg-solar-gold-soft dark:bg-solar-gold/15 border border-solar-gold/30 dark:border-solar-gold/40 flex items-center justify-between gap-3 flex-wrap sm:flex-nowrap">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-solar-gold/20 text-solar-gold-ink dark:text-solar-gold flex items-center justify-center text-base font-bold shrink-0">
                    🛡️
                  </div>
                  <div>
                    <h5 className="text-xs sm:text-sm font-bold text-plum-deep dark:text-white">
                      {isAr ? 'صمام أمان بافر السبت (The 3-Hour Valve)' : 'Saturday Buffer Safety Valve'}
                    </h5>
                    <p className="text-[11px] text-plum-deep/80 dark:text-zinc-300 leading-relaxed">
                      {isBufferClear
                        ? isAr
                          ? 'طابور المهام المؤجلة للبافر فارغ بنجاح! السبت القادم هو أرباح ترفيه حر واستجمام 100% دون ذنب.'
                          : 'Buffer queue is clear! Enjoy pure bonus leisure dividends without breaking your streak.'
                        : isAr
                        ? `تم ترحيل (${bufferUsed} من 2) مهام إلى بافر السبت (3 ساعات) لحماية شعلتك اليومية.`
                        : `${bufferUsed}/2 deferred tasks scheduled for your Saturday 3-Hour Buffer valve.`}
                    </p>
                  </div>
                </div>

                <span
                  className={`text-[11px] font-bold px-2.5 py-1 rounded-full border shrink-0 tabular-nums ${
                    isBufferClear
                      ? 'bg-emerald-mist dark:bg-emerald-jewel/30 text-emerald-jewel dark:text-emerald-mist border-emerald-jewel/30'
                      : 'bg-white/80 dark:bg-plum-deep/70 text-solar-gold-ink dark:text-solar-gold border-solar-gold/40'
                  }`}
                >
                  {isBufferClear
                    ? isAr
                      ? 'أرباح ترفيه حر 🎉'
                      : 'Free Dividends 🎉'
                    : isAr
                    ? `${bufferUsed}/2 في البافر ⏱️`
                    : `${bufferUsed}/2 Buffered ⏱️`}
                </span>
              </div>
            );
          })()}

          {/* Privacy & Tazkiyah Shield Toggle before Sharing */}
          <div className="p-3.5 rounded-2xl opaline-glass flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2">
              <span className="text-base">🤍</span>
              <div>
                <span className="font-bold text-plum-deep dark:text-zinc-200 block text-xs">
                  {isAr ? 'درع سرائر العبادة (Tazkiyah Privacy Shield):' : 'Tazkiyah Privacy Shield:'}
                </span>
                <span className="text-[11px] text-zinc-600 dark:text-zinc-400">
                  {isAr ? 'إخفاء تفاصيل الصلوات والصفحات عند نسخ البطاقة للمشاركة لمنع الرياء' : 'Mask prayer & Quran numbers when sharing to safeguard sincerity'}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                soundSynth.playTactileClick();
                setHideWorshipDetails(!hideWorshipDetails);
              }}
              className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer shrink-0 ${
                hideWorshipDetails
                  ? 'bg-plum-royal text-white shadow-xs'
                  : 'bg-plum-soft dark:bg-zinc-800 text-plum-deep dark:text-zinc-300'
              }`}
            >
              {hideWorshipDetails ? (isAr ? 'مُفعّل 🔒' : 'Active 🔒') : (isAr ? 'عرض الكل' : 'Show All')}
            </button>
          </div>
        </div>

        {/* Modal Footer Actions */}
        <div className="p-4 sm:p-5 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-plum-border dark:border-white/10 flex items-center justify-between gap-3 bg-white/90 dark:bg-zinc-900/90 shrink-0">
          <button
            type="button"
            onClick={copyWeeklyTicket}
            className="flex-1 min-h-[44px] py-2.5 px-4 rounded-xl bg-plum-royal hover:bg-plum-deep text-white text-xs font-bold shadow-md cursor-pointer transition-all active:scale-95 flex items-center justify-center gap-2"
          >
            <Copy className="w-4 h-4" />
            <span>{isAr ? 'نسخ بطاقة حصاد الأسبوع 📋' : 'Copy Weekly Pride Ticket 📋'}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] py-2.5 px-5 rounded-xl bg-plum-soft hover:bg-plum-border/70 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-plum-deep dark:text-zinc-200 text-xs font-bold transition-colors cursor-pointer"
          >
            {isAr ? 'إغلاق' : 'Close'}
          </button>
        </div>
      </div>
    </div>
  );
};
