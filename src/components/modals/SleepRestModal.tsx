import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  Moon,
  Sun,
  Coffee,
  Clock,
  Sparkles,
  CheckCircle2,
  Circle,
  Play,
  Pause,
  RotateCcw,
  Heart,
  BookOpen,
  Shield,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { db } from '../../db/db';
import type { UserState, DailyLog, SleepScheduleConfig } from '../../types';
import { soundSynth } from '../../services/soundSynthesizer';
import { haptic } from '../../services/vibrationService';
import { calculatePrayerTimes } from '../../utils/prayerCalculator';
import { getBiologicalDate, awardSpiritualHabitPoints, upsertDailyLog } from '../../utils/gamification';
import {
  recordTasbihTap,
  getActiveTasbihSession,
  resetTasbihSession,
  updateDailyTasbihProgress,
} from '../../utils/tasbihEngine';
import { SurahMulkModal } from '../spiritual/SurahMulkModal';
import { PageScreen } from '../../ui/PageScreen';

export const AUTHENTIC_SLEEP_ADHKAR = [
  {
    id: 'ayat_kursi',
    title: 'آية الكرسي (سورة البقرة: 255)',
    virtue: 'من قرأها إذا أوى إلى فراشه لم يزل عليه من الله حافظ ولا يقربه شيطان حتى يصبح (صحيح البخاري)',
    target: 1,
    text: 'اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ ۚ لَا تَأْخُذُهُ سِنَةٌ وَلَا نَوْمٌ ۚ لَّهُ مَا فِي السَّمَاوَاتِ وَمَا فِي الْأَرْضِ ۗ مَن ذَا الَّذِي يَشْفَعُ عِندَهُ إِلَّا بِإِذْنِهِ ۚ يَعْلَمُ مَا بَيْنَ أَيْدِيهِمْ وَمَا خَلْفَهُمْ ۖ وَلَا يُحِيطُونَ بِشَيْءٍ مِّنْ عِلْمِهِ إِلَّا بِمَا شَاءَ ۚ وَسِعَ كُرْسِيُّهُ السَّمَاوَاتِ وَالْأَرْضَ ۖ وَلَا يَئُودُهُ حِفْظُهُمَا ۚ وَهُوَ الْعَلِيُّ الْعَظِيمُ',
  },
  {
    id: 'muawwidhat',
    title: 'المعوذات وسورة الإخلاص (3 مرات مع النفث)',
    virtue: 'كان النبي ﷺ يجمع كفيه ثم ينفث فيهما فيقرأ الإخلاص والفلق والناس، ثم يمسح بهما ما استطاع من جسده (متفق عليه)',
    target: 3,
    text: 'قُلْ هُوَ اللَّهُ أَحَدٌ ۝ قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ ۝ قُلْ أَعُوذُ بِرَبِّ النَّاسِ',
  },
  {
    id: 'bismika_rabbi',
    title: 'دعاء وضع الجنب الرئيسي',
    virtue: '«فإن أمسكت نفسي فارحمها وإن أرسلتها فاحفظها» (متفق عليه عن أبي هريرة)',
    target: 1,
    text: 'بِاسْمِكَ رَبِّي وَضَعْتُ جَنْبِي، وَبِكَ أَرْفَعُهُ، فَإِنْ أَمْسَكْتَ نَفْسِي فَارْحَمْهَا، وَإِنْ أَرْسَلْتَهَا فَاحْفَظْهَا بِمَا تَحْفَظُ بِهِ عِبَادَكَ الصَّالِحِينَ',
  },
  {
    id: 'allahumma_aslamtu',
    title: 'دعاء التوكل والتسليم (سيد أدعية النوم)',
    virtue: 'قال ﷺ: واجعلهن من آخر كلامك، فإن مت من ليلتك مت على الفطرة (متفق عليه)',
    target: 1,
    text: 'اللَّهُمَّ أَسْلَمْتُ نَفْسِي إِلَيْكَ، وَفَوَّضْتُ أَمْرِي إِلَيْكَ، وَوَجَّهْتُ وَجْهِي إِلَيْكَ، وَأَلْجَأْتُ ظَهْرِي إِلَيْكَ، رَغْبَةً وَرَهْبَةً إِلَيْكَ، لَا مَلْجَأَ وَلَا مَنْجَا مِنْكَ إِلَّا إِلَيْكَ، آمَنْتُ بِكِتَابِكَ الَّذِي أَنْزَلْتَ، وَبِنَبِيِّكَ الَّذِي أَرْسَلْتَ',
  },
  {
    id: 'allahumma_qini',
    title: 'دعاء الوقاية من عذاب القبر (3 مرات)',
    virtue: 'كان ﷺ يضع يده اليمنى تحت خده الشريف ويقوله ثلاثاً (أبو داود والترمذي)',
    target: 3,
    text: 'اللَّهُمَّ قِنِي عَذَابَكَ يَوْمَ تَبْعَثُ عِبَادَكَ',
  },
  {
    id: 'alhamdu_lillah_atama',
    title: 'حمد الله على الكفاية والمأوى',
    virtue: '«فكم ممن لا كافي له ولا مؤوي» (صحيح مسلم عن أنس)',
    target: 1,
    text: 'الْحَمْدُ لِلَّهِ الَّذِي أَطْعَمَنَا وَسَقَانَا، وَكَفَانَا وَآوَانَا، فَكَمْ مِمَّنْ لَا كَافِيَ لَهُ وَلَا مُؤْوِيَ',
  },
];

