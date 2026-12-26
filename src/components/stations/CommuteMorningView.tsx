import React, { useState } from 'react';
import {
  BookOpen,
  Plus,
  CheckCircle,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Grid,
  Heart,
  Shield,
  Sliders,
} from 'lucide-react';
import type { QuranProgress, BookProgress, EnergyLevel, UserState, DailyLog } from '../../types';
import type { TasbihPresetId } from '../../utils/tasbihEngine';
import { db } from '../../db/db';
import { soundSynth } from '../../services/soundSynthesizer';
import { haptic } from '../../services/vibrationService';
import { CognitiveEnergyBarometer } from '../CognitiveEnergyBarometer';
import { QuranPageGridModal } from '../modals/QuranPageGridModal';
import { FlexibleQuranTrackerModal } from '../spiritual/FlexibleQuranTrackerModal';
import { useTranslation } from '../../i18n/LanguageContext';
import { ZeroTypingChips, ZERO_TYPING_PRESETS } from '../common/ZeroTypingChips';
import { resolveStationMetadata, PERSONA_CONFIGS } from '../../utils/lifestyleEngine';
import { WIRD_PRESETS, getActiveSpiritualWirds } from '../../utils/spiritualWirdEngine';
import { getDailyTadabburItem, type DailyTadabburItem } from '../../data/dailyTadabburData';
import confetti from 'canvas-confetti';
import { getBiologicalDate, upsertDailyLog, triggerCelebrationConfetti } from '../../utils/gamification';
import { notify } from '../../ui/toast';

interface CommuteMorningViewProps {
  quranProgress: QuranProgress | undefined;
  bookProgress: BookProgress | undefined;
  isSurvivalMode: boolean;
  isCompleted: boolean;
  onCompleteStation: () => void;
  onNextStation: () => void;
  energyLevel?: EnergyLevel;
  onSelectEnergyLevel: (level: EnergyLevel) => void;
  userState?: UserState;
  onOpenSmartTasbih?: (mode?: TasbihPresetId) => void;
  onOpenTadabburModal?: (item: DailyTadabburItem, tab: 'quran' | 'hadith') => void;
  onRewardToast?: (msg: string) => void;
  todayLog?: DailyLog;
}

