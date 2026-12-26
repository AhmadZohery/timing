import React, { useState, useEffect, useMemo, Suspense } from 'react';
import { createPortal } from 'react-dom';
import confetti from 'canvas-confetti';
import {
  CheckCircle2,
  MapPin,
  ChevronDown,
  Navigation,
  Volume2,
  VolumeX,
  BellRing,
  BookOpen,
  Copy,
  Check,
  RotateCcw,
} from 'lucide-react';
import {
  calculatePrayerTimes,
  getNextPrayer,
  formatPrayerTime,
  calculateNightIntervals,
  getLocalDayKey,
  dateFromLocalDayKey,
  getOnlinePrayerSyncSessionKey,
  PRESET_CITIES,
  detectDefaultCityFromTimezone,
  resolveLocationFromCoordinates,
  type CalculatedPrayerTimes,
  type NightIntervals,
} from '../../utils/prayerCalculator';
import {
  awardPrayerPoints,
  getBiologicalDate,
  upsertDailyLog,
  type PrayerSunnahDetails,
} from '../../utils/gamification';
import { soundSynth } from '../../services/soundSynthesizer';
import { haptic } from '../../services/vibrationService';
import { db } from '../../db/db';
import { useTranslation } from '../../i18n/LanguageContext';
import type { DailyLog, PrayerName, UserState } from '../../types';
import { checkIsFridaySalawatWindow, type TasbihPresetId } from '../../utils/tasbihEngine';
import { fetchAladhanPrayerTimings, hasSavedPrayerLocation } from '../../services/onlinePrayerService';
import { MUADHIN_OPTIONS } from '../../utils/prayerCalculator';
import type { NafilaTab } from './NawafilGuideModal';
import { lazyWithRetry } from '../../utils/lazyWithRetry';
import { ModalLoadingFallback } from '../common/ModalLoadingFallback';
import { notify } from '../../ui/toast';

const NawafilGuideModal = lazyWithRetry(
  () => import('./NawafilGuideModal').then((m) => ({ default: m.NawafilGuideModal })),
  'NawafilGuideModal'
);
const QadaaPrayerTracker = lazyWithRetry(
  () => import('./QadaaPrayerTracker').then((m) => ({ default: m.QadaaPrayerTracker })),
  'QadaaPrayerTracker'
);
import { useOverlayStackSync } from '../../services/modalStore';

interface CelestialTheme {
  celestialIcon: string;
  virtueAr: string;
  virtueEn: string;
  badgeAr?: string;
  badgeEn?: string;
  gradientDark: string;
  gradientLight: string;
  borderDark: string;
  borderLight: string;
  accentText: string;
  accentGlow: string;
}

const CELESTIAL_THEMES: Record<PrayerName, CelestialTheme> = {
  fajr: {
    celestialIcon: '🌄',
    virtueAr: 'ركعتا الفجر خيرٌ من الدنيا وما فيها',
    virtueEn: 'Fajr sunnah is better than the world',
    badgeAr: 'أعلى أجر 👑',
    badgeEn: 'Top XP 👑',
    gradientDark: 'from-plum-deep via-plum-royal/85 to-plum-deep',
    gradientLight: 'from-plum-soft/90 via-white to-solar-gold-soft/60',
    borderDark: 'border-solar-gold/30 hover:border-solar-gold/55',
    borderLight: 'border-plum-border hover:border-plum-royal/40',
    accentText: 'text-plum-royal dark:text-solar-gold',
    accentGlow: 'rgba(63,35,75,0.24)',
  },
  dhuhr: {
    celestialIcon: '☀️',
    virtueAr: 'سنة الزوال وباب السماء مفتوح',
    virtueEn: 'Sunnah of Zawal & open gates',
    badgeAr: 'الزوال ☀️',
    badgeEn: 'Zenith ☀️',
    gradientDark: 'from-plum-deep via-plum-royal/75 to-solar-gold/20',
    gradientLight: 'from-solar-gold-soft/90 via-white to-solar-gold-soft/50',
    borderDark: 'border-solar-gold/35 hover:border-solar-gold/60',
    borderLight: 'border-solar-gold/35 hover:border-solar-gold/60',
    accentText: 'text-solar-gold-ink dark:text-solar-gold',
    accentGlow: 'rgba(212,155,53,0.25)',
  },
  asr: {
    celestialIcon: '🌇',
    virtueAr: 'الصلاة الوسطى ورحم الله من صلى قبلها 4',
    virtueEn: 'The Middle Prayer & golden hour',
    badgeAr: 'الوسطى ⏳',
    badgeEn: 'Middle ⏳',
    gradientDark: 'from-plum-deep via-plum-royal/80 to-solar-gold/25',
    gradientLight: 'from-solar-gold-soft/85 via-white to-emerald-mist/50',
    borderDark: 'border-solar-gold/35 hover:border-solar-gold/60',
    borderLight: 'border-solar-gold/35 hover:border-solar-gold/60',
    accentText: 'text-solar-gold-ink dark:text-solar-gold',
    accentGlow: 'rgba(212,155,53,0.25)',
  },
  maghrib: {
    celestialIcon: '🌆',
    virtueAr: 'إقبال الليل وإدبار النهار وسنة المغرب',
    virtueEn: 'Sunset twilight & prayer of dusk',
    badgeAr: 'سنة مؤكدة',
    badgeEn: 'Sunnah',
    gradientDark: 'from-plum-deep via-plum-royal/90 to-plum-deep',
    gradientLight: 'from-plum-soft/90 via-white to-solar-gold-soft/55',
    borderDark: 'border-solar-gold/30 hover:border-solar-gold/55',
    borderLight: 'border-plum-border hover:border-plum-royal/40',
    accentText: 'text-plum-royal dark:text-solar-gold',
    accentGlow: 'rgba(63,35,75,0.25)',
  },
  isha: {
    celestialIcon: '🌙',
    virtueAr: 'نور تام لمن مشى في الظلم وشرف قيام الليل',
    virtueEn: 'Light for dark walks & night vigil',
    badgeAr: 'الوتر والقيام 🌌',
    badgeEn: 'Night Vigil 🌌',
    gradientDark: 'from-plum-deep via-plum-royal/85 to-plum-deep',
    gradientLight: 'from-plum-soft/90 via-white to-plum-soft/50',
    borderDark: 'border-solar-gold/30 hover:border-solar-gold/55',
    borderLight: 'border-plum-border hover:border-plum-royal/40',
    accentText: 'text-plum-royal dark:text-solar-gold',
    accentGlow: 'rgba(63,35,75,0.25)',
  },
  sunrise: {
    celestialIcon: '🌅',
    virtueAr: 'صلاة الإشراق والضحى كأجر حجة وعمرة تامة',
    virtueEn: 'Ishraq & Dhuha prayer reward',
    gradientDark: 'from-plum-deep via-plum-royal/75 to-solar-gold/20',
    gradientLight: 'from-solar-gold-soft/85 via-white to-solar-gold-soft/40',
    borderDark: 'border-solar-gold/35',
    borderLight: 'border-solar-gold/35',
    accentText: 'text-solar-gold-ink dark:text-solar-gold',
    accentGlow: 'rgba(212,155,53,0.22)',
  },
  qiyam: {
    celestialIcon: '🌌',
    virtueAr: 'أفضل الصلاة بعد الفريضة صلاة الليل • شرف المؤمن',
    virtueEn: 'Best prayer after obligatory is night prayer',
    gradientDark: 'from-plum-deep via-plum-royal/90 to-plum-deep',
    gradientLight: 'from-plum-soft/85 via-white to-solar-gold-soft/45',
    borderDark: 'border-solar-gold/30',
    borderLight: 'border-plum-border',
    accentText: 'text-plum-royal dark:text-solar-gold',
    accentGlow: 'rgba(63,35,75,0.25)',
  },
};

type SanctuaryTab = 'meeqat' | 'qiyam' | 'sunan' | 'qadaa' | 'tasbih';

export interface PrayerTimesBarProps {
  todayLog?: DailyLog | null;
  userState?: UserState | null;
  onRewardToast?: (msg: string) => void;
  onOpenLocationModal?: () => void;
  onOpenSmartTasbih?: (presetId?: TasbihPresetId) => void;
  externalTriggerPrayer?: { prayer: PrayerName; nonce: number } | null;
  className?: string;
}