interface SleepRestModalProps {
  isOpen: boolean;
  onClose: () => void;
  userState?: UserState;
  todayLog?: DailyLog;
  onRewardToast?: (msg: string) => void;
  onOpenSmartTasbih?: (mode?: any) => void;
}

export const SleepRestModal: React.FC<SleepRestModalProps> = ({
  isOpen,
  onClose,
  userState,
  todayLog,
  onRewardToast,
  onOpenSmartTasbih,
}) => {
  const [activeTab, setActiveTab] = useState<'circadian' | 'nap' | 'winddown'>('circadian');

  // Bedtime Tasbih State (Fatima & Ali: 33 SubhanAllah, 33 Alhamdulillah, 34 Allahu Akbar)
  const [sleepTasbihStage, setSleepTasbihStage] = useState<0 | 1 | 2>(0);
  const [sleepTasbihCount, setSleepTasbihCount] = useState<number>(0);
  const [sleepTasbihPrompt, setSleepTasbihPrompt] = useState<number | null>(null);
  const [showAdhkarReader, setShowAdhkarReader] = useState(false);
  const [isSurahMulkOpen, setIsSurahMulkOpen] = useState(false);
  const [adhkarCounters, setAdhkarCounters] = useState<Record<string, number>>({});

  const handleSleepDhikrTap = (dhikrId: string, maxCount: number) => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    setAdhkarCounters((prev) => {
      const current = prev[dhikrId] || 0;
      const next = current >= maxCount ? 0 : current + 1;
      if (next === maxCount) {
        soundSynth.playStreakMilestoneChime();
        haptic.vibrateWorkDone();
      }
      return { ...prev, [dhikrId]: next };
    });
  };

  // Sleep Config State
  const defaultSchedule: SleepScheduleConfig = {
    enabled: true,
    targetBedtime: '23:00',
    targetWakeTime: '05:00',
    syncWithFajr: true,
    wakeBeforeFajrMinutes: 20,
    windDownMinutes: 45,
    powerNapEnabled: true,
    powerNapDurationMin: 20,
    preferredNapWindow: 'post_dhuhr',
  };

  const currentSchedule: SleepScheduleConfig =
    userState?.settings?.sleepSchedule || defaultSchedule;

  const [bedtime, setBedtime] = useState(currentSchedule.targetBedtime);
  const [wakeTime, setWakeTime] = useState(currentSchedule.targetWakeTime);
  const [syncFajr, setSyncFajr] = useState(currentSchedule.syncWithFajr);
  const [windDownMin, setWindDownMin] = useState(currentSchedule.windDownMinutes);

  // Power Nap Timer State
  const [napSeconds, setNapSeconds] = useState(currentSchedule.powerNapDurationMin * 60);
  const [isNapRunning, setIsNapRunning] = useState(false);
  const [napAmbient, setNapAmbient] = useState<'none' | 'rain' | 'theta'>('rain');

  // Sleep hours & quality for today log
  const [sleepHours, setSleepHours] = useState<number>(todayLog?.sleepHours || 7);
  const [sleepQuality, setSleepQuality] = useState<'rested' | 'normal' | 'tired'>(
    todayLog?.sleepQuality || 'rested'
  );

  // Calculate Fajr time for synchronization
  const todayTimes = calculatePrayerTimes(
    new Date(),
    userState?.settings?.prayerLocation?.latitude ?? 30.0444,
    userState?.settings?.prayerLocation?.longitude ?? 31.2357,
    userState?.settings?.prayerLocation?.calculationMethod ?? 'egyptian'
  );

  // Auto calculate wake time if sync with Fajr is enabled
  useEffect(() => {
    if (syncFajr && todayTimes.fajr) {
      const fajrDate = new Date(todayTimes.fajr.getTime() - (currentSchedule.wakeBeforeFajrMinutes || 20) * 60000);
      const hours = fajrDate.getHours().toString().padStart(2, '0');
      const mins = fajrDate.getMinutes().toString().padStart(2, '0');
      setWakeTime(`${hours}:${mins}`);
    }
  }, [syncFajr, todayTimes.fajr]);

  const handleCompleteNap = async () => {
    const todayStr = getBiologicalDate(userState?.settings?.fajrGracePeriodActive ?? true);
    try {
      const user = await db.user_state.get('current_user');
      if (user) {
        await db.user_state.update('current_user', {
          totalPoints: (user.totalPoints || 0) + 10,
        });
      }
      const existingLog = await db.daily_logs.get(todayStr);
      await upsertDailyLog(todayStr, {
        powerNapDone: true,
        pointsEarned: (existingLog?.pointsEarned || 0) + 10,
      });
    } catch {
      await upsertDailyLog(todayStr, {
        powerNapDone: true,
      });
    }
    if (onRewardToast) {
      onRewardToast('☕ هنيئاً لك القيلولة! استعدت طاقتك الذهنية بالكامل (+10 نقاط)');
    }
  };

  // Nap timer effect
  useEffect(() => {
    let interval: any;
    if (isNapRunning && napSeconds > 0) {
      interval = setInterval(() => {
        setNapSeconds((prev) => prev - 1);
      }, 1000);
    } else if (isNapRunning && napSeconds === 0) {
      setIsNapRunning(false);
      soundSynth.playCompletionChime();
      haptic.vibrateSprintCelebration();
      handleCompleteNap();
    }
    return () => clearInterval(interval);
  }, [isNapRunning, napSeconds]);

  // Ambient sound during nap
  useEffect(() => {
    if (isNapRunning && napAmbient !== 'none') {
      soundSynth.startAmbient(napAmbient === 'rain' ? 'rain' : 'theta', 0.3);
    } else {
      soundSynth.stopAmbient();
    }
    return () => soundSynth.stopAmbient();
  }, [isNapRunning, napAmbient]);

  // Restore sleep tasbih session if user stopped midway (e.g. at 5 taps)
  useEffect(() => {
    if (isOpen) {
      getActiveTasbihSession('tasbih_sleep').then((saved) => {
        if (saved && !saved.completed && saved.count > 0) {
          setSleepTasbihCount(saved.count);
          setSleepTasbihStage((saved.stageIndex % 3) as 0 | 1 | 2);
          setSleepTasbihPrompt(saved.count);
        } else {
          setSleepTasbihCount(0);
          setSleepTasbihStage(0);
          setSleepTasbihPrompt(null);
        }
      });
    }
  }, [isOpen]);

  const sleepStages = [
    { text: 'سُبْحَانَ اللَّهِ', target: 33, label: 'سبحان الله (33 مرة)' },
    { text: 'الْحَمْدُ لِلَّهِ', target: 33, label: 'الحمد لله (33 مرة)' },
    { text: 'اللَّهُ أَكْبَرُ', target: 34, label: 'الله أكبر (34 مرة)' },
  ];

  const handleSleepTasbihTap = async () => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    const currentTarget = sleepStages[sleepTasbihStage].target;
    const nextCount = sleepTasbihCount + 1;

    if (nextCount >= currentTarget) {
      if (sleepTasbihStage < 2) {
        soundSynth.playStreakMilestoneChime();
        haptic.vibrateWorkDone();
        const nextStage = (sleepTasbihStage + 1) as 0 | 1 | 2;
        setSleepTasbihStage(nextStage);
        setSleepTasbihCount(0);
        setSleepTasbihPrompt(null);
        recordTasbihTap('tasbih_sleep', nextStage, 0, sleepStages[nextStage].target);
      } else {
        // Complete all 100!
        soundSynth.playCompletionChime();
        haptic.vibrateSprintCelebration();
        setSleepTasbihCount(0);
        setSleepTasbihStage(0);
        setSleepTasbihPrompt(null);
        await updateDailyTasbihProgress('tasbih_sleep', 34, 34);
        recordTasbihTap('tasbih_sleep', 0, 0, 33);
        awardSpiritualHabitPoints('adhkar_sleep', 'تسبيح النوم النبوي (+20 XP)').then((res) => {
          if (onRewardToast && res.message) onRewardToast(res.message);
        });
      }
    } else {
      setSleepTasbihCount(nextCount);
      setSleepTasbihPrompt(null);
      recordTasbihTap('tasbih_sleep', sleepTasbihStage, nextCount, currentTarget);
    }
  };

  const handleResetSleepTasbih = async () => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    setSleepTasbihCount(0);
    setSleepTasbihStage(0);
    setSleepTasbihPrompt(null);
    await resetTasbihSession('tasbih_sleep');
  };

  if (!isOpen) return null;

  // Calculate total sleep duration and 90-minute sleep cycles
  const calculateSleepMetrics = () => {
    const [bH, bM] = bedtime.split(':').map(Number);
    const [wH, wM] = wakeTime.split(':').map(Number);

    let startMins = bH * 60 + bM;
    let endMins = wH * 60 + wM;
    if (endMins <= startMins) endMins += 1440; // overnight

    const diffMins = endMins - startMins;
    const totalHours = (diffMins / 60).toFixed(1);
    const cycles = (diffMins / 90).toFixed(1);

    // Caffeine Curfew: 10 hours prior to bedtime to ensure total adenosine receptor clearance
    let curfewMins = (bH * 60 + bM) - 10 * 60;
    if (curfewMins < 0) curfewMins += 1440;
    const curfewH = Math.floor(curfewMins / 60);
    const curfewM = curfewMins % 60;
    const caffeineCurfew = `${curfewH.toString().padStart(2, '0')}:${curfewM.toString().padStart(2, '0')}`;

    return { diffMins, totalHours, cycles, caffeineCurfew };
  };

  const { totalHours, cycles, caffeineCurfew } = calculateSleepMetrics();

  const handleSaveSchedule = async () => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();

    if (userState) {
      await db.user_state.update(userState.id, {
        'settings.sleepSchedule': {
          ...currentSchedule,
          targetBedtime: bedtime,
          targetWakeTime: wakeTime,
          syncWithFajr: syncFajr,
          windDownMinutes: windDownMin,
        },
      });
    }

    if (onRewardToast) {
      onRewardToast('🌙 تم حفظ وتحديث جدول النوم والراحة بنجاح!');
    }
  };

  const handleSaveSleepLog = async (hours: number, quality: 'rested' | 'normal' | 'tired') => {
    setSleepHours(hours);
    setSleepQuality(quality);
    soundSynth.playTactileClick();
    haptic.vibrateLight();

    const todayStr = getBiologicalDate(userState?.settings?.fajrGracePeriodActive ?? true);
    try {
      const user = await db.user_state.get('current_user');
      if (user) {
        await db.user_state.update('current_user', {
          totalPoints: (user.totalPoints || 0) + 5,
        });
      }
      const existingLog = await db.daily_logs.get(todayStr);
      await upsertDailyLog(todayStr, {
        sleepHours: hours,
        sleepQuality: quality,
        pointsEarned: (existingLog?.pointsEarned || 0) + 5,
      });
    } catch {
      await upsertDailyLog(todayStr, {
        sleepHours: hours,
        sleepQuality: quality,
      });
    }

    if (onRewardToast) {
      onRewardToast('✨ تم تسجيل ساعات وجودة النوم بنجاح (+5 نقاط استشفاء)!');
    }
  };

  const handleToggleMulk = async () => {
    const res = await awardSpiritualHabitPoints('mulk', 'سورة الملك المنجية');
    if (onRewardToast && res.message) {
      onRewardToast(res.message);
    }
  };

  const handleToggleSleepAdhkar = async () => {
    const res = await awardSpiritualHabitPoints('adhkar_sleep', 'أذكار النوم الصحيحة');
    if (onRewardToast && res.message) {
      onRewardToast(res.message);
    }
  };

  const formatNapTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <>
      <PageScreen
        isOpen={isOpen}
        onClose={onClose}
        pageId="sleep-rest"
        tone="sanctuary"
        title="النوم والاستشفاء"
        subtitle="مواعيد النوم، قيلولة الظهيرة، وبروتوكول الاسترخاء"
        icon={<Moon className="w-5 h-5" />}
        desktopMaxWidthClassName="max-w-xl"
        contentClassName="p-0"
        footer={
          <div className="flex items-center justify-between text-xs text-white/75" dir="rtl">
            <span>نظام النوم البيولوجي • مضمار</span>
            <button
              type="button"
              onClick={onClose}
              className="min-h-11 px-5 py-2 rounded-xl bg-plum-royal/70 hover:bg-plum-royal border border-white/10 text-white text-xs font-bold transition-colors cursor-pointer"
            >
              إغلاق
            </button>
          </div>
        }
      >
        <div className="flex flex-col" dir="rtl">
          {/* Sticky Tab Navigation */}
          <div className="sticky top-0 z-10 flex items-center gap-2 px-4 sm:px-6 py-2.5 bg-plum-deep border-b border-white/10">
            <button
              type="button"
              onClick={() => setActiveTab('circadian')}
              className={`flex-1 min-h-11 py-2 px-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                activeTab === 'circadian'
                  ? 'bg-emerald-jewel text-white shadow-sm'
                  : 'text-white/70 hover:text-white hover:bg-plum-royal/40'
              }`}
            >
              <Clock className="w-3.5 h-3.5 shrink-0" />
              <span>جدول ودورات النوم</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('nap')}
              className={`flex-1 min-h-11 py-2 px-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                activeTab === 'nap'
                  ? 'bg-emerald-jewel text-white shadow-sm'
                  : 'text-white/70 hover:text-white hover:bg-plum-royal/40'
              }`}
            >
              <Coffee className="w-3.5 h-3.5 shrink-0" />
              <span>قيلولة الظهيرة (20د)</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('winddown')}
              className={`flex-1 min-h-11 py-2 px-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                activeTab === 'winddown'
                  ? 'bg-emerald-jewel text-white shadow-sm'
                  : 'text-white/70 hover:text-white hover:bg-plum-royal/40'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-solar-gold shrink-0" />
              <span>تجهيز النوم والقرآن</span>
            </button>
          </div>

          {/* Tab Body */}
          <div className="p-4 sm:p-6 space-y-5 flex-1">
          {/* TAB 1: CIRCADIAN SCHEDULE & SLEEP CYCLES */}
          {activeTab === 'circadian' && (
            <div className="space-y-5 animate-fade-in">
              {/* Circadian Metrics Hero Card */}
              <div className="p-4 rounded-2xl bg-plum-royal/55 border border-solar-gold/25 flex items-center justify-between gap-4">
                <div className="space-y-1">
                  <span className="text-[11px] font-bold text-solar-gold-soft block">
                    الحساب البيولوجي لجدول نومك
                  </span>
                  <div className="flex items-baseline gap-2">
                    <span className="text-2xl font-bold font-mono tabular-nums text-white">
                      {totalHours} ساعة
                    </span>
                    <span className="text-xs text-white/75 font-medium tabular-nums">
                      ({cycles} دورة نوم عميقة)
                    </span>
                  </div>
                  <p className="text-[11px] text-white/80 leading-relaxed">
                    الدورة الواحدة 90 دقيقة: الاستيقاظ في نهاية دورة كاملة يضمن لك نشاطاً ذهنياً فورياً دون صداع أو خمول!
                  </p>
                </div>

                <div className="w-16 h-16 rounded-2xl bg-plum-night/60 border border-solar-gold/35 flex flex-col items-center justify-center shrink-0">
                  <span className="text-[11px] text-white/75 font-bold">الهدف</span>
                  <span className="text-lg font-bold text-solar-gold font-mono tabular-nums">
                    {Math.round(Number(cycles))}
                  </span>
                  <span className="text-[11px] text-white/75">دورات</span>
                </div>
              </div>

              {/* Caffeine Curfew Chronobiology Alert */}
              <div className="p-3.5 rounded-2xl bg-plum-royal/40 border border-solar-gold/35 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-solar-gold/20 text-solar-gold flex items-center justify-center shrink-0">
                    <Coffee className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-solar-gold-soft block">
                      حظر الكافيين الذهبي (Caffeine Curfew)
                    </span>
                    <span className="text-[11px] text-white/75 block">
                      توقف عن شرب القهوة قبل موعد نومك بـ 10 ساعات لتصفية الأدينوزين تماماً
                    </span>
                  </div>
                </div>
                <div className="text-end shrink-0">
                  <span className="text-sm font-mono font-bold tabular-nums text-solar-gold block">
                    {caffeineCurfew}
                  </span>
                  <span className="text-[11px] text-white/70">أقصى موعد</span>
                </div>
              </div>

              {/* Time Inputs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-2xl bg-plum-royal/40 border border-white/10 space-y-1.5">
                  <label className="text-xs font-bold text-white/85 flex items-center gap-1.5">
                    <Moon className="w-3.5 h-3.5 text-solar-gold" />
                    <span>موعد النوم المستهدف:</span>
                  </label>
                  <input
                    type="time"
                    value={bedtime}
                    onChange={(e) => setBedtime(e.target.value)}
                    className="w-full min-h-11 py-2 px-3 rounded-xl bg-plum-night/80 border border-white/15 text-sm font-mono font-bold tabular-nums text-white focus:ring-2 focus:ring-solar-gold"
                  />
                  <span className="text-[11px] text-white/70 block">
                    يُرسل تذكير الاسترخاء قبل هذا الوقت بـ {windDownMin} دقيقة
                  </span>
                </div>

                <div className="p-3.5 rounded-2xl bg-plum-royal/40 border border-white/10 space-y-1.5">
                  <label className="text-xs font-bold text-white/85 flex items-center gap-1.5">
                    <Sun className="w-3.5 h-3.5 text-solar-gold" />
                    <span>موعد الاستيقاظ المستهدف:</span>
                  </label>
                  <input
                    type="time"
                    value={wakeTime}
                    disabled={syncFajr}
                    onChange={(e) => setWakeTime(e.target.value)}
                    className="w-full min-h-11 py-2 px-3 rounded-xl bg-plum-night/80 border border-white/15 text-sm font-mono font-bold tabular-nums text-white focus:ring-2 focus:ring-solar-gold disabled:opacity-60"
                  />
                  <span className="text-[11px] text-white/70 block">
                    {syncFajr ? 'مضبوط تلقائياً قبل أذان الفجر بـ 20 دقيقة' : 'وقت مخصص يدوياً'}
                  </span>
                </div>
              </div>

              {/* Sync with Fajr Toggle */}
              <div className="p-3.5 rounded-2xl bg-plum-royal/40 border border-white/10 flex items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-solar-gold" />
                    <span>مزامنة الاستيقاظ تلقائياً مع أذان الفجر</span>
                  </div>
                  <p className="text-[11px] text-white/75">
                    يتم تعديل موعد الاستيقاظ يومياً ليكون قبل أذان الفجر بـ 20 دقيقة لحضور السحر وركعتي الفجر
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={syncFajr}
                  aria-label="مزامنة الاستيقاظ تلقائياً مع أذان الفجر"
                  onClick={() => setSyncFajr(!syncFajr)}
                  className="min-h-11 min-w-11 flex items-center justify-center shrink-0 rounded-full cursor-pointer"
                >
                  <span
                    className={`w-12 h-7 rounded-full p-1 transition-colors flex items-center ${
                      syncFajr ? 'bg-emerald-jewel' : 'bg-white/20'
                    }`}
                  >
                    <span
                      className={`w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                        syncFajr ? 'ltr:translate-x-5 rtl:-translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </span>
                </button>
              </div>

              {/* Wind-down Preparation Window */}
              <div className="p-3.5 rounded-2xl bg-plum-royal/40 border border-white/10 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-solar-gold" />
                    <span>تنبيه الاستعداد للنوم وسورة الملك مسبقاً:</span>
                  </div>
                  <span className="text-xs font-mono font-bold tabular-nums text-solar-gold-soft shrink-0">
                    {windDownMin} دقيقة قبل النوم
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {[15, 30, 45, 60].map((min) => (
                    <button
                      key={min}
                      type="button"
                      onClick={() => setWindDownMin(min)}
                      className={`flex-1 min-h-11 py-2 rounded-xl text-xs font-bold tabular-nums border transition-all cursor-pointer ${
                        windDownMin === min
                          ? 'bg-emerald-jewel border-emerald-400/50 text-white shadow-xs'
                          : 'bg-plum-night/60 border-white/10 text-white/75 hover:text-white'
                      }`}
                    >
                      {min} د
                    </button>
                  ))}
                </div>
              </div>

              {/* Log Last Night's Sleep */}
              <div className="p-4 rounded-2xl bg-plum-royal/40 border border-white/10 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-white/90">
                    سجل نوم الليلة الماضية:
                  </span>
                  <span className="text-xs font-mono font-bold tabular-nums text-solar-gold">
                    {sleepHours} ساعات ({sleepQuality === 'rested' ? 'ممتاز ومستريح 🌟' : sleepQuality === 'normal' ? 'عادي 😐' : 'مجهد 🥱'})
                  </span>
                </div>

                <div className="flex items-center gap-1.5 justify-between">
                  {[5, 6, 7, 8, 9].map((h) => (
                    <button
                      key={h}
                      type="button"
                      onClick={() => handleSaveSleepLog(h, sleepQuality)}
                      className={`flex-1 min-h-11 py-2 rounded-xl text-xs font-bold tabular-nums border transition-all cursor-pointer ${
                        sleepHours === h
                          ? 'bg-emerald-jewel border-emerald-400/50 text-white shadow-xs'
                          : 'bg-plum-night/60 border-white/10 text-white/80 hover:border-white/25'
                      }`}
                    >
                      {h} س
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2 pt-1">
                  {(
                    [
                      { id: 'rested', label: 'نشيط ومستريح 🌟' },
                      { id: 'normal', label: 'عادي 😐' },
                      { id: 'tired', label: 'مرهق وقليل 🥱' },
                    ] as const
                  ).map((q) => (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => handleSaveSleepLog(sleepHours, q.id)}
                      className={`flex-1 min-h-11 py-2 px-1.5 rounded-xl text-[11px] font-medium border transition-all cursor-pointer ${
                        sleepQuality === q.id
                          ? 'bg-solar-gold/20 border-solar-gold/50 text-solar-gold-soft font-bold'
                          : 'bg-plum-night/60 border-white/10 text-white/75 hover:text-white'
                      }`}
                    >
                      {q.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Save Settings Button */}
              <button
                type="button"
                onClick={handleSaveSchedule}
                className="w-full min-h-11 py-3 rounded-xl bg-emerald-jewel hover:bg-emerald-jewel/90 text-white text-xs font-bold shadow-md transition-all cursor-pointer"
              >
                اعتماد وتحديث مواعيد النوم المستهدفة ✔
              </button>
            </div>
          )}

          {/* TAB 2: POWER NAP TIMER (20 MIN) */}
          {activeTab === 'nap' && (
            <div className="space-y-5 animate-fade-in text-center">
              <div className="p-4 rounded-2xl bg-plum-royal/40 border border-solar-gold/30 text-start space-y-1">
                <div className="flex items-center gap-2 text-solar-gold-soft font-bold text-xs">
                  <Coffee className="w-4 h-4 text-solar-gold" />
                  <span>سِنة القيلولة النبوية وتجديد النشاط (20 دقيقة):</span>
                </div>
                <p className="text-[11px] text-white/80 leading-relaxed">
                  «قِيلُوا فَإِنَّ الشَّيَاطِينَ لَا تَقِيلُ». القيلولة لمدة 20 دقيقة بين الظهر والعصر تفرغ شحنات الإجهاد الذهني وتعيد سرعة استجابة الدماغ بنسبة 34% دون الدخول في نوم عميق وثقيل.
                </p>
              </div>

              {/* Nap Dial */}
              <div className="py-3 flex flex-col items-center justify-center">
                <div className="w-48 h-48 rounded-full border-4 border-solar-gold/45 bg-plum-royal/40 flex flex-col items-center justify-center relative">
                  <span className="text-4xl font-bold font-mono tabular-nums text-white">
                    {formatNapTime(napSeconds)}
                  </span>
                  <span className="text-[11px] font-bold text-solar-gold-soft mt-1">
                    {isNapRunning ? 'استرخِ وأغلق عينيك 😴' : 'جاهزة للانطلاق ⚡'}
                  </span>
                </div>
              </div>

              {/* Controls */}
              <div className="flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    soundSynth.playTactileClick();
                    haptic.vibrateLight();
                    setIsNapRunning(!isNapRunning);
                  }}
                  className="min-h-11 py-3 px-8 rounded-2xl bg-solar-gold hover:bg-solar-gold/90 text-plum-deep font-bold text-xs flex items-center gap-2 shadow-lg active:scale-95 transition-all cursor-pointer"
                >
                  {isNapRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current" />}
                  <span>{isNapRunning ? 'إيقاف مؤقت' : 'بدء القيلولة (20 دقيقة)'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundSynth.playTactileClick();
                    setIsNapRunning(false);
                    setNapSeconds(currentSchedule.powerNapDurationMin * 60);
                  }}
                  aria-label="إعادة ضبط مؤقت القيلولة"
                  className="min-w-11 min-h-11 flex items-center justify-center p-3 rounded-2xl bg-plum-royal/60 hover:bg-plum-royal border border-white/10 text-white/85 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </div>

              {/* Nap Ambient Sound Selector */}
              <div className="pt-2 flex items-center justify-center gap-2 flex-wrap">
                <span className="text-[11px] text-white/75 font-medium">صوت هادئ للقيلولة:</span>
                {(['none', 'rain', 'theta'] as const).map((snd) => (
                  <button
                    key={snd}
                    type="button"
                    onClick={() => setNapAmbient(snd)}
                    className={`min-h-11 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                      napAmbient === snd
                        ? 'bg-solar-gold border-solar-gold text-plum-deep shadow-xs'
                        : 'bg-plum-royal/40 border-white/10 text-white/75 hover:text-white'
                    }`}
                  >
                    {snd === 'none' ? 'صامت' : snd === 'rain' ? 'مطر هادئ 🌧️' : 'موجات ثيتا 🌊'}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* TAB 3: BEDTIME WIND-DOWN & SURAH MULK */}
          {activeTab === 'winddown' && (
            <div className="space-y-4 animate-fade-in">
              <div className="p-3.5 rounded-2xl bg-plum-royal/45 border border-white/10 text-xs text-white/90 space-y-1">
                <span className="font-bold flex items-center gap-1.5 text-solar-gold-soft">
                  <Sparkles className="w-4 h-4 text-solar-gold" />
                  <span>بروتوكول ما قبل النوم والاسترخاء الهادئ:</span>
                </span>
                <p className="text-[11px] text-white/75 leading-relaxed">
                  خصّص آخر 30 دقيقة من يومك للسكينة: أبعد هاتفك عن السرير، اقرأ سورة الملك المنجية من عذاب القبر، وردد أذكار النوم.
                </p>
              </div>

              {/* Checklist & Interactive Faith Suite */}
              <div className="space-y-3">
                {/* 1. Surah Al-Mulk Card */}
                <div className={`p-4 rounded-2xl border transition-all text-start space-y-3 ${
                  todayLog?.surahMulkDone
                    ? 'bg-emerald-jewel/25 border-emerald-400/50 text-emerald-mist'
                    : 'bg-plum-royal/40 border-white/10 text-white'
                }`}>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <div className={`p-2.5 rounded-xl ${
                        todayLog?.surahMulkDone ? 'bg-emerald-jewel text-white' : 'bg-solar-gold/20 text-solar-gold'
                      }`}>
                        <BookOpen className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="font-bold text-xs sm:text-sm text-white">سورة الملك (المنجية من عذاب القبر)</div>
                        <div className="text-[11px] text-white/75">
                          {todayLog?.surahMulkDone ? 'تمت القراءة بنجاح الليلة (+15 نقطة) ✔' : '30 آية تشفع لصاحبها وتنجيه من عذاب القبر'}
                        </div>
                      </div>
                    </div>
                    {todayLog?.surahMulkDone ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-mist shrink-0" />
                    ) : (
                      <Circle className="w-5 h-5 text-white/40 shrink-0" />
                    )}
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setIsSurahMulkOpen(true)}
                      className="flex-1 min-h-11 py-2 px-3 rounded-xl bg-emerald-jewel hover:bg-emerald-jewel/90 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-md transition-all cursor-pointer active:scale-95"
                    >
                      <BookOpen className="w-4 h-4" />
                      <span>افتح واقرأ سورة الملك كاملة 📖 (30 آية)</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleToggleMulk}
                      className="min-h-11 py-2 px-3 rounded-xl bg-plum-royal/70 hover:bg-plum-royal border border-white/10 text-white font-bold text-xs transition-colors cursor-pointer shrink-0"
                    >
                      {todayLog?.surahMulkDone ? 'إلغاء' : 'تسجيل سريع'}
                    </button>
                  </div>
                </div>

                {/* 2. Fatima Bedtime Tasbih Card (33 / 33 / 34) */}
                <div className="p-4 rounded-2xl bg-plum-royal/40 border border-white/10 text-start space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="p-2 rounded-xl bg-solar-gold/20 text-solar-gold">
                        <Sparkles className="w-4 h-4" />
                      </div>
                      <div>
                        <h4 className="text-xs sm:text-sm font-bold text-white">تسبيح النوم النبوي (وصية النبي لفاطمة وعلي)</h4>
                        <p className="text-[11px] text-white/75">«خير لكما من خادم» • 33 سبحان الله، 33 الحمد لله، 34 الله أكبر</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {onOpenSmartTasbih && (
                        <button
                          type="button"
                          onClick={() => onOpenSmartTasbih('tasbih_sleep')}
                          className="min-h-11 px-2.5 py-1.5 rounded-xl bg-plum-royal/70 hover:bg-plum-royal border border-white/10 text-solar-gold-soft hover:text-white transition-colors cursor-pointer text-[11px] font-bold"
                          title="المسبحة الذكية الموسعة"
                        >
                          المسبحة الموسعة
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={handleResetSleepTasbih}
                        className="min-w-11 min-h-11 flex items-center justify-center p-2 rounded-xl bg-plum-night/70 hover:bg-plum-royal border border-white/10 text-white/80 hover:text-white transition-colors cursor-pointer"
                        title="إعادة من البداية"
                        aria-label="إعادة من البداية"
                      >
                        <RotateCcw className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Continuation Prompt Banner */}
                  {sleepTasbihPrompt !== null && sleepTasbihPrompt > 0 && (
                    <div className="p-2.5 rounded-xl bg-solar-gold/15 border border-solar-gold/40 flex items-center justify-between gap-2 flex-wrap text-xs">
                      <span className="text-solar-gold-soft font-medium text-[11px]">
                        توقفت سابقاً عند العدة ({sleepTasbihPrompt}):
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSleepTasbihPrompt(null)}
                          className="min-h-11 px-3 py-1.5 rounded-xl bg-solar-gold hover:bg-solar-gold/90 text-plum-deep font-bold text-[11px] cursor-pointer"
                        >
                          استمرار ⏩
                        </button>
                        <button
                          type="button"
                          onClick={handleResetSleepTasbih}
                          className="min-h-11 px-3 py-1.5 rounded-xl bg-plum-night/80 border border-white/10 text-white/85 text-[11px] font-bold cursor-pointer"
                        >
                          من البداية 🔄
                        </button>
                      </div>
                    </div>
                  )}

                  {/* 3 Stage Progress Chips */}
                  <div className="grid grid-cols-3 gap-1.5 text-center text-[11px]">
                    {sleepStages.map((stg, idx) => {
                      const isActive = sleepTasbihStage === idx;
                      const isPast = sleepTasbihStage > idx;
                      return (
                        <div
                          key={stg.text}
                          className={`p-2 rounded-xl border transition-all ${
                            isActive
                              ? 'bg-solar-gold/20 border-solar-gold/50 text-solar-gold-soft font-bold'
                              : isPast
                              ? 'bg-emerald-jewel/30 border-emerald-400/40 text-emerald-mist'
                              : 'bg-plum-night/50 border-white/10 text-white/65'
                          }`}
                        >
                          <div>{stg.text}</div>
                          <div className="text-[11px] font-mono tabular-nums opacity-90">
                            {isActive ? `${sleepTasbihCount}/${stg.target}` : isPast ? '✔ أُنجز' : `0/${stg.target}`}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Big Tap Button */}
                  <button
                    type="button"
                    onClick={handleSleepTasbihTap}
                    className="w-full min-h-[56px] py-4 rounded-2xl bg-emerald-jewel hover:bg-emerald-jewel/90 text-white font-bold text-base shadow-lg flex flex-col items-center justify-center gap-1 active:scale-95 transition-all cursor-pointer select-none"
                  >
                    <span>{sleepStages[sleepTasbihStage].text}</span>
                    <span className="text-xs font-mono font-normal tabular-nums text-emerald-mist">
                      اضغط للتسبيح ({sleepTasbihCount} / {sleepStages[sleepTasbihStage].target}) 🤍
                    </span>
                  </button>
                </div>

                {/* 3. Authentic Sleep Adhkar Expandable Reader */}
                <div className="rounded-2xl border border-white/10 bg-plum-royal/40 overflow-hidden text-start space-y-2">
                  <div
                    onClick={() => setShowAdhkarReader(!showAdhkarReader)}
                    className="p-3.5 flex items-center justify-between gap-2 cursor-pointer hover:bg-plum-royal/60 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="p-2 rounded-xl bg-emerald-jewel/30 text-emerald-mist shrink-0">
                        <Heart className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-xs sm:text-sm text-white flex items-center gap-2 flex-wrap">
                          <span>أذكار النوم الصحيحة كاملة من السنة</span>
                          <span className="text-[11px] font-normal px-2 py-0.5 rounded-full bg-plum-night/60 border border-white/10 text-white/80">
                            6 أذكار محققة
                          </span>
                        </div>
                        <div className="text-[11px] text-white/75">
                          {todayLog?.adhkarSleepDone ? 'تم التسجيل بنجاح (+10 نقاط) ✔' : 'آية الكرسي، المعوذات، وباسمك ربي'}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggleSleepAdhkar();
                        }}
                        className="min-h-11 py-1.5 px-3 rounded-xl bg-plum-night/70 hover:bg-plum-royal border border-white/10 text-white text-[11px] font-bold transition-colors cursor-pointer"
                      >
                        {todayLog?.adhkarSleepDone ? '✔ مسجلة' : 'تسجيل'}
                      </button>
                      {showAdhkarReader ? <ChevronUp className="w-4 h-4 text-white/70" /> : <ChevronDown className="w-4 h-4 text-white/70" />}
                    </div>
                  </div>

                  {showAdhkarReader && (
                    <div className="px-3.5 pb-3.5 space-y-2.5 animate-fade-in border-t border-white/10 pt-3">
                      {AUTHENTIC_SLEEP_ADHKAR.map((item) => {
                        const count = adhkarCounters[item.id] || 0;
                        const isDhikrDone = count >= item.target;

                        return (
                          <div
                            key={item.id}
                            className={`p-3 rounded-xl border transition-all space-y-1.5 ${
                              isDhikrDone
                                ? 'bg-emerald-jewel/25 border-emerald-400/40'
                                : 'bg-plum-night/60 border-white/10'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-xs text-solar-gold-soft">{item.title}</span>
                              <button
                                type="button"
                                onClick={() => handleSleepDhikrTap(item.id, item.target)}
                                className={`min-h-11 px-3 py-1.5 rounded-xl text-xs font-mono font-bold tabular-nums shrink-0 transition-all cursor-pointer ${
                                  isDhikrDone
                                    ? 'bg-solar-gold text-plum-deep shadow-xs'
                                    : 'bg-plum-royal/70 hover:bg-emerald-jewel border border-white/10 text-white'
                                }`}
                              >
                                {count} / {item.target} {isDhikrDone ? '✔' : 'اضغط'}
                              </button>
                            </div>
                            <p className="text-xs leading-[2.2] font-serif text-white select-text">
                              {item.text}
                            </p>
                            <div className="text-[11px] text-white/70 italic">
                              {item.virtue}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* 4. Sleep Hygiene Tips */}
                <div className="p-3 bg-plum-royal/40 rounded-2xl border border-white/10 space-y-1.5 text-[11px] text-white/75">
                  <div className="font-bold text-white/90 flex items-center gap-1.5">
                    <Shield className="w-3.5 h-3.5 text-solar-gold" />
                    <span>خطوات ذهبية لنوم عميق وفق السنن والطب البيولوجي:</span>
                  </div>
                  <div className="space-y-1 text-[11px] leading-relaxed">
                    <div>• الوضوء قبل النوم والنوم على الشق الأيمن اقتداءً بسنة الحبيب ﷺ.</div>
                    <div>• ركعتا الوتر أو قيام الليل قبل النوم: «مَنْ قَامَ بِعَشْرِ آيَاتٍ لَمْ يُكْتَبْ مِنَ الْغَافِلِينَ، وَمَنْ قَامَ بِمِائَةِ آيَةٍ كُتِبَ مِنَ الْقَانِتِينَ، وَمَنْ قَامَ بِأَلْفِ آيَةٍ كُتِبَ مِنَ الْمُقَنْطِرِينَ» (صحيح أبي داود).</div>
                    <div>• شحن الهاتف خارج متناول اليد في غرفة النوم لتجنب الأرق والشاشات الزرقاء.</div>
                    <div>• غرفة مظلمة وباردة لتحفيز إفراز الميلاتونين الطبيعي وسرعة الاستغراق في النوم.</div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
        </div>
      </PageScreen>

      {/* Surah Al-Mulk Interactive Reader Modal */}
      {isSurahMulkOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <SurahMulkModal
            isOpen={isSurahMulkOpen}
            onClose={() => setIsSurahMulkOpen(false)}
            isCompleted={todayLog?.surahMulkDone}
            onRewardToast={onRewardToast}
          />,
          document.body
        )}
    </>
  );
};
