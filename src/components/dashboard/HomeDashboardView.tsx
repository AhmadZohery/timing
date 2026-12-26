import React, { useState, useEffect, useMemo, Suspense } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import confetti from 'canvas-confetti';
import {
  Shield,
  BookOpen,
  Briefcase,
  Dumbbell,
  Laptop,
  Check,
  CheckCircle2,
  Sun,
  Moon,
  Activity,
  ShieldCheck,
  Feather,
  Calendar,
  Volume2,
  Globe,
  ChevronDown,
  ChevronRight,
  Play,
  Pause,
  Headphones,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type {
  DailyLog,
  UserState,
  StationId,
  UserProfile,
  HomeRoutineHabitId,
  RevertibleHabitId,
} from '../../types';
import { useTranslation } from '../../i18n/LanguageContext';
import { soundSynth } from '../../services/soundSynthesizer';
import { haptic } from '../../services/vibrationService';
import { PrayerTimesBar } from '../spiritual/PrayerTimesBar';
import { CelestialPrayerArc, type PrayerKey } from './CelestialPrayerArc';
import { GlowRing } from './GlowRing';
import { BarChart3, Target as TargetIcon } from 'lucide-react';
import { gymFaithAudio, shallowEqual, useAudioState } from '../../services/gymFaithAudioService';
import { LIFESTYLE_PERSONAS } from '../../utils/lifestyleEngine';
import { getDailyTadabburItem, type DailyTadabburItem } from '../../data/dailyTadabburData';
import { useOverlayStackSync } from '../../services/modalStore';
import {
  TARGET_LANGUAGES,
  type TargetLanguageCode,
  type CefrLevel,
  CEFR_LEVELS_INFO,
} from '../../data/languages/languageMeta';
import { spacedRepetition } from '../../services/spacedRepetitionService';
import { speechService } from '../../services/speechService';
import { getDailyWisdom } from '../../data/lifeWisdomData';
import { scheduleService, type LearnedSportPattern } from '../../services/scheduleService';
import type { NafilaTab } from '../spiritual/NawafilGuideModal';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import { getHijriDateDetails } from '../../utils/prayerCalculator';
import {
  awardSpiritualHabitPoints,
  completeQuickStationHabit,
  getBiologicalDate,
  revertHabitCompletion,
} from '../../utils/gamification';
import { checkIsFridaySalawatWindow } from '../../utils/tasbihEngine';
import { SmartDailyAppointmentsWidget } from './SmartDailyAppointmentsWidget';
import { lazyWithRetry } from '../../utils/lazyWithRetry';
import { ErrorBoundary } from '../common/ErrorBoundary';
import { ModalLoadingFallback } from '../common/ModalLoadingFallback';

const LanguageQuizModal = lazyWithRetry(
  () => import('../learning/LanguageQuizModal').then((m) => ({ default: m.LanguageQuizModal })),
  'LanguageQuizModal'
);
const LanguageMovesModal = lazyWithRetry(
  () => import('../learning/LanguageMovesModal').then((m) => ({ default: m.LanguageMovesModal })),
  'LanguageMovesModal'
);
const ScheduleAnomalyModal = lazyWithRetry(
  () => import('../modals/ScheduleAnomalyModal').then((m) => ({ default: m.ScheduleAnomalyModal })),
  'ScheduleAnomalyModal'
);
const MorningEveningAdhkarModal = lazyWithRetry(
  () => import('../spiritual/MorningEveningAdhkarModal').then((m) => ({ default: m.MorningEveningAdhkarModal })),
  'MorningEveningAdhkarModal'
);
const SurahMulkModal = lazyWithRetry(
  () => import('../spiritual/SurahMulkModal').then((m) => ({ default: m.SurahMulkModal })),
  'SurahMulkModal'
);
const FastingReminderModal = lazyWithRetry(
  () => import('../spiritual/FastingReminderModal').then((m) => ({ default: m.FastingReminderModal })),
  'FastingReminderModal'
);
const NawafilGuideModal = lazyWithRetry(
  () => import('../spiritual/NawafilGuideModal').then((m) => ({ default: m.NawafilGuideModal })),
  'NawafilGuideModal'
);
const ChessTacticalLabModal = lazyWithRetry(
  () => import('../modals/ChessTacticalLabModal').then((m) => ({ default: m.ChessTacticalLabModal })),
  'ChessTacticalLabModal'
);
const BookReadingSanctuaryModal = lazyWithRetry(
  () => import('../modals/BookReadingSanctuaryModal').then((m) => ({ default: m.BookReadingSanctuaryModal })),
  'BookReadingSanctuaryModal'
);
const WeeklyBarakahReportModal = lazyWithRetry(
  () => import('../modals/WeeklyBarakahReportModal').then((m) => ({ default: m.WeeklyBarakahReportModal })),
  'WeeklyBarakahReportModal'
);
const FridayKahfModal = lazyWithRetry(
  () => import('../spiritual/FridayKahfModal').then((m) => ({ default: m.FridayKahfModal })),
  'FridayKahfModal'
);
const FlexibleQuranTrackerModal = lazyWithRetry(
  () => import('../spiritual/FlexibleQuranTrackerModal').then((m) => ({ default: m.FlexibleQuranTrackerModal })),
  'FlexibleQuranTrackerModal'
);
const SmartAppointmentsModal = lazyWithRetry(
  () => import('../modals/SmartAppointmentsModal').then((m) => ({ default: m.SmartAppointmentsModal })),
  'SmartAppointmentsModal'
);
const GymFaithAudioPlayer = lazyWithRetry(
  () => import('../spiritual/GymFaithAudioPlayer').then((m) => ({ default: m.GymFaithAudioPlayer })),
  'GymFaithAudioPlayer'
);
const DailyStationsRoadmap = lazyWithRetry(
  () => import('./DailyStationsRoadmap').then((m) => ({ default: m.DailyStationsRoadmap })),
  'DailyStationsRoadmap'
);
const ActiveStudyCourseWidget = lazyWithRetry(
  () => import('./ActiveStudyCourseWidget').then((m) => ({ default: m.ActiveStudyCourseWidget })),
  'ActiveStudyCourseWidget'
);
const AiBehavioralCopilotCard = lazyWithRetry(
  () => import('./AiBehavioralCopilotCard').then((m) => ({ default: m.AiBehavioralCopilotCard })),
  'AiBehavioralCopilotCard'
);
const DailyTadabburCard = lazyWithRetry(
  () => import('../spiritual/DailyTadabburCard').then((m) => ({ default: m.DailyTadabburCard })),
  'DailyTadabburCard'
);
const DailyCircadianTimeline = lazyWithRetry(
  () => import('../spiritual/DailyCircadianTimeline').then((m) => ({ default: m.DailyCircadianTimeline })),
  'DailyCircadianTimeline'
);
const SmartAmbientNudgeCard = lazyWithRetry(
  () => import('./SmartAmbientNudgeCard').then((m) => ({ default: m.SmartAmbientNudgeCard })),
  'SmartAmbientNudgeCard'
);
import { useAutoAnimate } from '@formkit/auto-animate/react';
import { NowCard, type NowNavigationAction } from './NowCard';
import { AnimatedNumber } from '../../ui/AnimatedNumber';
import type { NowHabitFlags } from '../../services/nowContextEngine';
import { SwipeAction } from '../../ui/SwipeAction';
import { notify } from '../../ui/toast';
import { EditHabitsSheet } from './EditHabitsSheet';
import { CompactPrayerStrip } from './CompactPrayerStrip';
import { DailyAyahCard } from './DailyAyahCard';
import { resolveVisibleRoutineHabits } from './homeRoutineHabits';

interface HomeDashboardViewProps {
  userState?: UserState;
  todayLog?: DailyLog;
  allDailyLogs?: DailyLog[];
  activeProfile?: UserProfile;
  onSelectStation: (stationId: StationId) => void;
  onOpenSmartTasbih: (mode?: any) => void;
  onOpenSleepRest: () => void;
  onOpenEvaluation: () => void;
  onOpenMonthlyEvaluation?: () => void;
  onOpenLocationModal: () => void;
  onRewardToast: (msg: string) => void;
  onOpenTadabburModal?: (item?: DailyTadabburItem, tab?: 'quran' | 'hadith') => void;
  completedStations?: string[];
  onOpenLifestyleModal?: () => void;
  onOpenFaithAudio?: () => void;
  /** Rendered as a slim row inside the bento grid (below the hero content) */
  notificationSlot?: React.ReactNode;
  onOpenArabicPoetry?: () => void;
  onOpenLifeWisdom?: () => void;
  onOpenPanic?: () => void;
  onOpenCustomDeck?: () => void;
  onOpenCalendarShield?: () => void;
  onOpenAdhkarModal?: (mode?: 'morning' | 'evening') => void;
  onOpenQuranTracker?: () => void;
}

/** Centre-weighted spectrum bar heights for the prophetic-audio waveform (static, deterministic). */
const WAVE_BARS: number[] = Array.from({ length: 36 }, (_, i) => {
  const x = (i - 17.5) / 17.5;
  return Math.round(10 + 34 * Math.exp(-x * x * 1.6) * (0.55 + 0.45 * Math.abs(Math.sin(i * 1.7))));
});
export const HomeDashboardView: React.FC<HomeDashboardViewProps> = ({
  userState,
  todayLog,
  allDailyLogs,
  activeProfile,
  onSelectStation,
  onOpenSmartTasbih,
  onOpenSleepRest,
  onOpenEvaluation,
  onOpenMonthlyEvaluation,
  onOpenLocationModal,
  onRewardToast,
  onOpenTadabburModal,
  completedStations = [],
  onOpenLifestyleModal,
  onOpenFaithAudio,
  notificationSlot,
  onOpenArabicPoetry,
  onOpenLifeWisdom,
  onOpenPanic,
  onOpenCustomDeck,
  onOpenCalendarShield,
  onOpenAdhkarModal,
  onOpenQuranTracker,
}) => {
  const { language } = useTranslation();
  const isAr = language === 'ar';

  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60000);
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        setNow(new Date());
      }
    };
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibilityChange);
    }
    return () => {
      clearInterval(id);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      }
    };
  }, []);
  const currentHour = now.getHours();

  const faithAudioState = useAudioState(
    (s) => ({
      isPlaying: s.isPlaying,
      isLoading: s.isLoading,
      mode: s.mode,
      currentChannelId: s.currentChannelId,
      currentSeriesId: s.currentSeriesId,
      currentEpisodeId: s.currentEpisodeId,
      currentTitleAr: s.currentTitleAr,
      currentSheikhAr: s.currentSheikhAr,
    }),
    shallowEqual
  );
  const faithPlaying = Boolean(faithAudioState.isPlaying);

  const personaId = userState?.settings?.lifestylePersona || 'builder_exec';
  const personaConfig = LIFESTYLE_PERSONAS[personaId] || LIFESTYLE_PERSONAS.builder_exec;
  const overrides = userState?.settings?.stationCustomOverrides;

  const allStationIds: StationId[] = [
    'COMMUTE_MORNING',
    'WORK_MICRO_SPRINT',
    'ONE_SEC_FRICTION',
    'SOCIAL_MEDIA_BREAK',
    'GYM_ANCHOR',
    'EVENING_SPRINT',
    'RETROSPECTIVE_CHECKIN',
    'GRAND_REWARD_STATE',
  ];

  // Dynamic Daily Wisdom State
  const [wisdomCategory, setWisdomCategory] = useState<string>('all');
  const [isReadMoreWisdomOpen, setIsReadMoreWisdomOpen] = useState(false);
  const dailyWisdom = useMemo(() => getDailyWisdom(now, wisdomCategory), [now, wisdomCategory]);



  // Spiritual Modals & Smart Time-Based Nudges (Adhkar, Mulk, Fasting, Nawafil)
  const [isAdhkarModalOpen, setIsAdhkarModalOpen] = useState(false);
  const [adhkarMode, setAdhkarMode] = useState<'morning' | 'evening'>('morning');

  const handleOpenAdhkar = (mode: 'morning' | 'evening') => {
    soundSynth.playTactileClick();
    setAdhkarMode(mode);
    if (onOpenAdhkarModal) {
      onOpenAdhkarModal(mode);
    } else {
      setIsAdhkarModalOpen(true);
    }
  };

  const handleOpenQuranTracker = () => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    if (onOpenQuranTracker) {
      onOpenQuranTracker();
    } else {
      setIsFlexibleQuranOpen(true);
    }
  };

  const [isHomeSurahMulkOpen, setIsHomeSurahMulkOpen] = useState(false);
  const [isFastingModalOpen, setIsFastingModalOpen] = useState(false);
  const [isNawafilModalOpen, setIsNawafilModalOpen] = useState(false);
  const [nawafilModalTab, setNawafilModalTab] = useState<NafilaTab>('qiyam');
  const [isWeeklyReportOpen, setIsWeeklyReportOpen] = useState(false);
  const [isFridayModalOpen, setIsFridayModalOpen] = useState(false);

  const fridayWindow = useMemo(() => {
    return checkIsFridaySalawatWindow(now, userState?.settings?.prayerLocation);
  }, [now, userState?.settings?.prayerLocation]);

  // Language Mastery Bento State
  const [isHomeQuizOpen, setIsHomeQuizOpen] = useState(false);
  const [isLanguageMovesOpen, setIsLanguageMovesOpen] = useState(false);
  const [activeLangCode, setActiveLangCode] = useState<TargetLanguageCode>(() =>
    spacedRepetition.getActiveLanguage()
  );
  const [langStats, setLangStats] = useState(() => spacedRepetition.getStats());
  const [isLangDropdownOpen, setIsLangDropdownOpen] = useState(false);
  const [selectedBentoLevel, setSelectedBentoLevel] = useState<CefrLevel | 'ALL'>('ALL');
  const [speechPlaying, setSpeechPlaying] = useState(false);

  useEffect(() => {
    spacedRepetition.setActiveLanguage(activeLangCode);
  }, [activeLangCode]);

  const allHomeLangWords = useMemo(() => {
    void langStats;
    const words = spacedRepetition.getTodayWords();
    if (words && words.length > 0) return words;
    return spacedRepetition.getAllWordsForLanguage(activeLangCode);
  }, [activeLangCode, langStats]);

  const homeLangWords = useMemo(() => {
    if (selectedBentoLevel === 'ALL') return allHomeLangWords;
    const filtered = allHomeLangWords.filter((w) => w.level === selectedBentoLevel);
    return filtered.length > 0 ? filtered : allHomeLangWords;
  }, [allHomeLangWords, selectedBentoLevel]);

  const bentoLevelCounts = useMemo(() => {
    const counts: Record<string, number> = { ALL: allHomeLangWords.length };
    CEFR_LEVELS_INFO.forEach((c) => {
      counts[c.level] = allHomeLangWords.filter((w) => w.level === c.level).length;
    });
    return counts;
  }, [allHomeLangWords]);

  const currentLangObj = useMemo(() => {
    return TARGET_LANGUAGES.find((l) => l.code === activeLangCode) || TARGET_LANGUAGES[0];
  }, [activeLangCode]);

  const fluencyProfile = useMemo(() => {
    void langStats;
    return spacedRepetition.calculateFluencyProfile(activeLangCode);
  }, [activeLangCode, langStats]);

  const featuredWord = homeLangWords[0] || allHomeLangWords[0];

  // Live Quran Progress Query & Quick Increment Handler
  const quranList = useLiveQuery(() => db.quran_progress.toArray(), []);
  const quranProgress = quranList?.[0];
  const currentWirdPages = quranProgress?.currentPage ?? 0;
  const totalWirdPages = quranProgress?.totalPages ?? 604;
  const [isFlexibleQuranOpen, setIsFlexibleQuranOpen] = useState(false);
  const [activeQuickSection, setActiveQuickSection] = useState<string>('today');

  useEffect(() => {
    return spacedRepetition.subscribe(() => {
      setLangStats(spacedRepetition.getStats());
    });
  }, []);

  useEffect(() => {
    if (activeQuickSection !== 'growth' && !isHomeQuizOpen && !isLanguageMovesOpen) return;
    if (!spacedRepetition.isLanguageLoaded(activeLangCode)) {
      void spacedRepetition.ensureLanguageLoaded(activeLangCode);
    }
  }, [activeQuickSection, activeLangCode, isHomeQuizOpen, isLanguageMovesOpen]);

  const handleQuickIncrementQuran = async () => {
    soundSynth.playCompletionChime();
    haptic.vibrateLight();
    if (quranProgress?.id) {
      const nextPg = Math.min(quranProgress.totalPages, quranProgress.currentPage + 1);
      await db.quran_progress.update(quranProgress.id, {
        currentPage: nextPg,
        lastUpdated: new Date().toISOString().split('T')[0],
      });
      const quranGoal = await db.goals.get('goal-quran');
      if (quranGoal) {
        await db.goals.update('goal-quran', {
          currentValue: Math.min(quranGoal.targetValue, nextPg),
        });
      }
    } else {
      await db.quran_progress.add({
        surah: 'الفاتحة',
        totalPages: 604,
        currentPage: 1,
        currentAyah: 1,
        lastUpdated: new Date().toISOString().split('T')[0],
        history: [{ date: new Date().toISOString().split('T')[0], page: 1, ayah: 1 }],
      });
    }
    onRewardToast(
      isAr
        ? '📖 تم تسجيل تلاوة صفحة من القرآن الكريم! (+5,500 حسنة مضاعفة بإذن الله)'
        : '📖 +1 Quran Page logged! (+5,500 multiplied Hasanat)'
    );
  };

  const isMorningTime = currentHour >= 3 && currentHour < 15;
  const hijriInfo = useMemo(() => getHijriDateDetails(now), [now]);

  // Habit Learning & Sports Flexibility Engine
  const [learnedPattern, setLearnedPattern] = useState<LearnedSportPattern | null>(null);
  const [isAnomalyModalOpen, setIsAnomalyModalOpen] = useState(false);
  const [selectedSport, setSelectedSport] = useState<string>(() => {
    return (
      (typeof window !== 'undefined' ? localStorage.getItem('midmar_movement_cat') : null) ||
      scheduleService.getSportForDay()
    );
  });

  useEffect(() => {
    scheduleService.getLearnedSportPattern().then((pat) => {
      setLearnedPattern(pat);
    });
  }, [selectedSport]);

  const handleSelectSportForToday = (sportKey: string, movementCat: string) => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    setSelectedSport(sportKey);
    localStorage.setItem('midmar_movement_cat', movementCat);
    onRewardToast(
      isAr
        ? `✅ تم اعتماد نشاط اليوم: ${sportKey}`
        : `✅ Today's activity set to: ${sportKey}`
    );
  };

  // Personalized Work & Workout Schedule Engine (never interrupts work hours with Gym!)
  const routineAns = userState?.settings?.dailyRoutineAnswers;
  const userWorkStartHour = routineAns?.workStartHour ?? 9;
  const userWorkEndHour = routineAns?.workEndHour ?? 17;
  const userWorkoutStartHour =
    routineAns?.workoutStartHour !== undefined
      ? routineAns.workoutStartHour
      : Math.max(18, userWorkEndHour);

  const [isQuickScheduleOpen, setIsQuickScheduleOpen] = useState(false);
  const [isChessLabOpen, setIsChessLabOpen] = useState(false);
  const [isBookSanctuaryOpen, setIsBookSanctuaryOpen] = useState(false);
  const [isSmartAppointmentsOpen, setIsSmartAppointmentsOpen] = useState(false);

  useOverlayStackSync([
    ['home-wisdom', isReadMoreWisdomOpen, () => setIsReadMoreWisdomOpen(false)],
    ['home-adhkar', isAdhkarModalOpen, () => setIsAdhkarModalOpen(false)],
    ['home-mulk', isHomeSurahMulkOpen, () => setIsHomeSurahMulkOpen(false)],
    ['home-fasting', isFastingModalOpen, () => setIsFastingModalOpen(false)],
    ['home-nawafil', isNawafilModalOpen, () => setIsNawafilModalOpen(false)],
    ['home-weekly-report', isWeeklyReportOpen, () => setIsWeeklyReportOpen(false)],
    ['home-friday', isFridayModalOpen, () => setIsFridayModalOpen(false)],
    ['home-quiz', isHomeQuizOpen, () => setIsHomeQuizOpen(false)],
    ['home-lang-moves', isLanguageMovesOpen, () => setIsLanguageMovesOpen(false)],
    ['home-lang-dropdown', isLangDropdownOpen, () => setIsLangDropdownOpen(false)],
    ['home-flexible-quran', isFlexibleQuranOpen, () => setIsFlexibleQuranOpen(false)],
    ['home-anomaly', isAnomalyModalOpen, () => setIsAnomalyModalOpen(false)],
    ['home-quick-schedule', isQuickScheduleOpen, () => setIsQuickScheduleOpen(false)],
    ['home-chess', isChessLabOpen, () => setIsChessLabOpen(false)],
    ['home-book', isBookSanctuaryOpen, () => setIsBookSanctuaryOpen(false)],
    ['home-appointments', isSmartAppointmentsOpen, () => setIsSmartAppointmentsOpen(false)],
  ]);

  const todayBioDate = getBiologicalDate();
  const activeManualOverride: StationId | null =
    routineAns?.manualStationOverride && routineAns.manualStationOverride.date === todayBioDate
      ? routineAns.manualStationOverride.stationId
      : null;

  const handleSaveScheduleConfig = async (patch: Partial<NonNullable<UserState['settings']['dailyRoutineAnswers']>>) => {
    soundSynth.playCompletionChime();
    haptic.vibrateLight();
    const currentAns = userState?.settings?.dailyRoutineAnswers || {
      activityType: 'office_job' as const,
      commuteMinutes: 0,
      cooksFood: false,
      cookingWindow: 'pre_dhuhr' as const,
      cookingMinutes: 60,
      workoutPreference: 'gym_iron' as const,
      workStartHour: 9,
      workEndHour: 17,
      workoutStartHour: 18,
      targetSleepHours: 7,
      autoSuggestWakeup: true,
    };
    const nextAns = { ...currentAns, ...patch };
    const wStart = nextAns.workStartHour ?? 9;
    const wEnd = nextAns.workEndHour ?? 17;
    const woStart = nextAns.workoutStartHour ?? 18;
    const workWindowStr = `${String(wStart).padStart(2, '0')}:00 - ${String(wEnd).padStart(2, '0')}:00`;
    const workoutWindowStr =
      woStart === -1 || nextAns.workoutPreference === 'none_rest'
        ? isAr ? 'يوم راحة / مرن' : 'Rest / Flexible'
        : `${String(woStart).padStart(2, '0')}:00 - ${String(Math.min(23, woStart + 1)).padStart(2, '0')}:30`;
    const prevOverrides = userState?.settings?.stationCustomOverrides || {};
    await db.user_state.update('current_user', {
      'settings.dailyRoutineAnswers': nextAns,
      'settings.stationCustomOverrides': {
        ...prevOverrides,
        WORK_MICRO_SPRINT: {
          ...prevOverrides.WORK_MICRO_SPRINT,
          customSubtitle: workWindowStr,
        },
        GYM_ANCHOR: {
          ...prevOverrides.GYM_ANCHOR,
          customSubtitle: workoutWindowStr,
        },
      },
    });
    scheduleService.savePreferences({
      workStartTime: `${String(wStart).padStart(2, '0')}:00`,
      workDurationHours: Math.max(1, wEnd - wStart),
      sportsPreferredTime:
        woStart >= 5 && woStart < 11
          ? 'morning'
          : woStart >= 20
          ? 'night'
          : 'evening',
    });
    onRewardToast(
      isAr
        ? '⏰ تم تحديث مواعيد العمل والرياضة في جميع المحطات بنجاح!'
        : '⏰ Work & workout schedule updated across all stations!'
    );
  };

  // Determine biological & personalized time windows
  const isFajrMorning = currentHour >= 4 && currentHour < userWorkStartHour;
  const isWorkWindow = currentHour >= userWorkStartHour && currentHour < userWorkEndHour;
  const isNoonBreak = currentHour === 12 || currentHour === 13;
  const isWorkoutWindow =
    routineAns?.workoutPreference !== 'none_rest' &&
    userWorkoutStartHour !== -1 &&
    !isWorkWindow &&
    currentHour >= userWorkoutStartHour &&
    currentHour < userWorkoutStartHour + 2;
  const isForenoon = currentHour >= 8 && currentHour < 12;
  const isNoon = currentHour >= 12 && currentHour < 15;
  const isAsr = currentHour >= 15 && currentHour < 18;
  const isMaghrib = currentHour >= 18 && currentHour < 20;
  const isNight = currentHour >= 20 || currentHour < 4;

  // Dignified bilingual greetings
  const greeting = useMemo(() => {
    if (isAr) {
      const nameSuffix = activeProfile?.name ? ` يا ${activeProfile.name}` : '';
      if (isFajrMorning) return `صباح النور والبركة${nameSuffix}`;
      if (isForenoon) return `طاب يومك وبورك مسعاك${nameSuffix}`;
      if (isNoon) return `ظهيرة موفقة ومفعمة بالإنجاز${nameSuffix}`;
      if (isAsr) return `مساء الهمة والتركيز${nameSuffix}`;
      if (isMaghrib) return `مساء الطمأنينة وحصاد الإنجاز${nameSuffix}`;
      return `ليلة هادئة ومباركة${nameSuffix}`;
    }
    const nameSuffix = activeProfile?.name ? `, ${activeProfile.name}` : '';
    if (isFajrMorning) return `Good morning & barakah${nameSuffix}`;
    if (isForenoon) return `High momentum & focus${nameSuffix}`;
    if (isNoon) return `Productive afternoon & steady flow${nameSuffix}`;
    if (isAsr) return `Focused afternoon & steady flow${nameSuffix}`;
    if (isMaghrib) return `Peaceful dusk & reflection${nameSuffix}`;
    return `Serene & restful night${nameSuffix}`;
  }, [isFajrMorning, isForenoon, isNoon, isAsr, isMaghrib, activeProfile?.name, isAr]);

  // Eloquent motivational message respecting user's work & workout schedule
  const motivationalMessage = useMemo(() => {
    if (isAr) {
      if (isFajrMorning) {
        return 'أقبل عليك يومٌ جديد كصفحة بيضاء ناصعة لم يُكتب فيها إلا توكلك على الله. ابدأ بورد القرآن العظيم وأذكار الصباح، فمن بدأ يومه بالله كفاه الله سائر أمره.';
      }
      if (isWorkWindow) {
        if (isNoonBreak) {
          return 'تفيأ ظلال صلاة الظهر واسترح قليلاً لتجديد صفاء الذهن، ثم واصل ساعات عملك وإنتاجيتك بهمة عالية وتركيز متزن.';
        }
        return `أنت الآن ضمن ساعات عملك وتركيزك (${userWorkStartHour}:00 – ${userWorkEndHour}:00)؛ ركّز في أولوياتك الكبرى وأنجز مهامك في أشواط تركيز عميقة دون تشتت.`;
      }
      if (isWorkoutWindow) {
        return 'انتهت ساعات العمل وحان موعد شحذ الجسد وتجديد النشاط البدني؛ انطلق لتمرينك مستمعاً لمَسمَع السيرة النبوية فالمؤمن القوي أحب إلى الله.';
      }
      if (isMaghrib) {
        return 'اقترب اليوم من ختامه؛ دوّن فكرتك الذهبية وإنجازاتك، واحمد الله على التوفيق والسداد، واستعد لمراجعة اليوم.';
      }
      return 'ضع أعباء النهار جانباً؛ اقرأ سورة الملك المانعة من عذاب القبر، وسبّح ربك قبل نومك، وتوجه إلى فراشك بقلب سليم راجياً بركة الغد.';
    }

    if (isFajrMorning) {
      return 'A pristine new day unfolds. Anchor your morning in the Quran and daily remembrance; whoever begins their day with Allah finds all their affairs guided.';
    }
    if (isWorkWindow) {
      return `You are in your scheduled work & focus window (${userWorkStartHour}:00 – ${userWorkEndHour}:00). Zero in on your highest-leverage priorities without distraction.`;
    }
    if (isWorkoutWindow) {
      return 'Work hours are complete—time to recharge your physical vitality and tune into inspiring prophetic history.';
    }
    if (isMaghrib) {
      return 'The day winds down into harvest. Capture your golden insights, express gratitude for breakthroughs granted, and prepare for a mindful evening.';
    }
    return 'Release the weights of the day. Recite Surah Al-Mulk to illuminate the night, glorify your Lord, and step into restorative sleep.';
  }, [isFajrMorning, isWorkWindow, isNoonBreak, isWorkoutWindow, isMaghrib, userWorkStartHour, userWorkEndHour, isAr]);

  // Current suggested Station based on personalized work/workout schedule or 1-tap manual override
  const currentSuggestedStation = useMemo((): {
    id: StationId;
    title: string;
    description: string;
    cta: string;
    icon: any;
    badge: string;
    badgeColor: string;
  } => {
    const buildGymStation = (isManual = false) => {
      const movementCat =
        (typeof window !== 'undefined'
          ? localStorage.getItem('midmar_movement_cat')
          : 'gym') || 'gym';
      const badgeLabel = isManual
        ? isAr
          ? 'تحديد يدوي • محطة الرياضة والنشاط'
          : 'Manual Mode • Sport Anchor'
        : isAr
        ? `موعد الرياضة المفضل (${userWorkoutStartHour > 12 ? `${userWorkoutStartHour - 12} م` : `${userWorkoutStartHour} ص`})`
        : 'Scheduled Workout Window';

      if (movementCat === 'combat') {
        return {
          id: 'GYM_ANCHOR' as StationId,
          title: isAr
            ? '🥊 جولات الملاكمة والفنون القتالية مع السيرة'
            : 'Boxing & Combat Sports with Faith Stream',
          description: isAr
            ? 'مؤقت الجولات الاحترافي مع مَسمَع السيرة النبوية وبطولات الصحابة.'
            : 'Pro round timer & combat drills with prophetic biography stream.',
          cta: isAr ? 'انطلق إلى حلبة النزال 🥊' : 'Enter Combat Arena 🥊',
          icon: Dumbbell,
          badge: badgeLabel,
          badgeColor: 'bg-solar-gold-soft text-solar-gold-ink dark:bg-solar-gold/20 dark:text-solar-gold border-solar-gold/35',
        };
      }
      if (movementCat === 'football') {
        return {
          id: 'GYM_ANCHOR' as StationId,
          title: isAr
            ? '⚽ مباراة كرة القدم والبادل واللياقة'
            : 'Football & Padel Match Tracker',
          description: isAr
            ? 'تسجيل الأهداف وصناعة اللعب، تقييم الأداء البدني ومَسمَع الهمة العالية.'
            : 'Track goals, assists, match intensity and physical performance.',
          cta: isAr ? 'انطلق إلى سجل المباراة ⚽' : 'Track Match ⚽',
          icon: Dumbbell,
          badge: badgeLabel,
          badgeColor: 'bg-emerald-mist text-emerald-jewel dark:bg-emerald-jewel/25 dark:text-emerald-mist border-emerald-jewel/30',
        };
      }
      if (movementCat === 'fitness_class') {
        return {
          id: 'GYM_ANCHOR' as StationId,
          title: isAr
            ? '🔥 كلاس فيتنس وتدريب جماعي مكثف'
            : 'High-Intensity Fitness Class',
          description: isAr
            ? 'شوط حرق السعرات واللياقة العالية مع مَسمَع السيرة النبوية والتحفيز.'
            : 'Cardio conditioning, calories burning and high energy faith stream.',
          cta: isAr ? 'انطلق إلى كلاس الفيتنس 🔥' : 'Start Fitness Class 🔥',
          icon: Dumbbell,
          badge: badgeLabel,
          badgeColor: 'bg-plum-soft text-plum-royal dark:bg-plum-royal/40 dark:text-plum-soft border-plum-border dark:border-white/20',
        };
      }
      return {
        id: 'GYM_ANCHOR' as StationId,
        title: isAr
          ? '🏋️ النشاط البدني ومَسمَع السيرة النبوية (الجيم)'
          : 'Strength Training & Faith Stream (Gym)',
        description: isAr
          ? 'تمارين القوة واللياقة وشحن العزيمة مع مَسمَع السيرة النبوية في موعدك المحدد.'
          : 'Weightlifting routines & inspiring prophetic history at your scheduled time.',
        cta: isAr ? 'انطلق إلى الجيم مع السيرة النبوية 🎙️' : 'Start Gym with Faith Stream 🎙️',
        icon: Dumbbell,
        badge: badgeLabel,
        badgeColor: 'bg-solar-gold-soft text-solar-gold-ink dark:bg-solar-gold/20 dark:text-solar-gold border-solar-gold/35',
      };
    };

    const buildWorkStation = (isManual = false) => ({
      id: 'WORK_MICRO_SPRINT' as StationId,
      title: isAr ? 'شوط التركيز والعمل العميق' : 'Deep Work & Focus Sprint',
      description: isAr
        ? 'إنجاز المهام ذات الأولوية القصوى، وتفعيل مؤقت التركيز (20 دقيقة) بلا مقاطعة.'
        : 'Crush high-priority tasks and activate the 20-minute zero-interruption focus sprint.',
      cta: isAr ? 'انطلق إلى شوط التركيز ⚡' : 'Start Focus Sprint ⚡',
      icon: Briefcase,
      badge: isManual
        ? isAr
          ? 'تحديد يدوي • وضع العمل والتركيز الآن'
          : 'Manual Mode • Deep Work Active'
        : isAr
        ? `ساعات العمل والتركيز (${userWorkStartHour}:00 - ${userWorkEndHour}:00)`
        : `Work & Focus Window (${userWorkStartHour}:00 - ${userWorkEndHour}:00)`,
      badgeColor: 'bg-plum-soft text-plum-royal dark:bg-plum-royal/40 dark:text-plum-soft border-plum-border dark:border-white/20',
    });

    const buildMorningStation = (isManual = false) => ({
      id: 'COMMUTE_MORNING' as StationId,
      title: isAr ? 'ورد الصباح وتلاوة القرآن الكريم' : 'Morning Quran & Sunnah Wird',
      description: isAr
        ? 'قراءة وِرد اليوم من سورة البقرة، أذكار الصباح، وحرز التوحيد (100 مرة).'
        : 'Read daily Quran portion, morning fortress adhkar, and 100x tawheed protection shield.',
      cta: isAr ? 'انطلق إلى محطة القرآن الكريم 📖' : 'Enter Quran Station 📖',
      icon: BookOpen,
      badge: isManual
        ? isAr
          ? 'تحديد يدوي • محطة الصباح والقرآن'
          : 'Manual Mode • Morning Wird'
        : isAr
        ? 'المحطة 1 • نافذة الصباح الباكر'
        : 'Station 1 • Early Morning Window',
      badgeColor: 'bg-emerald-mist text-emerald-jewel dark:bg-emerald-jewel/25 dark:text-emerald-mist border-emerald-jewel/30',
    });

    const buildEveningStation = (isManual = false) => ({
      id: 'EVENING_SPRINT' as StationId,
      title: isAr ? 'شوط المساء والتعلم الذاتي' : 'Evening Sprint & Lifelong Learning',
      description: isAr
        ? 'مشاريعك وتطلعاتك الشخصية، تطوير المهارات، والقراءة والمطالعة النافعة.'
        : 'Personal high-leverage projects, skill building, and reflective reading.',
      cta: isAr ? 'انطلق إلى شوط المساء 💻' : 'Launch Evening Sprint 💻',
      icon: Laptop,
      badge: isManual
        ? isAr
          ? 'تحديد يدوي • شوط المساء والتعلم'
          : 'Manual Mode • Evening Sprint'
        : isAr
        ? 'المحطة 4 • جلسة البناء والتعلم'
        : 'Station 4 • Creative Build Session',
      badgeColor: 'bg-solar-gold-soft text-solar-gold-ink dark:bg-solar-gold/20 dark:text-solar-gold border-solar-gold/35',
    });

    const buildRetrospectiveStation = (isManual = false) => ({
      id: 'RETROSPECTIVE_CHECKIN' as StationId,
      title: isAr ? 'مراجعة اليوم وسكينة الليل' : 'Daily Retrospective & Night Serenity',
      description: isAr
        ? 'تدوين الفكرة الذهبية، تقييم الإنجاز، سورة الملك، وأذكار النوم والاستشفاء.'
        : 'Capture the golden nugget, evaluate progress, recite Surah Mulk, and sleep adhkar.',
      cta: isAr ? 'انطلق إلى مراجعة اليوم 📊' : 'Start Retrospective 📊',
      icon: CheckCircle2,
      badge: isManual
        ? isAr
          ? 'تحديد يدوي • مراجعة اليوم والسكينة'
          : 'Manual Mode • Retrospective'
        : isAr
        ? 'المحطة 5 • تفريغ الذهن والاستشفاء'
        : 'Station 5 • Cognitive Download & Recovery',
      badgeColor: 'bg-plum-soft text-plum-royal dark:bg-plum-royal/40 dark:text-plum-soft border-plum-border dark:border-white/20',
    });

    // 1. Honor 1-Tap Manual Station Override for today if set by the user
    if (activeManualOverride === 'WORK_MICRO_SPRINT') return buildWorkStation(true);
    if (activeManualOverride === 'GYM_ANCHOR') return buildGymStation(true);
    if (activeManualOverride === 'COMMUTE_MORNING') return buildMorningStation(true);
    if (activeManualOverride === 'EVENING_SPRINT') return buildEveningStation(true);
    if (activeManualOverride === 'RETROSPECTIVE_CHECKIN') return buildRetrospectiveStation(true);

    // 2. Otherwise follow the user's personalized Work & Workout schedule
    if (isWorkoutWindow) {
      return buildGymStation(false);
    }
    if (isWorkWindow) {
      return buildWorkStation(false);
    }
    if (isFajrMorning) {
      return buildMorningStation(false);
    }
    if (currentHour >= userWorkEndHour && currentHour < 20) {
      return buildEveningStation(false);
    }
    return buildRetrospectiveStation(false);
  }, [
    activeManualOverride,
    isWorkoutWindow,
    isWorkWindow,
    isFajrMorning,
    currentHour,
    userWorkStartHour,
    userWorkEndHour,
    userWorkoutStartHour,
    isAr,
  ]);

  const streakDays = userState?.streakDays || 0;
  const totalPoints = userState?.totalPoints || 0;
  const shields = userState?.streakShields || 0;

  const [selectedWeekDateStr, setSelectedWeekDateStr] = useState<string | null>(null);
  const todayTadabburItem = useMemo(() => getDailyTadabburItem(0), []);

  // Compute 7-Day Horizontal Week Strip (Matches Habitline mobile-image.png & dashboard-09.png)
  const weekDaysStrip = useMemo(() => {
    const todayDateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const dayOfWeek = now.getDay(); // 0 (Sun) .. 6 (Sat)
    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() - dayOfWeek);

    const arDayNames = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
    const enDayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

    return Array.from({ length: 7 }, (_, idx) => {
      const d = new Date(startOfWeek);
      d.setDate(startOfWeek.getDate() + idx);
      const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const isToday = dateStr === todayDateStr;
      const logForDay = isToday
        ? todayLog
        : allDailyLogs?.find((l) => l.date === dateStr);

      const prayersDoneCount = logForDay?.prayers
        ? Object.values(logForDay.prayers).filter(
            (p: any) => p?.status && p.status !== 'pending' && p.status !== 'missed'
          ).length
        : 0;
      const stationsDoneCount = logForDay?.completedStations?.length || 0;
      const xpEarned = logForDay?.pointsEarned || 0;

      const hasPrayerDone = prayersDoneCount > 0;
      const hasActivity = Boolean(
        logForDay &&
          (hasPrayerDone ||
            stationsDoneCount > 0 ||
            logForDay.quranWirdDone ||
            logForDay.adhkarMorningDone ||
            logForDay.adhkarEveningDone ||
            xpEarned > 0)
      );

      return {
        dateStr,
        dayNumber: d.getDate(),
        dayLabel: isAr ? arDayNames[idx] : enDayNames[idx],
        isToday,
        hasActivity,
        prayersDoneCount,
        stationsDoneCount,
        xpEarned,
        quranDone: Boolean(logForDay?.quranWirdDone),
      };
    });
  }, [now, todayLog, allDailyLogs, isAr]);

  const inspectedWeekDay = useMemo(() => {
    if (!selectedWeekDateStr) return null;
    return weekDaysStrip.find((d) => d.dateStr === selectedWeekDateStr) || null;
  }, [selectedWeekDateStr, weekDaysStrip]);

  // Compute Daily Prayers map (for Celestial Arc) & Routine Progress (for SVG Circular Ring)

  const prayersDoneMap = useMemo(() => {
    const pMap = todayLog?.prayers || {};
    const isDone = (pn: PrayerKey) => {
      const rec = pMap[pn];
      return Boolean(
        rec &&
          (rec.status === 'on_time' ||
            rec.status === 'in_group' ||
            rec.status === 'late' ||
            rec.status === 'excused')
      );
    };
    return {
      fajr: isDone('fajr'),
      dhuhr: isDone('dhuhr'),
      asr: isDone('asr'),
      maghrib: isDone('maghrib'),
      isha: isDone('isha'),
    } as Record<PrayerKey, boolean>;
  }, [todayLog?.prayers]);

  const isAdhkarDoneToday = Boolean(
    isMorningTime ? todayLog?.adhkarMorningDone : todayLog?.adhkarEveningDone
  );
  const isWorkSprintDone = completedStations.includes('WORK_MICRO_SPRINT');
  const isGymDone = completedStations.includes('GYM_ANCHOR');

  const completedRoutineToday = useMemo(() => {
    let count = 0;
    if (todayLog?.quranWirdDone) count += 1;
    if (isAdhkarDoneToday) count += 1;
    if (isWorkSprintDone) count += 1;
    if (isGymDone) count += 1;
    if (todayLog?.surahMulkDone || todayLog?.fastingDone) count += 1;
    return count;
  }, [
    todayLog?.quranWirdDone,
    isAdhkarDoneToday,
    isWorkSprintDone,
    isGymDone,
    todayLog?.surahMulkDone,
    todayLog?.fastingDone,
  ]);

  const routinePercent = Math.round((completedRoutineToday / 5) * 100);


  const [routineListRef] = useAutoAnimate<HTMLDivElement>();
  const [isEditHabitsOpen, setIsEditHabitsOpen] = useState(false);

  const visibleRoutineHabits = useMemo(
    () => resolveVisibleRoutineHabits(userState?.settings?.homeRoutineHabits),
    [userState?.settings?.homeRoutineHabits]
  );
  const visibleHabitsSet = useMemo(
    () => new Set<HomeRoutineHabitId>(visibleRoutineHabits),
    [visibleRoutineHabits]
  );

  const handleSaveHomeRoutineHabits = async (nextHabits: HomeRoutineHabitId[]) => {
    try {
      await db.user_state.update(userState?.id || 'current_user', {
        'settings.homeRoutineHabits': nextHabits,
      });
    } catch {
      notify.error(
        isAr ? 'تعذر حفظ تفضيلات العادات' : 'Could not save habit preferences'
      );
    }
  };

  const showUndoableHabitToast = (
    msg: string,
    habitId: RevertibleHabitId,
    habitTitle: string,
    awardedDate?: string
  ) => {
    notify.success(msg, {
      duration: 5000,
      action: {
        label: isAr ? 'تراجع' : 'Undo',
        onClick: () => {
          void revertHabitCompletion(habitId, awardedDate).then((undoRes) => {
            if (undoRes.reverted) {
              notify.info(
                isAr
                  ? `تم التراجع عن ${habitTitle} (-${undoRes.pointsRemoved} نقطة)`
                  : `Undid ${habitTitle} (-${undoRes.pointsRemoved} XP)`
              );
            }
          });
        },
      },
    });
  };

  const triggerHabitConfetti = (tapEvent?: React.MouseEvent) => {
    try {
      const originX =
        tapEvent && typeof window !== 'undefined'
          ? tapEvent.clientX / window.innerWidth
          : 0.5;
      const originY =
        tapEvent && typeof window !== 'undefined'
          ? tapEvent.clientY / window.innerHeight
          : 0.55;
      confetti({
        particleCount: 28,
        spread: 65,
        origin: { x: originX, y: originY },
        colors: ['#3f234b', '#126e55', '#d49b35', '#e9f5f0', '#efeaf4'],
        disableForReducedMotion: true,
      });
    } catch {}
  };

  const handleCompleteQuranHabit = async (e?: React.MouseEvent) => {
    e?.stopPropagation();
    triggerHabitConfetti(e);
    soundSynth.playStreakMilestoneChime();
    haptic.vibrateSprintCelebration();
    const wasAlreadyDone = Boolean(todayLog?.quranWirdDone);
    await handleQuickIncrementQuran();
    if (!wasAlreadyDone) {
      const res = await awardSpiritualHabitPoints(
        'wird' as any,
        isAr ? 'الورد القرآني اليومي' : 'Daily Quran Wird'
      );
      if (res.message) onRewardToast(res.message);
    }
  };

  const handleCompleteAdhkarHabit = async (e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (isAdhkarDoneToday) {
      handleOpenAdhkar(isMorningTime ? 'morning' : 'evening');
      return;
    }
    const habitKey = isMorningTime ? 'adhkar_morning' : 'adhkar_evening';
    const habitLabel = isMorningTime
      ? isAr
        ? 'أذكار الصباح المباركة'
        : 'Morning Adhkar'
      : isAr
      ? 'أذكار المساء وحصن المسلم'
      : 'Evening Adhkar';
    const res = await awardSpiritualHabitPoints(habitKey, habitLabel);
    if (!res.awarded) {
      if (res.message) onRewardToast(res.message);
      return;
    }
    triggerHabitConfetti(e);
    soundSynth.playStreakMilestoneChime();
    haptic.vibrateWorkDone();
    showUndoableHabitToast(
      res.message ||
        (isAr
          ? 'تم تسجيل الأذكار بنجاح (+15 نقطة)'
          : 'Adhkar recorded (+15 pts)'),
      habitKey,
      habitLabel,
      res.date
    );
  };

  const handleCompleteWorkSprintHabit = async (e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (isWorkSprintDone) {
      onSelectStation('WORK_MICRO_SPRINT');
      return;
    }
    const res = await completeQuickStationHabit('WORK_MICRO_SPRINT', 15);
    if (!res.awarded) return;
    triggerHabitConfetti(e);
    soundSynth.playStreakMilestoneChime();
    haptic.vibrateSprintCelebration();
    showUndoableHabitToast(
      isAr
        ? 'أحسنت! تم توثيق شوط التركيز والعمل العميق (+15 نقطة)'
        : 'Focus Sprint logged (+15 XP)!',
      'WORK_MICRO_SPRINT',
      isAr ? 'شوط التركيز والعمل العميق' : 'Deep Work Micro-Sprint',
      res.date
    );
  };

  const handleCompleteGymHabit = async (e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (isGymDone) {
      onSelectStation('GYM_ANCHOR');
      return;
    }
    const res = await completeQuickStationHabit('GYM_ANCHOR', 20);
    if (!res.awarded) return;
    triggerHabitConfetti(e);
    soundSynth.playStreakMilestoneChime();
    haptic.vibrateSprintCelebration();
    showUndoableHabitToast(
      isAr
        ? 'أحسنت! تم توثيق مرساة النشاط البدني والرياضة (+20 نقطة)'
        : 'Sport Anchor logged (+20 XP)!',
      'GYM_ANCHOR',
      isAr ? 'مرساة النشاط البدني والرياضة' : 'Daily Physical & Sport Anchor',
      res.date
    );
  };

  const handleCompleteMulkHabit = async (e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (todayLog?.surahMulkDone) {
      setIsHomeSurahMulkOpen(true);
      return;
    }
    const habitLabel = isAr ? 'سورة الملك المنجية' : 'Surah Al-Mulk';
    const res = await awardSpiritualHabitPoints('mulk', habitLabel);
    if (!res.awarded) {
      if (res.message) onRewardToast(res.message);
      return;
    }
    triggerHabitConfetti(e);
    soundSynth.playStreakMilestoneChime();
    haptic.vibrateSprintCelebration();
    showUndoableHabitToast(res.message, 'mulk', habitLabel, res.date);
  };

  const handleCompleteFastingHabit = async (e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (todayLog?.fastingDone) {
      setIsFastingModalOpen(true);
      return;
    }
    const habitLabel = isAr ? 'صيام التطوع المبارك' : 'Sunnah Fasting';
    const res = await awardSpiritualHabitPoints('fasting', habitLabel);
    if (!res.awarded) {
      if (res.message) onRewardToast(res.message);
      return;
    }
    triggerHabitConfetti(e);
    soundSynth.playStreakMilestoneChime();
    haptic.vibrateSprintCelebration();
    showUndoableHabitToast(res.message, 'fasting', habitLabel, res.date);
  };

  const handleOpenFridayHabit = () => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    setIsFridayModalOpen(true);
  };

  // "Now" card (الآن) inputs — supersedes the old Next-Best-Action pill; decisions live in nowContextEngine.
  const nowHabits = useMemo<NowHabitFlags>(
    () => ({
      quranWirdDone: Boolean(todayLog?.quranWirdDone),
      adhkarMorningDone: Boolean(todayLog?.adhkarMorningDone),
      adhkarEveningDone: Boolean(todayLog?.adhkarEveningDone),
      workSprintDone: isWorkSprintDone,
      gymDone: isGymDone,
      surahMulkDone: Boolean(todayLog?.surahMulkDone),
      surahKahfDone: Boolean(todayLog?.surahKahfDone),
    }),
    [
      todayLog?.quranWirdDone,
      todayLog?.adhkarMorningDone,
      todayLog?.adhkarEveningDone,
      isWorkSprintDone,
      isGymDone,
      todayLog?.surahMulkDone,
      todayLog?.surahKahfDone,
    ]
  );

  const nowPrayersLogged = useMemo(() => {
    const p = todayLog?.prayers || {};
    return {
      fajr: p.fajr?.status,
      dhuhr: p.dhuhr?.status,
      asr: p.asr?.status,
      maghrib: p.maghrib?.status,
      isha: p.isha?.status,
    };
  }, [todayLog?.prayers]);

  const reduceMotionPref =
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false;

  const [externalTriggerPrayer, setExternalTriggerPrayer] = useState<{
    prayer: PrayerKey;
    nonce: number;
  } | null>(null);

  const triggerPrayerModal = (specificPrayer?: PrayerKey) => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    const order: PrayerKey[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
    const fallbackPrayer =
      order.find((p) => !prayersDoneMap[p]) ||
      (now.getHours() < 6
        ? 'fajr'
        : now.getHours() < 15
        ? 'dhuhr'
        : now.getHours() < 18
        ? 'asr'
        : now.getHours() < 20
        ? 'maghrib'
        : 'isha');
    const targetPrayer = specificPrayer || fallbackPrayer;
    setExternalTriggerPrayer({ prayer: targetPrayer, nonce: Date.now() });
  };

  const activateRoutine = () => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    setIsWeeklyReportOpen(true);
  };

  // Maps Now-card intents onto the existing Home handlers (logging/snooze are handled inside NowCard).
  const handleNowAction = (action: NowNavigationAction) => {
    switch (action.type) {
      case 'open_adhkar':
        handleOpenAdhkar(action.period);
        break;
      case 'open_tasbih':
        onOpenSmartTasbih(action.preset);
        break;
      case 'open_station':
        onSelectStation(action.station);
        break;
      case 'open_kahf':
        setIsFridayModalOpen(true);
        break;
      case 'open_mulk':
        setIsHomeSurahMulkOpen(true);
        break;
      case 'open_sleep':
        onOpenSleepRest();
        break;
      case 'open_quran':
        handleOpenQuranTracker();
        break;
      case 'open_location':
        onOpenLocationModal();
        break;
      case 'open_weekly_report':
        setIsWeeklyReportOpen(true);
        break;
      case 'scroll_routine':
        setActiveQuickSection('today');
        setTimeout(() => {
          document
            .getElementById('section-routine')
            ?.scrollIntoView({ behavior: reduceMotionPref ? 'auto' : 'smooth', block: 'start' });
        }, 60);
        break;
    }
  };

  const completedPrayersToday = useMemo(
    () => Object.values(prayersDoneMap).filter(Boolean).length,
    [prayersDoneMap]
  );

  const activeVisibleHabits = useMemo(
    () => visibleRoutineHabits.filter((h) => h !== 'surah_kahf' || fridayWindow.isWindow),
    [fridayWindow.isWindow, visibleRoutineHabits]
  );

  const completedVisibleHabitsToday = useMemo(() => {
    let done = 0;
    for (const habitId of activeVisibleHabits) {
      if (habitId === 'quran_wird' && todayLog?.quranWirdDone) done += 1;
      else if (habitId === 'adhkar' && isAdhkarDoneToday) done += 1;
      else if (habitId === 'work_sprint' && isWorkSprintDone) done += 1;
      else if (habitId === 'gym_anchor' && isGymDone) done += 1;
      else if (habitId === 'surah_mulk' && todayLog?.surahMulkDone) done += 1;
      else if (habitId === 'fasting' && todayLog?.fastingDone) done += 1;
      else if (habitId === 'surah_kahf' && todayLog?.surahKahfDone) done += 1;
    }
    return done;
  }, [
    activeVisibleHabits,
    isAdhkarDoneToday,
    isGymDone,
    isWorkSprintDone,
    todayLog?.fastingDone,
    todayLog?.quranWirdDone,
    todayLog?.surahKahfDone,
    todayLog?.surahMulkDone,
  ]);

  const todayCompletedItemsCount = completedPrayersToday + completedVisibleHabitsToday;
  const todayTotalItemsCount = 5 + activeVisibleHabits.length;

  return (
    <div id="section-top" className="space-y-4 sm:space-y-5 animate-fade-in">
      {/* ================================================================= */}
      {/* SECTION 1 — الآن (NOW): Single highest-leverage action right now   */}
      {/* ================================================================= */}
      <NowCard
        isAr={isAr}
        prayerLocation={userState?.settings?.prayerLocation}
        prayersLogged={nowPrayersLogged}
        habits={nowHabits}
        workStartHour={userWorkStartHour}
        workEndHour={userWorkEndHour}
        onAction={handleNowAction}
      />

      {/* ================================================================= */}
      {/* SECTION 2 — اليوم (TODAY): 5-Prayer Strip → KPI/Arc → My Habits   */}
      {/* ================================================================= */}
      <section aria-label={isAr ? 'اليوم' : 'Today'} className="space-y-3.5">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-xs font-bold text-zinc-500 dark:text-zinc-400">
            {isAr ? 'اليوم' : 'Today'}
          </h2>
          <span className="text-xs font-bold text-zinc-600 dark:text-zinc-300 tabular-nums">
            {isAr ? (
              <>
                <bdi dir="ltr">{todayCompletedItemsCount}</bdi> من{' '}
                <bdi dir="ltr">{todayTotalItemsCount}</bdi>
              </>
            ) : (
              <bdi dir="ltr">
                {todayCompletedItemsCount} / {todayTotalItemsCount}
              </bdi>
            )}
          </span>
        </div>

        {/* 2.1 Compact Single-Row 5-Prayer Strip directly beneath NowCard */}
        <CompactPrayerStrip
          isAr={isAr}
          now={now}
          prayerLocation={userState?.settings?.prayerLocation}
          prayers={todayLog?.prayers}
          onSelectPrayer={(prayerKey) => triggerPrayerModal(prayerKey)}
          onOpenLocationModal={onOpenLocationModal}
        />

        {/* 2.2 Streak / XP / Shields / Routine KPI Card */}
        <div
          role="button"
          tabIndex={0}
          aria-label={
            isAr
              ? `شعلة الالتزام ${streakDays} من 30، وروتين اليوم ${completedRoutineToday} من 5، ${shields} دروع. اضغط لفتح الحصاد`
              : `Streak ${streakDays} of 30, today routine ${completedRoutineToday} of 5, ${shields} shields. Tap to open the report`
          }
          onClick={activateRoutine}
          onKeyDown={(e) => {
            if (e.target !== e.currentTarget) return;
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              activateRoutine();
            }
          }}
          className="opaline-glass bento-press rounded-[24px] p-3.5 sm:p-4 flex items-center gap-3.5 sm:gap-4 text-start cursor-pointer"
        >
          <div
            className="relative w-20 h-20 sm:w-24 sm:h-24 shrink-0 flex items-center justify-center"
            aria-hidden="true"
          >
            <svg className="w-full h-full -rotate-90 overflow-visible" viewBox="0 0 100 100">
              <GlowRing
                r={42}
                width={9}
                percent={Math.min(100, (streakDays / 30) * 100)}
                color="var(--color-solar-gold)"
                trackClassName="text-plum-royal/15 dark:text-white/15"
                glowClassName=""
                delay={0.08}
              />
              <GlowRing
                r={29}
                width={9}
                percent={routinePercent}
                color="var(--color-emerald-jewel)"
                trackClassName="text-plum-royal/15 dark:text-white/15"
                glowClassName=""
                delay={0.16}
              />
            </svg>
            <bdi
              dir="ltr"
              className="absolute inline-flex items-baseline leading-none text-plum-deep dark:text-white tabular-nums"
            >
              <span className="text-xl font-bold">{completedRoutineToday}</span>
              <span className="text-xs font-semibold opacity-60">/5</span>
            </bdi>
          </div>
          <div className="flex-1 min-w-0 flex flex-col items-start gap-2">
            <div className="space-y-0.5">
              <span className="block text-sm sm:text-base font-bold text-plum-deep dark:text-zinc-100">
                {isAr ? 'شعلة الالتزام والروتين' : 'Streak & Routine'}
              </span>
              <span className="block text-xs font-medium text-zinc-600 dark:text-zinc-300 tabular-nums">
                {isAr ? (
                  <>
                    شعلة <AnimatedNumber value={streakDays} />/30 • روتين اليوم{' '}
                    <AnimatedNumber value={completedRoutineToday} />/5
                  </>
                ) : (
                  <>
                    <AnimatedNumber value={streakDays} />/30 streak •{' '}
                    <AnimatedNumber value={completedRoutineToday} />/5 routine
                  </>
                )}
              </span>
            </div>
            <span className="flex items-center gap-1.5 flex-wrap">
              <span className="touch-target-y inline-flex items-center gap-1 text-xs font-semibold text-solar-gold-ink dark:text-solar-gold px-2.5 min-h-[28px] rounded-full bg-solar-gold-soft dark:bg-solar-gold/15 border border-solar-gold/30 tabular-nums">
                <BarChart3 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  <AnimatedNumber value={totalPoints} />
                  {isAr ? '\u00A0نقطة' : ' XP'}
                </span>
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-plum-royal dark:text-plum-soft px-2.5 min-h-[28px] rounded-full bg-plum-soft dark:bg-plum-royal/40 border border-plum-border dark:border-white/15 tabular-nums">
                <Shield className="w-3.5 h-3.5 text-emerald-jewel dark:text-emerald-mist" aria-hidden="true" />
                <bdi dir="ltr">
                  <AnimatedNumber value={shields} />
                </bdi>
              </span>
            </span>
          </div>
        </div>

        {/* 2.3 Royal Plum Cockpit Stage: Prayer Arc + 7-Day Consistency Snapshot */}
        <div className="plum-cockpit celestial-stage-curve relative overflow-hidden text-white p-4 sm:p-6 pb-14 sm:pb-14 border border-solar-gold/25 space-y-3">
          {/* Top Row: Live Time + Hijri Date + Monthly Goals Pill */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => {
                  soundSynth.playTactileClick();
                  haptic.vibrateLight();
                  if (onOpenLocationModal) onOpenLocationModal();
                  else triggerPrayerModal();
                }}
                title={isAr ? 'ضبط الموقع ومواقيت الصلاة' : 'Configure Location & Prayer Times'}
                className="touch-target-y inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-semibold text-white tabular-nums cursor-pointer active:scale-[0.97] transition-transform"
              >
                {isNight ? (
                  <Moon className="w-3.5 h-3.5 text-solar-gold-soft" />
                ) : (
                  <Sun className="w-3.5 h-3.5 text-solar-gold" />
                )}
                <bdi dir="ltr">
                  {now.toLocaleTimeString(isAr ? 'ar-EG-u-nu-latn' : 'en-US', {
                    hour: 'numeric',
                    minute: '2-digit',
                  })}
                </bdi>
              </button>
              <button
                type="button"
                onClick={() => {
                  soundSynth.playTactileClick();
                  haptic.vibrateLight();
                  setIsFastingModalOpen(true);
                }}
                title={isAr ? 'التقويم الهجري وصيام التطوع' : 'Hijri Calendar & Voluntary Fasting'}
                className="touch-target-y px-2.5 py-1 rounded-full hover:bg-white/10 text-xs leading-[1.7] font-medium text-plum-soft/90 whitespace-nowrap cursor-pointer active:scale-[0.97] transition-transform"
              >
                <bdi>{hijriInfo.formattedAr.replace(/\s+هـ$/, '\u00A0هـ')}</bdi>
              </button>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  soundSynth.playTactileClick();
                  haptic.vibrateLight();
                  setIsQuickScheduleOpen(true);
                }}
                title={isAr ? 'ضبط مواعيد العمل والرياضة أو تغيير المحطة الحالية' : 'Customize work & workout hours'}
                className="touch-target h-9 px-3 rounded-full bg-solar-gold/20 hover:bg-solar-gold/30 border border-solar-gold/40 text-xs font-bold text-solar-gold-soft flex items-center gap-1.5 cursor-pointer transition-transform active:scale-[0.97] shrink-0"
              >
                <Calendar className="w-3.5 h-3.5 text-solar-gold" aria-hidden="true" />
                <span>{isAr ? 'مواعيدي' : 'My Schedule'}</span>
              </button>

              <button
                type="button"
                onClick={onOpenMonthlyEvaluation || onOpenEvaluation}
                className="touch-target h-9 px-3 rounded-full bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer transition-transform active:scale-[0.97] shrink-0"
              >
                <TargetIcon className="w-3.5 h-3.5 text-solar-gold" aria-hidden="true" />
                <span>{isAr ? 'تحديات الشهر' : 'Monthly Goals'}</span>
              </button>
            </div>
          </div>

          {/* Dignified Greeting & Personalized Status */}
          <div className="space-y-0.5">
            <h1 className="text-lg sm:text-2xl font-bold text-white">{greeting}</h1>
            <p className="text-xs text-plum-soft/85 leading-relaxed max-w-3xl line-clamp-2 sm:line-clamp-none">
              {motivationalMessage}
            </p>
          </div>

          {/* Celestial Prayer Arc — photorealistic 3D sun/moon observatory across the five prayers */}
          <CelestialPrayerArc
            now={now}
            doneMap={prayersDoneMap}
            isAr={isAr}
            userState={userState}
            onSelectPrayer={(p) => triggerPrayerModal(p)}
          />

          {/* 7-Day Horizontal Week Calendar Strip (Interactive Day Inspector with 5-Prayer Constellation Dots) */}
          <div className="grid grid-cols-7 gap-1 sm:gap-1.5 pt-1">
            {weekDaysStrip.map((day) => {
              const isSelectedDay = selectedWeekDateStr === day.dateStr;
              const isFutureDay = day.dateStr > todayBioDate;
              return (
                <button
                  key={day.dateStr}
                  type="button"
                  aria-pressed={isSelectedDay}
                  aria-label={`${day.dayLabel} ${day.dayNumber}`}
                  onClick={() => {
                    soundSynth.playTactileClick();
                    haptic.vibrateLight();
                    setSelectedWeekDateStr((prev) =>
                      prev === day.dateStr ? null : day.dateStr
                    );
                  }}
                  className="flex flex-col items-center gap-1.5 group cursor-pointer select-none rounded-2xl min-h-[44px] px-0 focus-visible:outline-offset-4"
                  title={
                    isAr
                      ? `اضغط لعرض حصاد يوم ${day.dayLabel} (${day.dateStr}) • ${day.prayersDoneCount}/5 صلوات`
                      : `Tap to inspect ${day.dayLabel} (${day.dateStr}) • ${day.prayersDoneCount}/5 prayers`
                  }
                >
                  <div
                    className={`relative w-full max-w-[2.65rem] h-12 sm:h-13 rounded-2xl flex flex-col items-center justify-center gap-1 text-xs sm:text-sm font-bold tabular-nums transition-transform ${
                      isSelectedDay
                        ? 'bg-emerald-jewel text-white ring-2 ring-solar-gold scale-105'
                        : day.isToday
                        ? 'bg-emerald-jewel text-white ring-2 ring-solar-gold/90 ring-offset-1 ring-offset-plum-deep scale-105'
                        : day.hasActivity
                        ? 'bg-emerald-jewel/45 text-white border border-emerald-mist/35'
                        : isFutureDay
                        ? 'bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 text-zinc-300/80'
                        : 'bg-white/[0.07] hover:bg-white/[0.12] border border-white/15 text-zinc-200'
                    }`}
                  >
                    <span className="leading-none">{day.dayNumber}</span>

                    {/* 5 Micro Prayer Constellation Dots (reflecting 5 daily prayers) */}
                    <div className="flex items-center gap-0.5" aria-hidden="true">
                      {[0, 1, 2, 3, 4].map((dotIdx) => {
                        const dotFilled = dotIdx < day.prayersDoneCount;
                        return (
                          <span
                            key={dotIdx}
                            className={`w-1 h-1 rounded-full transition-colors ${
                              dotFilled
                                ? day.isToday || isSelectedDay
                                  ? 'bg-solar-gold'
                                  : 'bg-emerald-mist'
                                : 'bg-white/20'
                            }`}
                          />
                        );
                      })}
                    </div>

                    {/* Emerald Checkmark Seal on Active Past Days */}
                    {day.hasActivity && !day.isToday && !isSelectedDay && (
                      <span className="absolute -top-1 -end-1 w-4 h-4 rounded-full bg-emerald-jewel text-white ring-1 ring-solar-gold/60 flex items-center justify-center shadow-xs">
                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                      </span>
                    )}

                    {/* Active Today Indicator Dot */}
                    {day.isToday && (
                      <span
                        className="absolute -top-1 w-2 h-2 rounded-full bg-solar-gold ring-2 ring-plum-deep"
                        aria-hidden="true"
                      />
                    )}
                  </div>

                  <span
                    className={`text-xs leading-[1.7] whitespace-nowrap ${
                      isSelectedDay
                        ? 'text-solar-gold font-bold'
                        : day.isToday
                        ? 'text-white font-bold'
                        : day.hasActivity
                        ? 'text-emerald-mist/90 font-semibold'
                        : 'text-white/55 font-medium'
                    }`}
                  >
                    {day.dayLabel}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Interactive Day Snapshot Drawer with Framer Motion AnimatePresence */}
          <AnimatePresence>
            {inspectedWeekDay && (
              <motion.div
                initial={{ opacity: 0, y: -6, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -6, scale: 0.98 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                className="p-3 rounded-[20px] bg-white/10 border border-white/15 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-jewel text-white font-bold text-xs">
                    {inspectedWeekDay.isToday
                      ? isAr
                        ? `اليوم (${inspectedWeekDay.dayLabel})`
                        : `Today (${inspectedWeekDay.dayLabel})`
                      : `${inspectedWeekDay.dayLabel} ${inspectedWeekDay.dayNumber}`}
                  </span>
                  <span className="text-plum-soft font-medium tabular-nums">
                    <bdi dir="ltr">{inspectedWeekDay.prayersDoneCount}/5</bdi>{' '}
                    {isAr ? 'صلوات' : 'Prayers'}
                  </span>
                  <span className="text-white/40">•</span>
                  <span className="text-plum-soft font-medium tabular-nums">
                    {inspectedWeekDay.stationsDoneCount} {isAr ? 'محطات' : 'Stations'}
                  </span>
                  <span className="text-white/40">•</span>
                  <span className="text-solar-gold font-bold tabular-nums">
                    <bdi dir="ltr">+{inspectedWeekDay.xpEarned}</bdi> {isAr ? 'نقطة' : 'XP'}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={onOpenEvaluation}
                  className="touch-target px-3 py-1.5 rounded-full bg-white hover:bg-plum-soft text-plum-deep font-bold text-xs cursor-pointer active:scale-[0.97] transition-transform inline-flex items-center gap-1"
                >
                  <span>{isAr ? 'تقييم ومراجعة اليوم' : 'Review Day'}</span>
                  <ChevronRight className="w-3.5 h-3.5 rtl:-scale-x-100" aria-hidden="true" />
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Integrated 1-Tap Current Station Launch Pill + Schedule Customizer inside the Cockpit Stage */}
          <div className="w-full max-w-[96%] mx-auto flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                soundSynth.playTactileClick();
                haptic.vibrateLight();
                onSelectStation(currentSuggestedStation.id);
              }}
              className="flex-1 min-w-0 min-h-[52px] p-2 sm:p-2.5 rounded-[24px] bg-emerald-jewel hover:bg-emerald-jewel/90 border border-emerald-mist/30 shadow-md flex items-center justify-between gap-2.5 transition-all cursor-pointer active:scale-[0.97] text-start"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-full bg-white/15 text-white flex items-center justify-center shrink-0 ring-1 ring-white/25">
                  <currentSuggestedStation.icon className="w-[18px] h-[18px]" />
                </div>
                <div className="min-w-0">
                  <span className="block text-xs font-semibold text-emerald-mist leading-[1.6] truncate">
                    {currentSuggestedStation.badge}
                  </span>
                  <span className="block text-xs sm:text-sm font-bold text-white leading-snug line-clamp-1">
                    {currentSuggestedStation.title}
                  </span>
                </div>
              </div>
              <span className="px-3 py-1.5 rounded-full bg-white text-plum-deep text-xs font-bold shrink-0 shadow-xs inline-flex items-center gap-1">
                <span>{isAr ? 'ابدأ الآن' : 'Start'}</span>
                <ChevronRight className="w-3.5 h-3.5 rtl:-scale-x-100" aria-hidden="true" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundSynth.playTactileClick();
                haptic.vibrateLight();
                setIsQuickScheduleOpen(true);
              }}
              aria-label={
                isAr
                  ? 'تغيير المحطة الحالية أو ضبط مواعيد العمل والرياضة'
                  : 'Change current station or adjust schedule'
              }
              title={isAr ? 'تغيير المحطة الحالية أو ضبط مواعيد العمل والرياضة' : 'Change current station or adjust schedule'}
              className="min-h-[52px] px-3 rounded-2xl bg-white/10 hover:bg-white/20 border border-solar-gold/30 text-xs font-bold text-solar-gold-soft flex flex-col items-center justify-center gap-0.5 leading-tight shrink-0 cursor-pointer active:scale-[0.97] transition-transform"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isAr ? 'تغيير' : 'Mode'}</span>
            </button>
          </div>
        </div>

        {/* 2.4 عاداتي (My Habits) — Customizable 3–5 Swipeable Habits with Edge Clearance */}
        <div id="section-routine" className="space-y-2.5">
          <div className="flex items-center justify-between gap-2 px-1 flex-wrap">
            <div className="flex items-center gap-2">
              <h3 className="text-base sm:text-lg font-bold text-plum-deep dark:text-white">
                {isAr ? 'عاداتي' : 'My Habits'}
              </h3>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-mist dark:bg-emerald-jewel/30 text-emerald-jewel dark:text-emerald-mist text-xs font-bold tabular-nums">
                <bdi dir="ltr">
                  {completedVisibleHabitsToday}/{activeVisibleHabits.length}
                </bdi>
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                soundSynth.playTactileClick();
                haptic.vibrateLight();
                setIsEditHabitsOpen(true);
              }}
              aria-label={isAr ? 'تعديل عادات روتين اليوم' : "Edit today's routine habits"}
              className="min-h-[44px] px-3 rounded-[14px] opaline-glass border border-plum-border dark:border-white/15 text-xs font-semibold text-plum-royal dark:text-solar-gold hover:bg-plum-soft/60 dark:hover:bg-white/10 inline-flex items-center gap-1.5 cursor-pointer transition-transform active:scale-[0.97]"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isAr ? 'تعديل' : 'Edit'}</span>
            </button>
          </div>

          {/* px-1 gives clean horizontal clearance so Android predictive-back edge swipes do not collide */}
          <div ref={routineListRef} className="grid grid-cols-1 md:grid-cols-2 gap-2.5 px-1">
              {/* Habit 1: Daily Quran Wird (Jewel Emerald Pillar) */}
              {visibleHabitsSet.has('quran_wird') && (
              <SwipeAction
                key="quran_wird"
                disabled={Boolean(todayLog?.quranWirdDone)}
                onComplete={() => {
                  void handleCompleteQuranHabit();
                }}
              >
              <div
                onClick={handleOpenQuranTracker}
                className={`group relative overflow-hidden rounded-[22px] p-4 border flex items-center justify-between gap-3 cursor-pointer transition-all active:scale-[0.99] ${
                  todayLog?.quranWirdDone
                    ? 'opaline-glass bg-emerald-mist/75 dark:bg-emerald-jewel/20 border-emerald-jewel/40 dark:border-emerald-mist/30'
                    : 'opaline-glass hover:border-emerald-jewel/45 dark:hover:border-emerald-mist/30'
                }`}
              >
                <span className="w-1.5 self-stretch rounded-full bg-emerald-jewel shrink-0" />
                <button
                  type="button"
                  onClick={handleCompleteQuranHabit}
                  aria-label={isAr ? 'إتمام صفحة من الورد القرآني' : 'Complete Quran Wird'}
                  className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 cursor-pointer transition-all active:scale-90 border ${
                    todayLog?.quranWirdDone
                      ? 'bg-emerald-jewel text-white border-emerald-jewel shadow-sm'
                      : 'bg-emerald-mist dark:bg-emerald-jewel/25 border-emerald-jewel/35 text-emerald-jewel dark:text-emerald-mist hover:bg-emerald-jewel hover:text-white'
                  }`}
                  title={isAr ? 'إتمام صفحة من الورد القرآني (+25 XP)' : 'Complete Quran Wird (+25 XP)'}
                >
                  <Check className="w-4 h-4 stroke-[2.8]" />
                </button>

                <div className="min-w-0 flex-1">
                  <span className="block text-sm font-bold text-plum-deep dark:text-white truncate">
                    {quranProgress?.surah
                      ? quranProgress.surah.startsWith('سورة')
                        ? `${quranProgress.surah} • استوديو الحفظ 🧠`
                        : `سورة ${quranProgress.surah} • استوديو الحفظ 🧠`
                      : isAr
                      ? 'الورد القرآني واستوديو الحفظ والتسميع 🧠'
                      : 'Daily Quran Wird & Hifz Studio 🧠'}
                  </span>
                  <span
                    className={`block text-xs truncate mt-0.5 tabular-nums ${
                      todayLog?.quranWirdDone
                        ? 'text-emerald-jewel dark:text-emerald-mist/85'
                        : 'text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    {isAr
                      ? `إخفاء تدريجي للكلمات للتسميع + تكرار صوتي • ص ${currentWirdPages} من ${totalWirdPages}`
                      : `Progressive word masking & audio loop • Page ${currentWirdPages} of ${totalWirdPages}`}
                  </span>
                </div>

                <span
                  className={`px-2.5 py-1 rounded-full text-xs font-bold shrink-0 border ${
                    todayLog?.quranWirdDone
                      ? 'bg-emerald-mist dark:bg-emerald-jewel/35 text-emerald-jewel dark:text-emerald-mist border-emerald-jewel/30'
                      : 'bg-emerald-mist/80 dark:bg-emerald-jewel/20 text-emerald-jewel dark:text-emerald-mist border-emerald-jewel/25'
                  }`}
                >
                  {todayLog?.quranWirdDone
                    ? isAr
                      ? 'اليوم ✓'
                      : 'Today ✓'
                    : isAr
                    ? `🧠 حفظ وتسميع`
                    : `🧠 Hifz`}
                </span>
              </div>
              </SwipeAction>
              )}

              {/* Habit 2: Morning / Evening Adhkar (Solar Gold Pillar) */}
              {visibleHabitsSet.has('adhkar') && (
              <SwipeAction
                key="adhkar"
                disabled={isAdhkarDoneToday}
                onComplete={() => {
                  void handleCompleteAdhkarHabit();
                }}
              >
              <div
                onClick={() => handleOpenAdhkar(isMorningTime ? 'morning' : 'evening')}
                className={`group relative overflow-hidden rounded-[22px] p-4 border flex items-center justify-between gap-3 cursor-pointer transition-all active:scale-[0.99] ${
                  isAdhkarDoneToday
                    ? 'opaline-glass bg-emerald-mist/75 dark:bg-emerald-jewel/20 border-emerald-jewel/40 dark:border-emerald-mist/30'
                    : 'opaline-glass hover:border-solar-gold/55 dark:hover:border-solar-gold/40'
                }`}
              >
                <span className="w-1.5 self-stretch rounded-full bg-solar-gold shrink-0" />
                <button
                  type="button"
                  onClick={handleCompleteAdhkarHabit}
                  aria-label={isAr ? 'تسجيل الأذكار فوراً' : 'Complete Adhkar'}
                  className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 cursor-pointer transition-all active:scale-90 border ${
                    isAdhkarDoneToday
                      ? 'bg-emerald-jewel text-white border-emerald-jewel shadow-sm'
                      : 'bg-solar-gold-soft dark:bg-solar-gold/20 border-solar-gold/40 text-solar-gold-ink dark:text-solar-gold hover:bg-emerald-jewel hover:text-white hover:border-emerald-jewel'
                  }`}
                  title={isAr ? 'تسجيل الأذكار فوراً (+20 XP)' : 'Complete Adhkar (+20 XP)'}
                >
                  <Check className="w-4 h-4 stroke-[2.8]" />
                </button>

                <div className="min-w-0 flex-1">
                  <span className="block text-sm font-bold text-plum-deep dark:text-white truncate">
                    {isMorningTime
                      ? isAr
                        ? 'أذكار الصباح وحصن المسلم'
                        : 'Morning Adhkar'
                      : isAr
                      ? 'أذكار المساء وحصن المسلم'
                      : 'Evening Adhkar'}
                  </span>
                  <span
                    className={`block text-xs truncate mt-0.5 ${
                      isAdhkarDoneToday
                        ? 'text-emerald-jewel dark:text-emerald-mist/85'
                        : 'text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    {isAr
                      ? 'اضغط لفتح القارئ التفاعلي والعداد'
                      : 'Tap to open interactive Adhkar reader'}
                  </span>
                </div>

                <span
                  className={`px-2.5 py-1 rounded-full text-xs font-bold shrink-0 border ${
                    isAdhkarDoneToday
                      ? 'bg-emerald-mist dark:bg-emerald-jewel/35 text-emerald-jewel dark:text-emerald-mist border-emerald-jewel/30'
                      : 'bg-solar-gold-soft dark:bg-solar-gold/20 text-solar-gold-ink dark:text-solar-gold border-solar-gold/30'
                  }`}
                >
                  {isAdhkarDoneToday
                    ? isAr
                      ? 'اليوم ✓'
                      : 'Today ✓'
                    : isMorningTime
                    ? isAr
                      ? 'صباحاً ☀️'
                      : 'AM ☀️'
                    : isAr
                    ? 'مساءً 🌙'
                    : 'PM 🌙'}
                </span>
              </div>
              </SwipeAction>
              )}

              {/* Habit 3: Deep Work Micro-Sprint (20m) (Royal Plum Pillar) */}
              {visibleHabitsSet.has('work_sprint') && (
              <SwipeAction
                key="work_sprint"
                disabled={isWorkSprintDone}
                onComplete={() => {
                  void handleCompleteWorkSprintHabit();
                }}
              >
              <div
                onClick={() => {
                  soundSynth.playTactileClick();
                  haptic.vibrateLight();
                  onSelectStation('WORK_MICRO_SPRINT');
                }}
                className={`group relative overflow-hidden rounded-[22px] p-4 border flex items-center justify-between gap-3 cursor-pointer transition-all active:scale-[0.99] ${
                  isWorkSprintDone
                    ? 'opaline-glass bg-emerald-mist/75 dark:bg-emerald-jewel/20 border-emerald-jewel/40 dark:border-emerald-mist/30'
                    : 'opaline-glass hover:border-plum-royal/45 dark:hover:border-plum-soft/35'
                }`}
              >
                <span className="w-1.5 self-stretch rounded-full bg-plum-royal dark:bg-plum-soft shrink-0" />
                <button
                  type="button"
                  onClick={handleCompleteWorkSprintHabit}
                  aria-label={isAr ? 'تسجيل إتمام شوط التركيز' : 'Log Focus Sprint'}
                  className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 cursor-pointer transition-all active:scale-90 border ${
                    isWorkSprintDone
                      ? 'bg-emerald-jewel text-white border-emerald-jewel shadow-sm'
                      : 'bg-plum-soft dark:bg-plum-royal/40 border-plum-border dark:border-white/20 text-plum-royal dark:text-plum-soft hover:bg-emerald-jewel hover:text-white hover:border-emerald-jewel'
                  }`}
                  title={isAr ? 'تسجيل إتمام شوط التركيز فوراً (+15 XP)' : '1-Tap log Focus Sprint (+15 XP)'}
                >
                  <Check className="w-4 h-4 stroke-[2.8]" />
                </button>

                <div className="min-w-0 flex-1">
                  <span className="block text-sm font-bold text-plum-deep dark:text-white truncate">
                    {isAr ? 'شوط التركيز والعمل العميق' : 'Deep Work Micro-Sprint'}
                  </span>
                  <span
                    className={`block text-xs truncate mt-0.5 tabular-nums ${
                      isWorkSprintDone
                        ? 'text-emerald-jewel dark:text-emerald-mist/85'
                        : 'text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    {isAr
                      ? '20 دقيقة تركيز خالص بلا مقاطعة (+15 نقطة)'
                      : '20m zero-distraction focus session (+15 XP)'}
                  </span>
                </div>

                <span
                  className={`px-2.5 py-1 rounded-full text-xs font-bold shrink-0 border tabular-nums ${
                    isWorkSprintDone
                      ? 'bg-emerald-mist dark:bg-emerald-jewel/35 text-emerald-jewel dark:text-emerald-mist border-emerald-jewel/30'
                      : 'bg-plum-soft dark:bg-plum-royal/40 text-plum-royal dark:text-plum-soft border-plum-border dark:border-white/15'
                  }`}
                >
                  {isWorkSprintDone ? (isAr ? 'اليوم ✓' : 'Today ✓') : isAr ? '20 د ⚡' : '20m ⚡'}
                </span>
              </div>
              </SwipeAction>
              )}

              {/* Habit 4: Daily Physical & Sport Anchor (Solar Gold Pillar) */}
              {visibleHabitsSet.has('gym_anchor') && (
              <SwipeAction
                key="gym_anchor"
                disabled={isGymDone}
                onComplete={() => {
                  void handleCompleteGymHabit();
                }}
              >
              <div
                onClick={() => {
                  soundSynth.playTactileClick();
                  haptic.vibrateLight();
                  onSelectStation('GYM_ANCHOR');
                }}
                className={`group relative overflow-hidden rounded-[22px] p-4 border flex items-center justify-between gap-3 cursor-pointer transition-all active:scale-[0.99] ${
                  isGymDone
                    ? 'opaline-glass bg-emerald-mist/75 dark:bg-emerald-jewel/20 border-emerald-jewel/40 dark:border-emerald-mist/30'
                    : 'opaline-glass hover:border-solar-gold/55 dark:hover:border-solar-gold/40'
                }`}
              >
                <span className="w-1.5 self-stretch rounded-full bg-solar-gold shrink-0" />
                <button
                  type="button"
                  onClick={handleCompleteGymHabit}
                  aria-label={isAr ? 'تسجيل إتمام التمرين الرياضي' : 'Log Sport Anchor'}
                  className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 cursor-pointer transition-all active:scale-90 border ${
                    isGymDone
                      ? 'bg-emerald-jewel text-white border-emerald-jewel shadow-sm'
                      : 'bg-solar-gold-soft dark:bg-solar-gold/20 border-solar-gold/40 text-solar-gold-ink dark:text-solar-gold hover:bg-emerald-jewel hover:text-white hover:border-emerald-jewel'
                  }`}
                  title={isAr ? 'تسجيل إتمام التمرين الرياضي فوراً (+20 XP)' : '1-Tap log Sport Anchor (+20 XP)'}
                >
                  <Check className="w-4 h-4 stroke-[2.8]" />
                </button>

                <div className="min-w-0 flex-1">
                  <span className="block text-sm font-bold text-plum-deep dark:text-white truncate">
                    {isAr ? 'مرساة النشاط البدني والرياضة' : 'Daily Physical & Sport Anchor'}
                  </span>
                  <span
                    className={`block text-xs truncate mt-0.5 ${
                      isGymDone
                        ? 'text-emerald-jewel dark:text-emerald-mist/85'
                        : 'text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    {isAr
                      ? 'أطلس الحركات المصوّر • ترشيح اليوم حسب تمرين الأمس وتبديل التمارين'
                      : 'Visual movement atlas • Yesterday-to-Today coach & exercise swap'}
                  </span>
                </div>

                <span
                  className={`px-2.5 py-1 rounded-full text-xs font-bold shrink-0 border ${
                    isGymDone
                      ? 'bg-emerald-mist dark:bg-emerald-jewel/35 text-emerald-jewel dark:text-emerald-mist border-emerald-jewel/30'
                      : 'bg-solar-gold-soft dark:bg-solar-gold/20 text-solar-gold-ink dark:text-solar-gold border-solar-gold/30'
                  }`}
                >
                  {isGymDone ? (isAr ? 'اليوم ✓' : 'Today ✓') : isAr ? 'الأطلس المصور 🏋️' : 'Visual Gym 🏋️'}
                </span>
              </div>
              </SwipeAction>
              )}

              {/* Habit 5: Surah Al-Mulk (Night Protection) (Royal Plum Sanctuary Pillar) */}
              {visibleHabitsSet.has('surah_mulk') && (
              <SwipeAction
                key="surah_mulk"
                disabled={Boolean(todayLog?.surahMulkDone)}
                onComplete={() => {
                  void handleCompleteMulkHabit();
                }}
              >
              <div
                onClick={() => {
                  soundSynth.playTactileClick();
                  haptic.vibrateLight();
                  setIsHomeSurahMulkOpen(true);
                }}
                className={`group relative overflow-hidden rounded-[22px] p-4 border flex items-center justify-between gap-3 cursor-pointer transition-all active:scale-[0.99] ${
                  todayLog?.surahMulkDone
                    ? 'opaline-glass bg-emerald-mist/75 dark:bg-emerald-jewel/20 border-emerald-jewel/40 dark:border-emerald-mist/30'
                    : 'opaline-glass hover:border-plum-royal/45 dark:hover:border-plum-soft/35'
                }`}
              >
                <span className="w-1.5 self-stretch rounded-full bg-plum-royal dark:bg-plum-soft shrink-0" />
                <button
                  type="button"
                  onClick={handleCompleteMulkHabit}
                  aria-label={isAr ? 'تسجيل قراءة سورة الملك' : 'Log Surah Al-Mulk'}
                  className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 cursor-pointer transition-all active:scale-90 border ${
                    todayLog?.surahMulkDone
                      ? 'bg-emerald-jewel text-white border-emerald-jewel shadow-sm'
                      : 'bg-plum-soft dark:bg-plum-royal/40 border-plum-border dark:border-white/20 text-plum-royal dark:text-plum-soft hover:bg-emerald-jewel hover:text-white hover:border-emerald-jewel'
                  }`}
                  title={isAr ? 'تسجيل قراءة سورة الملك فوراً (+30 XP)' : '1-Tap log Surah Mulk (+30 XP)'}
                >
                  <Check className="w-4 h-4 stroke-[2.8]" />
                </button>

                <div className="min-w-0 flex-1">
                  <span className="block text-sm font-bold text-plum-deep dark:text-white truncate">
                    {isAr ? 'سورة الملك (المنجية قبل النوم)' : 'Surah Al-Mulk (Night Protection)'}
                  </span>
                  <span
                    className={`block text-xs truncate mt-0.5 tabular-nums ${
                      todayLog?.surahMulkDone
                        ? 'text-emerald-jewel dark:text-emerald-mist/85'
                        : 'text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    {isAr ? '30 آية تشفع لصاحبها وتنير ليلته • اضغط للقراءة' : '30 verses before sleep • Tap to read'}
                  </span>
                </div>

                <span
                  className={`px-2.5 py-1 rounded-full text-xs font-bold shrink-0 border ${
                    todayLog?.surahMulkDone
                      ? 'bg-emerald-mist dark:bg-emerald-jewel/35 text-emerald-jewel dark:text-emerald-mist border-emerald-jewel/30'
                      : 'bg-plum-soft dark:bg-plum-royal/40 text-plum-royal dark:text-plum-soft border-plum-border dark:border-white/15'
                  }`}
                >
                  {todayLog?.surahMulkDone
                    ? isAr
                      ? 'اليوم ✓'
                      : 'Today ✓'
                    : isAr
                    ? 'تلاوة 🌙'
                    : 'Read 🌙'}
                </span>
              </div>
              </SwipeAction>
              )}

              {/* Habit 6: Sunnah Fasting (Jewel Emerald & Gold Pillar) */}
              {visibleHabitsSet.has('fasting') && (
              <SwipeAction
                key="fasting"
                disabled={Boolean(todayLog?.fastingDone)}
                onComplete={() => {
                  void handleCompleteFastingHabit();
                }}
              >
              <div
                onClick={() => {
                  soundSynth.playTactileClick();
                  haptic.vibrateLight();
                  setIsFastingModalOpen(true);
                }}
                className={`group relative overflow-hidden rounded-[22px] p-4 border flex items-center justify-between gap-3 cursor-pointer transition-all active:scale-[0.99] ${
                  todayLog?.fastingDone
                    ? 'opaline-glass bg-emerald-mist/75 dark:bg-emerald-jewel/20 border-emerald-jewel/40 dark:border-emerald-mist/30'
                    : 'opaline-glass hover:border-emerald-jewel/45 dark:hover:border-emerald-mist/30'
                }`}
              >
                <span className="w-1.5 self-stretch rounded-full bg-emerald-jewel shrink-0" />
                <button
                  type="button"
                  onClick={handleCompleteFastingHabit}
                  aria-label={isAr ? 'تسجيل صيام اليوم' : 'Log Sunnah Fasting'}
                  className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 cursor-pointer transition-all active:scale-90 border ${
                    todayLog?.fastingDone
                      ? 'bg-emerald-jewel text-white border-emerald-jewel shadow-sm'
                      : 'bg-emerald-mist dark:bg-emerald-jewel/25 border-emerald-jewel/35 text-emerald-jewel dark:text-emerald-mist hover:bg-emerald-jewel hover:text-white'
                  }`}
                  title={isAr ? 'تسجيل صيام اليوم فوراً (+25 XP)' : '1-Tap log Fasting (+25 XP)'}
                >
                  <Check className="w-4 h-4 stroke-[2.8]" />
                </button>

                <div className="min-w-0 flex-1">
                  <span className="block text-sm font-bold text-plum-deep dark:text-white truncate">
                    {isAr ? 'صيام التطوع والأيام البيض' : 'Sunnah Voluntary Fasting'}
                  </span>
                  <span
                    className={`block text-xs truncate mt-0.5 ${
                      todayLog?.fastingDone
                        ? 'text-emerald-jewel dark:text-emerald-mist/85'
                        : 'text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    {hijriInfo.isWhiteDay
                      ? isAr
                        ? 'اليوم من الأيام البيض المباركة 🌟'
                        : 'Today is a blessed White Day 🌟'
                      : isAr
                      ? 'صيام الإثنين والخميس والأيام البيض'
                      : 'Mon/Thu & White Days'}
                  </span>
                </div>

                <span
                  className={`px-2.5 py-1 rounded-full text-xs font-bold shrink-0 border ${
                    todayLog?.fastingDone
                      ? 'bg-emerald-mist dark:bg-emerald-jewel/35 text-emerald-jewel dark:text-emerald-mist border-emerald-jewel/30'
                      : 'bg-emerald-mist/80 dark:bg-emerald-jewel/20 text-emerald-jewel dark:text-emerald-mist border-emerald-jewel/25'
                  }`}
                >
                  {todayLog?.fastingDone
                    ? isAr
                      ? 'صائم ✓'
                      : 'Fasting ✓'
                    : isAr
                    ? 'جدول 🤍'
                    : 'Sunnah'}
                </span>
              </div>
              </SwipeAction>
              )}

              {/* Conditional Habit 7: Friday Surah Al-Kahf */}
              {visibleHabitsSet.has('surah_kahf') && fridayWindow.isWindow && (
                <SwipeAction
                  key="surah_kahf"
                  className="md:col-span-2"
                  disabled={Boolean(todayLog?.surahKahfDone)}
                  actionLabel={isAr ? 'فتح' : 'Open'}
                  onComplete={handleOpenFridayHabit}
                >
                <div
                  role="button"
                  tabIndex={0}
                  onClick={handleOpenFridayHabit}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleOpenFridayHabit();
                    }
                  }}
                  className={`rounded-[22px] p-4 border flex items-center justify-between gap-3 cursor-pointer transition-all active:scale-[0.99] ${
                    todayLog?.surahKahfDone
                      ? 'opaline-glass bg-emerald-mist/75 dark:bg-emerald-jewel/20 border-emerald-jewel/40'
                      : 'opaline-glass bg-solar-gold-soft/80 dark:bg-solar-gold/12 border-solar-gold/40 dark:border-solar-gold/30'
                  }`}
                >
                  <div
                    className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                      todayLog?.surahKahfDone
                        ? 'bg-emerald-jewel text-white'
                        : 'bg-solar-gold-ink text-white'
                    }`}
                  >
                    <Check className="w-4 h-4 stroke-[2.8]" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="block text-sm font-bold text-plum-deep dark:text-white truncate">
                      {fridayWindow.titleAr}
                    </span>
                    <span className="block text-xs text-zinc-600 dark:text-zinc-300 truncate mt-0.5">
                      {fridayWindow.descriptionAr}
                    </span>
                  </div>
                  <span className="text-xs font-bold text-solar-gold-ink dark:text-solar-gold shrink-0">
                    {isAr ? 'الجمعة ✨' : 'Friday ✨'}
                  </span>
                </div>
                </SwipeAction>
              )}
            </div>

            {/* Tactile Instrument Capsules Strip */}
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pt-1">
              <button
                type="button"
                onClick={() => {
                  soundSynth.playTactileClick();
                  haptic.vibrateLight();
                  setIsSmartAppointmentsOpen(true);
                }}
                className="min-h-[44px] px-3.5 py-2 rounded-full bg-plum-royal hover:bg-plum-deep text-white border border-solar-gold/35 text-xs font-bold shrink-0 cursor-pointer shadow-xs active:scale-95 transition-transform flex items-center gap-1.5"
              >
                <span>📅</span>
                <span>{isAr ? 'مفكرة المواعيد والمناسبات والهدايا 🎁' : 'Appointments & Occasions 🎁'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  soundSynth.playTactileClick();
                  haptic.vibrateLight();
                  setIsBookSanctuaryOpen(true);
                }}
                className="min-h-[44px] px-3.5 py-2 rounded-full bg-emerald-jewel hover:bg-emerald-jewel/90 text-white text-xs font-bold shrink-0 cursor-pointer shadow-xs active:scale-95 transition-transform flex items-center gap-1.5"
              >
                <span>📚</span>
                <span>{isAr ? 'مكتبة القراءة والكتب' : 'Book Reading Shelf'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  soundSynth.playTactileClick();
                  haptic.vibrateLight();
                  setIsChessLabOpen(true);
                }}
                className="min-h-[44px] px-3.5 py-2 rounded-full opaline-glass bg-solar-gold-soft/85 dark:bg-solar-gold/20 border border-solar-gold/40 text-plum-deep dark:text-solar-gold text-xs font-bold shrink-0 cursor-pointer shadow-xs active:scale-95 transition-transform flex items-center gap-1.5"
              >
                <span>♟️</span>
                <span>{isAr ? 'مختبر الشطرنج والخطط' : 'Chess Lab & Plans'}</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenSmartTasbih('khitam_salah')}
                className="min-h-[44px] px-3.5 py-2 rounded-full opaline-glass bg-emerald-mist/80 dark:bg-emerald-jewel/20 border border-emerald-jewel/30 text-xs font-bold text-emerald-jewel dark:text-emerald-mist shrink-0 cursor-pointer shadow-2xs active:scale-95 transition-transform flex items-center gap-1.5"
              >
                <span>📿</span>
                <span>{isAr ? 'المسبحة الذكية' : 'Smart Tasbih'}</span>
                <span className="px-1.5 py-0.5 rounded-full bg-white/80 dark:bg-emerald-jewel/40 text-[11px] font-mono tabular-nums">33×3</span>
              </button>
              <button
                type="button"
                onClick={() => setIsWeeklyReportOpen(true)}
                className="min-h-[44px] px-3.5 py-2 rounded-full opaline-glass bg-plum-soft/85 dark:bg-plum-royal/35 border border-plum-border dark:border-white/15 text-xs font-bold text-plum-royal dark:text-plum-soft shrink-0 cursor-pointer shadow-2xs active:scale-95 transition-transform flex items-center gap-1.5"
              >
                <span>📊</span>
                <span>{isAr ? 'حصاد الأسبوع' : 'Weekly Report'}</span>
              </button>
              {onOpenPanic && (
                <button
                  type="button"
                  onClick={onOpenPanic}
                  className="min-h-[44px] px-3.5 py-2 rounded-full opaline-glass bg-solar-gold-soft/80 dark:bg-solar-gold/15 border border-solar-gold/35 text-xs font-bold text-solar-gold-ink dark:text-solar-gold shrink-0 cursor-pointer shadow-2xs active:scale-95 transition-transform flex items-center gap-1.5"
                >
                  <span>⚡</span>
                  <span>{isAr ? 'قاعدة الدقيقتين' : '2-Min Rule'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsAnomalyModalOpen(true)}
                className="min-h-[44px] px-3.5 py-2 rounded-full opaline-glass border border-plum-border dark:border-white/15 text-xs font-bold text-plum-deep dark:text-zinc-200 shrink-0 cursor-pointer shadow-2xs active:scale-[0.97] transition-transform flex items-center gap-1.5"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-jewel dark:text-emerald-mist" aria-hidden="true" />
                <span>{isAr ? 'توثيق ظرف طارئ' : 'Streak Shield'}</span>
              </button>
            </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* SECTION 3 — تأمل واكتشف (EXPLORE): Daily Ayah + Atheer + Highlights */}
      {/* ================================================================= */}
      <section aria-label={isAr ? 'تأمل واكتشف' : 'Explore'} className="space-y-3.5">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-xs font-bold text-zinc-500 dark:text-zinc-400">
            {isAr ? 'تأمل واكتشف' : 'Explore'}
          </h2>
          <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
            {isAr ? 'التدبر، مَسمَع، وومضات المعرفة' : 'Tadabbur, Masma‘ & Daily Highlights'}
          </span>
        </div>

        {/* 3.1 Daily Ayah (ArabicText + InkHighlight) + Atheer Quick-Resume Bento */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
          <div className="lg:col-span-6">
            <DailyAyahCard
              isAr={isAr}
              item={todayTadabburItem}
              onOpen={() => {
                soundSynth.playTactileClick();
                haptic.vibrateLight();
                if (onOpenTadabburModal) {
                  onOpenTadabburModal(todayTadabburItem, 'quran');
                } else {
                  setActiveQuickSection('spiritual');
                }
              }}
            />
          </div>

          {/* Solar Gold 20m Focus Sprint Dial + Masma‘ Audio Quick-Resume Studio Deck */}
          <div className="opaline-glass bg-solar-gold-soft/55 dark:bg-plum-deep/65 lg:col-span-6 rounded-[24px] border border-solar-gold/35 dark:border-solar-gold/20 p-3.5 sm:p-4 flex items-center gap-3.5">
            <button
              type="button"
              onClick={() => {
                soundSynth.playTactileClick();
                haptic.vibrateLight();
                onSelectStation('WORK_MICRO_SPRINT');
              }}
              className="bento-press relative w-20 h-20 sm:w-24 sm:h-24 shrink-0 rounded-full bg-white/90 dark:bg-plum-royal/50 flex items-center justify-center cursor-pointer shadow-2xs"
              aria-label={isAr ? 'ابدأ شوط التركيز 20 دقيقة' : 'Start the 20-minute focus sprint'}
            >
              <svg className="absolute inset-0 w-full h-full -rotate-90 overflow-visible" viewBox="0 0 100 100" aria-hidden="true">
                <GlowRing
                  r={44}
                  width={6}
                  percent={isWorkSprintDone ? 100 : 25}
                  color="var(--color-solar-gold-ink)"
                  trackClassName="text-solar-gold/25 dark:text-white/15"
                  glowClassName=""
                  minDot={false}
                />
              </svg>
              <span className="relative flex flex-col items-center text-plum-deep dark:text-solar-gold-soft">
                <bdi dir="ltr" className="text-2xl sm:text-3xl font-bold tabular-nums leading-none">
                  20
                </bdi>
                <span className="text-xs font-semibold leading-[1.6] mt-0.5">
                  {isAr ? 'دقيقة' : 'min'}
                </span>
              </span>
            </button>

            <div className="flex-1 min-w-0 rounded-[24px] plum-cockpit text-white p-3 border border-solar-gold/40 shadow-sm flex flex-col justify-between gap-2 relative overflow-hidden">
              <div className="flex items-center justify-between gap-2.5 relative z-10">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    soundSynth.playTactileClick();
                    haptic.vibrateLight();
                    gymFaithAudio.togglePlay();
                  }}
                  aria-label={
                    faithPlaying
                      ? isAr
                        ? 'إيقاف مَسمَع مؤقتاً'
                        : 'Pause Masma‘'
                      : isAr
                      ? 'تشغيل مَسمَع فوراً'
                      : 'Play Masma‘'
                  }
                  className={`relative w-11 h-11 rounded-full flex items-center justify-center shrink-0 cursor-pointer active:scale-[0.97] transition-transform shadow-sm border ${
                    faithPlaying
                      ? 'bg-emerald-jewel text-white border-emerald-mist/50 ring-2 ring-emerald-mist/35'
                      : 'bg-white text-plum-deep hover:bg-plum-soft border-white/80'
                  }`}
                >
                  {faithPlaying ? (
                    <Pause className="w-4 h-4 fill-current" />
                  ) : (
                    <Play className="w-4 h-4 fill-current ms-0.5" />
                  )}
                </button>

                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    soundSynth.playTactileClick();
                    haptic.vibrateLight();
                    if (onOpenFaithAudio) onOpenFaithAudio();
                    else onSelectStation('GYM_ANCHOR');
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      soundSynth.playTactileClick();
                      haptic.vibrateLight();
                      if (onOpenFaithAudio) onOpenFaithAudio();
                      else onSelectStation('GYM_ANCHOR');
                    }
                  }}
                  className="min-w-0 flex-1 cursor-pointer text-start"
                >
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-solar-gold/20 text-solar-gold-soft border border-solar-gold/40">
                      {faithPlaying ? (isAr ? 'يصدح الآن' : 'Live') : isAr ? 'مَسمَع' : 'Masma‘'}
                    </span>
                    <span className="text-xs font-semibold text-emerald-mist truncate">
                      {faithAudioState.currentSheikhAr ||
                        (isAr ? 'إذاعات القرآن والسيرة' : 'Quran & Seerah Streams')}
                    </span>
                  </div>
                  <p className="text-xs font-bold text-white truncate mt-0.5">
                    {faithAudioState.currentTitleAr ||
                      (isAr
                        ? 'أكاديمية الوعي، التلاوات، وسلاسل العلماء'
                        : 'Awareness Academy & Quran')}
                  </p>
                </div>

                <span
                  dir="ltr"
                  className="flex items-center justify-center gap-0.5 h-7 px-1 shrink-0"
                  aria-hidden="true"
                >
                  {WAVE_BARS.slice(12, 21).map((h, i) => (
                    <span
                      key={i}
                      className={`wave-bar w-0.5 shrink-0 rounded-full bg-gradient-to-t from-emerald-mist to-solar-gold ${
                        faithPlaying ? 'wave-bar-play' : 'opacity-50'
                      }`}
                      style={
                        {
                          height: Math.max(6, Math.round(h * 0.5)),
                          '--d': `${850 + (i % 5) * 120}ms`,
                          '--dl': `-${i * 65}ms`,
                        } as React.CSSProperties
                      }
                    />
                  ))}
                </span>
              </div>

              <div className="flex items-center justify-between gap-1.5 pt-1.5 border-t border-white/15 relative z-10 overflow-x-auto no-scrollbar">
                <div className="flex items-center gap-1 shrink-0">
                  {[
                    { id: 'makkah_quran_radio', label: isAr ? 'تلاوات' : 'Quran' },
                    { id: 'seerah_radio', label: isAr ? 'السيرة' : 'Seerah' },
                    { id: 'tafseer_radio', label: isAr ? 'تفسير' : 'Tafsir' },
                  ].map((st) => {
                    const activeSt =
                      faithAudioState.mode === 'channel' &&
                      faithAudioState.currentChannelId === st.id;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          soundSynth.playTactileClick();
                          haptic.vibrateLight();
                          gymFaithAudio.setChannel(st.id, true);
                        }}
                        className={`touch-target-y px-2.5 py-0.5 rounded-full text-xs font-bold transition-colors cursor-pointer border ${
                          activeSt
                            ? 'bg-emerald-jewel text-white border-emerald-mist/40 shadow-xs'
                            : 'bg-white/10 hover:bg-white/20 text-plum-soft border-white/15'
                        }`}
                      >
                        {st.label}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    soundSynth.playTactileClick();
                    haptic.vibrateLight();
                    if (onOpenFaithAudio) onOpenFaithAudio();
                    else onSelectStation('GYM_ANCHOR');
                  }}
                  className="touch-target-y px-2.5 py-1 rounded-full bg-white hover:bg-plum-soft text-plum-deep text-xs font-bold flex items-center gap-1 shrink-0 cursor-pointer shadow-xs"
                >
                  <Headphones className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{isAr ? 'مَسمَع' : 'Masma‘'}</span>
                </button>
              </div>
            </div>
          </div>

          {notificationSlot ? <div className="lg:col-span-12">{notificationSlot}</div> : null}
        </div>

        {/* 3.2 Motivating 4-Card Daily Highlights Bento */}
        <div className="space-y-2.5 pt-1">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-base sm:text-lg font-bold text-plum-deep dark:text-white">
                {isAr ? 'ومضات وإلهام اليوم' : 'Daily Highlights'}
              </h2>
              <span className="text-[11px] font-bold text-zinc-500 dark:text-zinc-400">
                {isAr ? 'الكتب، اللغات، نماذج التفكير، والتركيز التكتيكي' : 'Books, Language, Models & Chess'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {/* Highlight 1: Word of the Day with 1-Tap Audio & Quiz Modal (Opaline Plum Soft) */}
              <div
                onClick={() => {
                  soundSynth.playTactileClick();
                  haptic.vibrateLight();
                  setIsHomeQuizOpen(true);
                }}
                className="opaline-glass bg-plum-soft/65 dark:bg-plum-royal/25 p-4 rounded-[24px] border border-plum-border dark:border-white/15 text-start flex flex-col justify-between gap-2.5 cursor-pointer active:scale-[0.98] transition-all"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-plum-royal text-white text-xs font-bold">
                      {currentLangObj.flag} {isAr ? 'كلمة اليوم' : 'Word of Day'}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        soundSynth.playTactileClick();
                        haptic.vibrateLight();
                        speechService.speak(
                          featuredWord?.word || 'Resilience',
                          currentLangObj.speechCode as any,
                          1.0
                        );
                      }}
                      aria-label={isAr ? 'نطق صوتي للكلمة' : 'Pronounce Word'}
                      className="min-w-[44px] min-h-[44px] rounded-full bg-white/90 dark:bg-white/15 text-plum-royal dark:text-solar-gold flex items-center justify-center cursor-pointer active:scale-90 transition-transform shadow-2xs"
                      title={isAr ? 'نطق صوتي للكلمة' : 'Pronounce Word'}
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-sm font-bold text-plum-deep dark:text-white truncate" dir="ltr">
                      {featuredWord?.word || 'Resilience'}
                    </span>
                    <span className="text-xs font-bold text-plum-royal dark:text-plum-soft truncate">
                      {featuredWord?.translationAr || 'المرونة والصمود'}
                    </span>
                  </div>
                </div>
                <span className="text-[11px] font-bold text-plum-royal dark:text-solar-gold flex items-center justify-between">
                  <span>
                    {homeLangWords.length > 0
                      ? isAr
                        ? `اختبار المفردات (${homeLangWords.length} كلمات)`
                        : `Practice Vocab (${homeLangWords.length})`
                      : isAr
                      ? 'اختبار المفردات اليومي'
                      : 'Practice Vocab'}
                  </span>
                  <ChevronRight className="w-3.5 h-3.5 rtl:-scale-x-100" aria-hidden="true" />
                </span>
              </div>

              {/* Highlight 2: Mental Model & Daily Wisdom (Solar Gold Soft) */}
              <button
                type="button"
                onClick={() => {
                  soundSynth.playTactileClick();
                  haptic.vibrateLight();
                  setIsReadMoreWisdomOpen(true);
                }}
                className="opaline-glass bg-solar-gold-soft/75 dark:bg-solar-gold/10 p-4 rounded-[24px] border border-solar-gold/35 dark:border-solar-gold/25 text-start flex flex-col justify-between gap-2.5 cursor-pointer active:scale-[0.98] transition-all"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-solar-gold-ink text-white text-[11px] font-bold">
                      💡 {isAr ? 'نموذج التفكير' : 'Mental Model'}
                    </span>
                    <span className="text-[11px] font-bold text-solar-gold-ink dark:text-solar-gold">
                      {dailyWisdom.categoryLabelAr}
                    </span>
                  </div>
                  <p className="text-xs font-bold text-plum-deep dark:text-white truncate">
                    {dailyWisdom.titleAr}
                  </p>
                  <p className="text-[11px] text-zinc-700 dark:text-zinc-300 line-clamp-1">
                    {dailyWisdom.summaryAr}
                  </p>
                </div>
                <span className="text-[11px] font-bold text-solar-gold-ink dark:text-solar-gold flex items-center justify-between">
                  <span>{isAr ? 'الشرح والتطبيق العملي' : 'Deep Dive'}</span>
                  <ChevronRight className="w-3.5 h-3.5 rtl:-scale-x-100" aria-hidden="true" />
                </span>
              </button>

              {/* Highlight 3: Chess Tactical Lab & Opening Plans (Emerald Mist) */}
              <button
                type="button"
                onClick={() => {
                  soundSynth.playTactileClick();
                  haptic.vibrateLight();
                  setIsChessLabOpen(true);
                }}
                className="opaline-glass bg-emerald-mist/75 dark:bg-emerald-jewel/20 p-4 rounded-[24px] border border-emerald-jewel/30 dark:border-emerald-mist/25 text-start flex flex-col justify-between gap-2.5 cursor-pointer active:scale-[0.98] transition-all"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-jewel text-white text-[11px] font-bold">
                      ♟️ {isAr ? 'شطرنج وتركيز' : 'Chess Lab'}
                    </span>
                    <span className="text-[11px] font-bold text-emerald-jewel dark:text-emerald-mist tabular-nums">
                      {isAr ? '+20 XP للغز' : '+20 XP'}
                    </span>
                  </div>
                  <p className="text-xs font-bold text-plum-deep dark:text-white truncate">
                    {isAr ? 'ملف خطط الشطرنج وهنتات التركيز' : 'Opening Repertoire & Tactical Puzzles'}
                  </p>
                  <p className="text-[11px] text-zinc-700 dark:text-emerald-mist/80 line-clamp-1">
                    {isAr
                      ? 'ألغاز تكتيكية سريعة بهنتات ذكية + خطط الأبيض والأسود ورقعة حرة'
                      : 'Quick focus puzzles with hints + opening plans & free board'}
                  </p>
                </div>
                <span className="text-[11px] font-bold text-emerald-jewel dark:text-emerald-mist flex items-center justify-between">
                  <span>{isAr ? 'افتح الرقعة التفاعلية والخطط' : 'Open Board & Plans'}</span>
                  <ChevronRight className="w-3.5 h-3.5 rtl:-scale-x-100" aria-hidden="true" />
                </span>
              </button>

              {/* Highlight 4: Book Reading Sanctuary & Daily Page Logger (Opaline Glass + Gold Trim) */}
              <button
                type="button"
                onClick={() => {
                  soundSynth.playTactileClick();
                  haptic.vibrateLight();
                  setIsBookSanctuaryOpen(true);
                }}
                className="opaline-glass bg-white/90 dark:bg-plum-deep/80 p-4 rounded-[24px] border border-plum-border dark:border-solar-gold/25 text-start flex flex-col justify-between gap-2.5 cursor-pointer active:scale-[0.98] transition-all"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-plum-royal text-solar-gold-soft text-xs font-bold">
                      {isAr ? 'محراب القراءة' : 'Reading Shelf'}
                    </span>
                    <span className="text-xs font-bold text-solar-gold-ink dark:text-solar-gold tabular-nums">
                      <bdi dir="ltr">+15 XP</bdi>
                    </span>
                  </div>
                  <p className="text-xs font-bold text-plum-deep dark:text-white truncate">
                    {isAr ? 'رف الكتب والورد القرائي اليومي' : 'Bookshelf & Daily Pages Tracker'}
                  </p>
                  <p className="text-xs text-zinc-700 dark:text-zinc-300 line-clamp-1">
                    {isAr
                      ? 'تتبع الصفحات (+5/+10 ص)، مؤقت قراءة هادئ، ودفتر الفوائد والاقتباسات'
                      : 'Log pages read, focus timer, and book quotes vault'}
                  </p>
                </div>
                <span className="text-xs font-bold text-plum-royal dark:text-solar-gold flex items-center justify-between">
                  <span>{isAr ? 'افتح رف الكتب وسجّل صفحاتك' : 'Open Bookshelf'}</span>
                  <ChevronRight className="w-3.5 h-3.5 rtl:-scale-x-100" aria-hidden="true" />
                </span>
              </button>
            </div>
          </div>

        {/* 3.3 Smart Daily Appointments, Occasions & Pre-Event Gift Prep Hub */}
        <SmartDailyAppointmentsWidget
          onOpenFullModal={() => setIsSmartAppointmentsOpen(true)}
          onRewardToast={onRewardToast}
        />
      </section>

      {/* ================================================================= */}
      {/* SECTION 4 — مجموعات الروتين (ROUTINE STACKS & DEEP SANCTUARIES)   */}
      {/* ================================================================= */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-base sm:text-lg font-bold text-plum-deep dark:text-white">
            {isAr ? 'مجموعات الروتين' : 'Routine Stacks'}
          </h2>
          {onOpenLifestyleModal && (
            <button
              type="button"
              onClick={onOpenLifestyleModal}
              className="touch-target-y min-h-[44px] px-3 py-1.5 rounded-full opaline-glass border border-plum-border dark:border-white/15 text-xs font-bold text-plum-deep dark:text-zinc-200 cursor-pointer shadow-2xs inline-flex items-center gap-1.5"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-plum-royal dark:text-solar-gold" aria-hidden="true" />
              <span>{isAr ? 'تخصيص النمط' : 'Persona'}</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {[
            {
              id: 'today',
              badge: isAr ? 'الميقات والسنن' : 'Meeqat & Sunnah',
              badgeBg: 'bg-emerald-jewel text-white',
              cardBg: 'opaline-glass bg-emerald-mist/75 dark:bg-emerald-jewel/20 border-emerald-jewel/30 dark:border-emerald-mist/25',
              title: isAr ? 'ميقات الصلوات والرواتب' : 'Prayer Sanctuary',
              sub: isAr ? 'السنن، القضاء، والتسبيح' : 'Sunnah, Qadaa & Tasbih',
            },
            {
              id: 'stations',
              badge: isAr
                ? `${completedStations.length}/${allStationIds.length} محطات`
                : `${completedStations.length}/${allStationIds.length} Stations`,
              badgeBg: 'bg-plum-royal text-white',
              cardBg: 'opaline-glass bg-plum-soft/75 dark:bg-plum-royal/25 border-plum-border dark:border-white/15',
              title: isAr ? 'خريطة المحطات' : 'Lifestyle Stations',
              sub: isAr ? 'التركيز، العمل، والرياضة' : 'Focus, Work & Gym',
            },
            {
              id: 'spiritual',
              badge: isAr ? '4 أبواب' : '4 Portals',
              badgeBg: 'bg-plum-deep text-solar-gold-soft border border-solar-gold/35',
              cardBg: 'opaline-glass bg-white/90 dark:bg-plum-deep/80 border-plum-border dark:border-solar-gold/25',
              title: isAr ? 'المحراب والتدبر' : 'Sacred Sanctuary',
              sub: isAr ? 'القرآن، الأذكار، ومَسمَع' : 'Quran, Adhkar & Masma‘',
            },
            {
              id: 'growth',
              badge: isAr ? 'اللغات والحكمة' : 'Growth',
              badgeBg: 'bg-solar-gold-ink text-white',
              cardBg: 'opaline-glass bg-solar-gold-soft/80 dark:bg-solar-gold/12 border-solar-gold/35 dark:border-solar-gold/25',
              title: isAr ? 'اللغات والشعر' : 'Languages & Wisdom',
              sub: isAr ? 'المفردات، الشعر، والنماذج' : 'Vocab, Poetry & Models',
            },
          ].map((stack) => {
            const isSelected = activeQuickSection === stack.id;
            return (
              <motion.button
                key={stack.id}
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={() => {
                  soundSynth.playTactileClick();
                  haptic.vibrateLight();
                  setActiveQuickSection(stack.id);
                  const targetSectionId =
                    stack.id === 'today'
                      ? 'section-prayers'
                      : stack.id === 'stations'
                      ? 'section-roadmap'
                      : stack.id === 'spiritual'
                      ? 'section-spiritual'
                      : 'section-wisdom';
                  setTimeout(() => {
                    document
                      .getElementById(targetSectionId)
                      ?.scrollIntoView({ behavior: reduceMotionPref ? 'auto' : 'smooth', block: 'start' });
                  }, 60);
                }}
                className={`relative p-3.5 rounded-[24px] border text-start transition-all cursor-pointer ${
                  stack.cardBg
                } ${isSelected ? 'shadow-md' : 'opacity-90 hover:opacity-100'}`}
              >
                {isSelected && (
                  <motion.span
                    layoutId="habitline-stack-active-ring"
                    transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                    className="absolute inset-0 rounded-[24px] ring-2 ring-plum-royal dark:ring-solar-gold pointer-events-none"
                  />
                )}
                <span
                  className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-bold tabular-nums ${stack.badgeBg}`}
                >
                  {stack.badge}
                </span>
                <span className="block text-xs sm:text-sm font-bold text-plum-deep dark:text-white mt-2 truncate">
                  {stack.title}
                </span>
                <span className="block text-xs text-zinc-600 dark:text-zinc-300 mt-0.5 truncate">
                  {stack.sub}
                </span>
              </motion.button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: DETAILED PRAYER MEEQAT, SUNNAH RAWATIB, QADAA & TASBIH SANCTUARY */}
      <div className={activeQuickSection === 'today' ? 'space-y-4 animate-fade-in' : 'hidden'}>
        <PrayerTimesBar
          todayLog={todayLog}
          userState={userState}
          onOpenLocationModal={onOpenLocationModal}
          onRewardToast={onRewardToast}
          onOpenSmartTasbih={onOpenSmartTasbih}
          externalTriggerPrayer={externalTriggerPrayer}
        />
      </div>

      {/* ============================================================ */}
      {/* TAB 2: STATIONS, COURSES & COPILOT (🧭 المحطات)               */}
      {/* ============================================================ */}
      {activeQuickSection === 'stations' && (
        <div id="section-roadmap" className="space-y-4 animate-fade-in">
          <Suspense
            fallback={
              <div className="space-y-4">
                <div className="h-56 rounded-[24px] opaline-glass motion-safe:animate-pulse" />
                <div className="h-44 rounded-[24px] opaline-glass motion-safe:animate-pulse" />
              </div>
            }
          >
            <DailyStationsRoadmap
              allStationIds={allStationIds}
              completedStations={completedStations}
              currentSuggestedStation={currentSuggestedStation}
              personaId={personaId}
              personaConfig={personaConfig}
              overrides={overrides}
              isAr={isAr}
              onSelectStation={onSelectStation}
              onOpenLifestyleModal={onOpenLifestyleModal}
            />

            <ActiveStudyCourseWidget
              onSelectStation={onSelectStation}
              onRewardToast={onRewardToast}
            />

            <AiBehavioralCopilotCard
              todayLog={todayLog}
              userState={userState}
              allDailyLogs={allDailyLogs}
              activeProfile={activeProfile}
              onRewardToast={onRewardToast}
              onStartSuggestedSprint={(_dur: number) => {
                onSelectStation('WORK_MICRO_SPRINT');
              }}
            />
          </Suspense>
        </div>
      )}

      {/* ============================================================ */}
      {/* TAB 3: SPIRITUAL SANCTUARY & AUDIO (🕌 المحراب)               */}
      {/* ============================================================ */}
      {activeQuickSection === 'spiritual' && (
        <div id="section-spiritual" className="space-y-4 animate-fade-in">
          {/* Tadabbur & Hadith Engine */}
          <Suspense
            fallback={
              <div className="h-56 rounded-[24px] opaline-glass motion-safe:animate-pulse" />
            }
          >
            <DailyTadabburCard
              onOpenModal={(item, tab) => onOpenTadabburModal?.(item, tab)}
              onToast={onRewardToast}
            />
          </Suspense>

          {/* Faith & Knowledge Audio Sanctuary */}
          <Suspense
            fallback={
              <div className="h-64 rounded-[24px] opaline-glass motion-safe:animate-pulse" />
            }
          >
            <GymFaithAudioPlayer
              onRewardToast={onRewardToast}
              onOpenFullModal={onOpenFaithAudio}
            />
          </Suspense>

          {/* Spiritual Devotions & Sunnah 4-Card Edition 3 Bento */}
          <div className="rounded-[24px] opaline-glass p-4 sm:p-6 space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2.5">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-plum-royal text-solar-gold flex items-center justify-center font-bold text-lg shrink-0 shadow-xs">
                  🕊️
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-plum-deep dark:text-zinc-100">
                    {isAr ? 'روضة الأذكار والسنن النبوية' : 'Spiritual Devotions & Sunnah Sanctuary'}
                  </h3>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    {isAr
                      ? 'أذكار الصباح والمساء، سورة الملك المنجية، صيام التطوع، ومحراب قيام الليل'
                      : 'Daily Adhkar, Surah Mulk, Sunnah Fasting, and Night Tahajjud'}
                  </p>
                </div>
              </div>
              <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-emerald-mist dark:bg-emerald-jewel/30 text-emerald-jewel dark:text-emerald-mist border border-emerald-jewel/25">
                ✨ {isAr ? 'زاد الروح اليومي' : 'Daily Sanctuary'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {/* Card 1: Adhkar (Solar Gold Soft) */}
              <div className="bg-solar-gold-soft/75 dark:bg-solar-gold/12 p-4 rounded-[22px] border border-solar-gold/35 dark:border-solar-gold/25 flex flex-col justify-between space-y-3">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="w-9 h-9 rounded-full bg-white/90 dark:bg-solar-gold/20 text-solar-gold-ink dark:text-solar-gold flex items-center justify-center shadow-2xs">
                      {isMorningTime ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                    </div>
                    <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-white/90 dark:bg-plum-deep/75 text-solar-gold-ink dark:text-solar-gold">
                      {(isMorningTime ? todayLog?.adhkarMorningDone : todayLog?.adhkarEveningDone)
                        ? isAr
                          ? 'مكتملة ✓'
                          : 'Done ✓'
                        : isMorningTime
                        ? isAr
                          ? 'الصباح'
                          : 'Morning'
                        : isAr
                        ? 'المساء'
                        : 'Evening'}
                    </span>
                  </div>
                  <h4 className="text-xs sm:text-sm font-bold text-plum-deep dark:text-white">
                    {isMorningTime
                      ? isAr
                        ? 'أذكار الصباح وحصن المسلم'
                        : 'Morning Adhkar'
                      : isAr
                      ? 'أذكار المساء وحصن المسلم'
                      : 'Evening Adhkar'}
                  </h4>
                </div>
                <button
                  type="button"
                  onClick={() => handleOpenAdhkar(isMorningTime ? 'morning' : 'evening')}
                  className="min-h-[44px] w-full py-2 px-3 rounded-full bg-plum-royal hover:bg-plum-deep dark:bg-solar-gold text-white dark:text-plum-deep font-bold text-xs cursor-pointer shadow-xs active:scale-95 transition-transform"
                >
                  {isAr ? 'قراءة الأذكار ☀️' : 'Read Adhkar'}
                </button>
              </div>

              {/* Card 2: Surah Al-Mulk (Plum Soft) */}
              <div className="bg-plum-soft/75 dark:bg-plum-royal/30 p-4 rounded-[22px] border border-plum-border dark:border-white/15 flex flex-col justify-between space-y-3">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="w-9 h-9 rounded-full bg-white/90 dark:bg-plum-royal/60 text-plum-royal dark:text-plum-soft flex items-center justify-center shadow-2xs">
                      <BookOpen className="w-4 h-4" />
                    </div>
                    <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-white/90 dark:bg-plum-deep/75 text-plum-royal dark:text-plum-soft tabular-nums">
                      {todayLog?.surahMulkDone ? (isAr ? 'تمت ✓' : 'Done ✓') : (isAr ? '30 آية' : '30 Verses')}
                    </span>
                  </div>
                  <h4 className="text-xs sm:text-sm font-bold text-plum-deep dark:text-white">
                    {isAr ? 'سورة الملك (المنجية)' : 'Surah Al-Mulk'}
                  </h4>
                </div>
                <button
                  type="button"
                  onClick={() => setIsHomeSurahMulkOpen(true)}
                  className="min-h-[44px] w-full py-2 px-3 rounded-full bg-plum-royal hover:bg-plum-deep dark:bg-plum-soft text-white dark:text-plum-deep font-bold text-xs cursor-pointer shadow-xs active:scale-95 transition-transform"
                >
                  {isAr ? 'تلاوة سورة الملك 🌙' : 'Recite Mulk'}
                </button>
              </div>

              {/* Card 3: Sunnah Fasting (Emerald Mist) */}
              <div className="bg-emerald-mist/75 dark:bg-emerald-jewel/20 p-4 rounded-[22px] border border-emerald-jewel/30 dark:border-emerald-mist/25 flex flex-col justify-between space-y-3">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="w-9 h-9 rounded-full bg-white/90 dark:bg-emerald-jewel/35 text-emerald-jewel dark:text-emerald-mist flex items-center justify-center shadow-2xs">
                      <Calendar className="w-4 h-4" />
                    </div>
                    <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-white/90 dark:bg-emerald-jewel/40 text-emerald-jewel dark:text-emerald-mist">
                      {todayLog?.fastingDone ? (isAr ? 'صائم 🤍' : 'Fasting') : (isAr ? 'سنة نبوية' : 'Sunnah')}
                    </span>
                  </div>
                  <h4 className="text-xs sm:text-sm font-bold text-plum-deep dark:text-white">
                    {isAr ? 'سُنن الصيام والأيام البيض' : 'Sunnah Fasting'}
                  </h4>
                </div>
                <button
                  type="button"
                  onClick={() => setIsFastingModalOpen(true)}
                  className="min-h-[44px] w-full py-2 px-3 rounded-full bg-emerald-jewel hover:bg-emerald-jewel/90 text-white font-bold text-xs cursor-pointer shadow-xs active:scale-95 transition-transform"
                >
                  {isAr ? 'جدول وتوثيق الصيام 🤍' : 'Fasting Schedule'}
                </button>
              </div>

              {/* Card 4: Qiyam & Nawafil (Opaline Canvas + Solar Gold Trim) */}
              <div className="bg-opaline-canvas dark:bg-white/[0.04] p-4 rounded-[22px] border border-plum-border dark:border-solar-gold/25 flex flex-col justify-between space-y-3">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="w-9 h-9 rounded-full bg-plum-soft dark:bg-solar-gold/20 text-plum-royal dark:text-solar-gold flex items-center justify-center shadow-2xs">
                      <Moon className="w-4 h-4" />
                    </div>
                    <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-solar-gold-soft dark:bg-solar-gold/20 text-solar-gold-ink dark:text-solar-gold">
                      {todayLog?.qiyamNightDone ? (isAr ? 'مسجل 🌟' : 'Logged') : (isAr ? 'قيام الليل' : 'Qiyam')}
                    </span>
                  </div>
                  <h4 className="text-xs sm:text-sm font-bold text-plum-deep dark:text-white">
                    {isAr ? 'قيام الليل والسنن الرواتب' : 'Qiyam & Nawafil Guide'}
                  </h4>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setNawafilModalTab('qiyam');
                    setIsNawafilModalOpen(true);
                  }}
                  className="min-h-[44px] w-full py-2 px-3 rounded-full bg-plum-royal hover:bg-plum-deep dark:bg-solar-gold text-white dark:text-plum-deep font-bold text-xs cursor-pointer shadow-xs active:scale-95 transition-transform"
                >
                  {isAr ? 'دليل القيام والسنن 🌌' : 'Open Nawafil Guide'}
                </button>
              </div>
            </div>
          </div>

          {/* Calendar Prayer Shield Integration (Royal Plum Cockpit Banner) */}
          {onOpenCalendarShield && (
            <div className="flex items-center justify-between p-4 rounded-[24px] plum-cockpit text-white text-xs">
              <div className="flex items-center gap-3 font-medium">
                <span className="w-9 h-9 rounded-2xl bg-white/10 border border-solar-gold/30 flex items-center justify-center text-lg shrink-0">🛡️</span>
                <div>
                  <span className="font-bold block text-xs sm:text-sm text-white">
                    {isAr ? 'درع الصلوات ومزامنة التقويم' : 'Calendar Prayer Shield'}
                  </span>
                  <span className="text-[11px] text-plum-soft/80">
                    {isAr ? 'فحص ملفات .ics لمنع تعارض الاجتماعات مع أوقات الصلاة' : 'Import .ics calendar to guard prayer buffers'}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={onOpenCalendarShield}
                className="min-h-[44px] px-4 py-2 rounded-full bg-emerald-mist hover:bg-white text-plum-deep font-bold text-xs shrink-0 cursor-pointer active:scale-95 transition-all"
              >
                {isAr ? 'فحص 📅' : 'Scan 📅'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* ============================================================ */}
      {/* TAB 4: LANGUAGES, WISDOM & HABIT LEARNING (🌱 نمو وثقافة)    */}
      {/* ============================================================ */}
      {activeQuickSection === 'growth' && (
        <div id="section-wisdom" className="space-y-4 animate-fade-in">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {/* Arabic Classical Poetry Card (Solar Gold Soft Opaline Card) */}
        <div className="opaline-glass bg-solar-gold-soft/65 dark:bg-solar-gold/10 rounded-[24px] border border-solar-gold/35 dark:border-solar-gold/25 p-5 sm:p-6 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-plum-royal text-solar-gold flex items-center justify-center font-bold shadow-xs shrink-0">
                  <Feather className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-plum-deep dark:text-zinc-100 font-serif">
                    {isAr ? 'ديوان الحكمة والشعر العربي' : 'Classical Arabic Poetry Diwan'}
                  </h3>
                  <span className="text-[11px] font-bold text-solar-gold-ink dark:text-solar-gold">
                    {isAr ? 'عيون الشعر التليد وتفكيك المفردات' : 'Odes, Vocabulary & Life Wisdom'}
                  </span>
                </div>
              </div>

              <span className="text-xs px-3 py-1 rounded-full bg-white/90 dark:bg-solar-gold/20 text-solar-gold-ink dark:text-solar-gold font-bold">
                📜 {isAr ? 'أصالة وبيان' : 'Classics'}
              </span>
            </div>

            <div className="p-3.5 rounded-2xl bg-white/85 dark:bg-plum-deep/75 border border-solar-gold/30 dark:border-white/10">
              <p dir="rtl" lang="ar" className="text-xs sm:text-sm text-plum-deep dark:text-zinc-100 leading-[2.2] font-quran tashkeel-text">
                «عَلى قَدْرِ أَهْلِ العَزْمِ تَأْتِي العَزائِمُ ... وَتَأْتِي عَلَى قَدْرِ الكِرامِ المَكارِمُ»
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              soundSynth.playTactileClick();
              haptic.vibrateLight();
              onOpenArabicPoetry?.();
            }}
            className="min-h-[44px] w-full py-2.5 px-4 rounded-full bg-plum-royal hover:bg-plum-deep dark:bg-solar-gold text-white dark:text-plum-deep font-bold text-xs flex items-center justify-center gap-2 shadow-sm transition-transform active:scale-95 cursor-pointer"
          >
            <span>📜</span>
            <span>{isAr ? 'تصفح ديوان الشعر والشرح اللغوي' : 'Open Poetry Diwan'}</span>
            <ChevronRight className="w-3.5 h-3.5 rtl:-scale-x-100" aria-hidden="true" />
          </button>
        </div>

        {/* Dynamic Daily Wisdom & Mental Models Card (Plum Soft Opaline Card) */}
        <div className="opaline-glass bg-plum-soft/65 dark:bg-plum-royal/25 rounded-[24px] border border-plum-border dark:border-white/15 p-5 sm:p-6 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-plum-royal text-solar-gold-soft flex items-center justify-center font-bold text-base shrink-0 shadow-xs">
                  <span>{dailyWisdom.icon}</span>
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm sm:text-base font-bold text-plum-deep dark:text-zinc-100">
                      {isAr ? 'حكمة ونموذج اليوم' : 'Daily Mental Model'}
                    </h3>
                    <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-white/90 dark:bg-plum-deep/75 text-plum-royal dark:text-solar-gold">
                      {dailyWisdom.categoryLabelAr}
                    </span>
                  </div>
                  <span className="text-[11px] font-bold text-plum-royal/85 dark:text-plum-soft">
                    {dailyWisdom.titleAr} ({dailyWisdom.titleEn})
                  </span>
                </div>
              </div>

              <span className="text-xs px-3 py-1 rounded-full bg-white/90 dark:bg-plum-deep/75 text-plum-royal dark:text-solar-gold font-bold">
                💡 {isAr ? 'متجدد يومياً' : 'Daily Fresh'}
              </span>
            </div>

            {/* Category Filter Pills on Dashboard */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 -mx-1 px-1">
              {[
                { id: 'all', label: isAr ? 'الكل' : 'All' },
                { id: 'mental_models', label: isAr ? 'تفكير' : 'Models' },
                { id: 'productivity_decisions', label: isAr ? 'إنتاجية' : 'Productivity' },
                { id: 'health_body', label: isAr ? 'صحة وجسد' : 'Health' },
                { id: 'psychology_relations', label: isAr ? 'علاقات' : 'Psychology' },
              ].map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    soundSynth.playTactileClick();
                    haptic.vibrateLight();
                    setWisdomCategory(c.id);
                  }}
                  className={`touch-target-y text-[11px] font-bold px-2.5 py-1.5 rounded-full whitespace-nowrap transition-colors cursor-pointer ${
                    wisdomCategory === c.id
                      ? 'bg-plum-royal text-white dark:bg-solar-gold dark:text-plum-deep'
                      : 'bg-white/85 dark:bg-white/10 text-plum-deep dark:text-zinc-200 border border-plum-border/60 dark:border-white/10'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>

            <p className="text-xs text-plum-deep dark:text-zinc-200 leading-relaxed font-medium bg-white/90 dark:bg-plum-deep/75 p-3 rounded-2xl border border-plum-border/70 dark:border-white/10">
              «{dailyWisdom.summaryAr}»
            </p>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                soundSynth.playTactileClick();
                haptic.vibrateLight();
                setIsReadMoreWisdomOpen(true);
              }}
              className="flex-1 min-h-[44px] py-2 px-3 rounded-full bg-plum-royal hover:bg-plum-deep dark:bg-solar-gold text-white dark:text-plum-deep font-bold text-xs flex items-center justify-center gap-1.5 shadow-xs transition-transform active:scale-95 cursor-pointer"
            >
              <span>📖</span>
              <span>{isAr ? 'اقرأ أكثر والشرح العملي' : 'Read Deep Dive'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundSynth.playTactileClick();
                haptic.vibrateLight();
                onOpenLifeWisdom?.();
              }}
              className="min-h-[44px] py-2 px-3.5 rounded-full bg-white/90 dark:bg-plum-deep/80 hover:bg-white text-plum-deep dark:text-zinc-200 font-bold text-xs border border-plum-border dark:border-white/15 transition-colors cursor-pointer shrink-0 inline-flex items-center gap-1"
              title={isAr ? 'فتح الخزانة الكاملة' : 'Open Vault'}
            >
              <span>{isAr ? 'الخزانة الكاملة' : 'All Vault'}</span>
              <ChevronRight className="w-3.5 h-3.5 rtl:-scale-x-100" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
      </div>
      )}

      {/* ============================================================ */}
      {/* 4.5. ADAPTIVE SPORTS & HABIT LEARNING BENTO                  */}
      {/* ============================================================ */}
      {activeQuickSection === 'growth' && (
        <div id="section-sports" className="scroll-mt-20">
      <div className="rounded-[24px] opaline-glass p-4 sm:p-6 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-plum-royal text-solar-gold flex items-center justify-center font-bold text-base shrink-0">
              <Activity className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm sm:text-base font-bold text-plum-deep dark:text-zinc-100">
                  {isAr ? 'برنامج اليوم الرياضي وتعلم العادات' : 'Adaptive Sports & Habit Learning'}
                </h3>
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-solar-gold-soft dark:bg-solar-gold/20 text-solar-gold-ink dark:text-solar-gold border border-solar-gold/30">
                  {isAr ? 'مرونة مطلقة' : '100% Flexible'}
                </span>
              </div>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                {isAr
                  ? 'يتعلم النظام من تكرار نشاطك عبر 1-3 أشهر، مع حريتك الكاملة في التحديد يومياً'
                  : 'AI learns weekly patterns over 1-3 months with full daily customization'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              soundSynth.playTactileClick();
              haptic.vibrateLight();
              setIsAnomalyModalOpen(true);
            }}
            className="min-h-[44px] px-3.5 py-2 rounded-full bg-emerald-mist dark:bg-emerald-jewel/30 hover:bg-emerald-mist/80 text-emerald-jewel dark:text-emerald-mist border border-emerald-jewel/25 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
            title={isAr ? 'توثيق ظرف طارئ وحماية الشعلة' : 'Log Anomaly & Protect Streak'}
          >
            <ShieldCheck className="w-4 h-4 text-emerald-jewel dark:text-emerald-mist" />
            <span>{isAr ? 'ظرف طارئ / حماية الشعلة 🛡️' : 'Log Anomaly / Shield 🛡️'}</span>
          </button>
        </div>

        {/* AI Habit Pattern Explanation Banner */}
        {learnedPattern && (
          <div className="p-3 rounded-2xl bg-solar-gold-soft/75 dark:bg-solar-gold/12 border border-solar-gold/35 text-xs text-plum-deep dark:text-solar-gold-soft flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="text-base">💡</span>
              <p className="font-medium text-[11px] sm:text-xs">
                {learnedPattern.explanationAr}
              </p>
            </div>
            <span className="text-[11px] font-mono font-bold tabular-nums px-2.5 py-0.5 rounded-full bg-white/85 dark:bg-plum-deep/75 text-solar-gold-ink dark:text-solar-gold shrink-0">
              دقة <bdi dir="ltr">{learnedPattern.confidence}%</bdi>
            </span>
          </div>
        )}

        {/* 1-Tap Sport Selector for Today */}
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-plum-deep dark:text-zinc-300 block">
            {isAr ? 'حدد نشاطك اليوم حسب رغبتك ومزاجك:' : 'Choose today\'s activity freely:'}
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {[
              { id: 'gym', cat: 'gym', labelAr: '🏋️ جيم وأوزان', labelEn: 'Gym & Weights' },
              { id: 'combat', cat: 'combat', labelAr: '🥊 ملاكمة وقتال', labelEn: 'Boxing & Combat' },
              { id: 'padel', cat: 'football', labelAr: '⚽ بادل / مباريات', labelEn: 'Padel / Football' },
              { id: 'fitness', cat: 'fitness_class', labelAr: '🔥 فيتنس مكثف', labelEn: 'HIIT & Fitness' },
              { id: 'rest', cat: 'mobility', labelAr: '🧘 راحة واستشفاء', labelEn: 'Active Rest' },
            ].map((sp) => {
              const isSelected = selectedSport === sp.id || selectedSport === sp.cat;
              return (
                <button
                  key={sp.id}
                  type="button"
                  onClick={() => handleSelectSportForToday(sp.id, sp.cat)}
                  className={`min-h-[44px] p-2.5 rounded-2xl border text-center transition-all cursor-pointer active:scale-95 ${
                    isSelected
                      ? 'bg-plum-royal dark:bg-solar-gold border-plum-royal dark:border-solar-gold text-white dark:text-plum-deep font-bold shadow-sm'
                      : 'bg-opaline-canvas dark:bg-white/5 border-plum-border/80 dark:border-white/10 text-plum-deep dark:text-zinc-200 hover:bg-solar-gold-soft/60 dark:hover:bg-white/10'
                  }`}
                >
                  <span className="text-xs block truncate">{isAr ? sp.labelAr : sp.labelEn}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
      </div>
      )}

      {/* ============================================================ */}
      {/* 5. DAILY VOCABULARY MASTERY BENTO (الحصيلة اللغوية اليومية) */}
      {/* ============================================================ */}
      {activeQuickSection === 'growth' && (
        <div id="section-languages" className="scroll-mt-20">
      <div className="rounded-[24px] opaline-glass p-4 sm:p-6 space-y-4">
        {/* Header: Title, Language Switcher & Stats */}
        <div className="flex items-center justify-between flex-wrap gap-2.5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-plum-royal text-plum-soft flex items-center justify-center font-bold text-lg shadow-xs shrink-0">
              <Globe className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm sm:text-base font-bold text-plum-deep dark:text-zinc-100 font-serif">
                  {isAr ? 'الحصيلة اللغوية اليومية' : 'Daily Language Mastery'}
                </h3>

                {/* Language Picker Dropdown Trigger */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      soundSynth.playTactileClick();
                      setIsLangDropdownOpen((prev) => !prev);
                    }}
                    className="touch-target-y inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-plum-soft dark:bg-plum-royal/40 text-plum-royal dark:text-plum-soft border border-plum-border dark:border-white/15 hover:opacity-90 transition-opacity cursor-pointer"
                  >
                    <span>{currentLangObj.flag}</span>
                    <span>{isAr ? currentLangObj.nameAr : currentLangObj.nameEn}</span>
                    <ChevronDown className="w-3 h-3 opacity-70" />
                  </button>

                  {/* Language Centered Popup Modal — Portaled to document.body */}
                  {isLangDropdownOpen && typeof document !== 'undefined' && createPortal(
                    <div
                      role="dialog"
                      aria-modal="true"
                      aria-label={isAr ? 'اختر لغة التعلم' : 'Select Target Language'}
                      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fade-in"
                      onClick={() => setIsLangDropdownOpen(false)}
                    >
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="w-full max-w-xs rounded-[24px] modal-surface border border-plum-border dark:border-white/15 shadow-2xl p-3.5 space-y-1.5 animate-scale-up"
                      >
                        <div className="flex items-center justify-between px-2 pb-1.5 border-b border-plum-border/60 dark:border-white/10">
                          <span className="text-xs font-bold text-plum-deep dark:text-zinc-100">
                            {isAr ? '🌍 اختر لغة التعلم' : '🌍 Select Target Language'}
                          </span>
                          <button
                            type="button"
                            onClick={() => setIsLangDropdownOpen(false)}
                            aria-label={isAr ? 'إغلاق' : 'Close'}
                            className="min-w-[44px] min-h-[44px] text-zinc-500 hover:text-plum-deep dark:hover:text-white flex items-center justify-center rounded-full cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                        {TARGET_LANGUAGES.map((tl) => (
                          <button
                            key={tl.code}
                            type="button"
                            onClick={() => {
                              soundSynth.playTactileClick();
                              haptic.vibrateLight();
                              setActiveLangCode(tl.code);
                              setIsLangDropdownOpen(false);
                            }}
                            className={`min-h-[44px] w-full px-3 py-2.5 rounded-xl text-xs font-bold flex items-center justify-between transition-colors cursor-pointer ${
                              activeLangCode === tl.code
                                ? 'bg-plum-royal text-white dark:bg-solar-gold dark:text-plum-deep shadow-xs'
                                : 'text-plum-deep dark:text-zinc-300 hover:bg-plum-soft/70 dark:hover:bg-white/10'
                            }`}
                          >
                            <span className="flex items-center gap-2.5">
                              <span className="text-base">{tl.flag}</span>
                              <span>{isAr ? tl.nameAr : tl.nameEn}</span>
                            </span>
                            {activeLangCode === tl.code && <CheckCircle2 className="w-4 h-4" />}
                          </button>
                        ))}
                      </div>
                    </div>,
                    document.body
                  )}
                </div>
              </div>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 font-medium mt-0.5 tabular-nums">
                {isAr
                  ? `الورد اليومي: ${homeLangWords.length} كلمات • نسبة الاستبقاء: ${fluencyProfile.retentionRate}% • متقن: ${fluencyProfile.totalMastered} كلمة`
                  : `Daily Quota: ${homeLangWords.length} words • Retention: ${fluencyProfile.retentionRate}% • Mastered: ${fluencyProfile.totalMastered} words`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="text-xs px-3 py-1 rounded-full bg-plum-soft dark:bg-plum-royal/40 text-plum-royal dark:text-plum-soft border border-plum-border dark:border-white/15 font-bold">
              {featuredWord?.level ? `${featuredWord.level} • ${featuredWord.partOfSpeech}` : 'A1 • المفردات'}
            </span>
          </div>
        </div>

        {/* CEFR Level Selector Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          <button
            type="button"
            onClick={() => {
              soundSynth.playTactileClick();
              haptic.vibrateLight();
              setSelectedBentoLevel('ALL');
            }}
            className={`touch-target-y px-3 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
              selectedBentoLevel === 'ALL'
                ? 'bg-plum-royal text-white dark:bg-solar-gold dark:text-plum-deep shadow-xs'
                : 'bg-plum-soft/65 hover:bg-plum-soft dark:bg-white/5 dark:hover:bg-white/10 text-plum-deep dark:text-zinc-300'
            }`}
          >
            <span>{isAr ? 'الكل' : 'All'}</span>
            <span className="text-[11px] opacity-75 ms-1.5 font-mono tabular-nums">({bentoLevelCounts.ALL || 0})</span>
          </button>
          {CEFR_LEVELS_INFO.map((lvl) => {
            const count = bentoLevelCounts[lvl.level] || 0;
            const isSelected = selectedBentoLevel === lvl.level;
            return (
              <button
                key={lvl.level}
                type="button"
                onClick={() => {
                  soundSynth.playTactileClick();
                  haptic.vibrateLight();
                  setSelectedBentoLevel(lvl.level);
                }}
                className={`touch-target-y px-3 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5 border ${
                  isSelected
                    ? 'bg-plum-royal border-plum-royal text-white dark:bg-solar-gold dark:border-solar-gold dark:text-plum-deep shadow-xs'
                    : 'bg-white/85 dark:bg-white/5 border-plum-border dark:border-white/10 text-plum-deep dark:text-zinc-300 hover:border-plum-royal/40'
                }`}
              >
                <span className="font-mono font-bold">{lvl.level}</span>
                <span className="text-[11px] font-medium">{isAr ? lvl.nameAr : lvl.nameEn}</span>
                <span className="text-[11px] opacity-75 font-mono tabular-nums">({count})</span>
              </button>
            );
          })}
        </div>

        {/* Featured Word Hero Glance (Edition 3 Opaline Plum Soft Card) */}
        {featuredWord && (
          <div className="bg-plum-soft/70 dark:bg-plum-royal/25 p-4 sm:p-5 rounded-[22px] border border-plum-border dark:border-white/15 flex flex-col gap-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="flex flex-col gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      soundSynth.playTactileClick();
                      haptic.vibrateLight();
                      setSpeechPlaying(true);
                      speechService.speak(featuredWord.word, currentLangObj.speechCode, 1.0);
                      setTimeout(() => setSpeechPlaying(false), 1200);
                    }}
                    aria-label={isAr ? 'استمع للنطق الأصلي' : 'Listen Native Pronunciation'}
                    className="w-11 h-11 rounded-2xl bg-plum-royal hover:bg-plum-deep text-white flex items-center justify-center shadow-md transition-transform active:scale-95 cursor-pointer"
                    title={isAr ? 'استمع للنطق الأصلي (1.0x)' : 'Listen Native Pronunciation (1.0x)'}
                  >
                    <Volume2 className={`w-5 h-5 ${speechPlaying ? 'animate-bounce' : ''}`} />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundSynth.playTactileClick();
                      haptic.vibrateLight();
                      setSpeechPlaying(true);
                      speechService.speak(featuredWord.word, currentLangObj.speechCode, 0.75);
                      setTimeout(() => setSpeechPlaying(false), 1600);
                    }}
                    className="touch-target-y px-2 py-0.5 rounded-full bg-white/90 dark:bg-plum-deep/80 border border-plum-border/70 dark:border-white/10 text-[11px] font-mono font-bold text-plum-royal dark:text-solar-gold hover:bg-white cursor-pointer text-center tabular-nums"
                    title={isAr ? 'نطق هادئ وبطيء' : 'Slow audio'}
                  >
                    0.75x 🐢
                  </button>
                </div>
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span dir="ltr" className="text-xl sm:text-2xl font-bold text-plum-deep dark:text-white font-serif">
                      {featuredWord.word}
                    </span>
                    <span className="font-mono text-xs text-zinc-600 dark:text-zinc-400">
                      {featuredWord.phonetic}
                    </span>
                    <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-mist dark:bg-emerald-jewel/35 text-emerald-jewel dark:text-emerald-mist">
                      {featuredWord.level}
                    </span>
                  </div>
                  <p className="text-sm font-bold text-emerald-jewel dark:text-emerald-mist font-sans">
                    {featuredWord.translationAr}
                  </p>
                </div>
              </div>

              {/* Context Sentence Preview */}
              <div className="max-w-md bg-white/90 dark:bg-plum-deep/80 p-3 rounded-2xl border border-plum-border/80 dark:border-white/15 text-xs space-y-1">
                <p dir="ltr" className="font-serif font-semibold text-plum-deep dark:text-zinc-100 text-start leading-relaxed">
                  “{featuredWord.contextSentence}”
                </p>
                <p className="text-emerald-jewel dark:text-emerald-mist font-sans text-start leading-relaxed font-medium">
                  «{featuredWord.contextSentenceAr}»
                </p>
              </div>
            </div>

            {/* Clickable Collocations Chips */}
            {featuredWord.collocations && featuredWord.collocations.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-plum-border/60 dark:border-white/10">
                <span className="text-[11px] font-bold text-zinc-600 dark:text-zinc-400 shrink-0">
                  {isAr ? '🔗 متلازمات شائعة:' : '🔗 Collocations:'}
                </span>
                {featuredWord.collocations.map((col, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      soundSynth.playTactileClick();
                      speechService.speak(col, currentLangObj.speechCode, 0.95);
                    }}
                    className="touch-target-y px-2.5 py-1 rounded-full bg-white/90 hover:bg-white dark:bg-plum-deep/75 text-plum-deep dark:text-plum-soft border border-plum-border/60 dark:border-white/10 text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-all active:scale-95"
                    title={isAr ? 'انقر للاستماع للنطق' : 'Click to listen'}
                  >
                    <span>{col}</span>
                    <Volume2 className="w-2.5 h-2.5 opacity-60" />
                  </button>
                ))}
              </div>
            )}

            {/* Memory Hook */}
            {featuredWord.mnemonicHook && (
              <div className="text-[11px] text-plum-deep dark:text-solar-gold-soft bg-solar-gold-soft/85 dark:bg-solar-gold/15 px-3 py-2 rounded-2xl border border-solar-gold/35 flex items-start gap-2">
                <span className="text-sm shrink-0">🧠</span>
                <div>
                  <span className="font-bold block text-[11px] text-solar-gold-ink dark:text-solar-gold">
                    {isAr ? 'خطاف الذاكرة الصوري للربط الذهني:' : 'Visual Mnemonic Hook:'}
                  </span>
                  <span>{featuredWord.mnemonicHook}</span>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Two High-Impact Art-Directed Action Launchers */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          {/* 1. Daily Words Quiz */}
          <button
            type="button"
            onClick={() => {
              soundSynth.playCompletionChime();
              haptic.vibrateLight();
              setIsHomeQuizOpen(true);
            }}
            className="min-h-[48px] w-full py-3.5 px-4 rounded-full bg-emerald-jewel hover:bg-emerald-jewel/90 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md transition-all active:scale-[0.98] cursor-pointer"
          >
            <span className="text-base">🎯</span>
            <span>{isAr ? 'اختبار الكلمات اليومي' : 'Daily Vocab Quiz'}</span>
          </button>

          {/* 2. Flashcards & Training Lab */}
          <button
            type="button"
            onClick={() => {
              soundSynth.playTactileClick();
              haptic.vibrateLight();
              setIsLanguageMovesOpen(true);
            }}
            className="min-h-[48px] w-full py-3.5 px-4 rounded-full bg-plum-royal hover:bg-plum-deep dark:bg-solar-gold text-white dark:text-plum-deep font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-sm transition-all active:scale-[0.98] cursor-pointer"
          >
            <span className="text-base">🎴</span>
            <span>{isAr ? 'عرض البطاقات والتدريب' : 'Flashcards & Moves Lab'}</span>
            <ChevronRight className="w-4 h-4 rtl:-scale-x-100" aria-hidden="true" />
          </button>
        </div>

        {/* Custom Decks Import / Export Launcher (OPP-0103) */}
        {onOpenCustomDeck && (
          <div className="pt-1">
            <button
              type="button"
              onClick={() => {
                soundSynth.playTactileClick();
                haptic.vibrateLight();
                onOpenCustomDeck();
              }}
              className="min-h-[44px] w-full py-2.5 px-3 rounded-full bg-plum-soft/80 dark:bg-plum-royal/35 hover:bg-plum-soft dark:hover:bg-plum-royal/50 text-plum-royal dark:text-plum-soft border border-plum-border dark:border-white/15 font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              <span>📥</span>
              <span>{isAr ? 'استيراد حزم وبطاقات مخصصة (CSV / Anki / JSON) ✨' : 'Import Custom Decks & Cards (CSV / Anki / JSON) ✨'}</span>
            </button>
          </div>
        )}
      </div>
      </div>
      )}

      {/* ============================================================ */}
      {/* 6. 24-HOUR CIRCADIAN TIMELINE & GUIDANCE                     */}
      {/* ============================================================ */}
      {activeQuickSection === 'stations' && (
        <div id="section-circadian" className="scroll-mt-20">
      <div className="rounded-[24px] opaline-glass p-4 sm:p-6 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-plum-royal text-solar-gold flex items-center justify-center font-bold text-base shrink-0">
            ☀️
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-bold text-plum-deep dark:text-zinc-100">
              {isAr ? 'الإيقاع الحيوي ومسار اليوم' : 'Circadian Timeline & Guidance'}
            </h3>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
              {isAr ? 'حركة الشمس والقمر وتوزيع محطات اليوم على مدار 24 ساعة' : 'Sun/Moon cycle & 24-hour station allocation'}
            </p>
          </div>
        </div>

        <div className="space-y-4 pt-1">
          <Suspense
            fallback={
              <div className="h-52 rounded-[24px] opaline-glass motion-safe:animate-pulse" />
            }
          >
            <DailyCircadianTimeline
              todayLog={todayLog}
              userState={userState}
              onSelectStation={onSelectStation}
              onOpenSleepRest={onOpenSleepRest}
              onOpenNawafilModal={() => {
                soundSynth.playTactileClick();
                haptic.vibrateLight();
                setNawafilModalTab('qiyam');
                setIsNawafilModalOpen(true);
              }}
            />

            <SmartAmbientNudgeCard
              todayLog={todayLog}
              userState={userState}
              dailyLogs={allDailyLogs}
              onSelectStation={onSelectStation}
              onOpenSleepRest={onOpenSleepRest}
              onStartSuggestedSprint={(_dur: number) => {
                onSelectStation('WORK_MICRO_SPRINT');
              }}
              onRewardToast={onRewardToast}
            />
          </Suspense>
        </div>
      </div>
      </div>
      )}


      <EditHabitsSheet
        isOpen={isEditHabitsOpen}
        onClose={() => setIsEditHabitsOpen(false)}
        isAr={isAr}
        selectedHabits={visibleRoutineHabits}
        onChange={handleSaveHomeRoutineHabits}
      />

      {typeof document !== 'undefined' &&
        createPortal(
          <>
            {/* Deep-Dive Read More Wisdom Modal */}
            {isReadMoreWisdomOpen && (
              <div
                role="dialog"
                aria-modal="true"
                aria-label={dailyWisdom.titleAr}
                className="fixed inset-0 z-[90] flex items-center justify-center p-3 sm:p-5 bg-black/70 backdrop-blur-md animate-in fade-in duration-200"
                onClick={() => setIsReadMoreWisdomOpen(false)}
              >
                <div
                  className="w-full max-w-lg modal-surface border border-plum-border dark:border-white/15 rounded-[28px] overflow-hidden max-h-[90dvh] flex flex-col shadow-2xl animate-in zoom-in-95 duration-200"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="plum-cockpit text-white p-5 border-b border-white/10 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-2xl bg-white/10 border border-solar-gold/30 flex items-center justify-center text-2xl shrink-0">
                        {dailyWisdom.icon}
                      </div>
                      <div>
                        <span className="inline-block px-2.5 py-0.5 rounded-full bg-solar-gold/20 text-solar-gold-soft border border-solar-gold/35 text-[11px] font-bold mb-0.5">
                          {dailyWisdom.categoryLabelAr}
                        </span>
                        <h3 className="text-base font-bold text-white">
                          {dailyWisdom.titleAr}
                        </h3>
                        <span className="text-xs font-mono text-plum-soft/80">
                          {dailyWisdom.titleEn}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsReadMoreWisdomOpen(false)}
                      aria-label={isAr ? 'إغلاق' : 'Close'}
                      className="min-w-[44px] min-h-[44px] rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="p-5 sm:p-6 space-y-3.5 text-xs leading-relaxed overflow-y-auto overscroll-contain">
                    <div className="p-3.5 rounded-[20px] bg-plum-soft/80 dark:bg-plum-royal/30 border border-plum-border dark:border-white/15 text-plum-deep dark:text-plum-soft font-bold text-xs sm:text-sm">
                      «{dailyWisdom.summaryAr}»
                    </div>

                    <div className="space-y-1.5 p-4 rounded-[20px] opaline-glass">
                      <h4 className="font-bold text-plum-deep dark:text-zinc-100 flex items-center gap-1.5 text-xs sm:text-sm">
                        <span>🧠</span>
                        <span>{isAr ? 'الخلفية العلمية والشرح' : 'Scientific Explanation'}</span>
                      </h4>
                      <p className="text-zinc-700 dark:text-zinc-300 leading-relaxed">
                        {dailyWisdom.detailedExplanationAr}
                      </p>
                    </div>

                    <div className="space-y-1.5 p-4 rounded-[20px] bg-emerald-mist/80 dark:bg-emerald-jewel/20 border border-emerald-jewel/30 dark:border-emerald-mist/25">
                      <h4 className="font-bold text-emerald-jewel dark:text-emerald-mist flex items-center gap-1.5 text-xs sm:text-sm">
                        <span>📌</span>
                        <span>{isAr ? 'الخطوة العملية المباشرة' : 'Practical Action'}</span>
                      </h4>
                      <p className="text-plum-deep dark:text-emerald-mist/90 font-medium leading-relaxed">
                        {dailyWisdom.practicalActionAr}
                      </p>
                    </div>

                    {dailyWisdom.realLifeExampleAr && (
                      <div className="space-y-1.5 p-4 rounded-[20px] bg-solar-gold-soft/80 dark:bg-solar-gold/15 border border-solar-gold/35 dark:border-solar-gold/25">
                        <h4 className="font-bold text-solar-gold-ink dark:text-solar-gold flex items-center gap-1.5 text-xs sm:text-sm">
                          <span>💡</span>
                          <span>{isAr ? 'مثال واقعي تطبيقي' : 'Real-Life Example'}</span>
                        </h4>
                        <p className="text-plum-deep dark:text-solar-gold-soft/90 leading-relaxed">
                          {dailyWisdom.realLifeExampleAr}
                        </p>
                      </div>
                    )}

                    <div className="flex items-center gap-2.5 pt-2">
                      <button
                        type="button"
                        onClick={() => {
                          soundSynth.playTactileClick();
                          haptic.vibrateLight();
                          const txt = `💡 ${dailyWisdom.titleAr} (${dailyWisdom.titleEn})\n\n«${dailyWisdom.summaryAr}»\n\n📌 الخطوة العملية: ${dailyWisdom.practicalActionAr}`;
                          navigator.clipboard.writeText(txt);
                          onRewardToast(isAr ? '📋 تم نسخ النموذج بنجاح!' : 'Copied to clipboard!');
                        }}
                        className="min-h-[44px] flex-1 py-3 rounded-full bg-emerald-jewel hover:bg-emerald-jewel/90 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-md transition-transform active:scale-95 cursor-pointer"
                      >
                        <span>📋</span>
                        <span>{isAr ? 'نسخ الحكمة' : 'Copy Wisdom'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsReadMoreWisdomOpen(false)}
                        className="min-h-[44px] py-3 px-5 rounded-full opaline-glass border border-plum-border dark:border-white/15 text-plum-deep dark:text-zinc-200 font-bold text-xs transition-colors cursor-pointer"
                      >
                        {isAr ? 'إغلاق' : 'Close'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* 1-Tap Quick Work & Workout Schedule + Active Station Override Modal */}
            {isQuickScheduleOpen && (
              <div
                role="dialog"
                aria-modal="true"
                aria-label={isAr ? 'مواعيدي والجدول اليومي' : 'My Schedule & Active Mode'}
                className="fixed inset-0 z-[90] flex items-center justify-center p-3 sm:p-5 bg-black/75 backdrop-blur-md animate-in fade-in duration-200"
                onClick={() => setIsQuickScheduleOpen(false)}
              >
                <div
                  className="w-full max-w-lg modal-surface border border-plum-border dark:border-white/15 rounded-[28px] overflow-hidden max-h-[90dvh] flex flex-col shadow-2xl animate-in zoom-in-95 duration-200"
                  onClick={(e) => e.stopPropagation()}
                >
                  {/* Header */}
                  <div className="plum-cockpit text-white p-5 border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-2xl bg-solar-gold/20 border border-solar-gold/35 flex items-center justify-center text-2xl shrink-0">
                        ⏰
                      </div>
                      <div>
                        <h3 className="text-base font-bold text-white">
                          {isAr ? 'مواعيدي والجدول اليومي والوضع الحالي' : 'My Schedule, Appointments & Active Mode'}
                        </h3>
                        <p className="text-[11px] text-plum-soft/80">
                          {isAr
                            ? 'افتح مفكرة مواعيدك ومناسباتك أو خصّص ساعات عملك ورياضتك بضغطة واحدة'
                            : 'Open your appointments journal or customize your work & workout hours'}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsQuickScheduleOpen(false)}
                      aria-label={isAr ? 'إغلاق' : 'Close'}
                      className="min-w-[44px] min-h-[44px] rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="p-4 sm:p-5 space-y-4 overflow-y-auto overscroll-contain text-xs">
                    {/* 0. Direct 1-Tap Gateway to Daily Appointments, Occasions & Gift Prep */}
                    <div className="p-3.5 rounded-[20px] bg-solar-gold-soft/80 dark:bg-solar-gold/15 border border-solar-gold/45 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <span className="font-bold text-plum-deep dark:text-white block text-xs sm:text-sm">
                          {isAr ? '📅 مفكرة المواعيد والمناسبات والهدايا' : '📅 Appointments, Occasions & Gift Prep'}
                        </span>
                        <span className="text-[11px] text-zinc-600 dark:text-zinc-300 block mt-0.5">
                          {isAr
                            ? 'سجّل مواعيد الشغل، الخروجات، الأطباء، والمناسبات مع تذكير التحضير قبلها'
                            : 'Manage dated appointments, outings, and pre-event reminders'}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          soundSynth.playTactileClick();
                          haptic.vibrateLight();
                          setIsQuickScheduleOpen(false);
                          setIsSmartAppointmentsOpen(true);
                        }}
                        className="min-h-[44px] px-3.5 py-2 rounded-2xl bg-emerald-jewel hover:bg-emerald-jewel/90 text-white font-bold text-xs shrink-0 cursor-pointer shadow-sm active:scale-95 transition-transform inline-flex items-center gap-1"
                      >
                        <span>{isAr ? 'فتح المفكرة' : 'Open'}</span>
                        <ChevronRight className="w-3.5 h-3.5 rtl:-scale-x-100" aria-hidden="true" />
                      </button>
                    </div>

                    {/* 1. Instant Manual Station Mode Switcher */}
                    <div className="p-4 rounded-[20px] bg-emerald-mist/75 dark:bg-emerald-jewel/20 border border-emerald-jewel/30 dark:border-emerald-mist/25 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-plum-deep dark:text-white text-xs sm:text-sm">
                          {isAr ? '⚡ ما هو وضعك الحالي الآن؟ (تبديل فوري)' : '⚡ What is your mode right now?'}
                        </span>
                        {activeManualOverride && (
                          <button
                            type="button"
                            onClick={() =>
                              handleSaveScheduleConfig({
                                manualStationOverride: undefined,
                              })
                            }
                            className="touch-target-y text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-white/90 dark:bg-plum-deep/80 text-emerald-jewel dark:text-emerald-mist cursor-pointer"
                          >
                            {isAr ? 'إعادة للوضع التلقائي 🔄' : 'Auto Mode 🔄'}
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        {[
                          {
                            id: 'WORK_MICRO_SPRINT' as StationId,
                            label: isAr ? '💼 أنا في العمل / المذاكرة الآن' : '💼 At Work / Studying Now',
                          },
                          {
                            id: 'GYM_ANCHOR' as StationId,
                            label: isAr ? '🏋️ وقت الرياضة والنشاط الآن' : '🏋️ Workout Time Now',
                          },
                          {
                            id: 'COMMUTE_MORNING' as StationId,
                            label: isAr ? '🌅 ورد الصباح والقرآن' : '🌅 Morning Wird',
                          },
                          {
                            id: 'EVENING_SPRINT' as StationId,
                            label: isAr ? '💻 شوط المساء والتعلم' : '💻 Evening Sprint',
                          },
                        ].map((mode) => {
                          const isCurrent = currentSuggestedStation.id === mode.id;
                          return (
                            <button
                              key={mode.id}
                              type="button"
                              onClick={async () => {
                                await handleSaveScheduleConfig({
                                  manualStationOverride: {
                                    stationId: mode.id,
                                    date: todayBioDate,
                                  },
                                });
                                setIsQuickScheduleOpen(false);
                              }}
                              className={`min-h-[44px] p-2.5 rounded-2xl border text-start font-bold transition-all cursor-pointer active:scale-95 ${
                                isCurrent
                                  ? 'bg-plum-royal text-white dark:bg-solar-gold dark:text-plum-deep border-transparent shadow-sm'
                                  : 'bg-white/90 dark:bg-plum-deep/75 text-plum-deep dark:text-zinc-200 border-emerald-jewel/25 dark:border-white/15'
                              }`}
                            >
                              {mode.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* 2. Work Start & End Hours */}
                    <div className="p-4 rounded-[20px] bg-plum-soft/75 dark:bg-plum-royal/25 border border-plum-border dark:border-white/15 space-y-3">
                      <span className="font-bold text-plum-deep dark:text-white block text-xs sm:text-sm">
                        {isAr ? '💼 مواعيد ساعات العمل أو الدراسة الرسمية:' : '💼 Official Work / Study Hours:'}
                      </span>

                      <div>
                        <label className="block text-[11px] font-bold text-plum-royal dark:text-zinc-300 mb-1.5">
                          {isAr ? 'بداية العمل:' : 'Work Starts:'}
                        </label>
                        <div className="grid grid-cols-5 gap-1.5">
                          {[
                            { h: 7, l: '7 ص' },
                            { h: 8, l: '8 ص' },
                            { h: 9, l: '9 ص' },
                            { h: 10, l: '10 ص' },
                            { h: 11, l: '11 ص' },
                          ].map((opt) => (
                            <button
                              key={opt.h}
                              type="button"
                              onClick={() => handleSaveScheduleConfig({ workStartHour: opt.h })}
                              className={`min-h-[44px] py-2 rounded-xl font-bold tabular-nums transition-all cursor-pointer ${
                                userWorkStartHour === opt.h
                                  ? 'bg-plum-royal text-white dark:bg-solar-gold dark:text-plum-deep shadow-xs'
                                  : 'bg-white/90 dark:bg-plum-deep/75 text-plum-deep dark:text-zinc-300 border border-plum-border dark:border-white/15'
                              }`}
                            >
                              {opt.l}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-plum-royal dark:text-zinc-300 mb-1.5">
                          {isAr ? 'نهاية العمل (لن يزعجك التطبيق بالرياضة قبل هذا الوقت):' : 'Work Ends:'}
                        </label>
                        <div className="grid grid-cols-6 gap-1.5">
                          {[
                            { h: 14, l: '2 م' },
                            { h: 15, l: '3 م' },
                            { h: 16, l: '4 م' },
                            { h: 17, l: '5 م' },
                            { h: 18, l: '6 م' },
                            { h: 19, l: '7 م' },
                          ].map((opt) => (
                            <button
                              key={opt.h}
                              type="button"
                              onClick={() => {
                                const nextWorkout =
                                  userWorkoutStartHour >= userWorkStartHour && userWorkoutStartHour < opt.h
                                    ? Math.min(21, opt.h + 1)
                                    : userWorkoutStartHour;
                                handleSaveScheduleConfig({
                                  workEndHour: opt.h,
                                  workoutStartHour: nextWorkout,
                                });
                              }}
                              className={`min-h-[44px] py-2 rounded-xl font-bold tabular-nums transition-all cursor-pointer ${
                                userWorkEndHour === opt.h
                                  ? 'bg-plum-royal text-white dark:bg-solar-gold dark:text-plum-deep shadow-xs'
                                  : 'bg-white/90 dark:bg-plum-deep/75 text-plum-deep dark:text-zinc-300 border border-plum-border dark:border-white/15'
                              }`}
                            >
                              {opt.l}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* 3. Preferred Workout Hour */}
                    <div className="p-4 rounded-[20px] bg-solar-gold-soft/75 dark:bg-solar-gold/12 border border-solar-gold/35 dark:border-solar-gold/25 space-y-2.5">
                      <span className="font-bold text-plum-deep dark:text-white block text-xs sm:text-sm">
                        {isAr ? '🏋️ الموعد اليومي المفضل للرياضة:' : '🏋️ Preferred Daily Workout Time:'}
                      </span>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {[
                          { h: 6, l: isAr ? '🌅 صباحاً (6:00 ص)' : '🌅 Morning (6 AM)' },
                          { h: 17, l: isAr ? '🌤️ عصراً (5:00 م)' : '🌤️ 5:00 PM' },
                          { h: 18, l: isAr ? '🌇 بعد العمل (6:00 م)' : '🌇 6:00 PM' },
                          { h: 19, l: isAr ? '🌆 المغرب (7:00 م)' : '🌆 7:00 PM' },
                          { h: 20, l: isAr ? '🌙 مساءً (8:00 م)' : '🌙 8:00 PM' },
                          { h: -1, l: isAr ? '☕ بدون رياضة / راحة' : '☕ Rest / No Gym' },
                        ].map((opt) => (
                          <button
                            key={opt.h}
                            type="button"
                            onClick={() =>
                              handleSaveScheduleConfig({
                                workoutStartHour: opt.h,
                                workoutPreference: opt.h === -1 ? 'none_rest' : (routineAns?.workoutPreference === 'none_rest' ? 'gym_iron' : (routineAns?.workoutPreference || 'gym_iron')),
                              })
                            }
                            className={`min-h-[44px] py-2 px-2.5 rounded-xl font-bold tabular-nums transition-all cursor-pointer ${
                              userWorkoutStartHour === opt.h
                                ? 'bg-plum-royal text-white dark:bg-solar-gold dark:text-plum-deep shadow-xs'
                                : 'bg-white/90 dark:bg-plum-deep/75 text-plum-deep dark:text-zinc-300 border border-solar-gold/30 dark:border-white/15'
                            }`}
                          >
                            {opt.l}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Footer Actions */}
                    <div className="flex items-center justify-between gap-2.5 pt-1">
                      {onOpenLifestyleModal && (
                        <button
                          type="button"
                          onClick={() => {
                            setIsQuickScheduleOpen(false);
                            onOpenLifestyleModal();
                          }}
                          className="min-h-[44px] px-4 py-2.5 rounded-full opaline-glass border border-plum-border dark:border-white/15 text-plum-deep dark:text-zinc-200 font-bold text-xs cursor-pointer"
                        >
                          {isAr ? 'تخصيص المحطات المتقدم ⚙️' : 'Advanced Stations ⚙️'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setIsQuickScheduleOpen(false)}
                        className="min-h-[44px] ms-auto px-6 py-2.5 rounded-full bg-emerald-jewel hover:bg-emerald-jewel/90 text-white font-bold text-xs shadow-md cursor-pointer active:scale-95 transition-transform"
                      >
                        {isAr ? 'تم الحفظ ✓' : 'Done ✓'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Lazy Dashboard Modals (mounted & chunk-loaded only when opened) */}
            <ErrorBoundary
              isModal
              resetKey={[
                isAnomalyModalOpen,
                isAdhkarModalOpen,
                isHomeSurahMulkOpen,
                isFastingModalOpen,
                isNawafilModalOpen,
                isWeeklyReportOpen,
                isFridayModalOpen,
                isHomeQuizOpen,
                isLanguageMovesOpen,
                isFlexibleQuranOpen,
                isChessLabOpen,
                isBookSanctuaryOpen,
                isSmartAppointmentsOpen,
              ].join(',')}
              onReset={() => {
                setIsAnomalyModalOpen(false);
                setIsAdhkarModalOpen(false);
                setIsHomeSurahMulkOpen(false);
                setIsFastingModalOpen(false);
                setIsNawafilModalOpen(false);
                setIsWeeklyReportOpen(false);
                setIsFridayModalOpen(false);
                setIsHomeQuizOpen(false);
                setIsLanguageMovesOpen(false);
                setIsFlexibleQuranOpen(false);
                setIsChessLabOpen(false);
                setIsBookSanctuaryOpen(false);
                setIsSmartAppointmentsOpen(false);
              }}
              fallbackTitle={isAr ? 'تنبيه مؤقت في النوافذ المنبثقة' : 'Temporary alert in modal window'}
            >
              <Suspense fallback={<ModalLoadingFallback isAr={isAr} />}>
                {isAnomalyModalOpen && (
                  <ScheduleAnomalyModal
                    isOpen={isAnomalyModalOpen}
                    onClose={() => setIsAnomalyModalOpen(false)}
                    expectedSport={selectedSport}
                    onLogged={(_record) => {
                      onRewardToast(
                        isAr
                          ? '🛡️ تم توثيق ظرفك وحماية شعلتك بنسبة 100% دون أي عقوبة!'
                          : '🛡️ Anomaly logged. Your streak is 100% protected!'
                      );
                    }}
                  />
                )}

                {!onOpenAdhkarModal && isAdhkarModalOpen && (
                  <MorningEveningAdhkarModal
                    isOpen={isAdhkarModalOpen}
                    onClose={() => setIsAdhkarModalOpen(false)}
                    initialMode={adhkarMode}
                    isCompleted={adhkarMode === 'morning' ? todayLog?.adhkarMorningDone : todayLog?.adhkarEveningDone}
                    onRewardToast={onRewardToast}
                  />
                )}

                {isHomeSurahMulkOpen && (
                  <SurahMulkModal
                    isOpen={isHomeSurahMulkOpen}
                    onClose={() => setIsHomeSurahMulkOpen(false)}
                    isCompleted={todayLog?.surahMulkDone}
                    onRewardToast={onRewardToast}
                  />
                )}

                {isFastingModalOpen && (
                  <FastingReminderModal
                    isOpen={isFastingModalOpen}
                    onClose={() => setIsFastingModalOpen(false)}
                    isFastingToday={todayLog?.fastingDone}
                    onRewardToast={onRewardToast}
                  />
                )}

                {isNawafilModalOpen && (
                  <NawafilGuideModal
                    isOpen={isNawafilModalOpen}
                    onClose={() => setIsNawafilModalOpen(false)}
                    initialTab={nawafilModalTab}
                    todayLog={todayLog}
                    onRewardToast={onRewardToast}
                  />
                )}

                {isWeeklyReportOpen && (
                  <WeeklyBarakahReportModal
                    isOpen={isWeeklyReportOpen}
                    onClose={() => setIsWeeklyReportOpen(false)}
                    userState={userState}
                    dailyLogs={allDailyLogs || []}
                    todayLog={todayLog}
                  />
                )}

                {isFridayModalOpen && (
                  <FridayKahfModal
                    isOpen={isFridayModalOpen}
                    onClose={() => setIsFridayModalOpen(false)}
                    isCompleted={todayLog?.surahKahfDone}
                    onRewardToast={onRewardToast}
                  />
                )}

                {isHomeQuizOpen && (
                  <LanguageQuizModal
                    isOpen={isHomeQuizOpen}
                    onClose={() => {
                      setIsHomeQuizOpen(false);
                      setLangStats(spacedRepetition.getStats());
                    }}
                    words={homeLangWords}
                    speechCode={currentLangObj.speechCode}
                    initialLevel={selectedBentoLevel}
                    onCompleted={(_score, _total) => {
                      setLangStats(spacedRepetition.getStats());
                      if (onRewardToast) {
                        onRewardToast(
                          isAr
                            ? `🏆 أحسنت! أتممت اختبار الكلمات اليومي بنجاح (+20 XP)!`
                            : `🏆 Great job! Quiz completed (+20 XP)!`
                        );
                      }
                    }}
                  />
                )}

                {isLanguageMovesOpen && (
                  <LanguageMovesModal
                    isOpen={isLanguageMovesOpen}
                    onClose={() => {
                      setIsLanguageMovesOpen(false);
                      setLangStats(spacedRepetition.getStats());
                    }}
                    words={homeLangWords}
                    speechCode={currentLangObj.speechCode}
                    isAr={isAr}
                    languageName={currentLangObj.nameAr}
                    initialMove="flashcards"
                    initialLevel={selectedBentoLevel}
                  />
                )}

                {!onOpenQuranTracker && isFlexibleQuranOpen && (
                  <FlexibleQuranTrackerModal
                    isOpen={isFlexibleQuranOpen}
                    onClose={() => setIsFlexibleQuranOpen(false)}
                    quranProgress={quranProgress}
                    onRewardToast={onRewardToast}
                    todayLog={todayLog}
                  />
                )}

                {isChessLabOpen && (
                  <ChessTacticalLabModal
                    isOpen={isChessLabOpen}
                    onClose={() => setIsChessLabOpen(false)}
                    isAr={isAr}
                    onRewardToast={onRewardToast}
                  />
                )}

                {isBookSanctuaryOpen && (
                  <BookReadingSanctuaryModal
                    isOpen={isBookSanctuaryOpen}
                    onClose={() => setIsBookSanctuaryOpen(false)}
                    isAr={isAr}
                    onRewardToast={onRewardToast}
                  />
                )}

                {isSmartAppointmentsOpen && (
                  <SmartAppointmentsModal
                    isOpen={isSmartAppointmentsOpen}
                    onClose={() => setIsSmartAppointmentsOpen(false)}
                    onRewardToast={onRewardToast}
                  />
                )}
              </Suspense>
            </ErrorBoundary>
          </>,
          document.body
        )}
    </div>
  );
};
