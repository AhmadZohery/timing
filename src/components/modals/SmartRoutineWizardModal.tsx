import React, { useState } from 'react';
import {
  Sparkles,
  X,
  Check,
  Dumbbell,
  ArrowLeft,
  ArrowRight,
  Sun,
  Car,
  Utensils,
} from 'lucide-react';
import type { UserState, DailyRoutineAnswers } from '../../types';
import { db } from '../../db/db';
import { calculateSmartDailySchedule } from '../../utils/lifestyleEngine';
import { soundSynth } from '../../services/soundSynthesizer';
import { haptic } from '../../services/vibrationService';

interface SmartRoutineWizardModalProps {
  isOpen: boolean;
  onClose: () => void;
  userState?: UserState;
  onRewardToast?: (msg: string) => void;
}

export const SmartRoutineWizardModal: React.FC<SmartRoutineWizardModalProps> = ({
  isOpen,
  onClose,
  userState,
  onRewardToast,
}) => {
  const [step, setStep] = useState<number>(1);

  // Initial answers from saved state or smart defaults
  const savedAnswers = userState?.settings?.dailyRoutineAnswers;
  const [answers, setAnswers] = useState<DailyRoutineAnswers>(() => {
    return (
      savedAnswers || {
        activityType: 'office_job',
        commuteMinutes: 0,
        cooksFood: false,
        cookingWindow: 'pre_dhuhr',
        cookingMinutes: 60,
        workoutPreference: 'gym_iron',
        workStartHour: 9,
        workEndHour: 17,
        workoutStartHour: 18,
        targetSleepHours: 7,
        autoSuggestWakeup: true,
        customWakeupTime: '05:00',
      }
    );
  });

  if (!isOpen) return null;

  // Real-time calculation based on current answers
  const scheduleRec = calculateSmartDailySchedule(answers);

  const handleApplySchedule = async () => {
    soundSynth.playCompletionChime();
    haptic.vibrateWorkDone();

    if (userState) {
      await db.user_state.update('current_user', {
        'settings.dailyRoutineAnswers': {
          ...answers,
          calculatedAt: new Date().toISOString(),
          suggestedWakeupTime: scheduleRec.suggestedWakeupTime,
        },
        'settings.lifestylePersona': scheduleRec.matchedPersona,
        'settings.stationCustomOverrides': {
          ...(userState.settings.stationCustomOverrides || {}),
          ...scheduleRec.stationOverrides,
        },
      });
    }

    onRewardToast?.('🌟 تم اعتماد مواعيد العمل والرياضة والروتين اليومي بنجاح!');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 animate-fade-in">
      {/* Backdrop - Click outside to close */}
      <div
        className="fixed inset-0 bg-plum-deep/75 backdrop-blur-sm cursor-pointer"
        onClick={() => {
          soundSynth.playTactileClick();
          haptic.vibrateLight();
          onClose();
        }}
      />
      <div className="relative z-10 w-full max-w-2xl rounded-[28px] bg-opaline-canvas dark:bg-zinc-950 border border-plum-border dark:border-white/10 flex flex-col max-h-[92dvh] overflow-hidden shadow-2xl">
        {/* Header — Opaline Plum Cockpit */}
        <div className="plum-cockpit text-white p-4 sm:p-5 border-b border-white/10 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-solar-gold/20 border border-solar-gold/35 text-solar-gold flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-white">
                ضبط مواعيد العمل والرياضة والروتين اليومي 🧭
              </h2>
              <p className="text-[11px] text-plum-soft/90">
                صمّم جدول يومك حسب مواعيد دوامك وراحتك ليتكيف التطبيق معك تلقائياً
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="touch-target min-w-11 min-h-11 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Wizard Steps Indicator */}
        <div className="px-5 py-2.5 bg-plum-soft/60 dark:bg-zinc-900/70 border-b border-plum-border dark:border-white/10 flex items-center justify-between text-[11px] font-bold text-plum-royal dark:text-plum-border shrink-0">
          <span className="tabular-nums">الخطوة {step} من 5</span>
          <div className="flex items-center gap-1.5">
            {[1, 2, 3, 4, 5].map((s) => (
              <div
                key={s}
                className={`h-1.5 rounded-full transition-all ${
                  s === step
                    ? 'w-6 bg-solar-gold'
                    : s < step
                    ? 'w-3 bg-emerald-jewel'
                    : 'w-2 bg-plum-border dark:bg-zinc-700'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Content Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-6 flex-1">
          {/* STEP 1: Activity & Life Nature + Work Start/End Hours */}
          {step === 1 && (
            <div className="space-y-4 animate-fade-in">
              <div>
                <h3 className="text-sm font-bold text-plum-deep dark:text-white flex items-center gap-2">
                  <span>1️⃣</span>
                  <span>طبيعة يومك ومواعيد العمل أو الدراسة ⏰</span>
                </h3>
                <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1">
                  حدد نمطك وساعات دوامك حتى لا يقترح التطبيق وقت الرياضة أثناء انشغالك بالعمل
                </p>
              </div>

              {/* Work Start & End Hours Quick Selector */}
              <div className="p-4 rounded-2xl bg-plum-soft border border-plum-border dark:bg-plum-royal/25 dark:border-white/10 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-plum-deep dark:text-zinc-200 mb-1.5">
                      🌅 بداية العمل / التركيز:
                    </label>
                    <div className="grid grid-cols-4 gap-1.5">
                      {[
                        { h: 7, label: '7 ص' },
                        { h: 8, label: '8 ص' },
                        { h: 9, label: '9 ص' },
                        { h: 10, label: '10 ص' },
                      ].map((opt) => (
                        <button
                          key={opt.h}
                          type="button"
                          onClick={() => {
                            soundSynth.playTactileClick();
                            setAnswers({ ...answers, workStartHour: opt.h });
                          }}
                          className={`min-h-[44px] py-2 rounded-xl text-xs font-bold tabular-nums transition-all cursor-pointer ${
                            (answers.workStartHour ?? 9) === opt.h
                              ? 'bg-plum-deep text-white dark:bg-solar-gold dark:text-plum-deep shadow-xs'
                              : 'bg-white/90 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border border-plum-border dark:border-white/10'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-plum-deep dark:text-zinc-200 mb-1.5">
                      🌇 نهاية ساعات العمل:
                    </label>
                    <div className="grid grid-cols-5 gap-1.5">
                      {[
                        { h: 15, label: '3 م' },
                        { h: 16, label: '4 م' },
                        { h: 17, label: '5 م' },
                        { h: 18, label: '6 م' },
                        { h: 19, label: '7 م' },
                      ].map((opt) => (
                        <button
                          key={opt.h}
                          type="button"
                          onClick={() => {
                            soundSynth.playTactileClick();
                            const nextWorkoutH =
                              answers.workoutStartHour !== undefined &&
                              answers.workoutStartHour >= (answers.workStartHour ?? 9) &&
                              answers.workoutStartHour < opt.h
                                ? Math.min(21, opt.h + 1)
                                : answers.workoutStartHour;
                            setAnswers({
                              ...answers,
                              workEndHour: opt.h,
                              workoutStartHour: nextWorkoutH,
                            });
                          }}
                          className={`min-h-[44px] py-2 rounded-xl text-xs font-bold tabular-nums transition-all cursor-pointer ${
                            (answers.workEndHour ?? 17) === opt.h
                              ? 'bg-plum-deep text-white dark:bg-solar-gold dark:text-plum-deep shadow-xs'
                              : 'bg-white/90 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border border-plum-border dark:border-white/10'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {[
                  {
                    id: 'office_job',
                    title: 'موظف بدوام مكتبي كامل / جزئي',
                    desc: 'عمل وظيفي رسمي يتطلب التزاماً بمواعيد محددة ومواصلات',
                    icon: '💼',
                  },
                  {
                    id: 'freelance_remote',
                    title: 'مستقل / عمل حر (Freelancer)',
                    desc: 'مواعيد عمل مرنة ومنزلية مع تسليم مشاريع للعملاء',
                    icon: '💻',
                  },
                  {
                    id: 'remote_teacher',
                    title: 'معلم ومدرّس عن بعد بمواعيد مرنة',
                    desc: 'حصص افتراضية، تدريس خصوصي، وشرح وتطوير مناهج',
                    icon: '🎓',
                  },
                  {
                    id: 'dedicated_learning',
                    title: 'متفرغ للتعلم الذاتي وبناء المهارات',
                    desc: 'دراسة كورس مكثف، تعلم برمجة/لغات بدل الشغل التقليدي',
                    icon: '💡',
                  },
                  {
                    id: 'homemaker_cooking',
                    title: 'ربة منزل وإدارة الأسرة والطهي',
                    desc: 'إدارة شؤون المنزل، إعداد الوجبات، رعاية الأسرة والسكينة',
                    icon: '🌸',
                  },
                  {
                    id: 'seeking_flexible',
                    title: 'متفرغ حالياً / باحث عن شغف',
                    desc: 'تنظيم اليوم والصلوات والمهارات الشخصية دون ضغط وظيفي',
                    icon: '🕊️',
                  },
                  {
                    id: 'student',
                    title: 'طالب دراسي أو باحث أكاديمي',
                    desc: 'محاضرات، مذاكرة، ومشاريع تخرج أو دراسات عليا',
                    icon: '📚',
                  },
                ].map((item) => {
                  const isSelected = answers.activityType === item.id;
                  return (
                    <div
                      key={item.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => {
                        soundSynth.playTactileClick();
                        setAnswers({ ...answers, activityType: item.id as any });
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          soundSynth.playTactileClick();
                          setAnswers({ ...answers, activityType: item.id as any });
                        }
                      }}
                      className={`p-3.5 rounded-2xl border transition-all cursor-pointer flex items-start gap-3 ${
                        isSelected
                          ? 'bg-solar-gold-soft dark:bg-solar-gold/10 border-solar-gold/60 shadow-sm ring-1 ring-solar-gold/40'
                          : 'opaline-glass hover:border-plum-royal/30 dark:hover:border-white/20'
                      }`}
                    >
                      <span className="text-2xl shrink-0">{item.icon}</span>
                      <div className="min-w-0">
                        <div className="flex items-center justify-between">
                          <h4 className="text-xs font-bold text-plum-deep dark:text-white">
                            {item.title}
                          </h4>
                          {isSelected && <Check className="w-4 h-4 text-solar-gold-ink dark:text-solar-gold shrink-0" />}
                        </div>
                        <p className="text-[11px] text-zinc-600 dark:text-zinc-400 mt-0.5 leading-snug">
                          {item.desc}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 2: Commute Questionnaire */}
          {step === 2 && (
            <div className="space-y-4 animate-fade-in">
              <div>
                <h3 className="text-sm font-bold text-plum-deep dark:text-white flex items-center gap-2">
                  <span>2️⃣</span>
                  <span>المواصلات والتحرك اليومي 🚗</span>
                </h3>
                <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1">
                  كم دقيقة تستغرق المواصلات يومياً ذهاباً وعودة لمقر العمل أو الدراسة؟
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    soundSynth.playTactileClick();
                    setAnswers({ ...answers, commuteMinutes: 0 });
                  }}
                  className={`p-4 rounded-2xl border text-start transition-all cursor-pointer ${
                    answers.commuteMinutes === 0
                      ? 'bg-emerald-mist dark:bg-emerald-jewel/15 border-emerald-jewel/40 ring-1 ring-emerald-jewel/35'
                      : 'opaline-glass hover:border-emerald-jewel/30'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-lg">🏡</span>
                    {answers.commuteMinutes === 0 && <Check className="w-4 h-4 text-emerald-jewel dark:text-emerald-300" />}
                  </div>
                  <h4 className="text-xs font-bold text-plum-deep dark:text-white mt-2">
                    أعمل / أدرس من المنزل (0 دقيقة مواصلات)
                  </h4>
                  <p className="text-[11px] text-zinc-600 dark:text-zinc-400 mt-0.5">
                    لا يوجد هدر في الطريق، واستثمار كامل لوقت الصباح في الورد والسكينة
                  </p>
                </button>

                <div className="p-4 rounded-2xl opaline-glass space-y-2.5">
                  <span className="text-xs font-bold text-plum-deep dark:text-zinc-200 block">
                    لدي مواصلات، وأستغرق تقريباً:
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {[15, 30, 45, 60, 90].map((mins) => (
                      <button
                        key={mins}
                        type="button"
                        onClick={() => {
                          soundSynth.playTactileClick();
                          setAnswers({ ...answers, commuteMinutes: mins });
                        }}
                        className={`min-h-[44px] py-2 px-2.5 rounded-xl text-xs font-bold tabular-nums transition-all cursor-pointer ${
                          answers.commuteMinutes === mins
                            ? 'bg-solar-gold text-plum-deep shadow-sm'
                            : 'bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border border-plum-border dark:border-white/10'
                        }`}
                      >
                        {mins} دقيقة
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: Cooking & Meal Prep */}
          {step === 3 && (
            <div className="space-y-4 animate-fade-in">
              <div>
                <h3 className="text-sm font-bold text-plum-deep dark:text-white flex items-center gap-2">
                  <span>3️⃣</span>
                  <span>الطبخ وإعداد الطعام والوجبات 🍳</span>
                </h3>
                <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1">
                  هل تطبخين/تطبخ بنفسك وما هو الوقت المناسب لإدراجه ضمن محطاتك؟
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    soundSynth.playTactileClick();
                    setAnswers({ ...answers, cooksFood: false });
                  }}
                  className={`p-4 rounded-2xl border text-start transition-all cursor-pointer ${
                    !answers.cooksFood
                      ? 'bg-plum-soft dark:bg-plum-royal/25 border-plum-royal/40 ring-1 ring-plum-royal/30'
                      : 'opaline-glass hover:border-plum-royal/30'
                  }`}
                >
                  <span className="text-lg">🚫</span>
                  <h4 className="text-xs font-bold text-plum-deep dark:text-white mt-2">
                    لست مسؤولاً عن الطبخ / وجبات جاهزة
                  </h4>
                  <p className="text-[11px] text-zinc-600 dark:text-zinc-400 mt-0.5">
                    لن يتم حجز محطة زمنية مخصصة للطهي في جدولك
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundSynth.playTactileClick();
                    setAnswers({ ...answers, cooksFood: true });
                  }}
                  className={`p-4 rounded-2xl border text-start transition-all cursor-pointer ${
                    answers.cooksFood
                      ? 'bg-plum-soft dark:bg-plum-royal/25 border-plum-royal/60 ring-1 ring-plum-royal/40'
                      : 'opaline-glass hover:border-plum-royal/30'
                  }`}
                >
                  <span className="text-lg">🍲</span>
                  <h4 className="text-xs font-bold text-plum-deep dark:text-white mt-2">
                    نعم، أطبخ الوجبات وأريد إدراجها بجدولي
                  </h4>
                  <p className="text-[11px] text-zinc-600 dark:text-zinc-400 mt-0.5">
                    تخصيص وقت محدد مع تشغيل أذكار الطهي والسكينة الأسرية
                  </p>
                </button>
              </div>

              {answers.cooksFood && (
                <div className="p-4 rounded-2xl bg-plum-soft/60 dark:bg-plum-royal/15 border border-plum-border dark:border-white/10 space-y-3 pt-4">
                  <div>
                    <label className="block text-xs font-bold text-plum-deep dark:text-zinc-200 mb-1.5">
                      فترة الطهي المفضلة:
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {[
                        { id: 'pre_dhuhr', label: 'قبل الظهر (11:30)' },
                        { id: 'after_dhuhr', label: 'بعد الظهر (13:30)' },
                        { id: 'pre_maghrib', label: 'قبل المغرب (16:30)' },
                        { id: 'evening', label: 'فترة المساء (19:00)' },
                      ].map((w) => (
                        <button
                          key={w.id}
                          type="button"
                          onClick={() => setAnswers({ ...answers, cookingWindow: w.id as any })}
                          className={`min-h-[44px] py-2 px-2 rounded-xl text-xs font-bold tabular-nums transition-all cursor-pointer ${
                            answers.cookingWindow === w.id
                              ? 'bg-plum-royal text-white shadow-xs dark:bg-solar-gold dark:text-plum-deep'
                              : 'bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border border-plum-border dark:border-white/10'
                          }`}
                        >
                          {w.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-plum-deep dark:text-zinc-200 mb-1.5">
                      المدة التقريبية لإعداد الطعام:
                    </label>
                    <div className="flex items-center gap-2">
                      {[30, 45, 60, 90].map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => setAnswers({ ...answers, cookingMinutes: d })}
                          className={`flex-1 min-h-[44px] py-1.5 rounded-xl text-xs font-bold tabular-nums transition-all cursor-pointer ${
                            answers.cookingMinutes === d
                              ? 'bg-plum-royal text-white dark:bg-solar-gold dark:text-plum-deep'
                              : 'bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border border-plum-border dark:border-white/10'
                          }`}
                        >
                          {d} دقيقة
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* STEP 4: Workout & Fitness Preference */}
          {step === 4 && (
            <div className="space-y-4 animate-fade-in">
              <div>
                <h3 className="text-sm font-bold text-plum-deep dark:text-white flex items-center gap-2">
                  <span>4️⃣</span>
                  <span>النشاط البدني والرياضة 🏋️</span>
                </h3>
                <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1">
                  اختر ما يناسب صحتك ورغبتك (بدون أي إجبار على الجيم!)
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  {
                    id: 'gym_iron',
                    title: 'نادي رياضي وأوزان وحديد (Gym)',
                    desc: 'تمارين القوة، البار، ورفع الأثقال وتتبع الأوزان',
                    icon: '🏋️‍♂️',
                  },
                  {
                    id: 'home_calisthenics',
                    title: 'تمارين لياقة وتمدد منزلية',
                    desc: 'ضغط، قرفصاء، وبلانك في البيت دون الحاجة لمعدات',
                    icon: '🤸‍♂️',
                  },
                  {
                    id: 'outdoor_walk',
                    title: 'مشي في الهواء الطلق',
                    desc: 'مشي خفيف لتصفية الذهن واستنشاق الأكسجين وتجديد الدورة الدموية',
                    icon: '🚶‍♂️',
                  },
                  {
                    id: 'none_rest',
                    title: 'لا أمارس الرياضة حالياً (راحة واستجمام)',
                    desc: 'تحويل المحطة لجلسة استرخاء ذاتية، شاي هادئ، وعناية شخصية',
                    icon: '☕',
                  },
                ].map((item) => {
                  const isSelected = answers.workoutPreference === item.id;
                  return (
                    <div
                      key={item.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => {
                        soundSynth.playTactileClick();
                        setAnswers({ ...answers, workoutPreference: item.id as any });
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          soundSynth.playTactileClick();
                          setAnswers({ ...answers, workoutPreference: item.id as any });
                        }
                      }}
                      className={`p-3.5 rounded-2xl border transition-all cursor-pointer flex items-start gap-3 ${
                        isSelected
                          ? 'bg-plum-soft dark:bg-plum-royal/25 border-plum-royal ring-1 ring-plum-royal/40'
                          : 'opaline-glass hover:border-plum-royal/30 dark:hover:border-white/20'
                      }`}
                    >
                      <span className="text-2xl shrink-0">{item.icon}</span>
                      <div className="min-w-0">
                        <div className="flex items-center justify-between">
                          <h4 className="text-xs font-bold text-plum-deep dark:text-white">
                            {item.title}
                          </h4>
                          {isSelected && <Check className="w-4 h-4 text-plum-royal dark:text-plum-border shrink-0" />}
                        </div>
                        <p className="text-[11px] text-zinc-600 dark:text-zinc-400 mt-0.5 leading-snug">
                          {item.desc}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>

              {answers.workoutPreference !== 'none_rest' && (
                <div className="p-4 rounded-2xl bg-solar-gold-soft border border-solar-gold/25 dark:bg-solar-gold/10 space-y-2.5">
                  <label className="block text-xs font-bold text-plum-deep dark:text-solar-gold">
                    ⏰ ما هو الموعد المناسب لرياضتك اليومية؟ (خارج ساعات عملك)
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[
                      { h: 6, label: '🌅 صباحاً (6:00 ص)' },
                      { h: Math.max(18, (answers.workEndHour ?? 17) + 1), label: `🌇 بعد العمل (${Math.max(18, (answers.workEndHour ?? 17) + 1) - 12}:00 م)` },
                      { h: 20, label: '🌙 مساءً (8:00 م)' },
                      { h: 21, label: '🌌 ليلاً (9:00 م)' },
                    ].map((opt) => (
                      <button
                        key={opt.h}
                        type="button"
                        onClick={() => {
                          soundSynth.playTactileClick();
                          setAnswers({ ...answers, workoutStartHour: opt.h });
                        }}
                        className={`min-h-[44px] py-2 px-2.5 rounded-xl text-xs font-bold tabular-nums transition-all cursor-pointer ${
                          (answers.workoutStartHour ?? 18) === opt.h
                            ? 'bg-plum-deep text-white dark:bg-solar-gold dark:text-plum-deep shadow-xs'
                            : 'bg-white/90 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border border-solar-gold/25 dark:border-white/10'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* STEP 5: Wakeup & Smart Schedule Recommendation */}
          {step === 5 && (
            <div className="space-y-5 animate-fade-in">
              <div>
                <h3 className="text-sm font-bold text-plum-deep dark:text-white flex items-center gap-2">
                  <span>5️⃣</span>
                  <span>المقترح الذكي لوقت الاستيقاظ والروتين 🌅</span>
                </h3>
                <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1">
                  محسوب بالذكاء الاصطناعي بناءً على صلاة الفجر ومواعيدك ومواصلاتك
                </p>
              </div>

              {/* Wakeup Mode Toggle */}
              <div className="p-2.5 rounded-2xl bg-plum-soft/70 dark:bg-zinc-900 border border-plum-border dark:border-white/10 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setAnswers({ ...answers, autoSuggestWakeup: true })}
                  className={`flex-1 min-h-[44px] py-2 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    answers.autoSuggestWakeup
                      ? 'bg-emerald-jewel text-white shadow-xs'
                      : 'text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  ✨ اقتراح وقت الاستيقاظ آلياً (موصى به)
                </button>
                <button
                  type="button"
                  onClick={() => setAnswers({ ...answers, autoSuggestWakeup: false })}
                  className={`flex-1 min-h-[44px] py-2 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    !answers.autoSuggestWakeup
                      ? 'bg-solar-gold text-plum-deep shadow-xs'
                      : 'text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  ⏰ تحديد وقت يدوي
                </button>
              </div>

              {!answers.autoSuggestWakeup && (
                <div className="p-3.5 rounded-2xl bg-solar-gold-soft dark:bg-solar-gold/10 border border-solar-gold/25 flex items-center justify-between">
                  <span className="text-xs font-bold text-solar-gold-ink dark:text-solar-gold">
                    وقت الاستيقاظ المفضل:
                  </span>
                  <input
                    type="time"
                    value={answers.customWakeupTime || '05:00'}
                    onChange={(e) => setAnswers({ ...answers, customWakeupTime: e.target.value })}
                    className="min-h-[44px] px-3 py-1.5 rounded-xl bg-white dark:bg-zinc-900 border border-solar-gold/50 font-mono font-bold tabular-nums text-xs text-plum-deep dark:text-zinc-100"
                  />
                </div>
              )}

              {/* Recommendation Card */}
              <div className="p-5 rounded-3xl bg-emerald-mist dark:bg-emerald-jewel/15 border border-emerald-jewel/20 space-y-4">
                <div className="flex items-center justify-between border-b border-emerald-jewel/20 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xl">🎯</span>
                    <div>
                      <span className="text-[11px] font-bold text-emerald-jewel dark:text-emerald-300 block">
                        الخطة الزمنية المقترحة
                      </span>
                      <h4 className="text-sm font-bold text-plum-deep dark:text-white tabular-nums">
                        استيقاظ مثالي: {scheduleRec.suggestedWakeupTime} ص • نوم مستهدف:{' '}
                        {scheduleRec.suggestedBedtime} م
                      </h4>
                    </div>
                  </div>

                  <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-emerald-jewel/15 text-emerald-jewel dark:text-emerald-200">
                    {scheduleRec.matchedPersona === 'homemaker_family'
                      ? '🌸 ربة منزل'
                      : scheduleRec.matchedPersona === 'remote_teacher_flexible'
                      ? '🎓 معلم عن بعد'
                      : scheduleRec.matchedPersona === 'dedicated_learner'
                      ? '💡 متعلم ذاتي'
                      : scheduleRec.matchedPersona === 'freelancer_creator'
                      ? '💻 مستقل'
                      : scheduleRec.matchedPersona === 'seeker_nonworking'
                      ? '🕊️ متفرغ'
                      : '💼 عمل مكتبي'}
                  </span>
                </div>

                <div className="text-xs text-zinc-700 dark:text-zinc-200 space-y-2">
                  <div className="flex items-center gap-2">
                    <Sun className="w-3.5 h-3.5 text-solar-gold-ink dark:text-solar-gold shrink-0" />
                    <span>{scheduleRec.fajrSyncNote}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Car className="w-3.5 h-3.5 text-plum-royal dark:text-plum-border shrink-0" />
                    <span>{scheduleRec.commuteSummary}</span>
                  </div>
                  {scheduleRec.cookingSummary && (
                    <div className="flex items-center gap-2">
                      <Utensils className="w-3.5 h-3.5 text-plum-royal dark:text-plum-border shrink-0" />
                      <span>{scheduleRec.cookingSummary}</span>
                    </div>
                  )}
                  <div className="flex items-center gap-2">
                    <Dumbbell className="w-3.5 h-3.5 text-plum-royal dark:text-plum-border shrink-0" />
                    <span>النشاط: {scheduleRec.workoutSummary}</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Wizard Footer Controls */}
        <div className="p-4 sm:p-5 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-plum-border dark:border-white/10 flex items-center justify-between bg-plum-soft/40 dark:bg-zinc-900/60 shrink-0">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => {
                soundSynth.playTactileClick();
                setStep(step - 1);
              }}
              className="min-h-[44px] flex items-center gap-1.5 px-4 py-2 rounded-xl text-plum-deep dark:text-zinc-200 text-xs font-bold hover:bg-plum-soft dark:hover:bg-zinc-800 cursor-pointer"
            >
              <ArrowRight className="w-4 h-4" />
              <span>السابق</span>
            </button>
          ) : (
            <div />
          )}

          {step < 5 ? (
            <button
              type="button"
              onClick={() => {
                soundSynth.playTactileClick();
                setStep(step + 1);
              }}
              className="min-h-[44px] flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-solar-gold hover:bg-solar-gold/90 active:scale-95 text-plum-deep text-xs font-bold shadow-md cursor-pointer"
            >
              <span>التالي</span>
              <ArrowLeft className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleApplySchedule}
              className="min-h-[44px] flex items-center gap-2 px-6 py-2.5 rounded-2xl bg-emerald-jewel hover:bg-emerald-jewel/90 active:scale-95 text-white text-xs font-bold shadow-lg cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>اعتماد وتطبيق هذا الروتين فوراً ✅</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