export const PrayerTimesBar: React.FC<PrayerTimesBarProps> = ({
  todayLog,
  userState,
  onRewardToast,
  onOpenLocationModal,
  onOpenSmartTasbih,
  externalTriggerPrayer,
  className = '',
}) => {
  const { language } = useTranslation();
  const isAr = language === 'ar';

  // Sanctuary Active Mode Tab
  const [sanctuaryTab, setSanctuaryTab] = useState<SanctuaryTab>('meeqat');

  const loc = userState?.settings?.prayerLocation;
  const fallbackCity = detectDefaultCityFromTimezone();
  const [selectedCityId, setSelectedCityId] = useState<string>(() => {
    return loc?.city || fallbackCity.id;
  });

  useEffect(() => {
    if (loc?.city) {
      setSelectedCityId(loc.city);
    }
  }, [loc?.city]);
  const [isCityPickerOpen, setIsCityPickerOpen] = useState(false);
  const [selectedPrayerAction, setSelectedPrayerAction] = useState<PrayerName | null>(null);
  const [modalStatus, setModalStatus] = useState<'in_group' | 'on_time' | 'late' | 'excused'>('in_group');
  const [sunnahQabliyah, setSunnahQabliyah] = useState<number>(0);
  const [sunnahBadiyah, setSunnahBadiyah] = useState<number>(0);
  const [witrDone, setWitrDone] = useState<boolean>(false);
  const [isOnlineLive, setIsOnlineLive] = useState(false);
  const [justLoggedPrayer, setJustLoggedPrayer] = useState<{ name: PrayerName; title: string } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // In-Sanctuary Quick Tasbih State
  const [inAppTasbihCount, setInAppTasbihCount] = useState<number>(0);
  const [inAppTasbihTarget, setInAppTasbihTarget] = useState<number>(33);
  const [inAppTasbihPhrase, setInAppTasbihPhrase] = useState<string>('سُبْحَانَ اللَّهِ');

  // Adhan & Pre-Prayer Audio State (Unified with Global SoundSynthesizer)
  const activeAdhanAudioRef = React.useRef<HTMLAudioElement | null>(null);
  const [isAdhanPlaying, setIsAdhanPlaying] = useState(() => soundSynth.isAthanActive());
  const [dismissedAlertPrayer, setDismissedAlertPrayer] = useState<string | null>(null);

  // Nawafil Guide Modal & Extras Collapse State
  const [isNawafilModalOpen, setIsNawafilModalOpen] = useState(false);
  const [nawafilModalTab, setNawafilModalTab] = useState<NafilaTab>('dhuha');
  const [isExtrasExpanded, setIsExtrasExpanded] = useState(false);

  useOverlayStackSync([
    ['prayer-city-picker', isCityPickerOpen, () => setIsCityPickerOpen(false)],
    ['prayer-extras', isExtrasExpanded, () => setIsExtrasExpanded(false)],
    ['prayer-action', selectedPrayerAction !== null, () => setSelectedPrayerAction(null)],
    ['prayer-nawafil', isNawafilModalOpen, () => setIsNawafilModalOpen(false)],
  ]);

  const isAutoAdhanEnabled = Boolean(
    userState?.settings?.prayerAudioSettings?.adhanEnabled &&
      userState?.settings?.prayerAudioSettings?.adhanUserExplicitlyOptedIn &&
      !userState?.settings?.prayerAudioSettings?.silentWorkMode
  );

  useEffect(() => {
    return soundSynth.subscribeAthan((playing) => {
      setIsAdhanPlaying(playing);
    });
  }, []);

  const handleStopAdhan = () => {
    soundSynth.playTactileClick();
    soundSynth.stopAthanAudio();
    if (activeAdhanAudioRef.current) {
      activeAdhanAudioRef.current.pause();
      activeAdhanAudioRef.current.currentTime = 0;
      activeAdhanAudioRef.current = null;
    }
    setIsAdhanPlaying(false);
    onRewardToast?.(isAr ? '🔇 تم إيقاف صوت الأذان فوراً' : '🔇 Adhan stopped');
  };

  const handleToggleAutoAdhan = async () => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    const nextEnabled = !isAutoAdhanEnabled;
    if (!nextEnabled) {
      soundSynth.stopAthanAudio();
      if (activeAdhanAudioRef.current) {
        activeAdhanAudioRef.current.pause();
        activeAdhanAudioRef.current = null;
      }
      setIsAdhanPlaying(false);
    }
    const currentAudio = userState?.settings?.prayerAudioSettings || {
      adhanEnabled: false,
      adhanUserExplicitlyOptedIn: false,
      muadhin: 'makkah',
      prePrayerAlertEnabled: true,
      prePrayerAlertMinutes: 10,
      chimeWhenDisabled: 'rast_minaret',
    };
    const stateId = userState?.id || 'current_user';
    await db.user_state.update(stateId, {
      'settings.prayerAudioSettings': {
        ...currentAudio,
        adhanEnabled: nextEnabled,
        adhanUserExplicitlyOptedIn: nextEnabled,
        silentWorkMode: !nextEnabled,
      },
    });
    onRewardToast?.(
      nextEnabled
        ? isAr
          ? '🔔 تم تفعيل صوت الأذان التلقائي عند دخول الوقت'
          : '🔔 Automatic Adhan enabled'
        : isAr
        ? '🔕 وضع العمل والاجتماعات: الأذان التلقائي صامت تماماً'
        : '🔕 Work/Meeting Mode: Auto-Adhan muted'
    );
  };

  const handlePlayAdhan = () => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    const pAudio = userState?.settings?.prayerAudioSettings;
    const muadhinKey = pAudio?.muadhin || 'makkah';
    const opt = MUADHIN_OPTIONS.find((m) => m.id === muadhinKey) || MUADHIN_OPTIONS[0];

    if (activeAdhanAudioRef.current) {
      activeAdhanAudioRef.current.pause();
      activeAdhanAudioRef.current = null;
    }
    soundSynth.playAthanAudio(muadhinKey);
    onRewardToast?.(isAr ? `📢 يُرفع الأذان الآن بصوت: ${opt.nameAr} (اضغط إيقاف للكتم)` : `Adhan playing: ${opt.nameAr}`);
  };

  const cityPickerRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!isCityPickerOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsCityPickerOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isCityPickerOpen]);

  const activeCity = PRESET_CITIES.find((c) => c.id === selectedCityId) || fallbackCity;
  const hasSavedLocation = hasSavedPrayerLocation(loc);
  const locCity = loc?.city;
  const locLat = hasSavedLocation ? loc.latitude : undefined;
  const locLng = hasSavedLocation ? loc.longitude : undefined;
  const locMethod = loc?.calculationMethod;
  const resolvedLat = locLat ?? activeCity.lat;
  const resolvedLng = locLng ?? activeCity.lng;
  const resolvedMethod = (locMethod ?? activeCity.defaultMethod) as
    | 'egyptian'
    | 'umm_al_qura'
    | 'mwl'
    | 'karachi'
    | 'isna';
  const resolvedLocationId = locCity ?? activeCity.id;

  const [prayerTimes, setPrayerTimes] = useState<CalculatedPrayerTimes>(() => {
    return calculatePrayerTimes(
      new Date(),
      resolvedLat,
      resolvedLng,
      resolvedMethod
    );
  });

  const [currentTime, setCurrentTime] = useState(() => new Date());
  const dayKey = useMemo(() => getLocalDayKey(currentTime), [currentTime]);

  // Update clock every minute and immediately when app/tab becomes visible again
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 60000);

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        setCurrentTime(new Date());
      }
    };

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibilityChange);
    }

    return () => {
      clearInterval(timer);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      }
    };
  }, []);

  // Optional background synchronization of official online prayer times (only when a saved location exists)
  useEffect(() => {
    if (!hasSavedLocation || locLat === undefined || locLng === undefined) {
      return;
    }

    let isMounted = true;
    const sessionKey = getOnlinePrayerSyncSessionKey(
      dayKey,
      resolvedLocationId,
      locLat,
      locLng,
      resolvedMethod
    );
    const alreadySynced =
      typeof sessionStorage !== 'undefined' && Boolean(sessionStorage.getItem(sessionKey));

    const targetDate = dateFromLocalDayKey(dayKey);

    const timer = setTimeout(async () => {
      try {
        if (alreadySynced) {
          // Already synced this day+location in this session: restore the cached official timings
          // (served from local cache, no network) instead of leaving the offline fallback shown.
          const cachedTimes = await fetchAladhanPrayerTimings(locLat, locLng, resolvedMethod, targetDate);
          if (cachedTimes && isMounted) {
            setPrayerTimes(cachedTimes);
            setIsOnlineLive(true);
          }
          return;
        }

        const onlineTimes = await fetchAladhanPrayerTimings(locLat, locLng, resolvedMethod, targetDate);
        if (onlineTimes && isMounted) {
          setPrayerTimes(onlineTimes);
          setIsOnlineLive(true);
          if (typeof sessionStorage !== 'undefined') {
            sessionStorage.setItem(sessionKey, 'true');
          }
        }
      } catch {}
    }, alreadySynced ? 0 : 1200);

    return () => {
      isMounted = false;
      clearTimeout(timer);
    };
  }, [hasSavedLocation, dayKey, resolvedLocationId, locLat, locLng, resolvedMethod]);

  // Recalculate offline prayer times immediately when location or local calendar day changes (local-first fallback)
  useEffect(() => {
    const times = calculatePrayerTimes(
      dateFromLocalDayKey(dayKey),
      resolvedLat,
      resolvedLng,
      resolvedMethod
    );
    setPrayerTimes(times);
    setIsOnlineLive(false);
  }, [dayKey, resolvedLat, resolvedLng, resolvedMethod]);

  const nextPrayer = getNextPrayer(prayerTimes, currentTime, isAr);

  // Interactive Mamluk Astrolabe Focused Prayer (defaults to current/next prayer; user can tap any station)
  const [focusedPrayer, setFocusedPrayer] = useState<PrayerName>(() => {
    const np = nextPrayer.name as PrayerName;
    return ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].includes(np) ? np : 'fajr';
  });
  const [lampSwingKey, setLampSwingKey] = useState<number>(0);

  useEffect(() => {
    const np = nextPrayer.name as PrayerName;
    if (['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].includes(np)) {
      setFocusedPrayer(np);
    }
  }, [nextPrayer.name]);

  // Astronomical Night Intervals (Last Third of Night & Midnight)
  const nightIntervals: NightIntervals = calculateNightIntervals(
    prayerTimes.maghrib,
    prayerTimes.fajr,
    currentTime,
    isAr
  );

  const handleSelectCity = async (cityId: string) => {
    const target = PRESET_CITIES.find((c) => c.id === cityId);
    if (!target) return;
    setSelectedCityId(cityId);
    setIsCityPickerOpen(false);
    soundSynth.playTactileClick();
    haptic.vibrateLight();

    if (userState) {
      await db.user_state.update('current_user', {
        'settings.prayerLocation': {
          city: target.id,
          latitude: target.lat,
          longitude: target.lng,
          calculationMethod: target.defaultMethod,
        },
      });
    }
  };

  const handleUseGps = () => {
    if (!('geolocation' in navigator)) {
      notify.error(isAr ? 'خدمة تحديد الموقع الجغرافي غير مدعومة في متصفحك' : 'Geolocation is not supported');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        const resolved = resolveLocationFromCoordinates(latitude, longitude);
        if (userState) {
          await db.user_state.update(userState.id || 'current_user', {
            'settings.prayerLocation': resolved.config,
          });
        }
        setSelectedCityId(resolved.config.city);
        setPrayerTimes(
          calculatePrayerTimes(
            new Date(),
            resolved.config.latitude,
            resolved.config.longitude,
            resolved.config.calculationMethod
          )
        );
        setIsCityPickerOpen(false);
        soundSynth.playCompletionChime();
        haptic.vibrateLight();
        if (onRewardToast) {
          onRewardToast(
            isAr
              ? `📍 تم تحديث مواقيت الصلاة: ${resolved.displayLabelAr}`
              : `Prayer times updated (${resolved.displayLabelAr})`
          );
        }
      },
      (err) => {
        notify.error(isAr ? `تعذر الوصول للموقع: ${err.message}` : `GPS error: ${err.message}`);
      }
    );
  };

  const isPrayerAlreadyLogged = (prayer: PrayerName): boolean => {
    const status = todayLog?.prayers?.[prayer]?.status;
    return status === 'on_time' || status === 'in_group' || status === 'late' || status === 'excused';
  };

  const isPrayerDue = (prayer: PrayerName): boolean => {
    const target = prayerTimes[prayer as keyof typeof prayerTimes];
    if (!(target instanceof Date)) return true;
    return target.getTime() <= currentTime.getTime();
  };

  const notifyPrayerNotDue = (prayer: PrayerName) => {
    const target = prayerTimes[prayer as keyof typeof prayerTimes];
    const pObj = prayerCards.find((c) => c.name === prayer);
    const title = pObj?.title || prayer;
    const formatted = target instanceof Date ? formatPrayerTime(target, isAr) : '';
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    notify.info(
      isAr
        ? `لم يحن وقت صلاة ${title} بعد${formatted ? ` (${formatted})` : ''}`
        : `${title} is not due yet${formatted ? ` (${formatted})` : ''}`
    );
  };

  const handleMarkPrayer = async (
    prayer: PrayerName,
    status: 'on_time' | 'in_group' | 'late' | 'excused',
    sunnahDetails?: PrayerSunnahDetails,
    tapEvent?: React.MouseEvent
  ) => {
    if (!isPrayerDue(prayer) && !isPrayerAlreadyLogged(prayer)) {
      setSelectedPrayerAction(null);
      notifyPrayerNotDue(prayer);
      return;
    }
    try {
      const originX =
        tapEvent && typeof window !== 'undefined'
          ? tapEvent.clientX / window.innerWidth
          : 0.5;
      const originY =
        tapEvent && typeof window !== 'undefined'
          ? tapEvent.clientY / window.innerHeight
          : 0.45;
      confetti({
        particleCount: status === 'in_group' ? 32 : 20,
        spread: 65,
        origin: { x: originX, y: originY },
        colors: ['#126e55', '#d49b35', '#3f234b', '#e9f5f0', '#fbf3e2'],
        disableForReducedMotion: true,
      });
    } catch {}
    const res = await awardPrayerPoints(prayer, status, prayerTimes.isFriday, sunnahDetails);
    setSelectedPrayerAction(null);
    if (onRewardToast && res.message) {
      onRewardToast(res.message);
    }
    if (status !== 'late') {
      const pObj = prayerCards.find((c) => c.name === prayer);
      setJustLoggedPrayer({
        name: prayer,
        title: pObj?.title || prayer,
      });
    }
  };

  const handleLogNafilaDirect = async (nafilaId: NafilaTab, title: string, points: number) => {
    soundSynth.playStreakMilestoneChime();
    haptic.vibrateSprintCelebration();
    const bioDate = getBiologicalDate();
    const logKey: Partial<DailyLog> = {};
    if (nafilaId === 'dhuha') logKey.dhuhaDone = true;
    if (nafilaId === 'qiyam') logKey.qiyamNightDone = true;
    if (nafilaId === 'witr') logKey.witrDone = true;
    if (nafilaId === 'tawbah') logKey.tawbahDone = true;

    await upsertDailyLog(bioDate, {
      ...logKey,
      pointsEarned: (todayLog?.pointsEarned || 0) + points,
    });
    if (userState) {
      await db.user_state.update('current_user', {
        totalPoints: (userState.totalPoints || 0) + points,
      });
    }
    onRewardToast?.(`تقبل الله منك! تم تسجيل ${title} (+${points}ن) بنجاح.`);
  };

  const handleCopyText = (text: string, id: string) => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    onRewardToast?.(isAr ? 'تم نسخ النص النبوي الشريف بنجاح 📋' : 'Copied to clipboard 📋');
    setTimeout(() => setCopiedId(null), 2500);
  };

  const prayers = todayLog?.prayers || {};

  const handleOpenPrayerModal = (prayerName: PrayerName) => {
    if (!isPrayerDue(prayerName) && !isPrayerAlreadyLogged(prayerName)) {
      notifyPrayerNotDue(prayerName);
      return;
    }
    setSelectedPrayerAction(prayerName);
    const existing = prayers[prayerName];
    setModalStatus(
      existing?.status && existing.status !== 'pending' && existing.status !== 'missed'
        ? existing.status
        : 'in_group'
    );
    setSunnahQabliyah(
      existing?.sunnahQabliyahRakats ??
        (prayerName === 'fajr' ? 2 : prayerName === 'dhuhr' ? 4 : prayerName === 'asr' ? 4 : 0)
    );
    setSunnahBadiyah(
      existing?.sunnahBadiyahRakats ??
        (prayerName === 'dhuhr' ? 2 : prayerName === 'maghrib' ? 2 : prayerName === 'isha' ? 2 : 0)
    );
    setWitrDone(Boolean(existing?.witrRakats));
  };

  useEffect(() => {
    if (externalTriggerPrayer?.prayer) {
      setSanctuaryTab('meeqat');
      handleOpenPrayerModal(externalTriggerPrayer.prayer);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalTriggerPrayer?.nonce]);

  const prayerCards: Array<{
    name: PrayerName;
    title: string;
    timeDate: Date;
    isFajr?: boolean;
    isJumuah?: boolean;
  }> = [
    { name: 'fajr', title: isAr ? 'الفجر' : 'Fajr', timeDate: prayerTimes.fajr, isFajr: true },
    {
      name: 'dhuhr',
      title: prayerTimes.isFriday ? (isAr ? 'الجمعة' : "Jumu'ah") : (isAr ? 'الظهر' : 'Dhuhr'),
      timeDate: prayerTimes.dhuhr,
      isJumuah: prayerTimes.isFriday,
    },
    { name: 'asr', title: isAr ? 'العصر' : 'Asr', timeDate: prayerTimes.asr },
    { name: 'maghrib', title: isAr ? 'المغرب' : 'Maghrib', timeDate: prayerTimes.maghrib },
    { name: 'isha', title: isAr ? 'العشاء' : 'Isha', timeDate: prayerTimes.isha },
  ];

  const completedPrayersCount = (['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as PrayerName[]).filter((pn) => {
    const rec = prayers[pn];
    return rec && (rec.status === 'on_time' || rec.status === 'in_group' || rec.status === 'late' || rec.status === 'excused');
  }).length;

  // Calculate confirmed 12 Sunnah Rawatib Rak'ahs completed today
  const totalSunnahRakatsCompleted = (['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as PrayerName[]).reduce((acc, pn) => {
    const rec = prayers[pn];
    if (!rec) return acc;
    return acc + (rec.sunnahQabliyahRakats || 0) + (rec.sunnahBadiyahRakats || 0);
  }, 0);

  const hoursRemaining = Math.floor(nextPrayer.minutesRemaining / 60);
  const minsRemaining = nextPrayer.minutesRemaining % 60;

  const heroTheme = CELESTIAL_THEMES[nextPrayer.name as PrayerName] || CELESTIAL_THEMES.fajr;
  const nextPrayerRecord = prayers[nextPrayer.name as PrayerName];
  const isNextPrayerDone = Boolean(
    nextPrayerRecord &&
      (nextPrayerRecord.status === 'on_time' ||
        nextPrayerRecord.status === 'in_group' ||
        nextPrayerRecord.status === 'late')
  );

  return (
    <div
      id="section-prayers"
      className={`rounded-[30px] opaline-glass p-4 sm:p-5 space-y-3.5 transition-all ${className}`}
    >
      {/* ============================================================ */}
      {/* 1. ROYAL PLUM COCKPIT NEXT-PRAYER HERO BANNER + CONTROLS     */}
      {/* ============================================================ */}
      <div className="rounded-[24px] plum-cockpit text-white p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-2.5">
        {/* Start (RTL Right): Clickable Next Prayer Live Countdown */}
        <button
          type="button"
          onClick={() => {
            soundSynth.playTactileClick();
            haptic.vibrateLight();
            if (nextPrayer.name === 'sunrise') {
              setNawafilModalTab('dhuha');
              setIsNawafilModalOpen(true);
            } else {
              handleOpenPrayerModal(nextPrayer.name as PrayerName);
            }
          }}
          className="min-w-0 min-h-[44px] flex items-center gap-3 text-start cursor-pointer active:scale-[0.98] transition-transform"
          title={isAr ? 'اضغط لتوثيق الصلاة القادمة والسنن الرواتب' : 'Tap to log next prayer & Sunnah'}
        >
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-emerald-jewel to-emerald-800 text-white flex items-center justify-center text-lg shrink-0 shadow-sm ring-2 ring-solar-gold/35">
            <span>{heroTheme.celestialIcon}</span>
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-xs sm:text-sm font-bold text-white truncate">
                {isAr ? `القادمة: ${nextPrayer.arabicName}` : `Next: ${nextPrayer.arabicName}`}
              </span>
              <span className="px-2 py-0.5 rounded-full bg-solar-gold text-plum-deep font-mono tabular-nums text-[11px] font-bold shrink-0 shadow-2xs">
                {hoursRemaining > 0
                  ? isAr
                    ? `بعد ${hoursRemaining}س ${minsRemaining}د`
                    : `in ${hoursRemaining}h ${minsRemaining}m`
                  : isAr
                  ? `بعد ${minsRemaining}د`
                  : `in ${minsRemaining}m`}
              </span>
            </div>
            <div className="flex items-center gap-2 text-[11px] text-plum-soft/85 mt-0.5">
              <span className="font-mono tabular-nums font-bold text-emerald-mist">
                <bdi dir="ltr">{nextPrayer.formattedTime}</bdi>
              </span>
              <span>•</span>
              <span className="truncate">
                {isNextPrayerDone
                  ? isAr
                    ? 'تم التوثيق ✓'
                    : 'Logged ✓'
                  : isAr
                  ? 'اضغط للتسجيل السريع'
                  : 'Tap to log'}
              </span>
            </div>
          </div>
        </button>

        {/* End (RTL Left): City Picker Pill + Audio Bell + Extras Toggle */}
        <div className="flex items-center gap-1.5 shrink-0 ms-auto sm:ms-0">
          {/* City Switcher Pill */}
          <div className="relative shrink-0" ref={cityPickerRef}>
            <button
              type="button"
              onClick={() => {
                soundSynth.playTactileClick();
                haptic.vibrateLight();
                if (onOpenLocationModal) {
                  onOpenLocationModal();
                } else {
                  setIsCityPickerOpen(!isCityPickerOpen);
                }
              }}
              className="min-h-[38px] touch-target-y px-2.5 rounded-full bg-white/10 hover:bg-white/15 border border-white/15 text-[11px] font-bold text-white flex items-center gap-1 cursor-pointer active:scale-95 transition-all"
              title={isAr ? 'تغيير المدينة أو ضبط إحداثيات GPS' : 'Change City'}
            >
              <MapPin className="w-3.5 h-3.5 text-solar-gold shrink-0" />
              <span className="max-w-[72px] sm:max-w-none truncate">
                {(() => {
                  const raw = loc?.city
                    ? PRESET_CITIES.find((c) => c.id === loc.city)?.nameAr || loc.city
                    : activeCity.nameAr;
                  return raw.replace('العربية المتحدة', '').trim();
                })()}
              </span>
              {isOnlineLive && (
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" title={isAr ? 'مواقيت رسمية' : 'Live'} />
              )}
            </button>

            {/* City Switcher Centered Popup Modal */}
            {isCityPickerOpen &&
              typeof document !== 'undefined' &&
              createPortal(
                <div
                  role="dialog"
                  aria-modal="true"
                  className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-plum-deep/65 dark:bg-black/75 backdrop-blur-xs animate-fade-in"
                  onClick={() => setIsCityPickerOpen(false)}
                >
                  <div
                    className="w-full max-w-xs max-h-[80dvh] overflow-y-auto rounded-[28px] opaline-glass bg-opaline-canvas dark:bg-plum-deep border border-plum-border dark:border-white/15 shadow-2xl p-3 space-y-1.5 text-xs animate-scale-in"
                    dir={isAr ? 'rtl' : 'ltr'}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center justify-between px-2 py-1.5 border-b border-plum-border/70 dark:border-white/10 mb-1">
                      <span className="font-bold text-plum-deep dark:text-white text-sm">
                        {isAr ? '📍 اختيار المدينة والميقات' : '📍 Select City'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setIsCityPickerOpen(false)}
                        aria-label={isAr ? 'إغلاق' : 'Close'}
                        className="min-w-[44px] min-h-[44px] sm:min-w-[34px] sm:min-h-[34px] touch-target rounded-full bg-plum-soft dark:bg-white/10 text-plum-royal dark:text-zinc-200 flex items-center justify-center font-bold cursor-pointer"
                      >
                        ✕
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={handleUseGps}
                      className="w-full min-h-[44px] flex items-center gap-2 px-3 py-2.5 rounded-xl bg-emerald-mist dark:bg-emerald-jewel/25 text-emerald-jewel dark:text-emerald-300 font-bold hover:brightness-95 cursor-pointer text-start"
                    >
                      <Navigation className="w-3.5 h-3.5 text-emerald-jewel dark:text-emerald-300 shrink-0" />
                      <span>{isAr ? 'استخدام موقعي عبر GPS 📍' : 'Use Current GPS'}</span>
                    </button>
                    <div className="border-t border-plum-border/60 dark:border-white/10 my-1" />
                    {PRESET_CITIES.map((city) => (
                      <button
                        key={city.id}
                        type="button"
                        onClick={() => handleSelectCity(city.id)}
                        className={`w-full min-h-[44px] flex items-center justify-between px-3 py-2 rounded-xl text-start cursor-pointer transition-colors ${
                          selectedCityId === city.id
                            ? 'bg-plum-royal text-white dark:bg-solar-gold dark:text-plum-deep font-bold'
                            : 'hover:bg-plum-soft dark:hover:bg-white/10 text-plum-deep dark:text-zinc-200'
                        }`}
                      >
                        <span>{isAr ? city.nameAr : city.nameEn}</span>
                      </button>
                    ))}
                  </div>
                </div>,
                document.body
              )}
          </div>

          {/* Instant Stop Adhan OR Auto-Adhan Work/Meeting Mode Toggle */}
          {isAdhanPlaying ? (
            <button
              type="button"
              onClick={handleStopAdhan}
              className="min-h-[38px] touch-target-y px-3 rounded-full bg-rose-600 hover:bg-rose-500 border border-rose-300 text-white text-[11px] font-bold flex items-center gap-1.5 cursor-pointer active:scale-95 transition-all animate-pulse shadow-md"
              title={isAr ? 'إيقاف صوت الأذان فوراً (Esc)' : 'Stop Adhan Immediately (Esc)'}
            >
              <VolumeX className="w-3.5 h-3.5 shrink-0" />
              <span>{isAr ? 'إيقاف الأذان 🔇' : 'Stop Adhan'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleToggleAutoAdhan}
              className={`min-h-[38px] touch-target-y px-2.5 rounded-full border text-[11px] font-bold flex items-center gap-1 cursor-pointer active:scale-95 transition-all ${
                isAutoAdhanEnabled
                  ? 'bg-solar-gold/20 hover:bg-solar-gold/30 border-solar-gold/50 text-solar-gold-soft'
                  : 'bg-white/10 hover:bg-white/15 border-white/15 text-plum-soft/85'
              }`}
              title={
                isAutoAdhanEnabled
                  ? isAr
                    ? 'الأذان التلقائي مفعّل — اضغط لكتمه (وضع العمل والاجتماعات)'
                    : 'Auto-Adhan ON — Tap to mute for work/meetings'
                  : isAr
                  ? 'وضع العمل والاجتماعات: الأذان التلقائي صامت — اضغط لتفعيل الأذان التلقائي'
                  : 'Work/Meeting Mode: Auto-Adhan Muted — Tap to enable'
              }
            >
              {isAutoAdhanEnabled ? (
                <>
                  <Volume2 className="w-3.5 h-3.5 text-solar-gold shrink-0" />
                  <span className="hidden sm:inline">{isAr ? 'الأذان: مفعّل' : 'Adhan ON'}</span>
                </>
              ) : (
                <>
                  <VolumeX className="w-3.5 h-3.5 text-plum-soft/70 shrink-0" />
                  <span className="hidden sm:inline">{isAr ? 'الأذان: صامت' : 'Adhan Muted'}</span>
                </>
              )}
            </button>
          )}

          {/* Extras Drawer Toggle Pill (Nawafil, Qiyam, Qadaa, Tasbih) */}
          <button
            type="button"
            onClick={() => {
              soundSynth.playTactileClick();
              haptic.vibrateLight();
              setIsExtrasExpanded(!isExtrasExpanded);
            }}
            className={`min-h-[38px] touch-target-y px-2.5 rounded-full border text-[11px] font-bold flex items-center gap-1 cursor-pointer active:scale-95 transition-all ${
              isExtrasExpanded
                ? 'bg-emerald-jewel text-white border-solar-gold/45 shadow-2xs'
                : 'bg-white/10 hover:bg-white/15 border-white/15 text-white'
            }`}
            title={isAr ? 'النوافل، قيام الليل، القضاء، والأذكار' : 'Sunnah, Night Vigil & Dhikr'}
          >
            <span>📿</span>
            <span>{isAr ? 'السنن' : 'Sunnah'}</span>
            <ChevronDown className={`w-3 h-3 transition-transform ${isExtrasExpanded ? 'rotate-180' : ''}`} />
          </button>
        </div>
      </div>

      {/* ============================================================ */}
      {/* 2. THE LIVING MAMLUK ASTROLABE & ILLUMINATED SHAMSA MIHRAB   */}
      {/* Mobile-First Full-Width Stage + Girih Arabesque Geometry     */}
      {/* + 12-Pointed Shamsa Seal + Direct Sunnah Wings + 5-Star Dock */}
      {/* ============================================================ */}
      {(() => {
        const activeCard = prayerCards.find((c) => c.name === focusedPrayer) || prayerCards[0];
        const activeRecord = prayers[activeCard.name];
        const isActiveDone = Boolean(
          activeRecord &&
            (activeRecord.status === 'on_time' ||
              activeRecord.status === 'in_group' ||
              activeRecord.status === 'late' ||
              activeRecord.status === 'excused')
        );
        const isActiveNext =
          nextPrayer.arabicName === activeCard.title ||
          (activeCard.isJumuah && nextPrayer.arabicName.includes('الجمعة'));

        const activeTimeFormatted = formatPrayerTime(activeCard.timeDate, isAr);
        const activeQabliyah = activeRecord?.sunnahQabliyahRakats ?? 0;
        const activeBadiyah = activeRecord?.sunnahBadiyahRakats ?? 0;
        const activeWitr = activeRecord?.witrRakats ?? 0;

        // Target Sunnah configuration for the interactive wings flanking the Shamsa
        const sunnahTargets =
          activeCard.name === 'fajr'
            ? { qabliyah: 2, badiyah: 0, witr: 0 }
            : activeCard.name === 'dhuhr'
            ? { qabliyah: 4, badiyah: 2, witr: 0 }
            : activeCard.name === 'asr'
            ? { qabliyah: 4, badiyah: 0, witr: 0 }
            : activeCard.name === 'maghrib'
            ? { qabliyah: 0, badiyah: 2, witr: 0 }
            : { qabliyah: 0, badiyah: 2, witr: 3 };

        // Edition 3 Royal Plum, Jewel Emerald & Solar Gold Dome Atmosphere per focused prayer
        const domeAtmosphere =
          activeCard.name === 'fajr'
            ? 'from-[#2a1633] via-[#3f234b] to-[#4a2a58]'
            : activeCard.name === 'dhuhr'
            ? 'from-[#2a1633] via-[#3f234b] to-[#4a3222]'
            : activeCard.name === 'asr'
            ? 'from-[#321b3b] via-[#4a2d24] to-[#2a1633]'
            : activeCard.name === 'maghrib'
            ? 'from-[#2a1633] via-[#4b234d] to-[#26142e]'
            : 'from-[#22122a] via-[#341c40] to-[#1a2e2b]';

        // Direct 1-Tap handler for Qabliyah / Badiyah / Witr wings around the Shamsa
        const handleToggleSunnahWing = async (type: 'qabliyah' | 'badiyah' | 'witr') => {
          soundSynth.playTactileClick();
          haptic.vibrateLight();
          const currentStatus =
            activeRecord?.status &&
            activeRecord.status !== 'pending' &&
            activeRecord.status !== 'missed'
              ? activeRecord.status
              : 'in_group';
          const nextQ =
            type === 'qabliyah'
              ? activeQabliyah >= sunnahTargets.qabliyah
                ? 0
                : sunnahTargets.qabliyah
              : activeQabliyah;
          const nextB =
            type === 'badiyah'
              ? activeBadiyah >= sunnahTargets.badiyah
                ? 0
                : sunnahTargets.badiyah
              : activeBadiyah;
          const nextW =
            type === 'witr' ? (activeWitr > 0 ? 0 : 3) : activeWitr;

          await handleMarkPrayer(activeCard.name, currentStatus, {
            sunnahPerformed: nextQ + nextB > 0,
            qabliyahRakats: nextQ,
            badiyahRakats: nextB,
            witrRakats: nextW,
          });
        };

        return (
          <div
            className={`relative rounded-[28px] bg-gradient-to-b ${domeAtmosphere} text-white border border-solar-gold/40 shadow-[0_18px_42px_-10px_rgba(42,22,51,0.52)] overflow-hidden transition-colors duration-500`}
          >
            {/* ========================================================== */}
            {/* LAYER 1: AUTHENTIC MAMLUK GIRIH LATTICE & MUQARNAS ARCH    */}
            {/* ========================================================== */}
            <svg
              className="pointer-events-none absolute inset-0 w-full h-full"
              viewBox="0 0 400 320"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <defs>
                {/* Authentic 8-Fold Islamic Star-and-Polygon Girih Lattice */}
                <pattern
                  id="mamlukGirihPattern"
                  width="40"
                  height="40"
                  patternUnits="userSpaceOnUse"
                >
                  <path
                    d="M20 0 L26 14 L40 20 L26 26 L20 40 L14 26 L0 20 L14 14 Z M0 0 L14 14 M40 0 L26 14 M0 40 L14 26 M40 40 L26 26"
                    fill="none"
                    stroke="#d49b35"
                    strokeWidth="0.65"
                    strokeOpacity="0.16"
                  />
                  <circle
                    cx="20"
                    cy="20"
                    r="3.2"
                    fill="none"
                    stroke="#d49b35"
                    strokeWidth="0.5"
                    strokeOpacity="0.14"
                  />
                </pattern>

                <linearGradient id="mamlukBrassGrad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#fbf3e2" stopOpacity="0.9" />
                  <stop offset="50%" stopColor="#d49b35" stopOpacity="0.72" />
                  <stop offset="100%" stopColor="#fbf3e2" stopOpacity="0.9" />
                </linearGradient>

                <radialGradient id="shamsaCoreGlow" cx="50%" cy="44%" r="46%">
                  <stop
                    offset="0%"
                    stopColor={isActiveDone ? '#126e55' : '#d49b35'}
                    stopOpacity="0.38"
                  />
                  <stop offset="100%" stopColor="#2a1633" stopOpacity="0" />
                </radialGradient>

                <linearGradient id="mishkatLightCone" x1="0.5" y1="0" x2="0.5" y2="1">
                  <stop
                    offset="0%"
                    stopColor={isActiveDone ? '#34d399' : '#fbf3e2'}
                    stopOpacity="0.22"
                  />
                  <stop offset="100%" stopColor="#2a1633" stopOpacity="0" />
                </linearGradient>
              </defs>

              {/* Seamless Girih Arabesque Tessellation */}
              <rect x="0" y="0" width="400" height="320" fill="url(#mamlukGirihPattern)" />

              {/* Warm Radial Cone of Light from the Hanging Mishkat Lamp */}
              <polygon points="200,28 75,235 325,235" fill="url(#mishkatLightCone)" />

              {/* Sacred Glow behind the 12-Pointed Shamsa */}
              <circle cx="200" cy="134" r="135" fill="url(#shamsaCoreGlow)" />

              {/* Upper Spandrel Arabesque Rosettes (زخرفة الكوشة الركنية المملوكية) */}
              <g stroke="url(#mamlukBrassGrad)" strokeWidth="0.85" fill="none" opacity="0.55">
                <circle cx="34" cy="36" r="18" />
                <circle cx="34" cy="36" r="11.5" strokeDasharray="2 2" />
                <path d="M34 14 L38 30 L54 36 L38 42 L34 58 L30 42 L14 36 L30 30 Z" />
                <circle cx="366" cy="36" r="18" />
                <circle cx="366" cy="36" r="11.5" strokeDasharray="2 2" />
                <path d="M366 14 L370 30 L386 36 L370 42 L366 58 L362 42 L346 36 L362 30 Z" />
              </g>

              {/* Sculpted Multi-Cusped Moorish / Mamluk Mihrab Archway */}
              <path
                d="M 16 315 V 116 C 16 80 50 56 94 40 C 134 24 172 12 200 3 C 228 12 266 24 306 40 C 350 56 384 80 384 116 V 315"
                fill="none"
                stroke="url(#mamlukBrassGrad)"
                strokeWidth="2"
                vectorEffect="non-scaling-stroke"
              />
              <path
                d="M 24 315 V 120 C 24 86 56 63 99 47 C 138 32 174 20 200 10 C 226 20 262 32 301 47 C 344 63 376 86 376 120 V 315"
                fill="none"
                stroke="#fbf3e2"
                strokeOpacity="0.38"
                strokeWidth="0.9"
                strokeDasharray="4 3"
                vectorEffect="non-scaling-stroke"
              />

              {/* Engraved Brass Astrolabe Degree Arc across the lower horizon */}
              <path
                d="M 20 232 Q 200 192 380 232"
                fill="none"
                stroke="url(#mamlukBrassGrad)"
                strokeWidth="1.5"
                strokeOpacity="0.7"
              />
              <path
                d="M 28 237 Q 200 197 372 237"
                fill="none"
                stroke="#fbf3e2"
                strokeWidth="1"
                strokeDasharray="1.5 5"
                strokeOpacity="0.5"
              />
            </svg>

            {/* ========================================================== */}
            {/* LAYER 2: TOP FRIEZE — 12-PEARL JANNAH NECKLACE & FARD      */}
            {/* ========================================================== */}
            <div className="relative z-10 px-3.5 pt-3 pb-1 flex items-center justify-between gap-2">
              {/* Start: 12-Pearl Jannah Rawatib Necklace Trigger */}
              <button
                type="button"
                onClick={() => {
                  soundSynth.playTactileClick();
                  haptic.vibrateLight();
                  setNawafilModalTab('rawatib');
                  setIsNawafilModalOpen(true);
                }}
                className="min-h-[36px] touch-target-y inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-plum-deep/65 hover:bg-plum-deep/85 border border-solar-gold/35 text-[11px] font-bold text-solar-gold-soft cursor-pointer active:scale-95 transition-all"
                title={
                  isAr
                    ? 'قصر في الجنة • ١٢ ركعة سنة راتبة مؤكدة'
                    : 'Palace in Jannah • 12 Sunnah Rawatib'
                }
              >
                <span>🕌</span>
                <span>{isAr ? 'الرواتب:' : 'Sunnah:'}</span>
                <bdi dir="ltr" className="font-mono tabular-nums text-emerald-mist font-bold">
                  {totalSunnahRakatsCompleted}/12
                </bdi>
                <div className="flex items-center gap-0.5 ms-0.5">
                  {Array.from({ length: 12 }).map((_, i) => (
                    <span
                      key={i}
                      className={`w-1 sm:w-1.5 h-2.5 rounded-t-full transition-all ${
                        i < totalSunnahRakatsCompleted
                          ? 'bg-gradient-to-t from-emerald-jewel to-solar-gold shadow-[0_0_5px_#d49b35]'
                          : 'bg-white/20'
                      }`}
                    />
                  ))}
                </div>
              </button>

              {/* End: Fard Counter & Khushu Modal Trigger */}
              <button
                type="button"
                onClick={() => handleOpenPrayerModal(activeCard.name)}
                className="min-h-[36px] touch-target-y inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-plum-deep/65 hover:bg-plum-deep/85 border border-white/15 text-[11px] font-bold text-white cursor-pointer active:scale-95 transition-all"
              >
                <span className="text-emerald-300">✦</span>
                <span className="tabular-nums">
                  {isAr
                    ? `${completedPrayersCount}/5 فرائض`
                    : `${completedPrayersCount}/5 Fard`}
                </span>
                <span className="text-solar-gold underline decoration-dotted ms-0.5">
                  {isAr ? 'الخشوع ⚙' : 'Details ⚙'}
                </span>
              </button>
            </div>

            {/* ========================================================== */}
            {/* LAYER 3: MOBILE-FIRST INTERACTIVE SHAMSA & MISHKAT STAGE   */}
            {/* ========================================================== */}
            <div className="relative z-10 px-3 sm:px-5 pt-1 pb-3 flex flex-col items-center text-center">
              {/* Hanging Mamluk Mishkat Lamp (Swings when switching prayers) */}
              <div
                key={lampSwingKey}
                className="flex flex-col items-center origin-top animate-[pulse_4s_ease-in-out_infinite]"
              >
                <div className="w-[1.5px] h-3 bg-gradient-to-b from-solar-gold/90 to-solar-gold/35" />
                <div
                  className={`px-3 py-1 rounded-full border text-[11px] font-bold flex items-center gap-1.5 shadow-md ${
                    isActiveDone
                      ? 'bg-emerald-jewel/90 border-emerald-300/65 text-emerald-mist shadow-[0_0_16px_rgba(18,110,85,0.45)]'
                      : isActiveNext
                      ? 'bg-plum-deep/85 border-solar-gold/75 text-solar-gold-soft shadow-[0_0_16px_rgba(212,155,53,0.4)]'
                      : 'bg-plum-deep/65 border-solar-gold/35 text-solar-gold-soft'
                  }`}
                >
                  <span>{CELESTIAL_THEMES[activeCard.name]?.celestialIcon || '🕌'}</span>
                  <span>
                    {isActiveDone
                      ? isAr
                        ? `تم توثيق ${activeCard.title} ✓`
                        : `${activeCard.title} Logged ✓`
                      : isActiveNext
                      ? isAr
                        ? `الميقات القادم • ${activeCard.title}`
                        : `Next • ${activeCard.title}`
                      : isAr
                      ? `محراب صلاة ${activeCard.title}`
                      : `${activeCard.title} Mihrab`}
                  </span>
                  <span className="font-mono tabular-nums font-bold text-solar-gold border-s border-white/20 ps-1.5">
                    <bdi dir="ltr">{activeTimeFormatted}</bdi>
                  </span>
                </div>
              </div>

              {/* Centerpiece: 12-Pointed Mamluk Shamsa Seal + Left/Right Interactive Sunnah Wings */}
              <div className="my-2.5 flex items-center justify-center gap-2 sm:gap-4 w-full max-w-md mx-auto">
                {/* Right Wing: Direct 1-Tap Qabliyah Sunnah Toggle */}
                {sunnahTargets.qabliyah > 0 ? (
                  <button
                    type="button"
                    onClick={() => handleToggleSunnahWing('qabliyah')}
                    className={`flex-1 min-h-[58px] py-2 px-2 rounded-2xl border text-center transition-all cursor-pointer active:scale-95 flex flex-col items-center justify-center ${
                      activeQabliyah >= sunnahTargets.qabliyah
                        ? 'bg-gradient-to-br from-emerald-jewel/65 to-solar-gold/25 border-solar-gold/80 text-white shadow-[0_0_16px_rgba(18,110,85,0.38)]'
                        : 'bg-plum-deep/55 hover:bg-plum-deep/75 border-solar-gold/25 text-plum-soft'
                    }`}
                    title={
                      isAr
                        ? 'اضغط بلمسة واحدة لتوثيق السنة القبلية'
                        : '1-Tap to toggle Qabliyah Sunnah'
                    }
                  >
                    <span className="block text-[11px] text-solar-gold font-bold">
                      {isAr ? 'سنة قبلية' : 'Before Fard'}
                    </span>
                    <span className="block text-xs font-bold mt-0.5 tabular-nums">
                      {activeQabliyah >= sunnahTargets.qabliyah
                        ? isAr
                          ? `✓ ${sunnahTargets.qabliyah} ركعات`
                          : `✓ ${sunnahTargets.qabliyah} Rak'ahs`
                        : isAr
                        ? `+ ${sunnahTargets.qabliyah} ركعات`
                        : `+ ${sunnahTargets.qabliyah} Rak'ahs`}
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      soundSynth.playTactileClick();
                      haptic.vibrateLight();
                      onOpenSmartTasbih?.('khitam_salah');
                    }}
                    className="flex-1 min-h-[58px] py-2 px-2 rounded-2xl bg-plum-deep/55 hover:bg-plum-deep/75 border border-solar-gold/25 text-center transition-all cursor-pointer active:scale-95 flex flex-col items-center justify-center"
                  >
                    <span className="block text-[11px] text-solar-gold font-bold">
                      {isAr ? 'أذكار الختام' : 'Post-Prayer'}
                    </span>
                    <span className="block text-xs font-bold text-white mt-0.5">
                      {isAr ? 'مسبحة الختام 📿' : 'Tasbih 📿'}
                    </span>
                  </button>
                )}

                {/* CENTER 12-POINTED GEOMETRIC MAMLUK SHAMSA SEAL (Thumb Zone 1-Tap Stamp) */}
                <button
                  type="button"
                  onClick={async (e) => {
                    if (!isActiveDone) {
                      if (!isPrayerDue(activeCard.name)) {
                        notifyPrayerNotDue(activeCard.name);
                        return;
                      }
                      soundSynth.playStreakMilestoneChime();
                      haptic.vibrateSprintCelebration();
                      await handleMarkPrayer(
                        activeCard.name,
                        'in_group',
                        {
                          sunnahPerformed: sunnahTargets.qabliyah + sunnahTargets.badiyah > 0,
                          qabliyahRakats: sunnahTargets.qabliyah,
                          badiyahRakats: sunnahTargets.badiyah,
                          witrRakats: sunnahTargets.witr,
                        },
                        e
                      );
                    } else {
                      soundSynth.playTactileClick();
                      haptic.vibrateLight();
                      handleOpenPrayerModal(activeCard.name);
                    }
                  }}
                  className="group relative w-24 h-24 sm:w-28 sm:h-28 flex items-center justify-center shrink-0 cursor-pointer active:scale-90 transition-transform"
                  title={
                    isActiveDone
                      ? isAr
                        ? 'تم توثيق الفريضة ✓ (اضغط لتعديل الحالة أو السنن)'
                        : 'Fard logged ✓ (Tap to customize)'
                      : isAr
                      ? `اضغط لختم صلاة ${activeCard.title} في جماعة مع السنن (+30 XP)`
                      : `Tap to stamp ${activeCard.title} in group (+30 XP)`
                  }
                >
                  {/* Authentic 12-Pointed Mamluk Shamsa SVG (3 Interlocking Squares at 0°, 30°, 60°) */}
                  <svg
                    className="absolute inset-0 w-full h-full transition-transform duration-700 group-hover:rotate-12"
                    viewBox="0 0 100 100"
                    aria-hidden="true"
                  >
                    {/* Outer Astrolabe Degree Ring */}
                    <circle
                      cx="50"
                      cy="50"
                      r="46"
                      fill="none"
                      stroke={isActiveDone ? '#34d399' : '#d49b35'}
                      strokeWidth="0.9"
                      strokeDasharray="2 3"
                      strokeOpacity="0.7"
                      className="animate-[spin_32s_linear_infinite]"
                    />
                    {/* 3 Rotated Squares forming the 12-Pointed Mamluk Star {12/3} */}
                    {[0, 30, 60].map((deg) => (
                      <rect
                        key={deg}
                        x="18"
                        y="18"
                        width="64"
                        height="64"
                        rx="3.5"
                        transform={`rotate(${deg} 50 50)`}
                        fill={
                          isActiveDone
                            ? 'rgba(18, 110, 85, 0.36)'
                            : isActiveNext
                            ? 'rgba(212, 155, 53, 0.24)'
                            : 'rgba(255, 255, 255, 0.08)'
                        }
                        stroke={isActiveDone ? '#34d399' : '#d49b35'}
                        strokeWidth="1.5"
                      />
                    ))}
                    {/* Inner Scalloped Medallion */}
                    <circle
                      cx="50"
                      cy="50"
                      r="30"
                      fill={isActiveDone ? '#126e55' : '#2a1633'}
                      stroke="#fbf3e2"
                      strokeWidth="1.6"
                    />
                    <circle
                      cx="50"
                      cy="50"
                      r="25.5"
                      fill="none"
                      stroke="#fbf3e2"
                      strokeWidth="0.7"
                      strokeDasharray="2 2"
                    />
                  </svg>

                  {/* Calligraphic Core inside the 12-Pointed Shamsa */}
                  <div className="relative z-10 flex flex-col items-center justify-center text-center px-1">
                    {isActiveDone ? (
                      <>
                        <Check className="w-6 h-6 text-emerald-mist stroke-[3]" />
                        <span className="text-[11px] font-bold text-solar-gold-soft leading-tight mt-0.5">
                          {activeRecord?.status === 'in_group'
                            ? isAr
                              ? 'في جماعة ★'
                              : 'Group ★'
                            : isAr
                            ? 'مكتملة ✓'
                            : 'Done ✓'}
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="text-sm sm:text-base font-bold text-solar-gold leading-none">
                          {activeCard.title}
                        </span>
                        <span className="text-[11px] font-bold text-emerald-mist mt-1 px-1.5 py-0.5 rounded-full bg-emerald-jewel/35 border border-emerald-300/35">
                          {isAr ? 'اضغط للختم ✓' : 'Stamp ✓'}
                        </span>
                      </>
                    )}
                  </div>
                </button>

                {/* Left Wing: Direct 1-Tap Badiyah / Witr Toggle */}
                {sunnahTargets.badiyah > 0 || sunnahTargets.witr > 0 ? (
                  <button
                    type="button"
                    onClick={() =>
                      handleToggleSunnahWing(sunnahTargets.badiyah > 0 ? 'badiyah' : 'witr')
                    }
                    className={`flex-1 min-h-[58px] py-2 px-2 rounded-2xl border text-center transition-all cursor-pointer active:scale-95 flex flex-col items-center justify-center ${
                      (sunnahTargets.badiyah > 0 && activeBadiyah >= sunnahTargets.badiyah) ||
                      (sunnahTargets.witr > 0 && activeWitr > 0)
                        ? 'bg-gradient-to-br from-emerald-jewel/65 to-solar-gold/25 border-solar-gold/80 text-white shadow-[0_0_16px_rgba(18,110,85,0.38)]'
                        : 'bg-plum-deep/55 hover:bg-plum-deep/75 border-solar-gold/25 text-plum-soft'
                    }`}
                    title={
                      isAr
                        ? 'اضغط بلمسة واحدة لتوثيق السنة البعدية / الوتر'
                        : '1-Tap to toggle Badiyah / Witr'
                    }
                  >
                    <span className="block text-[11px] text-solar-gold font-bold">
                      {sunnahTargets.witr > 0
                        ? isAr
                          ? 'بعدية + وتر'
                          : 'After + Witr'
                        : isAr
                        ? 'سنة بعدية'
                        : 'After Fard'}
                    </span>
                    <span className="block text-xs font-bold mt-0.5 tabular-nums">
                      {(sunnahTargets.badiyah > 0 && activeBadiyah >= sunnahTargets.badiyah) ||
                      (sunnahTargets.witr > 0 && activeWitr > 0)
                        ? isAr
                          ? `✓ ${sunnahTargets.badiyah + sunnahTargets.witr} ركعات`
                          : `✓ ${sunnahTargets.badiyah + sunnahTargets.witr} Rak'ahs`
                        : isAr
                        ? `+ ${sunnahTargets.badiyah || sunnahTargets.witr} ركعات`
                        : `+ ${sunnahTargets.badiyah || sunnahTargets.witr} Rak'ahs`}
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleOpenPrayerModal(activeCard.name)}
                    className="flex-1 min-h-[58px] py-2 px-2 rounded-2xl bg-plum-deep/55 hover:bg-plum-deep/75 border border-solar-gold/25 text-center transition-all cursor-pointer active:scale-95 flex flex-col items-center justify-center"
                  >
                    <span className="block text-[11px] text-solar-gold font-bold">
                      {isAr ? 'حالة الأداء' : 'Status'}
                    </span>
                    <span className="block text-xs font-bold text-white mt-0.5">
                      {isAr ? 'جماعة / بوقتها ⚙' : 'Customize ⚙'}
                    </span>
                  </button>
                )}
              </div>

              {/* Prophetic Virtue Inscription under the Shamsa */}
              <p className="text-[11px] text-solar-gold-soft/90 font-medium max-w-md mx-auto leading-relaxed">
                «
                {isAr
                  ? CELESTIAL_THEMES[activeCard.name]?.virtueAr
                  : CELESTIAL_THEMES[activeCard.name]?.virtueEn}
                »
              </p>
            </div>

            {/* ========================================================== */}
            {/* LAYER 4: CONNECTED BRASS ASTROLABE 5-STAR HORIZON DOCK     */}
            {/* Tap any Rub el Hizb station to rotate Astrolabe & Lamp     */}
            {/* ========================================================== */}
            <div className="relative z-10 bg-plum-deep/65 backdrop-blur-md border-t border-solar-gold/30 px-1.5 py-2">
              <div className="grid grid-cols-5 divide-x divide-solar-gold/15 rtl:divide-x-reverse">
                {prayerCards.map((p) => {
                  const rec = prayers[p.name];
                  const isDone = Boolean(
                    rec &&
                      (rec.status === 'on_time' ||
                        rec.status === 'in_group' ||
                        rec.status === 'late' ||
                        rec.status === 'excused')
                  );
                  const isFocused = focusedPrayer === p.name;
                  const isNext =
                    nextPrayer.arabicName === p.title ||
                    (p.isJumuah && nextPrayer.arabicName.includes('الجمعة'));
                  const tDigits = formatPrayerTime(p.timeDate, isAr).split(' ')[0];

                  return (
                    <button
                      key={p.name}
                      type="button"
                      onClick={() => {
                        soundSynth.playTactileClick();
                        haptic.vibrateLight();
                        if (focusedPrayer === p.name) {
                          handleOpenPrayerModal(p.name);
                        } else {
                          setFocusedPrayer(p.name);
                          setLampSwingKey((k) => k + 1);
                        }
                      }}
                      className={`relative min-h-[60px] py-1.5 px-1 rounded-xl flex flex-col items-center justify-center gap-1 transition-all cursor-pointer select-none active:scale-95 ${
                        isFocused
                          ? 'bg-gradient-to-b from-solar-gold/25 to-solar-gold/10 ring-1 ring-solar-gold/75 shadow-[0_0_14px_rgba(212,155,53,0.28)]'
                          : 'hover:bg-white/5 opacity-80 hover:opacity-100'
                      }`}
                    >
                      {/* Astrolabe Pointer Diamond when focused */}
                      {isFocused && (
                        <span className="absolute -top-1 w-2 h-2 rotate-45 bg-solar-gold shadow-[0_0_6px_#d49b35]" />
                      )}

                      {/* Rub el Hizb 8-Pointed Islamic Star Node */}
                      <div className="relative w-6 h-6 flex items-center justify-center">
                        <svg className="w-6 h-6" viewBox="0 0 24 24" aria-hidden="true">
                          <rect
                            x="5"
                            y="5"
                            width="14"
                            height="14"
                            rx="1.5"
                            fill={isDone ? '#126e55' : isFocused ? '#d49b35' : '#3f234b'}
                            stroke={
                              isDone ? '#6ee7b7' : isFocused || isNext ? '#fbf3e2' : '#7e638c'
                            }
                            strokeWidth="1.3"
                          />
                          <rect
                            x="5"
                            y="5"
                            width="14"
                            height="14"
                            rx="1.5"
                            transform="rotate(45 12 12)"
                            fill={isDone ? '#0e5844' : isFocused ? '#9c6f18' : '#2a1633'}
                            stroke={
                              isDone ? '#6ee7b7' : isFocused || isNext ? '#fbf3e2' : '#7e638c'
                            }
                            strokeWidth="1.3"
                          />
                        </svg>
                        <span className="relative z-10 text-[11px] font-bold text-white">
                          {isDone ? '✓' : isNext ? '•' : ''}
                        </span>
                      </div>

                      {/* Prayer Title */}
                      <span
                        className={`text-[11px] font-bold leading-none ${
                          isFocused
                            ? 'text-solar-gold-soft'
                            : isDone
                            ? 'text-emerald-mist'
                            : 'text-plum-soft'
                        }`}
                      >
                        {p.title}
                      </span>

                      {/* Tabular Time */}
                      <span className="text-[11px] font-mono tabular-nums text-plum-soft/70 leading-none">
                        <bdi dir="ltr">{tDigits}</bdi>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        );
      })()}

      {/* ============================================================ */}
      {/* 2.5 EDITION 3 NAWAFIL & DHIKR QUICK TILES                    */}
      {/* ============================================================ */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-0.5">
        {/* Tile 1: Salat Al-Dhuha (Solar Gold Tile) */}
        <button
          type="button"
          onClick={() => {
            soundSynth.playTactileClick();
            haptic.vibrateLight();
            setNawafilModalTab('dhuha');
            setIsNawafilModalOpen(true);
          }}
          className={`min-h-[48px] px-3 py-2.5 rounded-[18px] border text-xs font-bold flex items-center justify-between gap-2 cursor-pointer active:scale-95 transition-all ${
            todayLog?.dhuhaDone
              ? 'bg-emerald-mist/90 dark:bg-emerald-jewel/25 border-emerald-jewel/40 text-plum-deep dark:text-emerald-100'
              : 'bg-solar-gold-soft/80 dark:bg-solar-gold/12 border-solar-gold/35 text-plum-deep dark:text-solar-gold-soft hover:brightness-98'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-6 h-6 rounded-lg bg-solar-gold/25 text-solar-gold-ink dark:text-solar-gold flex items-center justify-center shrink-0">
              <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
              </svg>
            </span>
            <span className="truncate">{isAr ? 'صلاة الضحى' : 'Dhuha Prayer'}</span>
          </div>
          <span
            className={`text-[11px] px-2 py-0.5 rounded-full font-mono tabular-nums font-bold shrink-0 ${
              todayLog?.dhuhaDone
                ? 'bg-emerald-jewel text-white'
                : 'bg-white/80 dark:bg-solar-gold/20 text-solar-gold-ink dark:text-solar-gold border border-solar-gold/30'
            }`}
          >
            {todayLog?.dhuhaDone ? '✓' : '+15'}
          </span>
        </button>

        {/* Tile 2: Qiyam Al-Layl (Opaline Plum Tile) */}
        <button
          type="button"
          onClick={() => {
            soundSynth.playTactileClick();
            haptic.vibrateLight();
            setNawafilModalTab('qiyam');
            setIsNawafilModalOpen(true);
          }}
          className={`min-h-[48px] px-3 py-2.5 rounded-[18px] border text-xs font-bold flex items-center justify-between gap-2 cursor-pointer active:scale-95 transition-all ${
            todayLog?.qiyamNightDone
              ? 'bg-emerald-mist/90 dark:bg-emerald-jewel/25 border-emerald-jewel/40 text-plum-deep dark:text-emerald-100'
              : 'bg-plum-soft/85 dark:bg-plum-royal/30 border-plum-border dark:border-white/15 text-plum-deep dark:text-plum-soft hover:brightness-98'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-6 h-6 rounded-lg bg-plum-royal/15 dark:bg-solar-gold/20 text-plum-royal dark:text-solar-gold flex items-center justify-center shrink-0">
              <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
              </svg>
            </span>
            <span className="truncate">{isAr ? 'قيام الليل' : 'Night Vigil'}</span>
          </div>
          <span
            className={`text-[11px] px-2 py-0.5 rounded-full font-mono tabular-nums font-bold shrink-0 ${
              todayLog?.qiyamNightDone
                ? 'bg-emerald-jewel text-white'
                : 'bg-white/80 dark:bg-plum-deep/70 text-plum-royal dark:text-solar-gold border border-plum-border dark:border-solar-gold/30'
            }`}
          >
            {todayLog?.qiyamNightDone ? '✓' : '+30'}
          </span>
        </button>

        {/* Tile 3: Post-Prayer Tasbih & Dhikr (Jewel Emerald Tile) */}
        <button
          type="button"
          onClick={() => {
            soundSynth.playTactileClick();
            haptic.vibrateLight();
            if (isExtrasExpanded && sanctuaryTab === 'tasbih') {
              setIsExtrasExpanded(false);
            } else {
              setSanctuaryTab('tasbih');
              setIsExtrasExpanded(true);
            }
          }}
          className={`min-h-[48px] px-3 py-2.5 rounded-[18px] border text-xs font-bold flex items-center justify-between gap-2 cursor-pointer active:scale-95 transition-all ${
            isExtrasExpanded && sanctuaryTab === 'tasbih'
              ? 'plum-cockpit text-white border-solar-gold/45'
              : 'bg-emerald-mist/85 dark:bg-emerald-jewel/15 border-emerald-jewel/30 text-plum-deep dark:text-emerald-100 hover:brightness-98'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-6 h-6 rounded-lg bg-emerald-jewel/20 text-emerald-jewel dark:text-emerald-300 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-3.5 h-3.5" />
            </span>
            <span className="truncate">{isAr ? 'ختام الصلاة' : 'Post-Prayer'}</span>
          </div>
          <span className="text-[11px] px-2 py-0.5 rounded-full bg-white/80 dark:bg-emerald-jewel/30 text-emerald-jewel dark:text-emerald-200 border border-emerald-jewel/25 font-mono tabular-nums font-bold shrink-0">
            33×3
          </span>
        </button>

        {/* Tile 4: Qadaa Missed Prayers Log (Opaline Plum-Gold Ledger Tile) */}
        <button
          type="button"
          onClick={() => {
            soundSynth.playTactileClick();
            haptic.vibrateLight();
            if (isExtrasExpanded && sanctuaryTab === 'qadaa') {
              setIsExtrasExpanded(false);
            } else {
              setSanctuaryTab('qadaa');
              setIsExtrasExpanded(true);
            }
          }}
          className={`min-h-[48px] px-3 py-2.5 rounded-[18px] border text-xs font-bold flex items-center justify-between gap-2 cursor-pointer active:scale-95 transition-all ${
            isExtrasExpanded && sanctuaryTab === 'qadaa'
              ? 'plum-cockpit text-white border-solar-gold/45'
              : 'bg-plum-soft/75 dark:bg-plum-royal/25 border-plum-border dark:border-solar-gold/25 text-plum-deep dark:text-plum-soft hover:brightness-98'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-6 h-6 rounded-lg bg-solar-gold/20 text-solar-gold-ink dark:text-solar-gold flex items-center justify-center shrink-0">
              <RotateCcw className="w-3.5 h-3.5" />
            </span>
            <span className="truncate">{isAr ? 'سجل القضاء' : 'Qadaa Log'}</span>
          </div>
          <span className="text-[11px] px-2 py-0.5 rounded-full bg-white/80 dark:bg-plum-deep/70 text-plum-royal dark:text-solar-gold border border-plum-border dark:border-solar-gold/30 font-bold shrink-0">
            {isAr ? 'فوائت' : 'Track'}
          </span>
        </button>
      </div>

      {/* ============================================================ */}
      {/* 3. ACTIVE ADHAN AUDIO / PRE-PRAYER / JUST LOGGED BANNERS     */}
      {/* ============================================================ */}
      {isAdhanPlaying && (
        <div className="p-3 rounded-2xl bg-solar-gold-soft/90 dark:bg-solar-gold/15 border border-solar-gold/45 flex items-center justify-between gap-3 animate-pulse shadow-xs">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-solar-gold text-plum-deep flex items-center justify-center shrink-0 shadow-md">
              <Volume2 className="w-4 h-4 animate-bounce" />
            </div>
            <div className="min-w-0">
              <h4 className="text-xs sm:text-sm font-bold text-plum-deep dark:text-solar-gold-soft truncate">
                {isAr ? '📢 يُرفع الآن صوت الأذان الشريف' : 'Adhan is currently playing'}
              </h4>
              <p className="text-[11px] text-solar-gold-ink dark:text-solar-gold truncate">
                {isAr
                  ? `بصوت: ${MUADHIN_OPTIONS.find((m) => m.id === userState?.settings?.prayerAudioSettings?.muadhin)?.nameAr || 'الحرم المكي'}`
                  : 'Call to prayer is live'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleStopAdhan}
            className="min-h-[44px] flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-solar-gold hover:brightness-105 active:scale-95 text-plum-deep text-xs font-bold shadow-md cursor-pointer transition-all shrink-0"
          >
            <VolumeX className="w-3.5 h-3.5" />
            <span>{isAr ? 'إيقاف / كتم 🔇' : 'Mute'}</span>
          </button>
        </div>
      )}

      {/* 10-Minute Pre-Prayer Reminder Alert */}
      {(() => {
        const pAudio = userState?.settings?.prayerAudioSettings;
        const preMinutes = pAudio?.prePrayerAlertMinutes ?? 10;
        const isPreDue =
          (pAudio?.prePrayerAlertEnabled ?? true) &&
          nextPrayer.minutesRemaining <= preMinutes &&
          nextPrayer.minutesRemaining > 0;

        if (isPreDue && dismissedAlertPrayer !== nextPrayer.arabicName) {
          return (
            <div className="p-2.5 rounded-2xl bg-emerald-mist/85 dark:bg-emerald-jewel/20 border border-emerald-jewel/35 flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-7 h-7 rounded-lg bg-emerald-jewel/20 text-emerald-jewel dark:text-emerald-300 flex items-center justify-center shrink-0">
                  <BellRing className="w-4 h-4 animate-pulse" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-plum-deep dark:text-emerald-100 truncate tabular-nums">
                    {isAr
                      ? `🔔 اقترب موعد صلاة ${nextPrayer.arabicName} (متبقي ${nextPrayer.minutesRemaining}د)`
                      : `Upcoming: ${nextPrayer.arabicName} in ${nextPrayer.minutesRemaining}m`}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setDismissedAlertPrayer(nextPrayer.arabicName)}
                className="min-w-[36px] min-h-[36px] touch-target text-emerald-jewel dark:text-emerald-300 hover:brightness-75 p-1 text-xs font-bold shrink-0 cursor-pointer flex items-center justify-center"
                title="إخفاء التنبيه"
                aria-label="إخفاء التنبيه"
              >
                ✕
              </button>
            </div>
          );
        }
        return null;
      })()}

      {/* Just Logged Celebration Banner */}
      {justLoggedPrayer && (
        <div className="p-3 rounded-2xl bg-emerald-mist/90 dark:bg-emerald-jewel/20 border border-emerald-jewel/35 flex items-center justify-between gap-3 animate-fade-in">
          <div className="flex items-center gap-2.5 min-w-0">
            <CheckCircle2 className="w-5 h-5 text-emerald-jewel dark:text-emerald-300 shrink-0" />
            <div className="min-w-0">
              <h5 className="text-xs font-bold text-plum-deep dark:text-emerald-100 truncate">
                {isAr ? `تقبل الله صلاة ${justLoggedPrayer.title}!` : `Prayer logged!`}
              </h5>
              <p className="text-[11px] text-emerald-jewel dark:text-emerald-300 truncate">
                {isAr ? 'هل تود ختام الصلاة بالأذكار والتسبيح النبوي؟' : 'Ready for post-prayer dhikr?'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                soundSynth.playTactileClick();
                haptic.vibrateLight();
                setIsExtrasExpanded(true);
                setSanctuaryTab('tasbih');
                setJustLoggedPrayer(null);
              }}
              className="min-h-[40px] touch-target-y px-3 py-1.5 rounded-xl bg-emerald-jewel hover:brightness-110 text-white text-xs font-bold shadow-xs cursor-pointer transition-all active:scale-95 flex items-center gap-1.5"
            >
              <span>📿</span>
              <span>{isAr ? 'ابدأ ختام الصلاة' : 'Start Dhikr'}</span>
            </button>
            <button
              type="button"
              onClick={() => setJustLoggedPrayer(null)}
              className="min-h-[40px] touch-target-y px-2.5 py-1.5 rounded-xl bg-plum-soft dark:bg-white/10 text-plum-royal dark:text-zinc-300 text-xs font-bold hover:brightness-95 transition-colors cursor-pointer"
            >
              {isAr ? 'لاحقاً' : 'Later'}
            </button>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* 4. CENTERED POPUP MODAL FOR SANCTUARY EXTRAS (NAWAFIL & DHIKR) */}
      {/* ============================================================ */}
      {isExtrasExpanded &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-[95] flex items-center justify-center p-3 sm:p-4 bg-plum-deep/70 dark:bg-black/80 backdrop-blur-xs animate-fade-in"
            onClick={() => setIsExtrasExpanded(false)}
          >
            <div
              className="w-full max-w-2xl max-h-[88dvh] overflow-y-auto overscroll-contain rounded-[28px] opaline-glass bg-opaline-canvas dark:bg-plum-deep border border-plum-border dark:border-white/15 p-4 sm:p-5 space-y-4 shadow-2xl animate-scale-in"
              dir={isAr ? 'rtl' : 'ltr'}
              onClick={(e) => e.stopPropagation()}
            >
              {/* Popup Modal Header */}
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-plum-border/70 dark:border-white/10">
                <div className="flex items-center gap-2.5">
                  <span className="w-9 h-9 rounded-2xl plum-cockpit text-solar-gold flex items-center justify-center text-lg">
                    📿
                  </span>
                  <div>
                    <h3 className="text-sm sm:text-base font-bold text-plum-deep dark:text-white">
                      {isAr ? 'محراب السنن، الأذكار، وقيام الليل' : 'Sunan, Dhikr & Night Vigil'}
                    </h3>
                    <span className="text-[11px] text-plum-royal/75 dark:text-zinc-400 tabular-nums">
                      {isAr ? 'إنجاز الفرائض اليوم:' : 'Daily Prayers:'}{' '}
                      <strong className="font-mono text-emerald-jewel dark:text-emerald-300">
                        <bdi dir="ltr">{completedPrayersCount}/5</bdi>
                      </strong>{' '}
                      ({Math.round((completedPrayersCount / 5) * 100)}%)
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsExtrasExpanded(false)}
                  className="min-h-[44px] px-3.5 py-1.5 rounded-full bg-plum-soft dark:bg-white/10 hover:bg-plum-border/60 dark:hover:bg-white/15 text-plum-royal dark:text-zinc-200 text-xs font-bold cursor-pointer transition-colors"
                >
                  ✕ {isAr ? 'إغلاق' : 'Close'}
                </button>
              </div>

              {/* Quick Audio & Progress Bar inside Extras */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
              {(() => {
                const fridayStatus = checkIsFridaySalawatWindow(currentTime, loc);
                if (fridayStatus.isWindow) {
                  return (
                    <button
                      type="button"
                      onClick={() => {
                        soundSynth.playTactileClick();
                        haptic.vibrateLight();
                        if (onOpenSmartTasbih) onOpenSmartTasbih('salawat_ibrahimiyyah');
                      }}
                      className="min-h-[40px] touch-target-y flex items-center gap-1 px-3 py-1 rounded-xl bg-solar-gold-soft dark:bg-solar-gold/15 hover:brightness-95 border border-solar-gold/35 text-solar-gold-ink dark:text-solar-gold text-xs font-bold cursor-pointer transition-all active:scale-95"
                    >
                      <span>🌸</span>
                      <span>{isAr ? 'الصلاة الإبراهيمية' : 'Salawat'}</span>
                    </button>
                  );
                }
                return null;
              })()}

              {/* Adhan Audio Play / Stop */}
              <button
                type="button"
                onClick={() => {
                  if (isAdhanPlaying) {
                    handleStopAdhan();
                  } else {
                    handlePlayAdhan();
                  }
                }}
                className={`min-h-[40px] touch-target-y flex items-center gap-1.5 px-3 py-1 rounded-xl border text-xs font-bold cursor-pointer transition-all active:scale-95 ${
                  isAdhanPlaying
                    ? 'bg-solar-gold text-plum-deep border-solar-gold animate-pulse'
                    : 'bg-plum-soft/80 dark:bg-white/10 text-plum-royal dark:text-zinc-200 border-plum-border dark:border-white/15'
                }`}
              >
                {isAdhanPlaying ? (
                  <>
                    <VolumeX className="w-3.5 h-3.5 text-plum-deep shrink-0" />
                    <span>{isAr ? 'كتم 🔇' : 'Mute'}</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="w-3.5 h-3.5 text-solar-gold-ink dark:text-solar-gold shrink-0" />
                    <span>{isAr ? 'سماع الأذان' : 'Adhan'}</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* 5-Pillar Segmented Tabs */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-1.5 p-1 rounded-2xl bg-plum-soft/75 dark:bg-white/[0.05] border border-plum-border dark:border-white/10">
            <button
              type="button"
              onClick={() => {
                soundSynth.playTactileClick();
                haptic.vibrateLight();
                setSanctuaryTab('meeqat');
              }}
              className={`min-h-[44px] py-2 px-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                sanctuaryTab === 'meeqat'
                  ? 'bg-white dark:bg-plum-royal text-plum-deep dark:text-solar-gold shadow-sm ring-1 ring-plum-border dark:ring-solar-gold/35'
                  : 'text-plum-royal/75 dark:text-zinc-300 hover:text-plum-deep dark:hover:text-white'
              }`}
            >
              <span>🕌</span>
              <span className="truncate">{isAr ? 'بطاقة الميقات' : 'Meeqat Card'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundSynth.playTactileClick();
                haptic.vibrateLight();
                setSanctuaryTab('qiyam');
              }}
              className={`min-h-[44px] py-2 px-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                sanctuaryTab === 'qiyam'
                  ? 'bg-white dark:bg-plum-royal text-plum-royal dark:text-solar-gold shadow-sm ring-1 ring-plum-border dark:ring-solar-gold/35'
                  : 'text-plum-royal/75 dark:text-zinc-300 hover:text-plum-deep dark:hover:text-white'
              }`}
            >
              <span>🌌</span>
              <span className="truncate">{isAr ? 'قيام الليل' : 'Night Vigil'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundSynth.playTactileClick();
                haptic.vibrateLight();
                setSanctuaryTab('sunan');
              }}
              className={`min-h-[44px] py-2 px-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                sanctuaryTab === 'sunan'
                  ? 'bg-white dark:bg-plum-royal text-solar-gold-ink dark:text-solar-gold shadow-sm ring-1 ring-solar-gold/40 dark:ring-solar-gold/40'
                  : 'text-plum-royal/75 dark:text-zinc-300 hover:text-plum-deep dark:hover:text-white'
              }`}
            >
              <span>🕊️</span>
              <span className="truncate">{isAr ? 'السنن الرواتب (١٢)' : 'Sunan Rawatib'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundSynth.playTactileClick();
                haptic.vibrateLight();
                setSanctuaryTab('qadaa');
              }}
              className={`min-h-[44px] py-2 px-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                sanctuaryTab === 'qadaa'
                  ? 'bg-white dark:bg-plum-royal text-plum-royal dark:text-solar-gold shadow-sm ring-1 ring-plum-border dark:ring-solar-gold/35'
                  : 'text-plum-royal/75 dark:text-zinc-300 hover:text-plum-deep dark:hover:text-white'
              }`}
            >
              <span>⚖️</span>
              <span className="truncate">{isAr ? 'قضاء الفوائت' : 'Qadaa Debt'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundSynth.playTactileClick();
                haptic.vibrateLight();
                setSanctuaryTab('tasbih');
              }}
              className={`col-span-2 sm:col-span-1 min-h-[44px] py-2 px-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                sanctuaryTab === 'tasbih'
                  ? 'bg-white dark:bg-plum-royal text-emerald-jewel dark:text-emerald-300 shadow-sm ring-1 ring-emerald-jewel/35 dark:ring-emerald-400/40'
                  : 'text-plum-royal/75 dark:text-zinc-300 hover:text-plum-deep dark:hover:text-white'
              }`}
            >
              <span>📿</span>
              <span className="truncate">{isAr ? 'المسبحة والأذكار' : 'Tasbih & Dhikr'}</span>
            </button>
          </div>

          {/* TAB 1 (Inside Extras): Atmospheric Circadian Hero Stage */}
          {sanctuaryTab === 'meeqat' && (
            <div
              className={`group relative overflow-hidden rounded-3xl p-4 sm:p-5 border transition-all duration-300 shadow-xs ${
                isNextPrayerDone
                  ? 'bg-emerald-mist/85 dark:bg-emerald-jewel/15 border-emerald-jewel/35'
                  : `bg-gradient-to-br ${heroTheme.gradientLight} dark:${heroTheme.gradientDark} ${heroTheme.borderLight} dark:${heroTheme.borderDark}`
              }`}
            >
              <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <p dir="rtl" lang="ar" className="font-quran tashkeel-text leading-[2.2] text-xs sm:text-sm text-plum-deep dark:text-zinc-100 font-medium">
                    «{heroTheme.virtueAr || (isAr ? 'الصلاة على وقتها أحب الأعمال إلى الله • تهيأ بالسكينة وإسباغ الوضوء' : 'On-time prayer is beloved to Allah')}»
                  </p>
                </div>
                <div className="shrink-0">
                  {nextPrayer.name === 'sunrise' ? (
                    <button
                      type="button"
                      onClick={() => {
                        soundSynth.playTactileClick();
                        haptic.vibrateLight();
                        setNawafilModalTab('dhuha');
                        setIsNawafilModalOpen(true);
                      }}
                      className="w-full md:w-auto min-h-[44px] px-5 py-2.5 rounded-2xl bg-solar-gold hover:brightness-105 text-plum-deep font-bold text-xs shadow-xs cursor-pointer transition-all active:scale-95"
                    >
                      ☀️ {isAr ? 'صلاة الضحى والإشراق (+20ن)' : 'Dhuha Prayer (+20 XP)'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        soundSynth.playTactileClick();
                        haptic.vibrateLight();
                        handleOpenPrayerModal(nextPrayer.name as PrayerName);
                      }}
                      className="w-full md:w-auto min-h-[44px] px-5 py-2.5 rounded-2xl bg-emerald-jewel hover:brightness-110 text-white font-bold text-xs shadow-xs cursor-pointer transition-all active:scale-95"
                    >
                      🤲 {isNextPrayerDone
                        ? (isAr ? `تعديل تسجيل ${nextPrayer.arabicName}` : `Edit ${nextPrayer.arabicName}`)
                        : (isAr ? `تسجيل صلاة ${nextPrayer.arabicName} (+25ن)` : `Log ${nextPrayer.arabicName}`)}
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

      {/* ============================================================ */}
      {/* TAB 2: 🌌 QIYAM AL-LAYL SANCTUARY (3 RANKS & LAST THIRD)     */}
      {/* ============================================================ */}
      {sanctuaryTab === 'qiyam' && (
        <div className="space-y-5 animate-fade-in">
          {/* Astronomical Night Intervals & Divine Descent Banner */}
          <div className="p-5 rounded-3xl plum-cockpit text-white space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-solar-gold/25 pb-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-solar-gold/15 border border-solar-gold/35 flex items-center justify-center text-xl shrink-0">
                  🌌
                </div>
                <div>
                  <h4 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
                    <span>{isAr ? 'حاسبة الثلث الأخير من الليل وميقات النزول الإلهي' : 'Last Third of Night & Divine Descent'}</span>
                  </h4>
                  <span className="text-[11px] text-plum-soft/85 block">
                    {isAr ? `محسوب فلكياً لمدينة: ${activeCity.nameAr}` : `Calculated for: ${activeCity.nameEn}`}
                  </span>
                </div>
              </div>

              {nightIntervals.isCurrentlyLastThird ? (
                <span className="px-3 py-1 rounded-full bg-emerald-jewel/35 border border-emerald-300/45 text-emerald-mist text-xs font-bold animate-pulse flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-300 animate-ping" />
                  <span>{isAr ? 'وقت النزول الإلهي قائم الآن!' : 'Last Third Active Now!'}</span>
                </span>
              ) : (
                <span className="px-3 py-1 rounded-full bg-white/10 border border-solar-gold/35 text-solar-gold-soft text-xs font-bold font-mono tabular-nums">
                  {nightIntervals.isCurrentlyNight
                    ? (isAr ? `⏳ يبدأ الثلث الأخير بعد ${Math.floor(nightIntervals.minutesToLastThird / 60)}س و ${nightIntervals.minutesToLastThird % 60}د` : `Starts in ${nightIntervals.minutesToLastThird}m`)
                    : (isAr ? `يبدأ في ليلتكم: ${nightIntervals.formattedLastThird}` : `Starts at ${nightIntervals.formattedLastThird}`)}
                </span>
              )}
            </div>

            {/* Night Timings Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-center">
              <div className="p-3 rounded-2xl bg-white/5 border border-white/10">
                <span className="text-[11px] text-plum-soft/85 block mb-0.5">نصف الليل الشرعي (نهاية العشاء)</span>
                <strong className="text-sm sm:text-base font-mono tabular-nums font-bold text-white">
                  {nightIntervals.formattedMidnight} ⏳
                </strong>
              </div>

              <div className="p-3 rounded-2xl bg-solar-gold/15 border border-solar-gold/45 ring-1 ring-solar-gold/30">
                <span className="text-[11px] text-solar-gold-soft block font-bold mb-0.5">بدء الثلث الأخير (النزول الإلهي)</span>
                <strong className="text-sm sm:text-base font-mono tabular-nums font-bold text-solar-gold">
                  {nightIntervals.formattedLastThird} 🌟
                </strong>
              </div>

              <div className="p-3 rounded-2xl bg-white/5 border border-white/10">
                <span className="text-[11px] text-plum-soft/85 block mb-0.5">طلوع الفجر الصادق</span>
                <strong className="text-sm sm:text-base font-mono tabular-nums font-bold text-white">
                  {formatPrayerTime(prayerTimes.fajr, isAr)} 🌄
                </strong>
              </div>
            </div>

            {/* Authentic Hadith on Divine Descent */}
            <blockquote dir="rtl" lang="ar" className="p-3.5 rounded-xl bg-plum-deep/65 border border-solar-gold/25 text-xs sm:text-sm text-plum-soft font-quran tashkeel-text leading-[2.2]">
              عَنْ أَبِي هُرَيْرَةَ رَضِيَ اللَّهُ عَنْهُ، أَنَّ رَسُولَ اللَّهِ ﷺ قَالَ:
              <br />
              «<strong className="text-solar-gold">يَنْزِلُ رَبُّنَا تَبَارَكَ وَتَعَالَى كُلَّ لَيْلَةٍ إِلَى السَّمَاءِ الدُّنْيَا حِينَ يَبْقَى ثُلُثُ اللَّيْلِ الآخِرُ</strong>، فَيَقُولُ: <strong className="text-emerald-mist">مَنْ يَدْعُونِي فَأَسْتَجِيبَ لَهُ، مَنْ يَسْأَلُنِي فَأُعْطِيَهُ، مَنْ يَسْتَغْفِرُنِي فَأَغْفِرَ لَهُ</strong>»
              <span className="block text-[11px] text-plum-soft/75 mt-1 font-sans">
                (متفق عليه: صحيح البخاري 1145، وصحيح مسلم 758)
              </span>
            </blockquote>
          </div>

          {/* Central Hadith: 10, 100, 1000 Ayat */}
          <div className="p-4 rounded-2xl bg-plum-soft/75 dark:bg-plum-royal/25 border border-plum-border dark:border-solar-gold/25 space-y-2">
            <div className="flex items-center gap-2 text-plum-royal dark:text-solar-gold text-xs font-bold">
              <BookOpen className="w-4 h-4 shrink-0" />
              <span>الحديث النبوي الصريح في مراتب قيام الليل بالآيات:</span>
            </div>
            <p dir="rtl" lang="ar" className="font-quran tashkeel-text leading-[2.2] text-xs sm:text-sm text-plum-deep dark:text-zinc-100">
              قال رسول الله ﷺ: «<strong className="text-solar-gold-ink dark:text-solar-gold">مَنْ قَامَ بِعَشْرِ آيَاتٍ لَمْ يُكْتَبْ مِنَ الْغَافِلِينَ</strong>، وَ<strong className="text-emerald-jewel dark:text-emerald-300">مَنْ قَامَ بِمِائَةِ آيَةٍ كُتِبَ مِنَ الْقَانِتِينَ</strong>، وَ<strong className="text-plum-royal dark:text-plum-soft">مَنْ قَامَ بِأَلْفِ آيَةٍ كُتِبَ مِنَ الْمُقَنْطِرِينَ</strong>» (رواه أبو داود وصححه الألباني).
            </p>
          </div>

          {/* 3 Interactive Ranks Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {/* Rank 1: 10 Ayat (Solar Gold) */}
            <div className="p-4 rounded-3xl bg-solar-gold-soft/75 dark:bg-solar-gold/10 border border-solar-gold/35 flex flex-col justify-between space-y-3">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="px-2.5 py-0.5 rounded-full bg-solar-gold text-plum-deep font-bold text-xs">
                    ١٠ آيات
                  </span>
                  <span className="text-xs font-bold text-solar-gold-ink dark:text-solar-gold">🛡️ نجاة من الغفلة</span>
                </div>
                <h5 dir="rtl" lang="ar" className="text-xs sm:text-sm font-bold text-plum-deep dark:text-solar-gold-soft tashkeel-text">
                  «لَمْ يُكْتَبْ مِنَ الْغَافِلِينَ»
                </h5>
                <p className="text-[11px] text-plum-deep/80 dark:text-zinc-300 leading-relaxed">
                  الحد الأدنى الذي يرفعك من ديوان الغافلين، ركعتان خفيفتان لا تستغرقان سوى دقيقة أو دقيقتين.
                </p>
                <div className="p-2.5 rounded-xl bg-white dark:bg-plum-deep/75 border border-solar-gold/30 text-[11px] text-plum-deep dark:text-zinc-200 space-y-1">
                  <strong className="text-solar-gold-ink dark:text-solar-gold block font-bold">كيف تقرؤها عملياً:</strong>
                  <span>• الفاتحة (٧) + الإخلاص (٤) = ١١ آية ✅</span>
                  <br />
                  <span>• أو الفاتحة + المعوذتين = ١٨ آية ✅</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleLogNafilaDirect('qiyam', 'قيام الليل (مرتبة الـ 10 آيات)', 30)}
                className="w-full min-h-[44px] py-2.5 px-3 rounded-xl bg-solar-gold hover:brightness-105 active:scale-95 text-plum-deep font-bold text-xs cursor-pointer transition-all shadow-xs flex items-center justify-center gap-1.5"
              >
                <span>🌟</span>
                <span>{todayLog?.qiyamNightDone ? 'سُجّل قيام الليلة ✓' : 'اعتمد ورد الـ 10 آيات (+30ن)'}</span>
              </button>
            </div>

            {/* Rank 2: 100 Ayat (Jewel Emerald) */}
            <div className="p-4 rounded-3xl bg-emerald-mist/75 dark:bg-emerald-jewel/15 border border-emerald-jewel/30 flex flex-col justify-between space-y-3">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-jewel text-white font-bold text-xs">
                    ١٠٠ آية
                  </span>
                  <span className="text-xs font-bold text-emerald-jewel dark:text-emerald-300">🌿 رتبة القنوت</span>
                </div>
                <h5 dir="rtl" lang="ar" className="text-xs sm:text-sm font-bold text-plum-deep dark:text-emerald-100 tashkeel-text">
                  «كُتِبَ مِنَ الْقَانِتِينَ»
                </h5>
                <p className="text-[11px] text-plum-deep/80 dark:text-zinc-300 leading-relaxed">
                  القانت هو المطيع الخاشع الدائم على العبادة. تستغرق قرابة 8 إلى 12 دقيقة.
                </p>
                <div className="p-2.5 rounded-xl bg-white dark:bg-plum-deep/75 border border-emerald-jewel/25 text-[11px] text-plum-deep dark:text-zinc-200 space-y-1">
                  <strong className="text-emerald-jewel dark:text-emerald-300 block font-bold">كيف تقرؤها عملياً:</strong>
                  <span>• سورة الواقعة (٩٦) + الفاتحة = ١٠٣ آيات ✅</span>
                  <br />
                  <span>• الملك (٣٠) + القلم (٥٢) + الفاتحة + الإخلاص ✅</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleLogNafilaDirect('qiyam', 'قيام الليل (مرتبة الـ 100 آية)', 35)}
                className="w-full min-h-[44px] py-2.5 px-3 rounded-xl bg-emerald-jewel hover:brightness-110 active:scale-95 text-white font-bold text-xs cursor-pointer transition-all shadow-xs flex items-center justify-center gap-1.5"
              >
                <span>🌿</span>
                <span>{todayLog?.qiyamNightDone ? 'سُجّل قيام الليلة ✓' : 'اعتمد ورد الـ 100 آية (+35ن)'}</span>
              </button>
            </div>

            {/* Rank 3: 1000 Ayat (Royal Plum) */}
            <div className="p-4 rounded-3xl bg-plum-soft/80 dark:bg-plum-royal/30 border border-plum-border dark:border-solar-gold/25 flex flex-col justify-between space-y-3">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="px-2.5 py-0.5 rounded-full bg-plum-royal text-white dark:bg-solar-gold dark:text-plum-deep font-bold text-xs">
                    ١٠٠٠ آية
                  </span>
                  <span className="text-xs font-bold text-plum-royal dark:text-solar-gold">👑 قناطير الأجر</span>
                </div>
                <h5 dir="rtl" lang="ar" className="text-xs sm:text-sm font-bold text-plum-deep dark:text-plum-soft tashkeel-text">
                  «كُتِبَ مِنَ الْمُقَنْطِرِينَ»
                </h5>
                <p className="text-[11px] text-plum-deep/80 dark:text-zinc-300 leading-relaxed">
                  أصحاب القناطير المقنطرة من النعيم (القنطار خير مما طلعت عليه الشمس). تستغرق 45-60 دقيقة.
                </p>
                <div className="p-2.5 rounded-xl bg-white dark:bg-plum-deep/75 border border-plum-border dark:border-white/15 text-[11px] text-plum-deep dark:text-zinc-200 space-y-1">
                  <strong className="text-plum-royal dark:text-solar-gold block font-bold">كيف تقرؤها عملياً:</strong>
                  <span>• قراءة جزأي (تبارك وعمّ كاملين) = ١٠٠٢ آية مع الفاتحة ✅</span>
                  <br />
                  <span>• يُصلى بها ركعات التهجد في الثلث الأخير ✅</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleLogNafilaDirect('qiyam', 'قيام الليل (مرتبة الـ 1000 آية المقنطرين)', 50)}
                className="w-full min-h-[44px] py-2.5 px-3 rounded-xl bg-plum-royal hover:bg-plum-deep dark:bg-solar-gold dark:hover:bg-solar-gold/90 active:scale-95 text-white dark:text-plum-deep font-bold text-xs cursor-pointer transition-all shadow-xs flex items-center justify-center gap-1.5"
              >
                <span>👑</span>
                <span>{todayLog?.qiyamNightDone ? 'سُجّل قيام الليلة ✓' : 'اعتمد ورد الـ 1000 آية (+50ن)'}</span>
              </button>
            </div>
          </div>

          {/* Prophet's Grand Tahajjud Dua (Bukhari & Muslim) */}
          <div className="p-4 rounded-3xl plum-cockpit text-white space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-xs font-bold text-solar-gold-soft flex items-center gap-1.5">
                <span>🤲</span>
                <span>دُعَاءُ التَّهَجُّدِ وَاسْتِفْتَاحِ اللَّيْلِ النَّبَوِيُّ (مُتَّفَقٌ عَلَيْهِ):</span>
              </span>
              <button
                type="button"
                onClick={() =>
                  handleCopyText(
                    'اللَّهُمَّ لَكَ الحَمْدُ أَنْتَ نُورُ السَّمَاوَاتِ وَالأَرْضِ وَمَنْ فِيهِنَّ، وَلَكَ الحَمْدُ أَنْتَ قَيِّمُ السَّمَاوَاتِ وَالأَرْضِ وَمَنْ فِيهِنَّ، وَلَكَ الحَمْدُ أَنْتَ الحَقُّ، وَوَعْدُكَ الحَقُّ، وَقَوْلُكَ الحَقُّ، وَلِقَاؤُكَ حَقٌّ، وَالجَنَّةُ حَقٌّ، وَالنَّارُ حَقٌّ، وَالنَّبِيُّونَ حَقٌّ، وَمُحَمَّدٌ حَقٌّ، وَالسَّاعَةُ حَقٌّ. اللَّهُمَّ لَكَ أَسْلَمْتُ، وَبِكَ آمَنْتُ، وَعَلَيْكَ تَوَكَّلْتُ، وَإِلَيْكَ أَنَبْتُ، وَبِكَ خَاصَمْتُ، وَإِلَيْكَ حَاكَمْتُ، فَاغْفِرْ لِي مَا قَدَّمْتُ وَمَا أَخَّرْتُ، وَمَا أَسْرَرْتُ وَمَا أَعْلَنْتُ، أَنْتَ المُقَدِّمُ وَأَنْتَ المُؤَخِّرُ، لاَ إِلَهَ إِلَّا أَنْتَ.',
                    'tahajjud_dua'
                  )
                }
                className="min-h-[36px] touch-target-y px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-solar-gold-soft text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer"
              >
                {copiedId === 'tahajjud_dua' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedId === 'tahajjud_dua' ? 'تم النسخ' : 'نسخ الدعاء'}</span>
              </button>
            </div>

            <p dir="rtl" lang="ar" className="p-3.5 rounded-xl bg-plum-deep/70 border border-solar-gold/20 text-xs sm:text-sm font-quran tashkeel-text leading-[2.2] text-plum-soft select-text">
              «اللَّهُمَّ لَكَ الحَمْدُ أَنْتَ نُورُ السَّمَاوَاتِ وَالأَرْضِ وَمَنْ فِيهِنَّ، وَلَكَ الحَمْدُ أَنْتَ قَيِّمُ السَّمَاوَاتِ وَالأَرْضِ وَمَنْ فِيهِنَّ، وَلَكَ الحَمْدُ أَنْتَ الحَقُّ، وَوَعْدُكَ الحَقُّ... اللَّهُمَّ لَكَ أَسْلَمْتُ، وَبِكَ آمَنْتُ، وَعَلَيْكَ تَوَكَّلْتُ، وَإِلَيْكَ أَنَبْتُ، وَبِكَ خَاصَمْتُ، وَإِلَيْكَ حَاكَمْتُ، فَاغْفِرْ لِي مَا قَدَّمْتُ وَمَا أَخَّرْتُ، وَمَا أَسْرَرْتُ وَمَا أَعْلَنْتُ، أَنْتَ المُقَدِّمُ وَأَنْتَ المُؤَخِّرُ، لاَ إِلَهَ إِلَّا أَنْتَ»
            </p>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* TAB 3: 🕊️ 12 SUNAN RAWATIB & DAILY VOLUNTARY PRAYERS         */}
      {/* ============================================================ */}
      {sanctuaryTab === 'sunan' && (
        <div className="space-y-5 animate-fade-in">
          {/* Confirmed 12 Sunan Rawatib Tracker ("Built a House in Jannah") */}
          <div className="p-5 rounded-3xl bg-solar-gold-soft/75 dark:bg-solar-gold/10 border border-solar-gold/35 space-y-4 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-solar-gold/25 pb-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-solar-gold/20 border border-solar-gold/35 text-solar-gold-ink dark:text-solar-gold flex items-center justify-center text-xl shrink-0">
                  🏰
                </div>
                <div>
                  <h4 className="text-sm sm:text-base font-bold text-plum-deep dark:text-white flex items-center gap-2 flex-wrap">
                    <span>السنن الرواتب الاثنتا عشرة المؤكدة</span>
                    <span className="font-mono tabular-nums text-xs px-2 py-0.5 rounded-full bg-white/85 dark:bg-solar-gold/20 text-solar-gold-ink dark:text-solar-gold border border-solar-gold/30">
                      {totalSunnahRakatsCompleted}/12 ركعة
                    </span>
                  </h4>
                  <span dir="rtl" lang="ar" className="text-[11px] text-solar-gold-ink dark:text-solar-gold font-semibold block tashkeel-text">
                    «مَنْ صَلَّى فِي يَوْمٍ وَلَيْلَةٍ ثِنْتَيْ عَشْرَةَ رَكْعَةً بُنِيَ لَهُ بَيْتٌ فِي الْجَنَّةِ» (رواه مسلم)
                  </span>
                </div>
              </div>

              {/* Progress Ring / Percentage */}
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold tabular-nums px-3 py-1 rounded-full bg-white/85 dark:bg-solar-gold/20 border border-solar-gold/35 text-solar-gold-ink dark:text-solar-gold">
                  {Math.round((totalSunnahRakatsCompleted / 12) * 100)}% تم أداؤه
                </span>
              </div>
            </div>

            {/* 12 Sunan Distribution Grid with Classical Fiqh Linguistic Terms (100% Interactive) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
              {/* Fajr 2 Sunnah */}
              <button
                type="button"
                onClick={() => {
                  soundSynth.playTactileClick();
                  haptic.vibrateLight();
                  handleOpenPrayerModal('fajr');
                }}
                className="p-3 rounded-2xl opaline-glass hover:border-plum-royal/40 space-y-1 text-start cursor-pointer active:scale-95 transition-all"
              >
                <div className="flex items-center justify-between font-bold">
                  <span className="text-plum-royal dark:text-solar-gold">سُنّة الفجر الاستفتاحية</span>
                  <span className="font-mono text-xs text-solar-gold-ink dark:text-solar-gold">٢ ركعة ←</span>
                </div>
                <p className="text-[11px] text-plum-royal/75 dark:text-zinc-400">
                  السنة السابقة قبل فريضة الفجر • اضغط للتوثيق
                </p>
              </button>

              {/* Dhuhr 4+2 Sunnah */}
              <button
                type="button"
                onClick={() => {
                  soundSynth.playTactileClick();
                  haptic.vibrateLight();
                  handleOpenPrayerModal('dhuhr');
                }}
                className="p-3 rounded-2xl opaline-glass hover:border-solar-gold/60 space-y-1 text-start cursor-pointer active:scale-95 transition-all"
              >
                <div className="flex items-center justify-between font-bold">
                  <span className="text-solar-gold-ink dark:text-solar-gold">سُنّة الظهر الرواتب</span>
                  <span className="font-mono text-xs text-solar-gold-ink dark:text-solar-gold">٤ + ٢ ركعة ←</span>
                </div>
                <p className="text-[11px] text-plum-royal/75 dark:text-zinc-400">
                  ٤ سابقة استفتاحية + ٢ لاحقة معقبة • اضغط للتوثيق
                </p>
              </button>

              {/* Maghrib 2 Sunnah */}
              <button
                type="button"
                onClick={() => {
                  soundSynth.playTactileClick();
                  haptic.vibrateLight();
                  handleOpenPrayerModal('maghrib');
                }}
                className="p-3 rounded-2xl opaline-glass hover:border-emerald-jewel/50 space-y-1 text-start cursor-pointer active:scale-95 transition-all"
              >
                <div className="flex items-center justify-between font-bold">
                  <span className="text-emerald-jewel dark:text-emerald-300">سُنّة المغرب المعقبة</span>
                  <span className="font-mono text-xs text-solar-gold-ink dark:text-solar-gold">٢ ركعة ←</span>
                </div>
                <p className="text-[11px] text-plum-royal/75 dark:text-zinc-400">
                  السنة اللاحقة المعقبة بعد المغرب • اضغط للتوثيق
                </p>
              </button>

              {/* Isha 2 Sunnah */}
              <button
                type="button"
                onClick={() => {
                  soundSynth.playTactileClick();
                  haptic.vibrateLight();
                  handleOpenPrayerModal('isha');
                }}
                className="p-3 rounded-2xl opaline-glass hover:border-plum-royal/40 space-y-1 text-start cursor-pointer active:scale-95 transition-all"
              >
                <div className="flex items-center justify-between font-bold">
                  <span className="text-plum-royal dark:text-plum-soft">سُنّة العشاء المعقبة</span>
                  <span className="font-mono text-xs text-solar-gold-ink dark:text-solar-gold">٢ ركعة ←</span>
                </div>
                <p className="text-[11px] text-plum-royal/75 dark:text-zinc-400">
                  السنة اللاحقة بعد العشاء والوتر • اضغط للتوثيق
                </p>
              </button>
            </div>
          </div>

          {/* Daily Major Nawafil Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {/* Dhuha */}
            <div className="p-4 rounded-3xl opaline-glass flex flex-col justify-between space-y-3">
              <div className="space-y-1">
                <div className="flex items-center justify-between font-bold text-xs">
                  <span className="flex items-center gap-1.5 text-solar-gold-ink dark:text-solar-gold">
                    <span>☀️</span>
                    <span>صلاة الضحى (الأوّابين)</span>
                  </span>
                  <span className="px-1.5 py-0.5 rounded-md bg-solar-gold-soft dark:bg-solar-gold/15 text-solar-gold-ink dark:text-solar-gold text-[11px] font-mono tabular-nums font-bold">
                    +20ن
                  </span>
                </div>
                <p className="text-[11px] text-plum-deep/80 dark:text-zinc-300 leading-relaxed">
                  «يصبح على كل سلامى من أحدكم صدقة... ويجزئ من ذلك ركعتان يركعهما من الضحى» (صدقة عن ٣٦٠ مفصل).
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleLogNafilaDirect('dhuha', 'صلاة الضحى والإشراق', 20)}
                className="w-full min-h-[44px] py-2 px-3 rounded-xl bg-solar-gold hover:brightness-105 text-plum-deep font-bold text-xs cursor-pointer transition-all active:scale-95 shadow-xs"
              >
                {todayLog?.dhuhaDone ? '✓ أُديت اليوم' : 'سجّل صلاة الضحى ☀️'}
              </button>
            </div>

            {/* Witr */}
            <div className="p-4 rounded-3xl opaline-glass flex flex-col justify-between space-y-3">
              <div className="space-y-1">
                <div className="flex items-center justify-between font-bold text-xs">
                  <span className="flex items-center gap-1.5 text-plum-royal dark:text-plum-soft">
                    <span>🌙</span>
                    <span>الشفع والوتر</span>
                  </span>
                  <span className="px-1.5 py-0.5 rounded-md bg-plum-soft dark:bg-plum-royal/40 text-plum-royal dark:text-solar-gold text-[11px] font-mono tabular-nums font-bold">
                    +25ن
                  </span>
                </div>
                <p className="text-[11px] text-plum-deep/80 dark:text-zinc-300 leading-relaxed">
                  «اجعلوا آخر صلاتكم بالليل وتراً» (متفق عليه). ركعتا شفع وركعة وتر مع دعاء القنوت.
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleLogNafilaDirect('witr', 'الشفع والوتر', 25)}
                className="w-full min-h-[44px] py-2 px-3 rounded-xl bg-plum-royal hover:bg-plum-deep dark:bg-solar-gold dark:hover:bg-solar-gold/90 text-white dark:text-plum-deep font-bold text-xs cursor-pointer transition-all active:scale-95 shadow-xs"
              >
                {todayLog?.witrDone ? '✓ أُديت اليوم' : 'سجّل الشفع والوتر 🌙'}
              </button>
            </div>

            {/* Tawbah */}
            <div className="p-4 rounded-3xl opaline-glass flex flex-col justify-between space-y-3">
              <div className="space-y-1">
                <div className="flex items-center justify-between font-bold text-xs">
                  <span className="flex items-center gap-1.5 text-emerald-jewel dark:text-emerald-300">
                    <span>🌿</span>
                    <span>صلاة التوبة والإنابة</span>
                  </span>
                  <span className="px-1.5 py-0.5 rounded-md bg-emerald-mist dark:bg-emerald-jewel/25 text-emerald-jewel dark:text-emerald-300 text-[11px] font-mono tabular-nums font-bold">
                    +25ن
                  </span>
                </div>
                <p className="text-[11px] text-plum-deep/80 dark:text-zinc-300 leading-relaxed">
                  «ما من عبد يذنب ذنباً فيحسن الطهور ثم يقوم فيصلي ركعتين ثم يستغفر الله إلا غفر الله له» (أبو داود).
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleLogNafilaDirect('tawbah', 'صلاة التوبة والاستغفار', 25)}
                className="w-full min-h-[44px] py-2 px-3 rounded-xl bg-emerald-jewel hover:brightness-110 text-white font-bold text-xs cursor-pointer transition-all active:scale-95 shadow-xs"
              >
                {todayLog?.tawbahDone ? '✓ أُديت اليوم' : 'سجّل صلاة التوبة 🌿'}
              </button>
            </div>

            {/* Istikharah */}
            <div className="p-4 rounded-3xl opaline-glass flex flex-col justify-between space-y-3">
              <div className="space-y-1">
                <div className="flex items-center justify-between font-bold text-xs">
                  <span className="flex items-center gap-1.5 text-plum-royal dark:text-solar-gold">
                    <span>🧭</span>
                    <span>صلاة الاستخارة والحاجة</span>
                  </span>
                  <span className="px-1.5 py-0.5 rounded-md bg-plum-soft dark:bg-plum-royal/40 text-plum-royal dark:text-solar-gold text-[11px] font-mono tabular-nums font-bold">
                    +20ن
                  </span>
                </div>
                <p className="text-[11px] text-plum-deep/80 dark:text-zinc-300 leading-relaxed">
                  كان النبي ﷺ يعلم أصحابه الاستخارة في الأمور كلها كما يعلمهم السورة من القرآن (البخاري).
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  soundSynth.playTactileClick();
                  haptic.vibrateLight();
                  setNawafilModalTab('istikhara');
                  setIsNawafilModalOpen(true);
                }}
                className="w-full min-h-[44px] py-2 px-3 rounded-xl plum-cockpit hover:brightness-110 text-solar-gold-soft font-bold text-xs cursor-pointer transition-all active:scale-95 shadow-xs"
              >
                عرض دعاء الاستخارة 🧭
              </button>
            </div>
          </div>

          {/* Full 12 Sunan Encyclopedia Gateway */}
          <button
            type="button"
            onClick={() => {
              soundSynth.playTactileClick();
              haptic.vibrateLight();
              setNawafilModalTab('qiyam');
              setIsNawafilModalOpen(true);
            }}
            className="w-full min-h-[52px] p-4 rounded-3xl bg-gradient-to-r from-solar-gold-soft via-emerald-mist to-plum-soft dark:from-plum-royal/40 dark:via-emerald-jewel/25 dark:to-plum-royal/40 hover:brightness-98 border border-solar-gold/35 text-plum-deep dark:text-white text-xs sm:text-sm font-bold cursor-pointer transition-all flex items-center justify-between gap-3 shadow-xs group"
          >
            <div className="flex items-center gap-2.5">
              <span className="text-xl group-hover:scale-110 transition-transform">🕊️</span>
              <span>
                {isAr
                  ? 'موسوعة السنن والنوافل النبوية الكاملة (١٢ صلاة وعبادة مأثورة مع الأدعية والتفاصيل الفقهية)'
                  : 'Full 12 Sunan & Nawafil Encyclopedia'}
              </span>
            </div>
            <span className="text-emerald-jewel dark:text-solar-gold font-bold shrink-0">
              تصفح الموسوعة ←
            </span>
          </button>
        </div>
      )}

      {/* ============================================================ */}
      {/* TAB 4: ⚖️ QADAA AL-FAWAIT DEBT CLEARANCE TRACKER              */}
      {/* ============================================================ */}
      {sanctuaryTab === 'qadaa' && (
        <Suspense
          fallback={
            <div className="h-48 rounded-[24px] opaline-glass motion-safe:animate-pulse" />
          }
        >
          <QadaaPrayerTracker onRewardToast={onRewardToast} />
        </Suspense>
      )}

      {/* ============================================================ */}
      {/* TAB 5: 📿 POST-PRAYER DHIKR & INTERACTIVE HAPTIC TASBIH       */}
      {/* ============================================================ */}
      {sanctuaryTab === 'tasbih' && (
        <div className="space-y-5 animate-fade-in">
          {/* Post-Prayer Sequential Protocol Card */}
          <div className="p-5 rounded-3xl bg-emerald-mist/60 dark:bg-emerald-jewel/15 border border-emerald-jewel/30 space-y-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-emerald-jewel/20 pb-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-emerald-jewel/20 border border-emerald-jewel/30 text-emerald-jewel dark:text-emerald-300 flex items-center justify-center text-xl shrink-0">
                  📿
                </div>
                <div>
                  <h4 className="text-sm sm:text-base font-bold text-plum-deep dark:text-white">
                    {isAr ? 'أذكار ختام الصلاة المكتوبة (المأثور النبوي)' : 'Authentic Post-Prayer Adhkar'}
                  </h4>
                  <span dir="rtl" lang="ar" className="text-[11px] text-emerald-jewel dark:text-emerald-300 font-semibold block tashkeel-text">
                    «مَنْ سَبَّحَ اللَّهَ فِي دُبُرِ كُلِّ صَلاةٍ ثَلاثاً وَثَلاثِينَ... غُفِرَتْ خَطَايَاهُ وَإِنْ كَانَتْ مِثْلَ زَبَدِ البَحْرِ» (مسلم)
                  </span>
                </div>
              </div>

              {onOpenSmartTasbih && (
                <button
                  type="button"
                  onClick={() => onOpenSmartTasbih('khitam_salah')}
                  className="min-h-[44px] px-3.5 py-1.5 rounded-xl bg-emerald-jewel hover:brightness-110 text-white text-xs font-bold shadow-xs cursor-pointer transition-all active:scale-95"
                >
                  فتح المسبحة الشاملة 📿
                </button>
              )}
            </div>

            {/* In-Place Interactive Haptic Dhikr Clicker */}
            <div className="p-5 rounded-3xl opaline-glass flex flex-col items-center justify-center text-center space-y-4">
              <span className="text-xs font-bold text-plum-royal/75 dark:text-zinc-300">
                المسبحة اللمسية التفاعلية الفورية:
              </span>

              {/* Phrase Selector Pills */}
              <div className="flex flex-wrap items-center justify-center gap-2">
                {[
                  { label: 'سُبْحَانَ اللَّهِ', target: 33 },
                  { label: 'الْحَمْدُ لِلَّهِ', target: 33 },
                  { label: 'اللَّهُ أَكْبَرُ', target: 33 },
                  { label: 'أَسْتَغْفِرُ اللَّهَ', target: 3 },
                ].map((ph) => (
                  <button
                    key={ph.label}
                    type="button"
                    onClick={() => {
                      soundSynth.playTactileClick();
                      haptic.vibrateLight();
                      setInAppTasbihPhrase(ph.label);
                      setInAppTasbihTarget(ph.target);
                      setInAppTasbihCount(0);
                    }}
                    className={`min-h-[44px] px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer tabular-nums ${
                      inAppTasbihPhrase === ph.label
                        ? 'bg-emerald-jewel text-white shadow-xs'
                        : 'bg-plum-soft/80 dark:bg-white/10 text-plum-deep dark:text-zinc-200 hover:bg-plum-border/60'
                    }`}
                  >
                    {ph.label} ({ph.target})
                  </button>
                ))}
              </div>

              {/* Giant Touch Button */}
              <div className="relative pt-2">
                <button
                  type="button"
                  onClick={() => {
                    const next = inAppTasbihCount + 1;
                    if (next >= inAppTasbihTarget) {
                      soundSynth.playStreakMilestoneChime();
                      haptic.vibrateSprintCelebration();
                      setInAppTasbihCount(inAppTasbihTarget);
                      onRewardToast?.(`أتممت ورد ${inAppTasbihPhrase} بنجاح! تقبل الله منك.`);
                    } else {
                      soundSynth.playTactileClick();
                      haptic.vibrateLight();
                      setInAppTasbihCount(next);
                    }
                  }}
                  className="w-32 h-32 sm:w-36 sm:h-36 rounded-full bg-gradient-to-br from-emerald-jewel via-emerald-700 to-plum-royal text-white shadow-xl shadow-emerald-jewel/30 flex flex-col items-center justify-center cursor-pointer active:scale-90 transition-all select-none border-4 border-solar-gold/55"
                >
                  <span className="text-3xl sm:text-4xl font-mono tabular-nums font-bold">
                    {inAppTasbihCount}
                  </span>
                  <span className="text-[11px] font-bold opacity-90 mt-1 tabular-nums">
                    من {inAppTasbihTarget}
                  </span>
                </button>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    soundSynth.playTactileClick();
                    haptic.vibrateLight();
                    setInAppTasbihCount(0);
                  }}
                  className="min-h-[40px] touch-target-y px-3.5 py-1.5 rounded-xl bg-plum-soft dark:bg-white/10 text-plum-royal dark:text-zinc-300 text-xs font-bold hover:brightness-95 cursor-pointer flex items-center gap-1"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>تصفير العداد</span>
                </button>
              </div>
            </div>

            {/* Ayat Al-Kursi Post-Prayer Core */}
            <div className="p-4 rounded-2xl opaline-glass space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-bold text-xs text-emerald-jewel dark:text-emerald-300">
                  <span>🛡️</span>
                  <span>آيَةُ الْكُرْسِيِّ عَقِيبَ كُلِّ فَرِيضَةٍ:</span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    handleCopyText(
                      'اللَّهُ لَا إِلَهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ لَا تَأْخُذُهُ سِنَةٌ وَلَا نَوْمٌ لَهُ مَا فِي السَّمَاوَاتِ وَمَا فِي الْأَرْضِ مَنْ ذَا الَّذِي يَشْفَعُ عِنْدَهُ إِلَّا بِإِذْنِهِ يَعْلَمُ مَا بَيْنَ أَيْدِيهِمْ وَمَا خَلْفَهُمْ وَلَا يُحِيطُونَ بِشَيْءٍ مِنْ عِلْمِهِ إِلَّا بِمَا شَاءَ وَسِعَ كُرْسِيُّهُ السَّمَاوَاتِ وَالْأَرْضَ وَلَا يَئُودُهُ حِفْظُهُمَا وَهُوَ الْعَلِيُّ الْعَظِيمُ',
                      'ayat_kursi'
                    )
                  }
                  className="min-h-[36px] touch-target-y px-2.5 py-1.5 rounded-lg bg-emerald-mist dark:bg-emerald-jewel/30 text-emerald-jewel dark:text-emerald-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  {copiedId === 'ayat_kursi' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedId === 'ayat_kursi' ? 'تم النسخ' : 'نسخ الآية'}</span>
                </button>
              </div>

              <p dir="rtl" lang="ar" className="font-quran tashkeel-text leading-[2.2] text-xs sm:text-sm text-plum-deep dark:text-zinc-100 p-3 rounded-xl bg-solar-gold-soft/50 dark:bg-plum-deep/60 border border-solar-gold/25 select-text">
                «اللَّهُ لَا إِلَهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ لَا تَأْخُذُهُ سِنَةٌ وَلَا نَوْمٌ لَهُ مَا فِي السَّمَاوَاتِ وَمَا فِي الْأَرْضِ مَنْ ذَا الَّذِي يَشْفَعُ عِنْدَهُ إِلَّا بِإِذْنِهِ يَعْلَمُ مَا بَيْنَ أَيْدِيهِمْ وَمَا خَلْفَهُمْ وَلَا يُحِيطُونَ بِشَيْءٍ مِنْ عِلْمِهِ إِلَّا بِمَا شَاءَ وَسِعَ كُرْسِيُّهُ السَّمَاوَاتِ وَالْأَرْضَ وَلَا يَئُودُهُ حِفْظُهُمَا وَهُوَ الْعَلِيُّ الْعَظِيمُ»
              </p>
              <span className="text-[11px] text-plum-royal/75 dark:text-zinc-400 block">
                فضلها: «مَنْ قَرَأَ آيَةَ الْكُرْسِيِّ دُبُرَ كُلِّ صَلاةٍ مَكْتُوبَةٍ لَمْ يَمْنَعْهُ مِنْ دُخُولِ الْجَنَّةِ إِلا أَنْ يَمُوتَ» (صحيح الجامع: 6464).
              </span>
            </div>
          </div>
        </div>
      )}
            </div>
          </div>,
          document.body
        )}

      {/* ============================================================ */}
      {/* 5. CENTERED POP-UP MODAL FOR PRAYER LOGGING                 */}
      {/* ============================================================ */}
      {selectedPrayerAction && (() => {
        const p = prayerCards.find((c) => c.name === selectedPrayerAction);
        if (!p) return null;
        const record = prayers[p.name];
        const isFajr = p.isFajr;
        const isDhuhr = p.name === 'dhuhr';
        const isAsr = p.name === 'asr';
        const isMaghrib = p.name === 'maghrib';
        const isIsha = p.name === 'isha';
        const isJumuah = p.isJumuah;

        // Calculate total expected reward
        const basePts = modalStatus === 'excused'
          ? 20
          : isFajr
          ? (modalStatus === 'in_group' ? 45 : modalStatus === 'on_time' ? 35 : 10)
          : (modalStatus === 'in_group' ? 30 : modalStatus === 'on_time' ? 20 : 10);
        const totalSunnahRakats = sunnahQabliyah + sunnahBadiyah + (witrDone ? 3 : 0);
        const sunnahBonusPts = totalSunnahRakats >= 4 ? 15 : totalSunnahRakats > 0 ? 10 : 0;
        const totalPts = basePts + sunnahBonusPts;

        const handleSave = () => {
          handleMarkPrayer(p.name, modalStatus, {
            sunnahPerformed: totalSunnahRakats > 0,
            qabliyahRakats: sunnahQabliyah,
            badiyahRakats: sunnahBadiyah,
            witrRakats: witrDone ? 3 : 0,
          });
        };

        return typeof document !== 'undefined'
          ? createPortal(
              <div
                role="dialog"
                aria-modal="true"
                className="fixed inset-0 z-[90] flex items-center justify-center p-3 sm:p-4 bg-plum-deep/70 dark:bg-black/75 backdrop-blur-xs transition-opacity animate-fade-in"
                onClick={() => setSelectedPrayerAction(null)}
              >
                {/* Centered Pop-up Modal — Edition 3 Opaline Plum & Solar Gold */}
                <div
                  className="w-full max-w-[460px] max-h-[90dvh] overflow-y-auto overscroll-contain opaline-glass bg-opaline-canvas dark:bg-plum-deep border border-plum-border dark:border-white/15 rounded-[28px] animate-scale-in text-xs shadow-2xl"
                  dir={isAr ? 'rtl' : 'ltr'}
                  onClick={(e) => e.stopPropagation()}
                >
              {/* Royal Plum Cockpit Header */}
              <div className="plum-cockpit text-white p-4 sm:p-5 flex items-center justify-between border-0 border-b border-solar-gold/25 rounded-t-[27px]">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-emerald-jewel border border-solar-gold/40 text-white flex items-center justify-center text-xl shadow-md shrink-0">
                    🤲
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="text-sm sm:text-base font-bold text-white">
                        {isAr ? `تسجيل صلاة ${p.title}` : `Log ${p.title}`}
                      </h4>
                      <span className="font-mono text-[11px] font-bold text-solar-gold-soft bg-white/10 border border-solar-gold/30 px-2.5 py-0.5 rounded-full tabular-nums">
                        {formatPrayerTime(p.timeDate, isAr)}
                      </span>
                    </div>
                    <span className="text-[11px] text-plum-soft/85 font-semibold block mt-0.5">
                      {record ? (isAr ? 'تعديل حالة الأداء والسنن الرواتب' : 'Edit status & sunnah') : (isAr ? 'تسجيل فريضة وسنن جديدة' : 'Record prayer & sunnah')}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedPrayerAction(null)}
                  aria-label={isAr ? 'إغلاق' : 'Close'}
                  className="min-w-[44px] min-h-[44px] w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
                >
                  ✕
                </button>
              </div>

              <div className="p-4 sm:p-5 space-y-4">
                {/* 1. Primary Status Options */}
                <div className="space-y-2">
                  <label className="text-[11px] font-bold text-plum-deep dark:text-zinc-200 block">
                    {isAr ? '1. حالة أداء الفريضة:' : '1. Prayer Status:'}
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {/* Mosque / Group */}
                    <button
                      type="button"
                      onClick={() => setModalStatus('in_group')}
                      className={`min-h-[84px] p-3 rounded-[20px] border text-center transition-all cursor-pointer flex flex-col items-center justify-between gap-1.5 ${
                        modalStatus === 'in_group'
                          ? 'bg-solar-gold-soft dark:bg-solar-gold/20 border-solar-gold ring-2 ring-solar-gold/40 text-plum-deep dark:text-solar-gold-soft font-bold shadow-sm'
                          : 'opaline-glass text-plum-deep/80 dark:text-zinc-300 font-bold'
                      }`}
                    >
                      <span className="text-xl">🕌</span>
                      <span className="text-xs leading-tight">{isAr ? 'في المسجد / جماعة' : 'Mosque / Group'}</span>
                      <span className="font-mono tabular-nums text-[11px] font-bold text-solar-gold-ink dark:text-solar-gold">
                        +{isFajr ? 45 : 30}ن
                      </span>
                    </button>

                    {/* On Time Solo */}
                    <button
                      type="button"
                      onClick={() => setModalStatus('on_time')}
                      className={`min-h-[84px] p-3 rounded-[20px] border text-center transition-all cursor-pointer flex flex-col items-center justify-between gap-1.5 ${
                        modalStatus === 'on_time'
                          ? 'bg-emerald-mist dark:bg-emerald-jewel/25 border-emerald-jewel ring-2 ring-emerald-jewel/35 text-plum-deep dark:text-emerald-100 font-bold shadow-sm'
                          : 'opaline-glass text-plum-deep/80 dark:text-zinc-300 font-bold'
                      }`}
                    >
                      <span className="text-xl">🏠</span>
                      <span className="text-xs leading-tight">{isAr ? 'في وقتها (منفرداً)' : 'On Time (Solo)'}</span>
                      <span className="font-mono tabular-nums text-[11px] font-bold text-emerald-jewel dark:text-emerald-300">
                        +{isFajr ? 35 : 20}ن
                      </span>
                    </button>

                    {/* Late / Qada */}
                    <button
                      type="button"
                      onClick={() => setModalStatus('late')}
                      className={`min-h-[84px] p-3 rounded-[20px] border text-center transition-all cursor-pointer flex flex-col items-center justify-between gap-1.5 ${
                        modalStatus === 'late'
                          ? 'bg-plum-soft dark:bg-plum-royal/40 border-plum-royal/45 ring-2 ring-plum-royal/30 text-plum-deep dark:text-white font-bold shadow-sm'
                          : 'opaline-glass text-plum-deep/80 dark:text-zinc-300 font-bold'
                      }`}
                    >
                      <span className="text-xl">⏳</span>
                      <span className="text-xs leading-tight">{isAr ? 'قضاءً بعد الوقت' : 'Late / Qada'}</span>
                      <span className="font-mono tabular-nums text-[11px] font-bold text-plum-royal/75 dark:text-zinc-300">
                        +10ن
                      </span>
                    </button>

                    {/* Pillars-Inspired: Excused / Travel (Zero Guilt) */}
                    <button
                      type="button"
                      onClick={() => setModalStatus('excused')}
                      className={`min-h-[84px] p-3 rounded-[20px] border text-center transition-all cursor-pointer flex flex-col items-center justify-between gap-1.5 ${
                        modalStatus === 'excused'
                          ? 'bg-plum-soft dark:bg-plum-royal/40 border-plum-royal ring-2 ring-plum-royal/35 text-plum-royal dark:text-solar-gold font-bold shadow-sm'
                          : 'opaline-glass text-plum-deep/80 dark:text-zinc-300 font-bold'
                      }`}
                    >
                      <span className="text-xl">🕊️</span>
                      <span className="text-xs leading-tight">{isAr ? 'رخصة / عذر شرعي' : 'Excused / Travel'}</span>
                      <span className="font-mono tabular-nums text-[11px] font-bold text-plum-royal dark:text-solar-gold">
                        +20ن 🛡️
                      </span>
                    </button>
                  </div>
                </div>

                {/* 2. Sunan & Nawafil Attached to This Prayer */}
                <div className="space-y-2 pt-2 border-t border-plum-border/70 dark:border-white/10">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-bold text-plum-deep dark:text-zinc-200">
                      {isAr ? '2. السنن والرواتب المرتبطة:' : '2. Attached Sunan:'}
                    </label>
                    <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-solar-gold-soft dark:bg-solar-gold/15 text-solar-gold-ink dark:text-solar-gold border border-solar-gold/30 font-bold tabular-nums">
                      {totalSunnahRakats > 0 ? `+${sunnahBonusPts}ن مكافأة سنن` : 'سُنّة نبوية مؤكدة'}
                    </span>
                  </div>

                  <div className="space-y-2">
                    {/* Fajr Sunnah */}
                    {isFajr && (
                      <label className="min-h-[54px] flex items-center justify-between p-3 rounded-[20px] bg-plum-soft/75 dark:bg-plum-royal/25 border border-plum-border dark:border-white/15 cursor-pointer">
                        <div className="flex items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={sunnahQabliyah === 2}
                            onChange={(e) => setSunnahQabliyah(e.target.checked ? 2 : 0)}
                            className="w-4 h-4 accent-emerald-jewel rounded"
                          />
                          <div>
                            <span className="font-bold text-xs text-plum-deep dark:text-white block">
                              سُنّة الفجر الاستفتاحية (ركعتان قبل الفريضة)
                            </span>
                            <span className="text-[11px] text-plum-royal/75 dark:text-zinc-300">
                              «ركعتا الفجر خير من الدنيا وما فيها»
                            </span>
                          </div>
                        </div>
                        <span className="font-mono tabular-nums font-bold text-emerald-jewel dark:text-emerald-300 text-xs">+10ن</span>
                      </label>
                    )}

                    {/* Dhuhr Sunan */}
                    {(isDhuhr || isJumuah) && (
                      <>
                        <label className="min-h-[54px] flex items-center justify-between p-3 rounded-[20px] bg-solar-gold-soft/75 dark:bg-solar-gold/12 border border-solar-gold/30 cursor-pointer">
                          <div className="flex items-center gap-2.5">
                            <input
                              type="checkbox"
                              checked={sunnahQabliyah === 4}
                              onChange={(e) => setSunnahQabliyah(e.target.checked ? 4 : 0)}
                              className="w-4 h-4 accent-emerald-jewel rounded"
                            />
                            <div>
                              <span className="font-bold text-xs text-plum-deep dark:text-solar-gold-soft block">
                                سُنّة الظهر الاستفتاحية (٤ ركعات سابقة)
                              </span>
                              <span className="text-[11px] text-plum-royal/75 dark:text-zinc-300">
                                سنة الزوال التي تُفتح فيها أبواب السماء
                              </span>
                            </div>
                          </div>
                          <span className="font-mono tabular-nums font-bold text-emerald-jewel dark:text-emerald-300 text-xs">+10ن</span>
                        </label>

                        <label className="min-h-[54px] flex items-center justify-between p-3 rounded-[20px] bg-solar-gold-soft/75 dark:bg-solar-gold/12 border border-solar-gold/30 cursor-pointer">
                          <div className="flex items-center gap-2.5">
                            <input
                              type="checkbox"
                              checked={sunnahBadiyah === 2}
                              onChange={(e) => setSunnahBadiyah(e.target.checked ? 2 : 0)}
                              className="w-4 h-4 accent-emerald-jewel rounded"
                            />
                            <div>
                              <span className="font-bold text-xs text-plum-deep dark:text-solar-gold-soft block">
                                سُنّة الظهر المعقبة (ركعتان لاحقة بعد الفريضة)
                              </span>
                              <span className="text-[11px] text-plum-royal/75 dark:text-zinc-300">
                                من السنن الرواتب الـ 12 المؤكدة
                              </span>
                            </div>
                          </div>
                          <span className="font-mono tabular-nums font-bold text-emerald-jewel dark:text-emerald-300 text-xs">+10ن</span>
                        </label>
                      </>
                    )}

                    {/* Asr Sunnah */}
                    {isAsr && (
                      <label className="min-h-[54px] flex items-center justify-between p-3 rounded-[20px] bg-solar-gold-soft/75 dark:bg-solar-gold/12 border border-solar-gold/30 cursor-pointer">
                        <div className="flex items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={sunnahQabliyah === 4}
                            onChange={(e) => setSunnahQabliyah(e.target.checked ? 4 : 0)}
                            className="w-4 h-4 accent-emerald-jewel rounded"
                          />
                          <div>
                            <span className="font-bold text-xs text-plum-deep dark:text-solar-gold-soft block">
                              السنة السابقة المستحبة لصلاة العصر (٤ ركعات)
                            </span>
                            <span className="text-[11px] text-plum-royal/75 dark:text-zinc-300">
                              «رَحِمَ اللَّهُ امْرَأً صَلَّى قَبْلَ الْعَصْرِ أَرْبَعاً»
                            </span>
                          </div>
                        </div>
                        <span className="font-mono tabular-nums font-bold text-emerald-jewel dark:text-emerald-300 text-xs">+10ن</span>
                      </label>
                    )}

                    {/* Maghrib Sunnah */}
                    {isMaghrib && (
                      <label className="min-h-[54px] flex items-center justify-between p-3 rounded-[20px] bg-emerald-mist/75 dark:bg-emerald-jewel/15 border border-emerald-jewel/25 cursor-pointer">
                        <div className="flex items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={sunnahBadiyah === 2}
                            onChange={(e) => setSunnahBadiyah(e.target.checked ? 2 : 0)}
                            className="w-4 h-4 accent-emerald-jewel rounded"
                          />
                          <div>
                            <span className="font-bold text-xs text-plum-deep dark:text-emerald-100 block">
                              سُنّة المغرب المعقبة (ركعتان لاحقة بعد الفريضة)
                            </span>
                            <span className="text-[11px] text-plum-royal/75 dark:text-zinc-300">
                              من السنن الرواتب الـ 12 المؤكدة
                            </span>
                          </div>
                        </div>
                        <span className="font-mono tabular-nums font-bold text-emerald-jewel dark:text-emerald-300 text-xs">+10ن</span>
                      </label>
                    )}

                    {/* Isha Sunnah & Witr */}
                    {isIsha && (
                      <>
                        <label className="min-h-[54px] flex items-center justify-between p-3 rounded-[20px] bg-plum-soft/75 dark:bg-plum-royal/25 border border-plum-border dark:border-white/15 cursor-pointer">
                          <div className="flex items-center gap-2.5">
                            <input
                              type="checkbox"
                              checked={sunnahBadiyah === 2}
                              onChange={(e) => setSunnahBadiyah(e.target.checked ? 2 : 0)}
                              className="w-4 h-4 accent-emerald-jewel rounded"
                            />
                            <div>
                              <span className="font-bold text-xs text-plum-deep dark:text-white block">
                                سُنّة العشاء المعقبة (ركعتان لاحقة بعد الفريضة)
                              </span>
                              <span className="text-[11px] text-plum-royal/75 dark:text-zinc-300">
                                من السنن الرواتب الـ 12 المؤكدة
                              </span>
                            </div>
                          </div>
                          <span className="font-mono tabular-nums font-bold text-emerald-jewel dark:text-emerald-300 text-xs">+10ن</span>
                        </label>

                        <label className="min-h-[54px] flex items-center justify-between p-3 rounded-[20px] bg-plum-soft/75 dark:bg-plum-royal/25 border border-plum-border dark:border-white/15 cursor-pointer">
                          <div className="flex items-center gap-2.5">
                            <input
                              type="checkbox"
                              checked={witrDone}
                              onChange={(e) => setWitrDone(e.target.checked)}
                              className="w-4 h-4 accent-emerald-jewel rounded"
                            />
                            <div>
                              <span className="font-bold text-xs text-plum-deep dark:text-white block">
                                صلاة الشفع والوتر (٣ ركعات)
                              </span>
                              <span className="text-[11px] text-plum-royal/75 dark:text-zinc-300">
                                «اجعلوا آخر صلاتكم بالليل وتراً»
                              </span>
                            </div>
                          </div>
                          <span className="font-mono tabular-nums font-bold text-emerald-jewel dark:text-emerald-300 text-xs">+15ن</span>
                        </label>
                      </>
                    )}
                  </div>
                </div>

                {/* Total Points Footer and Submit */}
                <div className="pt-3 border-t border-plum-border/70 dark:border-white/10 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-plum-deep dark:text-zinc-200">
                    <span>المكافأة:</span>
                    <span className="px-2.5 py-1 rounded-full bg-emerald-mist dark:bg-emerald-jewel/25 text-emerald-jewel dark:text-emerald-300 border border-emerald-jewel/25 font-mono font-bold text-xs tabular-nums">
                      +{totalPts} XP
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedPrayerAction(null)}
                      className="min-h-[44px] px-4 py-2.5 rounded-full bg-plum-soft dark:bg-white/10 hover:bg-plum-border/60 dark:hover:bg-white/15 text-plum-royal dark:text-zinc-200 text-xs font-bold cursor-pointer transition-colors"
                    >
                      إلغاء
                    </button>

                    <button
                      type="button"
                      onClick={handleSave}
                      className="min-h-[44px] px-5 py-2.5 rounded-full bg-emerald-jewel hover:brightness-110 text-white text-xs font-bold shadow-md cursor-pointer transition-all active:scale-95 flex items-center gap-1.5"
                    >
                      <span>✓</span>
                      <span>حفظ الصلاة والسنن</span>
                    </button>
                  </div>
                </div>
              </div>
              </div>
            </div>,
            document.body
          )
        : null;
      })()}

      {/* Nawafil Guide Full Modal Gateway */}
      {isNawafilModalOpen && typeof document !== 'undefined' &&
        createPortal(
          <Suspense fallback={<ModalLoadingFallback isAr={isAr} />}>
            <NawafilGuideModal
              isOpen={isNawafilModalOpen}
              onClose={() => setIsNawafilModalOpen(false)}
              initialTab={nawafilModalTab}
              todayLog={todayLog}
              onRewardToast={onRewardToast}
            />
          </Suspense>,
          document.body
        )}
    </div>
  );
};