export const CommuteMorningView: React.FC<CommuteMorningViewProps> = ({
  quranProgress,
  bookProgress,
  isSurvivalMode,
  isCompleted,
  onCompleteStation,
  onNextStation,
  energyLevel = 'high',
  onSelectEnergyLevel,
  userState,
  onOpenSmartTasbih,
  onOpenTadabburModal,
  onRewardToast,
  todayLog,
}) => {
  const { t, language } = useTranslation();
  const isAr = language === 'ar';
  const [showGridModal, setShowGridModal] = useState(false);
  const [showFlexibleTrackerModal, setShowFlexibleTrackerModal] = useState(false);

  // Dynamic persona & station metadata
  const personaId = userState?.settings?.lifestylePersona || 'builder_exec';
  const persona = PERSONA_CONFIGS[personaId] || PERSONA_CONFIGS.builder_exec;
  const stationMeta = resolveStationMetadata(
    'COMMUTE_MORNING',
    personaId,
    userState?.settings?.stationCustomOverrides,
    isAr
  );

  // Dynamic Spiritual Wird config
  const wirdConfig = userState?.settings?.spiritualWirdConfig;
  const activeWirds = getActiveSpiritualWirds(wirdConfig);
  const activePresetKey = wirdConfig?.activePreset || 'baqarah_only';
  const wirdPreset = WIRD_PRESETS[activePresetKey] || WIRD_PRESETS.baqarah_only;
  const activeWirdTitle = activePresetKey === 'custom'
    ? (isAr ? 'الورد القرآني المخصص' : 'Custom Spiritual Wird')
    : (isAr ? wirdPreset?.titleAr || 'سورة البقرة' : wirdPreset?.titleEn || 'Surah Al-Baqarah');

  const totalWirdPages = activeWirds.reduce((acc: number, it: { targetPages: number }) => acc + (it.targetPages || 0), 0)
    || (quranProgress?.totalPages ?? 48);

  const currentWirdPages = Math.min(
    totalWirdPages,
    quranProgress?.currentPage ?? 0
  );

  const handleIncrementQuranPage = async () => {
    if (!quranProgress?.id) return;
    const nextPg = Math.min(quranProgress.totalPages, quranProgress.currentPage + 1);
    soundSynth.playTactileClick();
    haptic.vibrateLight();

    await db.quran_progress.update(quranProgress.id, {
      currentPage: nextPg,
      lastUpdated: getBiologicalDate(),
    });

    const quranGoal = await db.goals.get('goal-quran');
    if (quranGoal) {
      await db.goals.update('goal-quran', {
        currentValue: Math.min(quranGoal.targetValue, nextPg),
      });
    }
  };

  const handleSelectSpecificPage = async (page: number) => {
    if (!quranProgress?.id) return;
    await db.quran_progress.update(quranProgress.id, {
      currentPage: page,
      lastUpdated: getBiologicalDate(),
    });

    const quranGoal = await db.goals.get('goal-quran');
    if (quranGoal) {
      await db.goals.update('goal-quran', {
        currentValue: Math.min(quranGoal.targetValue, page),
      });
    }
  };

  const handleIncrementBookPage = async () => {
    if (!bookProgress?.id) return;
    const nextPg = Math.min(bookProgress.totalPages, bookProgress.currentPage + 1);
    soundSynth.playTactileClick();
    haptic.vibrateLight();

    await db.book_progress.update(bookProgress.id, {
      currentPage: nextPg,
      lastUpdated: getBiologicalDate(),
    });
  };

  const handleCompleteWithCelebration = (e: React.MouseEvent<HTMLButtonElement>) => {
    soundSynth.playCompletionChime();
    haptic.vibrateSprintCelebration();
    try {
      const x = e.clientX ? e.clientX / window.innerWidth : 0.5;
      const y = e.clientY ? e.clientY / window.innerHeight : 0.6;
      confetti({ disableForReducedMotion: true,
        particleCount: 55,
        spread: 65,
        origin: { x, y },
        colors: ['#126e55', '#d49b35', '#3f234b', '#e9f5f0'],
      });
    } catch {
      triggerCelebrationConfetti();
    }
    onCompleteStation();
  };

  const quranPercent = Math.round(
    (currentWirdPages / (totalWirdPages || 1)) * 100
  );

  const bookPercent = Math.round(
    ((bookProgress?.currentPage ?? 0) / (bookProgress?.totalPages ?? 1)) * 100
  );

  const ArrowIcon = isAr ? ArrowLeft : ArrowRight;

  return (
    <div className="space-y-5 transition-colors duration-200">
      {/* Edition 3 Plum Cockpit Station Hero Banner */}
      <div className="plum-cockpit relative overflow-hidden rounded-[28px] text-white p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(68%_60%_at_100%_0%,rgba(212,155,53,0.22)_0%,transparent_72%)]"
        />
        <div className="relative z-10 flex items-center gap-3.5 min-w-0">
          <div className="w-12 h-12 rounded-2xl bg-emerald-jewel text-white border border-emerald-mist/30 flex items-center justify-center shadow-md shrink-0">
            <BookOpen className="w-6 h-6" />
          </div>
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-full bg-white/12 text-white/95 text-[11px] font-semibold border border-white/15">
                {isAr ? 'المحطة 1 من 8' : 'Station 1 of 8'}
              </span>
              <span className="text-[11px] text-white/85 font-semibold">
                {persona.badge} • <span className="text-white/70 font-normal">{isAr ? 'الوقت المقترح:' : 'Suggested:'}</span>{' '}
                <bdi dir="ltr" className="font-mono tabular-nums text-solar-gold">{stationMeta.shortTime}</bdi>
              </span>
              <span
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-jewel/35 text-emerald-mist text-[11px] font-semibold border border-emerald-mist/30"
                title={isAr ? 'المحطة مفتوحة ومتاحة دائماً، والمقصود حظر مشتتات السوشيال ميديا أثناء الورد' : 'Focus protected from distractions'}
              >
                <Shield className="w-3 h-3" />
                <span>{isAr ? 'درع التركيز وحظر المشتتات 🛡️' : 'Focus Shield 🛡️'}</span>
              </span>
            </div>
            <h2 className="text-base sm:text-lg font-bold text-white truncate">
              {isAr ? stationMeta.titleAr : stationMeta.titleEn}
            </h2>
          </div>
        </div>

        <div className="relative z-10 shrink-0 flex items-center gap-2 self-end sm:self-center">
          {isCompleted && (
            <span className="text-xs px-3 py-1.5 rounded-full bg-emerald-mist text-emerald-jewel font-bold shadow-xs">
              {isAr ? 'مكتملة اليوم ✓' : 'Completed ✓'}
            </span>
          )}
          <span className="text-xs px-3.5 py-1.5 rounded-full bg-solar-gold text-plum-deep font-mono font-bold tabular-nums shadow-sm">
            +10 XP
          </span>
        </div>
      </div>

      {/* Grid: Quran Tracker (Jewel Emerald Sanctuary) & Book Reader (Opaline Glass) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
        {/* Dynamic Spiritual Wird Card — Edition 3 Jewel Emerald & Solar Gold Arch */}
        <div className="relative overflow-hidden bg-emerald-jewel dark:bg-emerald-jewel/90 border border-solar-gold/40 shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_16px_34px_-12px_rgba(18,110,85,0.38)] p-5 sm:p-6 rounded-t-[40px] rounded-b-[28px] flex flex-col justify-between space-y-4 transition-all text-white">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(75%_60%_at_50%_0%,rgba(212,155,53,0.20)_0%,transparent_72%)]"
          />

          <div className="relative z-10 flex items-center justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-2xl bg-solar-gold text-plum-deep flex items-center justify-center shadow-sm shrink-0">
                <Bookmark className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="font-bold text-sm sm:text-base text-white truncate">{activeWirdTitle}</h3>
                <span className="text-[11px] text-emerald-mist font-semibold">
                  {wirdPreset?.badge || (isAr ? 'ورد اليوم المبارك' : 'Daily Wird')}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  soundSynth.playTactileClick();
                  haptic.vibrateLight();
                  setShowFlexibleTrackerModal(true);
                }}
                className="tap-spring min-h-[44px] px-3 py-1.5 rounded-full bg-solar-gold hover:bg-solar-gold/90 text-plum-deep text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-all active:scale-95 shadow-xs"
                title={isAr ? 'تخصيص السورة والآيات والصفحات' : 'Customize Surah and range'}
              >
                <Sliders className="w-3.5 h-3.5" />
                <span>{isAr ? 'تخصيص الورد' : 'Customize'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundSynth.playTactileClick();
                  haptic.vibrateLight();
                  setShowGridModal(true);
                }}
                className="tap-spring min-h-[44px] px-3 py-1.5 rounded-full bg-white/12 hover:bg-white/20 text-white text-[11px] font-bold border border-white/20 flex items-center gap-1 cursor-pointer transition-all active:scale-95"
              >
                <Grid className="w-3.5 h-3.5 text-solar-gold" />
                <span>{isAr ? `الخريطة` : `Grid`}</span>
              </button>
            </div>
          </div>

          {/* Surah & Ayah / Bookmark Range Indicator */}
          <div className="relative z-10 p-3.5 rounded-[20px] bg-white/10 border border-white/15 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-xs font-bold text-white truncate">
                  📖 {quranProgress?.surah ? (quranProgress.surah.startsWith('سورة') ? quranProgress.surah : `سورة ${quranProgress.surah}`) : (isAr ? 'سورة البقرة' : 'Surah Al-Baqarah')}
                </span>
                {quranProgress?.startAyah && quranProgress?.endAyah && (
                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-mist text-emerald-jewel font-mono font-bold tabular-nums">
                    {isAr ? `آية ${quranProgress.startAyah} - ${quranProgress.endAyah}` : `Ayah ${quranProgress.startAyah}-${quranProgress.endAyah}`}
                  </span>
                )}
              </div>
              <span className="text-[11px] text-emerald-mist/90 block mt-0.5 truncate tabular-nums">
                {isAr
                  ? `📌 موضع التوقف: صفحة ${quranProgress?.currentPage || quranProgress?.startPage || 1} من 604`
                  : `📌 Position: Page ${quranProgress?.currentPage || 1} of 604`}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                soundSynth.playTactileClick();
                setShowFlexibleTrackerModal(true);
              }}
              className="min-h-[44px] text-[11px] font-bold text-solar-gold-soft hover:underline cursor-pointer shrink-0 ps-2"
            >
              {isAr ? 'تعديل النطاق ✏️' : 'Edit Range ✏️'}
            </button>
          </div>

          {/* Solar Gold progress ring + page counter */}
          <div className="relative z-10 flex items-center gap-4">
            <div
              className="relative w-16 h-16 shrink-0 flex items-center justify-center"
              role="img"
              aria-label={isAr ? `تقدم الورد ${quranPercent}%` : `Wird progress ${quranPercent}%`}
            >
              <svg className="w-16 h-16 -rotate-90 overflow-visible" viewBox="0 0 64 64" aria-hidden="true">
                <circle cx="32" cy="32" r="26" fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="5" />
                <circle
                  cx="32"
                  cy="32"
                  r="26"
                  fill="none"
                  stroke="var(--color-solar-gold)"
                  strokeWidth="5"
                  strokeLinecap="round"
                  strokeDasharray={2 * Math.PI * 26}
                  strokeDashoffset={2 * Math.PI * 26 * (1 - Math.min(100, Math.max(0, quranPercent)) / 100)}
                  className="transition-all duration-700 ease-out"
                />
              </svg>
              <span className="absolute text-[11px] font-bold text-white tabular-nums">{quranPercent}%</span>
            </div>
            <div className="min-w-0 text-xs text-emerald-mist font-mono tabular-nums">
              <span><bdi dir="ltr">{currentWirdPages} / {totalWirdPages}</bdi> {t('quran_progress')}</span>
            </div>
          </div>

          {/* MVD notice if active */}
          {isSurvivalMode && (
            <div className="relative z-10 p-3 rounded-[18px] bg-solar-gold-soft/95 dark:bg-plum-deep/75 border border-solar-gold/45 text-plum-deep dark:text-solar-gold text-[11px] leading-relaxed">
              🛡️ <strong>وضع البقاء مُفعّل:</strong> يكفيك قراءة صفحة واحدة أو 5 آيات لحماية شعلتك!
            </div>
          )}

          {/* Quranly-Inspired Authentic Hasanat Calculator (+10 Hasanat / Letter, ~5,500/Page) */}
          <div className="relative z-10 p-3 rounded-[20px] bg-white/10 border border-white/15 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="text-base">🪙</span>
              <div>
                <span className="text-[11px] text-emerald-mist/90 block font-medium">
                  {isAr ? 'الحسنات المقدرة لورد اليوم (10 حسنات لكل حرف):' : 'Estimated Hasanat (10 Hasanat / Letter):'}
                </span>
                <span className="text-xs font-bold text-solar-gold-soft font-mono tabular-nums">
                  +{(currentWirdPages * 5500).toLocaleString()} {isAr ? 'حسنة مضاعفة 🤍' : 'Hasanat 🤍'}
                </span>
              </div>
            </div>
            <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-mist text-emerald-jewel shrink-0 tashkeel-text">
              {isAr ? '«بِكُلِّ حَرْفٍ حَسَنَةٌ»' : 'Hadith Based'}
            </span>
          </div>

          {/* Action Buttons: Quick Increment & Open Modal */}
          <div className="relative z-10 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleIncrementQuranPage}
              className="tap-spring min-h-[44px] py-3 px-3.5 rounded-full bg-solar-gold hover:bg-solar-gold/90 text-plum-deep font-bold text-xs flex items-center justify-center gap-1.5 transition-all active:scale-95 cursor-pointer shadow-md"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>{isAr ? '+1 صفحة تالية' : '+1 Next Page'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundSynth.playTactileClick();
                setShowFlexibleTrackerModal(true);
              }}
              className="tap-spring min-h-[44px] py-3 px-3.5 rounded-full bg-white/14 hover:bg-white/22 text-white border border-white/20 font-bold text-xs flex items-center justify-center gap-1.5 transition-all active:scale-95 cursor-pointer shadow-sm"
            >
              <BookOpen className="w-3.5 h-3.5 text-solar-gold-soft" />
              <span>{isAr ? 'تحديد السورة والآيات' : 'Select Surah/Ayahs'}</span>
            </button>
          </div>

          {/* Quick Morning 100x Shield Tasbih Button */}
          {onOpenSmartTasbih && (
            <button
              type="button"
              onClick={() => onOpenSmartTasbih('tahlil_100')}
              className="relative z-10 w-full min-h-[44px] py-2.5 px-4 rounded-full bg-solar-gold-soft/95 hover:bg-solar-gold-soft dark:bg-plum-deep/80 dark:hover:bg-plum-deep border border-solar-gold/45 text-plum-deep dark:text-solar-gold font-bold text-xs flex items-center justify-center gap-1.5 transition-all active:scale-[0.98] cursor-pointer shadow-2xs"
            >
              <span>🛡️</span>
              <span>{isAr ? 'حرز الصباح (100x لا إله إلا الله...)' : 'Morning 100x Shield'}</span>
            </button>
          )}
        </div>

        {/* Book Reader Card — Edition 3 Opaline Glass & Royal Plum */}
        <div className="opaline-glass p-5 sm:p-6 rounded-[28px] border border-plum-border/80 dark:border-white/10 flex flex-col justify-between space-y-4 transition-all">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-2xl bg-plum-royal text-solar-gold border border-solar-gold/30 flex items-center justify-center shadow-sm shrink-0">
                <BookOpen className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="font-bold text-sm sm:text-base text-plum-deep dark:text-zinc-100 truncate">
                  {bookProgress?.title ?? t('book_card_title')}
                </h3>
                <span className="text-[11px] font-semibold text-plum-royal dark:text-solar-gold">
                  {isAr ? 'قراءة المعرفة وبناء الفكر' : 'Knowledge & Deep Reading'}
                </span>
              </div>
            </div>
            <span className="text-xs px-2.5 py-1 rounded-full bg-plum-soft dark:bg-plum-royal/50 border border-plum-border dark:border-solar-gold/25 font-mono font-bold text-plum-royal dark:text-solar-gold tabular-nums shadow-2xs shrink-0">
              {bookPercent}%
            </span>
          </div>

          <div className="p-3.5 rounded-[20px] bg-opaline-canvas dark:bg-plum-deep/65 border border-plum-border dark:border-white/10 flex items-center justify-between text-xs text-plum-deep dark:text-zinc-200 font-mono tabular-nums">
            <span><bdi dir="ltr">{bookProgress?.currentPage ?? 0} / {bookProgress?.totalPages ?? 280}</bdi></span>
            <span>{t('book_remaining')} <bdi dir="ltr">{(bookProgress?.totalPages ?? 280) - (bookProgress?.currentPage ?? 0)}</bdi></span>
          </div>

          {/* Progress bar */}
          <div className="w-full h-3 rounded-full bg-plum-soft dark:bg-white/10 overflow-hidden p-0.5 border border-plum-border/80 dark:border-white/10">
            <div
              className="h-full rounded-full bg-plum-royal dark:bg-solar-gold transition-all duration-500"
              style={{ width: `${bookPercent}%` }}
            />
          </div>

          {/* Quick Increment Button */}
          <button
            type="button"
            onClick={handleIncrementBookPage}
            className="tap-spring min-h-[44px] w-full py-3 px-4 rounded-full bg-plum-royal hover:bg-plum-deep text-white dark:bg-solar-gold dark:hover:bg-solar-gold/90 dark:text-plum-deep font-bold text-xs flex items-center justify-center gap-2 transition-all active:scale-95 cursor-pointer shadow-md"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>{t('book_increment')}</span>
          </button>
        </div>
      </div>

      {/* Book Insight / Quote of the Day Capture — Edition 3 Opaline Glass & Solar Gold */}
      <div className="opaline-glass p-5 rounded-[28px] border border-solar-gold/35 dark:border-solar-gold/25 space-y-3.5">
        <div className="flex items-center justify-between">
          <h4 className="text-xs sm:text-sm font-bold text-plum-deep dark:text-zinc-100 flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-solar-gold-soft dark:bg-solar-gold/20 text-solar-gold-ink dark:text-solar-gold border border-solar-gold/35 flex items-center justify-center shadow-2xs">
              <Bookmark className="w-4 h-4" />
            </div>
            <span>{t('quote_title')}</span>
          </h4>
        </div>
        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            id="morning-quote-input"
            type="text"
            placeholder={t('quote_placeholder')}
            defaultValue={localStorage.getItem('midmar_today_quote') || ''}
            onChange={(e) => localStorage.setItem('midmar_today_quote', e.target.value)}
            className="flex-1 min-h-[44px] py-2.5 px-4 rounded-2xl bg-white dark:bg-plum-deep/75 border border-plum-border dark:border-white/15 text-xs text-plum-deep dark:text-zinc-100 placeholder:text-zinc-400 focus:border-plum-royal dark:focus:border-solar-gold focus:ring-2 focus:ring-plum-royal/15 dark:focus:ring-solar-gold/25 shadow-2xs"
          />
          <button
            type="button"
            onClick={() => {
              soundSynth.playTactileClick();
              haptic.vibrateLight();
              const val = (document.getElementById('morning-quote-input') as HTMLInputElement)?.value || localStorage.getItem('midmar_today_quote') || '';
              if (val) {
                upsertDailyLog(getBiologicalDate(), { goldenNugget: val } as any).catch(() => {});
              }
              notify.success(isAr ? 'تم الحفظ بنجاح ✔' : 'Saved ✔');
            }}
            className="min-h-[44px] tap-spring py-2.5 px-5 rounded-full font-bold text-xs cursor-pointer shadow-sm transition-all shrink-0 active:scale-95 bg-plum-royal hover:bg-plum-deep text-white dark:bg-solar-gold dark:hover:bg-solar-gold/90 dark:text-plum-deep"
          >
            {t('save_template')}
          </button>
        </div>

        {/* Quick Wisdom / Quote Chips */}
        <ZeroTypingChips
          chips={ZERO_TYPING_PRESETS.goldenNuggets}
          onSelect={(chip) => {
            soundSynth.playTactileClick();
            haptic.vibrateLight();
            localStorage.setItem('midmar_today_quote', chip);
            upsertDailyLog(getBiologicalDate(), { goldenNugget: chip } as any).catch(() => {});
            const el = document.getElementById('morning-quote-input') as HTMLInputElement;
            if (el) el.value = chip;
          }}
        />
      </div>

      {/* Morning Tadabbur & Spiritual Ayah Reflection Card — Edition 3 Opaline Glass Sanctuary */}
      {(() => {
        const todayTadabbur = getDailyTadabburItem(0);
        return (
          <div className="p-5 rounded-[28px] opaline-glass border border-plum-border/80 dark:border-solar-gold/25 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-2xl bg-emerald-mist dark:bg-emerald-jewel/25 text-emerald-jewel dark:text-emerald-mist border border-emerald-jewel/25 flex items-center justify-center shrink-0 mt-0.5">
                <Heart className="w-5 h-5 fill-emerald-jewel/20 dark:fill-emerald-mist/20" />
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <h4 className="text-xs sm:text-sm font-bold text-plum-deep dark:text-zinc-100">
                    {isAr ? 'نفحة اليوم القرآنية للتدبر والسكينة' : 'Morning Quranic Reflection & Focus Anchor'}
                  </h4>
                  <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-solar-gold-soft dark:bg-solar-gold/15 text-solar-gold-ink dark:text-solar-gold border border-solar-gold/30 font-mono font-semibold">
                    {todayTadabbur.quran.surahName} ({todayTadabbur.quran.ayahRange})
                  </span>
                </div>
                <p
                  dir="rtl"
                  lang="ar"
                  className="text-sm text-plum-deep dark:text-zinc-100 leading-[2.3] tashkeel-text font-quran"
                >
                  «{todayTadabbur.quran.arabicText}»
                </p>
              </div>
            </div>

            {onOpenTadabburModal && (
              <button
                type="button"
                onClick={() => {
                  soundSynth.playTactileClick();
                  haptic.vibrateLight();
                  onOpenTadabburModal(todayTadabbur, 'quran');
                }}
                className="tap-spring min-h-[44px] py-2.5 px-4 rounded-full bg-emerald-jewel hover:bg-emerald-jewel/90 text-white font-bold text-xs flex items-center gap-1.5 shrink-0 transition-all shadow-sm cursor-pointer self-end sm:self-auto active:scale-95"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>{isAr ? 'تفسير ابن كثير وأسباب النزول' : 'Tafsir & Context'}</span>
              </button>
            )}
          </div>
        );
      })()}

      {/* Cognitive Energy Barometer (Morning Pacing) */}
      <CognitiveEnergyBarometer
        currentLevel={energyLevel}
        onSelectLevel={onSelectEnergyLevel}
      />

      {/* Completion & Transition Bar — Edition 3 Opaline Glass CTA */}
      <div className="p-5 rounded-[28px] opaline-glass border border-plum-border/80 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
        <div>
          <h4 className="text-xs sm:text-sm font-bold text-plum-deep dark:text-zinc-100">{t('station_1_finish')}</h4>
          <p className="text-[11px] text-zinc-600 dark:text-zinc-400 mt-0.5">
            {t('station_1_finish_desc')}
          </p>
        </div>

        <div className="flex items-center gap-2 self-end sm:self-center">
          {!isCompleted ? (
            <button
              type="button"
              onClick={handleCompleteWithCelebration}
              className="tap-spring min-h-[44px] py-3 px-6 rounded-full bg-emerald-jewel hover:bg-emerald-jewel/90 text-white font-bold text-xs flex items-center gap-2 transition-all shadow-md active:scale-95 cursor-pointer"
            >
              <CheckCircle className="w-4 h-4" />
              <span>{t('mark_done')} (+10 XP)</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onNextStation}
              className="tap-spring min-h-[44px] py-3 px-6 rounded-full bg-plum-royal hover:bg-plum-deep text-white dark:bg-solar-gold dark:hover:bg-solar-gold/90 dark:text-plum-deep font-bold text-xs flex items-center gap-2 transition-all shadow-md active:scale-95 cursor-pointer"
            >
              <span>{t('next_station')}</span>
              <ArrowIcon className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Dynamic Interactive Page Grid Modal */}
      <QuranPageGridModal
        isOpen={showGridModal}
        onClose={() => setShowGridModal(false)}
        currentPage={currentWirdPages}
        totalPages={totalWirdPages}
        title={isAr ? `خريطة صفحات ${activeWirdTitle} (${totalWirdPages} صفحة)` : `${activeWirdTitle} Grid (${totalWirdPages} Pages)`}
        onSelectPage={handleSelectSpecificPage}
      />

      {/* Flexible Quran Tracker & Surah Selection Modal */}
      <FlexibleQuranTrackerModal
        isOpen={showFlexibleTrackerModal}
        onClose={() => setShowFlexibleTrackerModal(false)}
        quranProgress={quranProgress}
        onRewardToast={onRewardToast}
        todayLog={todayLog}
      />
    </div>
  );
};
