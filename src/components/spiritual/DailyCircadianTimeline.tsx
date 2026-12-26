import React, { useState } from 'react';
import {
  Moon,
  Sunrise,
  Sunset,
  Clock,
  Coffee,
  Briefcase,
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  Zap,
  Star,
} from 'lucide-react';
import type { DailyLog, UserState, StationId } from '../../types';
import { calculatePrayerTimes, getNextPrayer } from '../../utils/prayerCalculator';
import { getTodayWorkRhythm } from '../../utils/workRhythm';
import { soundSynth } from '../../services/soundSynthesizer';
import { haptic } from '../../services/vibrationService';

interface DailyCircadianTimelineProps {
  todayLog?: DailyLog;
  userState?: UserState;
  onSelectStation: (station: StationId) => void;
  onOpenSleepRest: () => void;
  onOpenNawafilModal?: () => void;
  className?: string;
}

interface CircadianPhase {
  id: string;
  title: string;
  subtitle: string;
  timeRange: string;
  startHour: number;
  endHour: number;
  icon: any;
  accentColor: string;
  cardSurface: string;
  actionStation?: StationId;
  isSleepAction?: boolean;
}

export const DailyCircadianTimeline: React.FC<DailyCircadianTimelineProps> = ({
  todayLog,
  userState,
  onSelectStation,
  onOpenSleepRest,
  onOpenNawafilModal,
  className = '',
}) => {
  const [isExpanded, setIsExpanded] = useState(false);

  const now = new Date();
  const currentHour = now.getHours();
  const currentMin = now.getMinutes();
  const currentTimeDec = currentHour + currentMin / 60;

  // Dynamic Work Rhythm for today
  const rhythm = getTodayWorkRhythm(now, userState?.settings?.workRhythmConfig);

  // Prayer times
  const pLoc = userState?.settings?.prayerLocation;
  const pTimes = calculatePrayerTimes(
    now,
    pLoc?.latitude ?? 30.0444,
    pLoc?.longitude ?? 31.2357,
    pLoc?.calculationMethod ?? 'egyptian'
  );
  const nextP = getNextPrayer(pTimes);

  const routineAns = userState?.settings?.dailyRoutineAnswers;
  const isHomemaker = routineAns?.activityType === 'homemaker_cooking' || userState?.settings?.lifestylePersona === 'homemaker_family';
  const isLearner = routineAns?.activityType === 'dedicated_learning' || userState?.settings?.lifestylePersona === 'dedicated_learner';
  const isRemoteTeacher = routineAns?.activityType === 'remote_teacher' || userState?.settings?.lifestylePersona === 'remote_teacher_flexible';

  const workStartH = routineAns?.workStartHour ?? 9;
  const workEndH = routineAns?.workEndHour ?? 17;
  const workoutStartH =
    routineAns?.workoutStartHour !== undefined && routineAns.workoutStartHour >= 0
      ? routineAns.workoutStartHour
      : Math.max(18, workEndH);
  const fmtH = (h: number) => `${String(Math.floor(h)).padStart(2, '0')}:${h % 1 ? '30' : '00'}`;

  const phases: CircadianPhase[] = [
    {
      id: 'fajr_morning',
      title: 'الفجر وبداية البركة',
      subtitle: routineAns?.commuteMinutes && routineAns.commuteMinutes > 0
        ? `صلاة الفجر، أذكار الصباح، والمواصلات (${routineAns.commuteMinutes} دقيقة)`
        : 'صلاة الفجر، أذكار الصباح، ورد سورة البقرة والسكينة المنزلية',
      timeRange: `05:00 - ${fmtH(workStartH)}`,
      startHour: 5,
      endHour: workStartH,
      icon: Sunrise,
      accentColor: 'text-solar-gold bg-plum-royal border-solar-gold/30',
      cardSurface: 'bg-solar-gold-soft/85 dark:bg-solar-gold/12 text-plum-deep dark:text-solar-gold-soft border-solar-gold/35',
      actionStation: 'COMMUTE_MORNING',
    },
    {
      id: 'morning_deep_work',
      title: rhythm.isRestDay
        ? `واحة الراحة (${rhythm.dayNameAr})`
        : rhythm.isHalfDay
        ? `نصف يوم عمل (${rhythm.dayNameAr})`
        : isHomemaker
        ? 'إدارة شؤون المنزل وفترة الطهي الصحي'
        : isLearner
        ? 'جلسات التعلم الذاتي وبناء المهارات'
        : isRemoteTeacher
        ? 'الحصص والتدريس التفاعلي المرن'
        : 'ساعات العمل والتركيز العميق',
      subtitle: rhythm.isRestDay
        ? 'استجمام وتجديد الطاقة وحماية مسار الراحة'
        : rhythm.isHalfDay
        ? 'إنجاز مهام سريعة أساسية قبل بدء عطلتك'
        : isHomemaker
        ? 'إعداد وجبات الأسرة، تنظيم أركان البيت، وتفريغ المهام'
        : isLearner
        ? 'دراسة الموضوع المختار، حل التطبيقات وتوثيق الفوائد'
        : isRemoteTeacher
        ? 'شرح الدروس للطلاب، إعداد المناهج والمتابعة'
        : 'أشواط التركيز العميق وإنجاز أولويات العمل في موعدك المحدد',
      timeRange: `${fmtH(workStartH)} - ${fmtH(workEndH)}`,
      startHour: workStartH,
      endHour: workEndH,
      icon: rhythm.isRestDay ? Coffee : Briefcase,
      accentColor: 'text-emerald-mist bg-emerald-jewel border-emerald-jewel/30',
      cardSurface: 'bg-emerald-mist/75 dark:bg-emerald-jewel/15 text-plum-deep dark:text-emerald-100 border-emerald-jewel/25',
      actionStation: rhythm.isRestDay ? undefined : 'WORK_MICRO_SPRINT',
      isSleepAction: rhythm.isRestDay,
    },
    {
      id: 'dhuhr_recovery',
      title: 'استراحة الظهيرة وتجديد الطاقة',
      subtitle: 'صلاة الظهر، استراحة قصيرة أو قيلولة لاستعادة صفاء الذهن أثناء اليوم',
      timeRange: '12:30 - 13:30',
      startHour: 12.5,
      endHour: 13.5,
      icon: Coffee,
      accentColor: 'text-emerald-mist bg-emerald-jewel border-emerald-jewel/30',
      cardSurface: 'bg-emerald-mist/90 dark:bg-emerald-jewel/20 text-plum-deep dark:text-emerald-100 border-emerald-jewel/30',
      isSleepAction: true,
    },
    {
      id: 'afternoon_gym',
      title: routineAns?.workoutPreference === 'none_rest' || routineAns?.workoutStartHour === -1
        ? 'ما بعد العمل والاسترخاء الذاتي'
        : routineAns?.workoutPreference === 'home_calisthenics'
        ? 'وقت اللياقة المنزلية وتجديد النشاط'
        : routineAns?.workoutPreference === 'outdoor_walk'
        ? 'وقت المشي وتجديد الهواء'
        : 'وقت الرياضة وتجديد النشاط بعد العمل',
      subtitle: routineAns?.workoutPreference === 'none_rest' || routineAns?.workoutStartHour === -1
        ? 'استراحة ما بعد العمل، جلسة هادئة وعناية شخصية'
        : routineAns?.workoutPreference === 'home_calisthenics'
        ? 'تمارين لياقة وتمدد خفيف في البيت في الموعد المناسب لك'
        : routineAns?.workoutPreference === 'outdoor_walk'
        ? 'مشي وتصفية الذهن واستنشاق الأكسجين بعد انتهاء العمل'
        : 'التمارين البدنية وشحذ الطاقة في الموعد المخصص لرياضتك',
      timeRange: `${fmtH(workoutStartH)} - ${fmtH(Math.min(22, workoutStartH + 1.5))}`,
      startHour: workoutStartH,
      endHour: Math.min(22, workoutStartH + 1.5),
      icon: Zap,
      accentColor: 'text-solar-gold-soft bg-plum-royal border-solar-gold/30',
      cardSurface: 'bg-solar-gold-soft/75 dark:bg-solar-gold/15 text-plum-deep dark:text-solar-gold-soft border-solar-gold/30',
      actionStation: 'GYM_ANCHOR',
    },
    {
      id: 'maghrib_reflection',
      title: 'المساء والمراجعة اليومية',
      subtitle: 'تدوين الفكرة الذهبية وإنجازات اليوم والجلوس مع الأهل',
      timeRange: '19:30 - 21:00',
      startHour: 19.5,
      endHour: 21.0,
      icon: Sunset,
      accentColor: 'text-solar-gold bg-plum-royal border-solar-gold/30',
      cardSurface: 'bg-plum-soft/85 dark:bg-plum-royal/30 text-plum-deep dark:text-plum-soft border-plum-border dark:border-solar-gold/25',
      actionStation: 'RETROSPECTIVE_CHECKIN',
    },
    {
      id: 'isha_winddown',
      title: 'العشاء وسكينة النوم',
      subtitle: 'صلاة العشاء، قراءة سورة الملك، أذكار النوم والاستشفاء',
      timeRange: '20:30 - 24:00',
      startHour: 20.5,
      endHour: 24,
      icon: Moon,
      accentColor: 'text-plum-soft bg-plum-royal border-plum-border/30',
      cardSurface: 'bg-plum-soft/95 dark:bg-plum-royal/35 text-plum-deep dark:text-plum-soft border-plum-border dark:border-white/15',
      isSleepAction: true,
    },
    {
      id: 'qiyam_last_third',
      title: 'محراب السَّحَر وقيام الليل',
      subtitle: 'الثلث الأخير من الليل، وقت النزول الإلهي، التهجد ومراتب الآيات (10، 100، 1000 آية)',
      timeRange: '01:30 - 05:00',
      startHour: 1.5,
      endHour: 5.0,
      icon: Star,
      accentColor: 'text-plum-deep bg-solar-gold border-solar-gold/50',
      cardSurface: 'plum-cockpit text-white border-solar-gold/40',
      isSleepAction: false,
    },
  ];

  // Current active phase (handles overnight wrapping)
  const activePhase =
    currentTimeDec >= 1.5 && currentTimeDec < 5.0
      ? phases.find((p) => p.id === 'qiyam_last_third')!
      : (currentTimeDec >= 0 && currentTimeDec < 1.5) || currentTimeDec >= 20.5
      ? phases.find((p) => p.id === 'isha_winddown')!
      : phases.find((p) => currentTimeDec >= p.startHour && currentTimeDec < p.endHour) ||
        phases[phases.length - 1];

  // Smart recommended next best action
  const getNextRecommendedAction = () => {
    const dayOfWeek = now.getDay();

    // 1. Qiyam & Sahar Window (01:30 - 05:00)
    if (currentTimeDec >= 1.5 && currentTimeDec < 5.0) {
      if (!todayLog?.qiyamNightDone) {
        return {
          title: 'التهجد في جوف الليل والثلث الأخير (مراتب الآيات)',
          detail: '«من قام بعشر آيات لم يُكتب من الغافلين، ومن قام بمائة آية كُتب من القانتين» (+30 نقطة)',
          cta: 'محراب قيام الليل والدعاء المستجاب 🌌',
          action: () => {
            if (onOpenNawafilModal) {
              onOpenNawafilModal();
            } else {
              onOpenSleepRest();
            }
          },
        };
      }
      return {
        title: 'الاستغفار بالأسحار ودعاء الفجر القريب',
        detail: '«وَبِالأَسْحَارِ هُمْ يَسْتَغْفِرُونَ».. دقائق معدودة تفصلنا عن أذان الفجر وبركته',
        cta: 'تسجيل الاستغفار والسكينة 🤲',
        action: () => {
          if (onOpenNawafilModal) {
            onOpenNawafilModal();
          } else {
            onOpenSleepRest();
          }
        },
      };
    }

    // 2. Night Wind-down & Mulk (20:30 - 01:30)
    if (currentTimeDec >= 20.5 || currentTimeDec < 1.5) {
      if (!todayLog?.surahMulkDone) {
        return {
          title: 'قراءة سورة الملك (المنجية) وتسبيح فاطمة 33/33/34',
          detail: '30 آية كاملة تشفع لصاحبها، تسبيح النوم، وأذكار التحصين النبوي (+15 نقطة)',
          cta: 'فتح سورة الملك وبروتوكول النوم 🌙',
          action: onOpenSleepRest,
        };
      }
      return {
        title: 'أذكار النوم الصحيحة والاسترخاء الهادئ',
        detail: 'إغلاق الشاشات لحماية الميلاتونين، تسبيح 33/33/34، والنوم على الشق الأيمن',
        cta: 'بروتوكول النوم 😴',
        action: onOpenSleepRest,
      };
    }

    // Fasting reminder for Sunday evening or Wednesday evening
    if (currentTimeDec >= 17 && (dayOfWeek === 0 || dayOfWeek === 3)) {
      return {
        title: `تذكير بسنة صيام غداً (${dayOfWeek === 0 ? 'الإثنين' : 'الخميس'}) المبارك 🌙`,
        detail: '«تُعرض الأعمال يومي الإثنين والخميس فأحب أن يُعرض عملي وأنا صائم»',
        cta: 'عقد نية الصيام والفضائل 🌙',
        action: onOpenSleepRest,
      };
    }

    if (currentTimeDec >= 12.5 && currentTimeDec <= 15.5 && !todayLog?.powerNapDone) {
      return {
        title: 'سِنة القيلولة النبوية (20 دقيقة)',
        detail: 'تفرغ الإجهاد الذهني وتعيد سرعة استجابة الدماغ وتجدد النشاط بنسبة 34%',
        cta: 'بدء مؤقت القيلولة ☕',
        action: onOpenSleepRest,
      };
    }

    if (currentTimeDec >= 5 && currentTimeDec <= 9 && !(todayLog?.baqarahProgress?.completed)) {
      return {
        title: 'ورد سورة البقرة الصباحي',
        detail: '«أخذها بركة وتركها حسرة».. قراءة صفحات اليوم لافتتاح يومك بالسكينة',
        cta: 'الذهاب للورد الصباحي 📖',
        action: () => onSelectStation('COMMUTE_MORNING'),
      };
    }

    if (currentTimeDec >= workStartH && currentTimeDec < workEndH) {
      if (rhythm.isRestDay) {
        return {
          title: `استجمام وتجديد الطاقة (${rhythm.dayNameAr})`,
          detail: 'اليوم واحة راحة مستحقة لحماية طاقتك وصفائك الذهني',
          cta: 'تسجيل الراحة والاستشفاء ☕',
          action: onOpenSleepRest,
        };
      }
      return {
        title: rhythm.isHalfDay ? `نصف يوم عمل ذكي (${rhythm.dayNameAr})` : 'جلسة عمل وتركيز عميق (Deep Work Session)',
        detail: rhythm.isHalfDay ? 'إنجاز أهم مهمتين فقط لإنهاء يومك مبكراً' : 'أنجز أولويتك الكبرى اليوم خلال ساعات عملك المحددة',
        cta: 'بدء جلسة العمل ⚡',
        action: () => onSelectStation('WORK_MICRO_SPRINT'),
      };
    }

    if (
      routineAns?.workoutPreference !== 'none_rest' &&
      routineAns?.workoutStartHour !== -1 &&
      currentTimeDec >= workoutStartH &&
      currentTimeDec < workoutStartH + 2
    ) {
      return {
        title: 'مرساة النشاط البدني وتجديد الطاقة',
        detail: 'حان الموعد المخصص لرياضتك اليومية بعد انتهاء ساعات العمل',
        cta: 'بدء محطة الرياضة 🏋️',
        action: () => onSelectStation('GYM_ANCHOR'),
      };
    }

    const remMins = nextP.minutesRemaining;
    const remH = Math.floor(remMins / 60);
    const remM = remMins % 60;
    const remFormatted = remH > 0
      ? `${remH === 1 ? 'ساعة' : remH === 2 ? 'ساعتين' : `${remH} ساعات`}${remM > 0 ? ` و ${remM} دقيقة` : ''}`
      : `${remMins} ${remMins <= 10 && remMins >= 3 ? 'دقائق' : 'دقيقة'}`;

    return {
      title: `الاستعداد لصلاة ${nextP.arabicName}`,
      detail: `متبقي قرابة ${remFormatted} على رفع الأذان`,
      cta: 'تسجيل الصلوات والنوافل 🕌',
      action: () => {
        if (onOpenNawafilModal) {
          onOpenNawafilModal();
        }
      },
    };
  };

  const nextAction = getNextRecommendedAction();

  const handleActionClick = () => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    nextAction.action();
  };

  return (
    <div
      className={`rounded-[26px] opaline-glass p-4 sm:p-5 space-y-3.5 transition-all ${className}`}
      dir="rtl"
    >
      {/* Top Banner: Next Best Action & Current Time Dial */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="button"
          tabIndex={0}
          aria-expanded={isExpanded}
          onClick={() => {
            soundSynth.playTactileClick();
            haptic.vibrateLight();
            setIsExpanded(!isExpanded);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              soundSynth.playTactileClick();
              haptic.vibrateLight();
              setIsExpanded(!isExpanded);
            }
          }}
          className="flex items-center gap-3 cursor-pointer select-none flex-1 min-w-0"
        >
          <div className="w-11 h-11 rounded-2xl plum-cockpit text-solar-gold flex items-center justify-center shadow-xs shrink-0">
            <Clock className="w-5 h-5 animate-pulse" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[11px] font-bold text-plum-royal/75 dark:text-zinc-400">
                المسار الزمني وإيقاع اليوم الحي
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-mist dark:bg-emerald-jewel/25 text-emerald-jewel dark:text-emerald-300 text-[11px] font-bold border border-emerald-jewel/25">
                {activePhase.title}
              </span>
            </div>
            <h4 className="text-xs sm:text-sm font-bold text-plum-deep dark:text-white flex items-center gap-1.5 mt-0.5 truncate">
              <span>{nextAction.title}</span>
            </h4>
            <p className="text-[11px] text-plum-royal/75 dark:text-zinc-300 line-clamp-1 font-medium">
              {nextAction.detail}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleActionClick}
            className="min-h-[44px] px-4 py-2 rounded-full plum-cockpit hover:brightness-110 text-solar-gold-soft text-xs font-bold shadow-xs transition-all cursor-pointer flex items-center gap-1.5 active:scale-95"
          >
            <ArrowUpRight className="w-3.5 h-3.5 text-solar-gold shrink-0" />
            <span>{nextAction.cta}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundSynth.playTactileClick();
              setIsExpanded(!isExpanded);
            }}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full bg-plum-soft dark:bg-white/10 hover:brightness-95 text-plum-royal dark:text-solar-gold border border-plum-border dark:border-white/15 transition-all active:scale-95 cursor-pointer"
            title={isExpanded ? 'طي الخط الزمني' : 'عرض محطات اليوم كاملة'}
            aria-label={isExpanded ? 'طي الخط الزمني' : 'عرض محطات اليوم كاملة'}
          >
            {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Circadian Progression Ribbon */}
      <div className="relative pt-2 pb-1" dir="ltr">
        {/* Track Line with ambient glow */}
        <button
          type="button"
          onClick={() => {
            soundSynth.playTactileClick();
            setIsExpanded(!isExpanded);
          }}
          className="w-full h-4 rounded-full bg-plum-soft/80 dark:bg-white/10 overflow-hidden relative shadow-inner border border-plum-border dark:border-white/10 block cursor-pointer"
          title="اضغط لعرض بطاقات المسار الزمني"
        >
          {/* Progress fill up to current time (Continuous 24h cycle from Fajr) */}
          <div
            className="h-full bg-gradient-to-r from-solar-gold via-emerald-jewel to-plum-royal rounded-full transition-all duration-700 shadow-xs relative border-e-2 border-solar-gold"
            style={{
              width: `${Math.min(100, Math.max(0, (((currentTimeDec >= 5 ? currentTimeDec - 5 : currentTimeDec + 19) / 24) * 100)))}%`,
            }}
          >
            {/* Pulsing beacon on the leading edge */}
            <div className="absolute right-0 top-0 bottom-0 w-2.5 bg-solar-gold-soft dark:bg-solar-gold rounded-full animate-pulse" />
          </div>
        </button>

        {/* Interactive Phase Indicators aligned with progression bar */}
        <div className="flex justify-between items-center text-[11px] sm:text-xs font-mono tabular-nums font-bold pt-2 px-0.5 gap-1 overflow-x-auto no-scrollbar" dir="ltr">
          <button
            type="button"
            onClick={() => {
              soundSynth.playTactileClick();
              onSelectStation('COMMUTE_MORNING');
            }}
            className="min-h-[36px] touch-target-y flex items-center gap-1 px-2.5 py-1 rounded-full bg-solar-gold-soft dark:bg-solar-gold/15 text-plum-deep dark:text-solar-gold border border-solar-gold/25 hover:brightness-95 transition-transform active:scale-95 cursor-pointer shrink-0"
          >
            <span>🌅 الفجر</span> <bdi className="font-mono tabular-nums text-[11px]">05:00</bdi>
          </button>
          <button
            type="button"
            onClick={() => {
              soundSynth.playTactileClick();
              onOpenSleepRest();
            }}
            className="min-h-[36px] touch-target-y flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-mist dark:bg-emerald-jewel/20 text-emerald-jewel dark:text-emerald-300 border border-emerald-jewel/20 hover:brightness-95 transition-transform active:scale-95 cursor-pointer shrink-0"
          >
            <span>☀️ الظهر</span> <bdi className="font-mono tabular-nums text-[11px]">12:30</bdi>
          </button>
          <button
            type="button"
            onClick={() => {
              soundSynth.playTactileClick();
              onSelectStation('GYM_ANCHOR');
            }}
            className="min-h-[36px] touch-target-y flex items-center gap-1 px-2.5 py-1 rounded-full bg-solar-gold-soft dark:bg-solar-gold/15 text-solar-gold-ink dark:text-solar-gold border border-solar-gold/25 hover:brightness-95 transition-transform active:scale-95 cursor-pointer shrink-0"
          >
            <span>⚡ العصر</span> <bdi className="font-mono tabular-nums text-[11px]">15:30</bdi>
          </button>
          <button
            type="button"
            onClick={() => {
              soundSynth.playTactileClick();
              onSelectStation('RETROSPECTIVE_CHECKIN');
            }}
            className="min-h-[36px] touch-target-y flex items-center gap-1 px-2.5 py-1 rounded-full bg-plum-soft dark:bg-plum-royal/40 text-plum-royal dark:text-plum-soft border border-plum-border dark:border-white/15 hover:brightness-95 transition-transform active:scale-95 cursor-pointer shrink-0"
          >
            <span>🌆 المغرب</span> <bdi className="font-mono tabular-nums text-[11px]">18:30</bdi>
          </button>
          <button
            type="button"
            onClick={() => {
              soundSynth.playTactileClick();
              onOpenSleepRest();
            }}
            className="min-h-[36px] touch-target-y flex items-center gap-1 px-2.5 py-1 rounded-full bg-plum-soft dark:bg-plum-royal/40 text-plum-royal dark:text-solar-gold border border-plum-border dark:border-solar-gold/25 hover:brightness-95 transition-transform active:scale-95 cursor-pointer shrink-0"
          >
            <span>🌌 السَّحَر</span> <bdi className="font-mono tabular-nums text-[11px]">24:00</bdi>
          </button>
        </div>
      </div>

      {/* Expanded Details: Circadian Opaline Bento Cards (rounded-[26px]) */}
      {isExpanded && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-3 border-t border-plum-border/70 dark:border-white/10 animate-fade-in">
          {phases.map((phase) => {
            const Icon = phase.icon;
            const isCurrent = phase.id === activePhase.id;
            const isDarkCard = phase.id === 'qiyam_last_third';

            return (
              <div
                key={phase.id}
                role="button"
                tabIndex={0}
                onClick={() => {
                  soundSynth.playTactileClick();
                  haptic.vibrateLight();
                  if (phase.isSleepAction) {
                    onOpenSleepRest();
                  } else if (phase.actionStation) {
                    onSelectStation(phase.actionStation);
                  } else if (onOpenNawafilModal) {
                    onOpenNawafilModal();
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    soundSynth.playTactileClick();
                    haptic.vibrateLight();
                    if (phase.isSleepAction) {
                      onOpenSleepRest();
                    } else if (phase.actionStation) {
                      onSelectStation(phase.actionStation);
                    } else if (onOpenNawafilModal) {
                      onOpenNawafilModal();
                    }
                  }
                }}
                className={`p-4 rounded-[26px] border transition-all cursor-pointer text-start relative overflow-hidden tap-spring active:scale-98 ${
                  phase.cardSurface
                } ${
                  isCurrent
                    ? 'ring-2 ring-emerald-jewel dark:ring-solar-gold shadow-md'
                    : 'shadow-2xs hover:brightness-98'
                }`}
              >
                {isCurrent && (
                  <span className="absolute top-3 end-3 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-plum-royal text-solar-gold-soft dark:bg-solar-gold dark:text-plum-deep animate-pulse">
                    الآن 📍
                  </span>
                )}
                <div className="flex items-center gap-2.5">
                  <div className={`p-2 rounded-2xl border shrink-0 ${phase.accentColor}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className={`text-xs font-bold truncate ${isDarkCard ? 'text-white' : 'text-plum-deep dark:text-white'}`}>
                      {phase.title}
                    </div>
                    <span className={`text-[11px] font-mono tabular-nums font-bold ${isDarkCard ? 'text-solar-gold' : 'text-plum-royal/75 dark:text-zinc-300'}`}>
                      <bdi dir="ltr">{phase.timeRange}</bdi>
                    </span>
                  </div>
                </div>
                <p className={`text-xs mt-2.5 leading-relaxed line-clamp-2 font-medium ${isDarkCard ? 'text-plum-soft/90' : 'text-plum-deep/80 dark:text-zinc-300'}`}>
                  {phase.subtitle}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

