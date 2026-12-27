import React, { useState, useMemo, useEffect } from 'react';
import {
  X,
  Trophy,
  Flame,
  Star,
  Quote,
  Brain,
  Moon,
  Activity,
  Heart,
  Briefcase,
  Check,
  Edit3,
  Target,
} from 'lucide-react';
import { useTranslation } from '../../i18n/LanguageContext';
import type { DailyLog, UserState, UserProfile, PrimaryStruggleId } from '../../types';
import { db } from '../../db/db';
import { soundSynth } from '../../services/soundSynthesizer';
import { haptic } from '../../services/vibrationService';
import { aiCoach } from '../../services/aiCoachService';
import {
  ALL_CHALLENGES_METADATA,
  getCurrentMonthKey,
  getMonthDisplayName,
  calculateChallengeMonthlyStats,
} from '../../data/challengesData';

interface EvaluationReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  userState: UserState | undefined;
  todayLog: DailyLog | undefined;
  dailyLogs: DailyLog[];
  activeProfile?: UserProfile;
  initialTab?: TabType;
  onRewardToast?: (msg: string) => void;
}

type TabType = 'daily' | 'weekly' | 'monthly' | 'motivation';

const SPIRITUAL_HADITHS_WISDOM = [
  {
    hadith: '«أحب الأعمال إلى الله تعالى: الصلاة على وقتها، ثم بر الوالدين، ثم الجهاد في سبيل الله»',
    source: 'صحيح البخاري ومسلم',
    topic: 'الصلاة في وقتها بوصلة البركة',
  },
  {
    hadith: '«من صلى البردين (الفجر والعصر) دخل الجنة»',
    source: 'متفق عليه',
    topic: 'عظمة الفجر والعصر',
  },
  {
    hadith: '«ركعتا الفجر خيرٌ من الدنيا وما فيها»',
    source: 'صحيح مسلم',
    topic: 'سنة الفجر وفضل التبكير',
  },
  {
    hadith: '«بشّر المشائين في الظُّلَم إلى المساجد بالنور التام يوم القيامة»',
    source: 'رواه أبو داود والترمذي',
    topic: 'صلاة العشاء والفجر في جماعة',
  },
  {
    hadith: '«اقرءوا سورة البقرة، فإن أخذها بركة، وتركها حسرة، ولا تستطيعها البَطَلَة (أي السحرة)»',
    source: 'صحيح مسلم',
    topic: 'بركة وحصن سورة البقرة',
  },
  {
    hadith: '«سورة تبارك هي المانعة من عذاب القبر»',
    source: 'صحيح الجامع',
    topic: 'فضل سورة الملك كل ليلة',
  },
  {
    hadith: '«أفضل الصلاة بعد الصلاة المكتوبة: الصلاة في جوف الليل»',
    source: 'صحيح مسلم',
    topic: 'شرف قيام الليل والوتر',
  },
  {
    hadith: '«يصبح على كل سلامى من أحدكم صدقة... ويجزئ من ذلك ركعتان يركعهما من الضحى»',
    source: 'صحيح مسلم',
    topic: 'صلاة الضحى زكاة المفاصل',
  },
];

export const EvaluationReportModal: React.FC<EvaluationReportModalProps> = (props) => {
  if (!props.isOpen) return null;
  return <EvaluationReportModalContent {...props} />;
};

const EvaluationReportModalContent: React.FC<EvaluationReportModalProps> = ({
  onClose,
  userState,
  todayLog,
  dailyLogs,
  activeProfile,
  initialTab,
  onRewardToast,
}) => {
  const { language } = useTranslation();
  const isAr = language === 'ar';

  const [activeTab, setActiveTab] = useState<TabType>(initialTab || 'daily');
  const [isGeneratingAi, setIsGeneratingAi] = useState(false);
  const [aiAnalysisResult, setAiAnalysisResult] = useState<string | null>(null);

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  // Current Month & Challenges State
  const currentMonthKey = getCurrentMonthKey();
  const monthDisplayName = getMonthDisplayName(currentMonthKey, isAr);

  const activeMonthlyConfig = userState?.settings?.monthlyChallenges;
  const activeChallenges: PrimaryStruggleId[] = useMemo(() => {
    if (activeMonthlyConfig?.selectedChallenges && activeMonthlyConfig.selectedChallenges.length > 0) {
      return activeMonthlyConfig.selectedChallenges;
    }
    if (activeProfile?.primaryStruggles && activeProfile.primaryStruggles.length > 0) {
      return activeProfile.primaryStruggles;
    }
    return ['fajr_prayer', 'procrastination'];
  }, [activeMonthlyConfig, activeProfile?.primaryStruggles]);

  const [isEditingChallenges, setIsEditingChallenges] = useState(false);
  const [editingSelection, setEditingSelection] = useState<PrimaryStruggleId[]>(activeChallenges);

  useEffect(() => {
    if (!isEditingChallenges) {
      setEditingSelection(activeChallenges);
    }
  }, [activeChallenges, isEditingChallenges]);

  const isNewMonthUnset = activeMonthlyConfig?.monthKey !== currentMonthKey;

  const handleToggleEditingChallenge = (id: PrimaryStruggleId) => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    setEditingSelection((prev) => {
      if (prev.includes(id)) {
        if (prev.length === 1) return prev;
        return prev.filter((c) => c !== id);
      }
      return [...prev, id];
    });
  };

  const handleSaveMonthlyChallenges = async () => {
    soundSynth.playCompletionChime();
    haptic.vibrateSprintCelebration();
    try {
      const user = await db.user_state.get('current_user');
      if (user) {
        await db.user_state.update('current_user', {
          settings: {
            ...user.settings,
            monthlyChallenges: {
              monthKey: currentMonthKey,
              selectedChallenges: editingSelection,
              updatedAt: new Date().toISOString(),
            },
          },
        });
      }
      if (activeProfile?.id) {
        await db.profiles.update(activeProfile.id, {
          primaryStruggles: editingSelection,
        });
      }
      setIsEditingChallenges(false);
      onRewardToast?.(
        isAr
          ? `🎯 تم اعتماد تحديات شهر ${monthDisplayName} بنجاح!`
          : `🎯 ${monthDisplayName} challenges updated successfully!`
      );
    } catch (err) {
      console.error('Failed to save monthly challenges:', err);
    }
  };

  // 1. Sort logs descending by date to evaluate true recent timeline
  const sortedLogs = useMemo(() => {
    return [...(dailyLogs || [])].sort((a, b) => b.date.localeCompare(a.date));
  }, [dailyLogs]);

  // 2. Realistic 4-Pillar Life Balance Computations
  const dailyMetrics = useMemo(() => {
    const prayers = todayLog?.prayers || {};
    const prayerNames = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const;
    const completedPrayersCount = prayerNames.filter((p) => {
      const rec = prayers[p];
      return rec && (rec.status === 'on_time' || rec.status === 'in_group');
    }).length;

    const prayerOnTimePercent = Math.round((completedPrayersCount / 5) * 100);
    const fajrDoneOnTime =
      prayers.fajr?.status === 'on_time' || prayers.fajr?.status === 'in_group';

    // Pillar 1: Spiritual Score (0-100)
    let spiritualScore = prayerOnTimePercent * 0.6;
    if (fajrDoneOnTime) spiritualScore += 10;
    if (todayLog?.baqarahProgress?.completed || (todayLog?.baqarahProgress?.pagesRead || 0) >= 10) spiritualScore += 15;
    if (todayLog?.surahYasinDone || todayLog?.surahMulkDone) spiritualScore += 10;
    if (todayLog?.qiyamNightDone) spiritualScore += 5;
    spiritualScore = Math.min(100, Math.round(spiritualScore));

    // Pillar 2: Deep Work & Focus Score (0-100)
    const focusMins = todayLog?.totalFocusMinutes || 0;
    const focusSessions = todayLog?.focusSessionsCount || 0;
    let workScore = Math.min(100, Math.round((focusMins / 90) * 100));
    if (focusSessions >= 3 && workScore < 75) workScore = 75;

    // Pillar 3: Circadian Rest & Recovery Score (0-100)
    const sleepHours = todayLog?.sleepHours ?? 7;
    const sleepQuality = todayLog?.sleepQuality || 'normal';
    let sleepScore = 70;
    if (sleepHours >= 7 && sleepHours <= 9) sleepScore = 95;
    else if (sleepHours >= 6) sleepScore = 80;
    else if (sleepHours < 5) sleepScore = 45;
    if (sleepQuality === 'rested') sleepScore = Math.min(100, sleepScore + 10);
    if (sleepQuality === 'tired') sleepScore = Math.max(30, sleepScore - 20);
    if (todayLog?.powerNapDone) sleepScore = Math.min(100, sleepScore + 15);

    // Pillar 4: Physical Anchor & Reflection (0-100)
    const gymDone = todayLog?.completedStations?.includes('GYM_ANCHOR');
    const retrospectiveDone = todayLog?.completedStations?.includes('RETROSPECTIVE_CHECKIN');
    let physicalMindScore = 40;
    if (gymDone) physicalMindScore += 40;
    if (retrospectiveDone) physicalMindScore += 20;

    // Composite Life Balance Score (Weighted 4 Pillars)
    const lifeBalanceScore = Math.round(
      spiritualScore * 0.35 +
      workScore * 0.30 +
      sleepScore * 0.20 +
      physicalMindScore * 0.15
    );

    return {
      completedPrayersCount,
      prayerOnTimePercent,
      fajrDoneOnTime,
      spiritualScore,
      workScore,
      focusMins,
      focusSessions,
      sleepScore,
      sleepHours,
      sleepQuality,
      physicalMindScore,
      gymDone,
      retrospectiveDone,
      lifeBalanceScore,
      totalPointsToday: todayLog?.pointsEarned || 0,
      baqarahPages: todayLog?.baqarahProgress?.pagesRead || 0,
    };
  }, [todayLog]);

  // 3. Weekly Evaluation Computations (True Last 7 Days)
  const weeklyMetrics = useMemo(() => {
    const last7 = sortedLogs.slice(0, 7);
    const prayerNames = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const;

    let totalPrayersOnTime = 0;
    let totalFajrOnTime = 0;
    let totalBaqarahDone = 0;
    let totalMulkDone = 0;
    let totalQiyamDone = 0;
    let totalFocusMins = 0;
    let totalSleepSum = 0;
    let sleepCount = 0;

    const dailyBars = last7.map((log) => {
      const prs = log.prayers || {};
      let onTimeCount = 0;
      prayerNames.forEach((p) => {
        if (prs[p]?.status === 'on_time' || prs[p]?.status === 'in_group') {
          onTimeCount += 1;
        }
      });
      totalPrayersOnTime += onTimeCount;
      if (prs.fajr?.status === 'on_time' || prs.fajr?.status === 'in_group') {
        totalFajrOnTime += 1;
      }
      if (log.baqarahProgress?.completed) totalBaqarahDone += 1;
      if (log.surahMulkDone) totalMulkDone += 1;
      if (log.qiyamNightDone) totalQiyamDone += 1;
      totalFocusMins += log.totalFocusMinutes || 0;

      if (log.sleepHours && log.sleepHours > 0) {
        totalSleepSum += log.sleepHours;
        sleepCount += 1;
      }

      const pScore = Math.round((onTimeCount / 5) * 100);
      const dateParts = log.date.split('-').map(Number);
      const dayDate = new Date(dateParts[0], (dateParts[1] || 1) - 1, dateParts[2] || 1);
      const dayLabel = dayDate.toLocaleDateString(isAr ? 'ar-EG' : 'en-US', { weekday: 'short' });

      return {
        date: log.date,
        dayLabel,
        points: log.pointsEarned || 0,
        prayersOnTime: onTimeCount,
        prayerScore: pScore,
        focusMins: log.totalFocusMinutes || 0,
        isToday: log.date === todayLog?.date,
      };
    }).reverse();

    const daysRecorded = Math.max(1, last7.length);
    const totalPossiblePrayers = daysRecorded * 5;
    const weeklyPrayerConsistency = Math.round((totalPrayersOnTime / totalPossiblePrayers) * 100);
    const avgSleepHours = sleepCount > 0 ? Math.round((totalSleepSum / sleepCount) * 10) / 10 : 7.2;

    return {
      last7,
      dailyBars,
      totalPrayersOnTime,
      totalPossiblePrayers,
      weeklyPrayerConsistency,
      totalFajrOnTime,
      totalBaqarahDone,
      totalMulkDone,
      totalQiyamDone,
      totalFocusHours: Math.round((totalFocusMins / 60) * 10) / 10,
      avgSleepHours,
    };
  }, [sortedLogs, isAr, todayLog?.date]);

  // 4. Monthly Evaluation Computations (True Last 30 Days)
  const monthlyMetrics = useMemo(() => {
    const last30 = sortedLogs.slice(0, 30);
    const prayerNames = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const;

    let monthlyTotalPoints = 0;
    let monthlyPrayersDone = 0;
    let monthlyFocusMins = 0;
    let baqarahCompletions = 0;

    last30.forEach((l) => {
      monthlyTotalPoints += l.pointsEarned || 0;
      monthlyFocusMins += l.totalFocusMinutes || 0;
      if (l.baqarahProgress?.completed) baqarahCompletions += 1;
      const prs = l.prayers || {};
      prayerNames.forEach((p) => {
        if (prs[p]?.status === 'on_time' || prs[p]?.status === 'in_group') {
          monthlyPrayersDone += 1;
        }
      });
    });

    const activeDays = last30.length;
    const monthlyPossiblePrayers = Math.max(5, activeDays * 5);
    const monthlyConsistencyPct = Math.round((monthlyPrayersDone / monthlyPossiblePrayers) * 100);

    return {
      activeDays,
      monthlyTotalPoints,
      monthlyPrayersDone,
      monthlyConsistencyPct,
      monthlyFocusHours: Math.round((monthlyFocusMins / 60) * 10) / 10,
      baqarahCompletions,
    };
  }, [sortedLogs]);

  // Dynamic Grade categorization
  let gradeBadgeColor = 'bg-emerald-jewel text-white';
  let gradeTitle = isAr ? 'يوم استثنائي متوازن 🌟' : 'Exceptional Balanced Day 🌟';
  let gradeSummary = isAr
    ? 'أحسنت! حافظت على الصلوات في وقتها وقدمت أداءً إيمانياً وعملياً رفيعاً مع راحة واعية.'
    : 'Outstanding spiritual, productive, and restorative alignment today.';

  if (dailyMetrics.lifeBalanceScore < 50) {
    gradeBadgeColor = 'bg-solar-gold-ink text-white';
    gradeTitle = isAr ? 'يوم استشفاء وبقاء 🛡️' : 'Survival & Recovery Day 🛡️';
    gradeSummary = isAr
      ? 'اليوم طاقته منخفضة؛ المهم هو حماية شعلتك وعدم لوم نفسك، والنوم مبكراً للتعويض.'
      : 'Low energy day. The priority is protecting your streak and resting early.';
  } else if (dailyMetrics.lifeBalanceScore < 75) {
    gradeBadgeColor = 'bg-plum-royal text-white';
    gradeTitle = isAr ? 'أداء طيب ومنجز ✨' : 'Good & Meaningful ✨';
    gradeSummary = isAr
      ? 'أداء رائع في معظم الجوانب، خطوة بسيطة تفصلك عن التوازن الذهبي الكامل غداً.'
      : 'Solid progress across key pillars. Just one step from gold tomorrow.';
  }

  // 1-Tap AI Deep Evaluation Generator
  const handleGenerateAiEvaluation = async () => {
    setIsGeneratingAi(true);
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    try {
      const config = await aiCoach.getConfig();
      const promptText = `أنت مرشد سلوكي وإيماني عميق (مِضمار AI). قيّم يوم المستخدم وأسبوعه بواقعية ورحمة وتوجيه ذكي:
- مؤشر توازن اليوم: ${dailyMetrics.lifeBalanceScore}/100
- الصلوات في وقتها اليوم: ${dailyMetrics.completedPrayersCount}/5 (الفجر: ${dailyMetrics.fajrDoneOnTime ? 'نعم في وقته' : 'تأخر'})
- سورة البقرة اليوم: ${dailyMetrics.baqarahPages} صفحة
- دقائق العمل المركز: ${dailyMetrics.focusMins} دقيقة
- ساعات النوم: ${dailyMetrics.sleepHours} ساعات (جودة: ${dailyMetrics.sleepQuality})
- النشاط البدني: ${dailyMetrics.gymDone ? 'تم التمرين' : 'لم يتم'}
- نسبة الصلوات الأسبوعية: ${weeklyMetrics.weeklyPrayerConsistency}%
أجب بـ 3 نقاط محددة وشخصية جداً بدون حشو:
1. 🏆 **أكبر نصر حقيقي اليوم:** أشر إلى أهم شيء نجح فيه بامتياز.
2. ⚖️ **تشخيص تسريب الطاقة والاتزان:** حلل بواقعية وعلمية (مثلاً أثر قلة النوم أو تأخر الصلاة أو إجهاد العمل).
3. 🎯 **تعديل ذري واحد محدد للغد:** خطوة مجهرية قابلة للتنفيذ فوراً.`;

      if (config?.enabled && config.apiKey && config.provider === 'gemini') {
        const model = config.model || 'gemini-2.0-flash';
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${config.apiKey.trim()}`;
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: promptText }] }],
            generationConfig: { temperature: 0.6, maxOutputTokens: 600 },
          }),
        });
        if (res.ok) {
          const data = await res.json();
          const txt = data.candidates?.[0]?.content?.parts?.[0]?.text;
          if (txt) {
            setAiAnalysisResult(txt.trim());
            setIsGeneratingAi(false);
            soundSynth.playCompletionChime();
            haptic.vibrateSprintCelebration();
            return;
          }
        }
      }

      // Offline Heuristic Deep Evaluation (100% Free & Realistic)
      const winText = dailyMetrics.completedPrayersCount === 5
        ? 'حضور إيماني كامل بحفظ الصلوات الخمس في وقتها، وهو الأساس المتين لبركة يومك وسكينتك الذهنية.'
        : dailyMetrics.focusMins >= 45
        ? `إنجاز عمل عميق متماسك بـ ${dailyMetrics.focusMins} دقيقة تركيز صافٍ متجاوزاً عقبات التسويف والتشتت.`
        : 'الحفاظ على تتابع شعلتك واستمرارية المحطات وتغذية العادات اليومية رغم تذبذب الطاقة.';

      const frictionText = dailyMetrics.sleepHours < 6
        ? `رصدنا أن نومك كان ${dailyMetrics.sleepHours} ساعات فقط. قلة النوم تزيد مادة الأدينوسين وتثبط الفص الجبهي، مما يصعّب مقاومة التسويف. لا تقسُ على نفسك، فالجسد يحتاج وقود الاستشفاء أولاً.`
        : !dailyMetrics.fajrDoneOnTime
        ? 'تأخر صلاة الفجر اليوم أحدث بعض الارتباك في انطلاقة الصباح، بينما الاستيقاظ المبكر للفجر يفرز الكورتيزول الطبيعي للنشاط وصفاء الذهن.'
        : 'أداؤك اليوم متوازن جداً، وتحديك القادم هو تثبيت ورد سورة البقرة مبكراً قبل زحام التنبيهات.';

      const actionText = dailyMetrics.sleepHours < 6
        ? 'النوم مبكراً بنصف ساعة الليلة، وأخذ قيلولة ظهر (20 دقيقة) غداً لتفريغ الإجهاد واستعادة سرعة البديهة.'
        : !dailyMetrics.fajrDoneOnTime
        ? 'وضع الهاتف بعيداً عن السرير بـ 3 خطوات، وضبط المنبه قبل أذان الفجر بـ 10 دقائق لتدرك بركة التبكير.'
        : 'ابدأ غداً بشوط التركيز الأول (20 دقيقة) فور الانتهاء من أذكار الصباح لحسم المهمة الأهم في اليوم.';

      const result = `🔮 **تشخيص مِضمار السلوكي الذكي لليوم:**

1. 🏆 **أكبر نصر حقيقي اليوم:**
${winText}

2. ⚖️ **تشخيص تسريب الطاقة والاتزان:**
${frictionText}

3. 🎯 **تعديل ذري واحد محدد للغد:**
${actionText}`;

      setAiAnalysisResult(result);
      soundSynth.playCompletionChime();
      haptic.vibrateSprintCelebration();
    } catch {
      setAiAnalysisResult('تعذر إتمام التحليل حالياً، يرجى المحاولة لاحقاً.');
    } finally {
      setIsGeneratingAi(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 animate-fade-in">
      {/* Backdrop - Click outside to close */}
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-xs cursor-pointer"
        onClick={() => {
          soundSynth.playTactileClick();
          haptic.vibrateLight();
          onClose();
        }}
      />
      <div className="relative z-10 w-full max-w-2xl modal-surface border border-plum-border dark:border-white/10 rounded-3xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Top Header */}
        <div className="p-4 sm:p-5 border-b border-white/10 flex items-center justify-between plum-cockpit text-white">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-emerald-jewel/25 text-emerald-mist border border-emerald-jewel/40 shadow-inner">
              <Trophy className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-white">
                {isAr ? 'لوحة التقييم الدوري والتحفيز' : 'Midmar Scorecard & Motivation'}
              </h2>
              <p className="text-[11px] text-plum-soft/85">
                {isAr ? 'مؤشر توازن الحياة الحقيقي، تقارير الأسبوع والشهر، والتوجيه الذكي' : 'Daily, weekly & monthly holistic performance'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {userState && (
              <div className="hidden sm:flex items-center gap-2 px-2.5 py-1 rounded-xl bg-solar-gold/20 border border-solar-gold/35 text-xs font-bold text-solar-gold-soft tabular-nums">
                <Flame className="w-3.5 h-3.5 fill-solar-gold text-solar-gold" />
                <span>{userState.streakDays || 0} {isAr ? 'أيام تتابع' : 'days'}</span>
                <span className="text-solar-gold/50">|</span>
                <Star className="w-3.5 h-3.5 text-solar-gold fill-solar-gold/40" />
                <span>{userState.totalPoints || 0} {isAr ? 'نقطة' : 'pts'}</span>
              </div>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label={isAr ? 'إغلاق' : 'Close'}
              className="touch-target w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl hover:bg-white/10 text-white/75 hover:text-white cursor-pointer transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* 4 Tabs Bar: 100% visible on mobile with 0 horizontal scroll */}
        <div className="grid grid-cols-4 border-b border-plum-border dark:border-white/10 bg-opaline-canvas dark:bg-plum-deep/60 px-2 pt-2 gap-1 text-center">
          {[
            { id: 'daily' as const, shortLabel: isAr ? 'اليومي' : 'Daily', label: isAr ? 'التقييم اليومي الشامل' : 'Daily Balance' },
            { id: 'weekly' as const, shortLabel: isAr ? 'الأسبوعي' : 'Weekly', label: isAr ? 'التقرير الأسبوعي (7 أيام)' : 'Weekly (7 Days)' },
            { id: 'monthly' as const, shortLabel: isAr ? 'الشهري' : 'Monthly', label: isAr ? 'المسار الشهري (30 يوماً)' : 'Monthly' },
            { id: 'motivation' as const, shortLabel: isAr ? 'حِكم' : 'Wisdom', label: isAr ? 'أنوار نبوية وحِكم' : 'Wisdom' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[44px] py-2 px-1 rounded-t-xl text-xs font-bold transition-all cursor-pointer select-none text-center truncate ${
                activeTab === tab.id
                  ? 'bg-white dark:bg-plum-deep border-t border-x border-plum-border dark:border-white/10 text-emerald-jewel dark:text-emerald-mist shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-plum-deep dark:hover:text-zinc-200'
              }`}
            >
              <span className="sm:hidden">{tab.shortLabel}</span>
              <span className="hidden sm:inline">{tab.label}</span>
            </button>
          ))}
        </div>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* TAB 1: DAILY EVALUATION */}
          {activeTab === 'daily' && (
            <div className="space-y-4 animate-fade-in">
              {/* Daily Balance Score Banner */}
              <div className="p-4 rounded-2xl bg-emerald-mist border border-emerald-jewel/15 dark:bg-emerald-jewel/15 dark:border-emerald-jewel/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className={`p-3.5 rounded-2xl ${gradeBadgeColor} shadow-md shrink-0 flex flex-col items-center justify-center text-center min-w-[64px]`}>
                    <span className="text-xl font-bold font-mono leading-none tabular-nums">{dailyMetrics.lifeBalanceScore}</span>
                    <span className="text-[11px] font-bold opacity-90 mt-0.5 tabular-nums">/ 100</span>
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-base font-bold text-plum-deep dark:text-zinc-100">
                        {gradeTitle}
                      </h3>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-jewel text-white text-[11px] font-bold font-mono tabular-nums">
                        +{dailyMetrics.totalPointsToday} {isAr ? 'نقطة' : 'pts'}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-700 dark:text-zinc-300 leading-relaxed max-w-md">
                      {gradeSummary}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleGenerateAiEvaluation}
                  disabled={isGeneratingAi}
                  className="w-full sm:w-auto min-h-[44px] py-2.5 px-4 rounded-xl bg-plum-royal hover:bg-plum-deep text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-md shadow-plum-royal/20 active:scale-95 transition-all cursor-pointer shrink-0"
                >
                  <Activity className={`w-4 h-4 ${isGeneratingAi ? 'animate-spin' : ''}`} />
                  <span>{isGeneratingAi ? (isAr ? 'جارِ التحليل...' : 'Analyzing...') : (isAr ? 'تحليل اليوم الإدراكي' : 'Cognitive Diagnosis')}</span>
                </button>
              </div>

              {/* AI Deep Analysis Output Card (if generated) */}
              {aiAnalysisResult && (
                <div className="p-4 rounded-2xl bg-plum-soft border border-plum-border dark:bg-plum-royal/25 dark:border-white/10 space-y-2 animate-fade-in text-xs leading-relaxed text-plum-deep dark:text-plum-soft">
                  <div className="flex items-center justify-between pb-1 border-b border-plum-border dark:border-white/10">
                    <span className="font-bold flex items-center gap-1.5 text-plum-royal dark:text-solar-gold">
                      <Brain className="w-4 h-4" />
                      <span>{isAr ? 'التشخيص السلوكي والإدراكي' : 'Cognitive Behavioral Diagnosis'}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setAiAnalysisResult(null)}
                      aria-label={isAr ? 'إغلاق' : 'Close'}
                      className="touch-target w-9 h-9 flex items-center justify-center rounded-lg text-zinc-500 hover:text-plum-deep dark:hover:text-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="whitespace-pre-line font-medium text-plum-deep dark:text-zinc-200">
                    {aiAnalysisResult}
                  </div>
                </div>
              )}

              {/* 4 Pillars Real Life Balance Grid */}
              <div className="space-y-2 pt-1">
                <span className="text-xs font-bold text-plum-deep dark:text-zinc-200 flex items-center gap-1.5">
                  <Activity className="w-4 h-4 text-emerald-jewel dark:text-emerald-mist" />
                  <span>{isAr ? 'تفصيل أركان التوازن اليومي الأربعة:' : 'Four Pillars Balance Matrix:'}</span>
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Pillar 1: Spiritual & Prayers (35%) */}
                  <div className="p-3.5 rounded-2xl bg-emerald-mist border border-emerald-jewel/15 dark:bg-emerald-jewel/15 dark:border-emerald-jewel/30 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-plum-deep dark:text-zinc-100 flex items-center gap-1.5">
                        <span>🕌</span>
                        <span>{isAr ? 'الركن الإيماني والصلوات (35%)' : 'Spiritual & Prayers'}</span>
                      </span>
                      <span className="text-xs font-bold font-mono text-emerald-jewel dark:text-emerald-mist tabular-nums">
                        {dailyMetrics.spiritualScore}%
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-white/80 dark:bg-white/10 overflow-hidden">
                      <div
                        className="h-full bg-emerald-jewel transition-all duration-500 rounded-full"
                        style={{ width: `${dailyMetrics.spiritualScore}%` }}
                      />
                    </div>
                    <div className="text-[11px] text-zinc-700 dark:text-zinc-300 flex items-center justify-between tabular-nums">
                      <span>{dailyMetrics.completedPrayersCount} / 5 {isAr ? 'صلوات في وقتها' : 'prayers'}</span>
                      <span className="font-semibold text-emerald-jewel dark:text-emerald-mist">
                        {dailyMetrics.fajrDoneOnTime ? (isAr ? '👑 الفجر أُنجز' : 'Fajr done') : (isAr ? '⚠️ الفجر مؤجل' : 'Fajr delayed')}
                      </span>
                    </div>
                  </div>

                  {/* Pillar 2: Deep Work & Career (30%) */}
                  <div className="p-3.5 rounded-2xl bg-plum-soft border border-plum-border dark:bg-plum-royal/25 dark:border-white/10 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-plum-deep dark:text-zinc-100 flex items-center gap-1.5">
                        <Briefcase className="w-3.5 h-3.5 text-plum-royal dark:text-plum-soft" />
                        <span>{isAr ? 'ركن العمل والتركيز العميق (30%)' : 'Deep Work & Focus'}</span>
                      </span>
                      <span className="text-xs font-bold font-mono text-plum-royal dark:text-plum-soft tabular-nums">
                        {dailyMetrics.workScore}%
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-white/80 dark:bg-white/10 overflow-hidden">
                      <div
                        className="h-full bg-plum-royal dark:bg-solar-gold transition-all duration-500 rounded-full"
                        style={{ width: `${dailyMetrics.workScore}%` }}
                      />
                    </div>
                    <div className="text-[11px] text-zinc-700 dark:text-zinc-300 flex items-center justify-between tabular-nums">
                      <span>{dailyMetrics.focusMins} {isAr ? 'دقيقة تركيز صافٍ' : 'focus mins'}</span>
                      <span className="font-mono font-bold text-plum-royal dark:text-plum-soft">
                        {dailyMetrics.focusSessions} {isAr ? 'جلسات' : 'sessions'}
                      </span>
                    </div>
                  </div>

                  {/* Pillar 3: Circadian Rest & Recovery (20%) */}
                  <div className="p-3.5 rounded-2xl bg-plum-soft border border-plum-border dark:bg-plum-royal/25 dark:border-white/10 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-plum-deep dark:text-zinc-100 flex items-center gap-1.5">
                        <Moon className="w-3.5 h-3.5 text-plum-royal dark:text-solar-gold" />
                        <span>{isAr ? 'ركن الاستشفاء والنوم (20%)' : 'Sleep & Recovery'}</span>
                      </span>
                      <span className="text-xs font-bold font-mono text-plum-royal dark:text-solar-gold tabular-nums">
                        {dailyMetrics.sleepScore}%
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-white/80 dark:bg-white/10 overflow-hidden">
                      <div
                        className="h-full bg-plum-royal dark:bg-plum-soft/80 transition-all duration-500 rounded-full"
                        style={{ width: `${dailyMetrics.sleepScore}%` }}
                      />
                    </div>
                    <div className="text-[11px] text-zinc-700 dark:text-zinc-300 flex items-center justify-between tabular-nums">
                      <span>{dailyMetrics.sleepHours} {isAr ? 'ساعات نوم' : 'hrs sleep'} ({dailyMetrics.sleepQuality})</span>
                      <span className="text-plum-royal dark:text-solar-gold font-bold">
                        {todayLog?.powerNapDone ? (isAr ? '☕ قيلولة ظهر ✔' : 'Power Nap ✔') : (isAr ? '— بدون قيلولة' : 'No Nap')}
                      </span>
                    </div>
                  </div>

                  {/* Pillar 4: Physical Anchor & Mind (15%) */}
                  <div className="p-3.5 rounded-2xl bg-plum-soft border border-plum-border dark:bg-plum-royal/25 dark:border-white/10 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-plum-deep dark:text-zinc-100 flex items-center gap-1.5">
                        <Heart className="w-3.5 h-3.5 text-solar-gold-ink dark:text-solar-gold" />
                        <span>{isAr ? 'الصحة البدنية والصفاء (15%)' : 'Physical & Mind'}</span>
                      </span>
                      <span className="text-xs font-bold font-mono text-solar-gold-ink dark:text-solar-gold tabular-nums">
                        {dailyMetrics.physicalMindScore}%
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-white/80 dark:bg-white/10 overflow-hidden">
                      <div
                        className="h-full bg-solar-gold transition-all duration-500 rounded-full"
                        style={{ width: `${dailyMetrics.physicalMindScore}%` }}
                      />
                    </div>
                    <div className="text-[11px] text-zinc-700 dark:text-zinc-300 flex items-center justify-between">
                      <span>{dailyMetrics.gymDone ? (isAr ? '🏋️‍♂️ الجيم منجز' : 'Gym Done') : (isAr ? '— استشفاء/راحة' : 'Rest')}</span>
                      <span>{dailyMetrics.retrospectiveDone ? (isAr ? '📝 المراجعة تمت' : 'Review Done') : (isAr ? 'قيد الانتظار' : 'Pending')}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: WEEKLY EVALUATION */}
          {activeTab === 'weekly' && (
            <div className="space-y-4 animate-fade-in">
              <div className="p-4 rounded-2xl bg-plum-soft border border-plum-border dark:bg-plum-royal/25 dark:border-white/10 flex items-center justify-between">
                <div>
                  <span className={`text-[11px] font-bold text-plum-royal dark:text-solar-gold ${isAr ? '' : 'uppercase tracking-wider'}`}>
                    {isAr ? 'تقرير آخر 7 أيام فعلية' : 'True 7-Day Performance'}
                  </span>
                  <h3 className="text-base font-bold text-plum-deep dark:text-zinc-100">
                    {isAr ? 'مصفوفة الاتساق والالتزام الأسبوعي' : 'Weekly Consistency Scorecard'}
                  </h3>
                </div>
                <div className="text-end">
                  <div className="text-xl font-bold text-plum-royal dark:text-solar-gold font-mono tabular-nums">
                    {weeklyMetrics.weeklyPrayerConsistency}%
                  </div>
                  <span className="text-[11px] text-zinc-600 dark:text-zinc-400">
                    {isAr ? 'نسبة الصلوات في وقتها' : 'Prayers on time'}
                  </span>
                </div>
              </div>

              {/* 7-Day Visual Mini Bar Chart */}
              <div className="p-4 rounded-2xl opaline-glass space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-plum-deep dark:text-zinc-200">
                    {isAr ? 'رسم بياني لأداء الأيام السبعة:' : '7-Day Activity Chart:'}
                  </span>
                  <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    {isAr ? 'معدل الصلاة والنقاط لكل يوم' : 'Daily prayer & points ratio'}
                  </span>
                </div>

                <div className="grid grid-cols-7 gap-2 pt-2 items-end min-h-[90px]">
                  {weeklyMetrics.dailyBars.map((bar, idx) => (
                    <div key={idx} className="flex flex-col items-center gap-1.5 h-full justify-end">
                      <div className="w-full flex flex-col items-center">
                        <div
                          style={{ height: `${Math.max(15, bar.prayerScore * 0.65)}px` }}
                          className={`w-full rounded-t-lg transition-all ${
                            bar.prayerScore === 100
                              ? 'bg-emerald-jewel'
                              : bar.prayerScore >= 60
                              ? 'bg-plum-royal dark:bg-plum-soft/80'
                              : 'bg-solar-gold'
                          } ${bar.isToday ? 'ring-2 ring-plum-royal dark:ring-solar-gold ring-offset-1 dark:ring-offset-plum-deep' : ''}`}
                        />
                      </div>
                      <span className="text-[11px] font-mono font-bold text-plum-deep dark:text-zinc-300 tabular-nums">
                        {bar.prayersOnTime}/5
                      </span>
                      <span className={`text-[11px] font-bold truncate max-w-[44px] ${bar.isToday ? 'text-plum-royal dark:text-solar-gold' : 'text-zinc-500 dark:text-zinc-400'}`}>
                        {bar.dayLabel}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* 4 Weekly Metric Cards */}
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl bg-plum-soft/50 dark:bg-plum-royal/20 border border-plum-border dark:border-white/10">
                  <span className="text-xs font-bold text-plum-deep dark:text-zinc-200 block mb-1">
                    👑 {isAr ? 'حارس الفجر الأسبوعي:' : 'Fajr Keeper:'}
                  </span>
                  <div className="text-base font-bold text-emerald-jewel dark:text-emerald-mist font-mono tabular-nums">
                    {weeklyMetrics.totalFajrOnTime} / {weeklyMetrics.dailyBars.length} {isAr ? 'أيام في وقته' : 'days'}
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-plum-soft/50 dark:bg-plum-royal/20 border border-plum-border dark:border-white/10">
                  <span className="text-xs font-bold text-plum-deep dark:text-zinc-200 block mb-1">
                    📖 {isAr ? 'سورة البقرة والختمات:' : 'Baqarah Completions:'}
                  </span>
                  <div className="text-base font-bold text-plum-royal dark:text-plum-soft font-mono tabular-nums">
                    {weeklyMetrics.totalBaqarahDone} {isAr ? 'مرات إتمام' : 'times'}
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-plum-soft/50 dark:bg-plum-royal/20 border border-plum-border dark:border-white/10">
                  <span className="text-xs font-bold text-plum-deep dark:text-zinc-200 block mb-1">
                    ⏱️ {isAr ? 'ساعات العمل المركز:' : 'Focus Hours:'}
                  </span>
                  <div className="text-base font-bold text-solar-gold-ink dark:text-solar-gold font-mono tabular-nums">
                    {weeklyMetrics.totalFocusHours} {isAr ? 'ساعة عمل صافٍ' : 'hrs'}
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-plum-soft/50 dark:bg-plum-royal/20 border border-plum-border dark:border-white/10">
                  <span className="text-xs font-bold text-plum-deep dark:text-zinc-200 block mb-1">
                    🌙 {isAr ? 'متوسط ساعات النوم:' : 'Avg Sleep:'}
                  </span>
                  <div className="text-base font-bold text-plum-royal dark:text-solar-gold font-mono tabular-nums">
                    {weeklyMetrics.avgSleepHours} {isAr ? 'ساعة / ليلة' : 'hrs/night'}
                  </div>
                </div>
              </div>

              {/* Weekly Advice */}
              <div className="p-3.5 rounded-2xl bg-emerald-mist border border-emerald-jewel/15 dark:bg-emerald-jewel/15 dark:border-emerald-jewel/30 text-[11px] text-plum-deep dark:text-emerald-mist leading-relaxed">
                <span className="font-bold block mb-1">
                  💡 {isAr ? 'خطة الأسبوع القادم المقترحة:' : 'Next Week Strategy:'}
                </span>
                {isAr
                  ? 'ثبت ورد سورة البقرة في نافذة الصباح بعد الفجر مباشرة، واعتمد على قاعدة الدقيقتين في بداية كل جلسة عمل لتفادي أي احتكاك نفسي.'
                  : 'Anchor Surah Baqarah in the morning and utilize the 2-minute rule.'}
              </div>
            </div>
          )}

          {/* TAB 3: MONTHLY EVALUATION & CHALLENGES */}
          {activeTab === 'monthly' && (
            <div className="space-y-4 animate-fade-in">
              {/* Month Header & Challenge Controls Bar */}
              <div className="p-4 rounded-3xl bg-emerald-mist border border-emerald-jewel/15 dark:bg-emerald-jewel/15 dark:border-emerald-jewel/30 shadow-xs space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="text-base">🗓️</span>
                      <h3 className="text-sm sm:text-base font-bold text-plum-deep dark:text-zinc-100">
                        {isAr ? `تحديات وتقييم شهر ${monthDisplayName}` : `${monthDisplayName} Challenges & Evaluation`}
                      </h3>
                    </div>
                    <p className="text-[11px] text-zinc-700 dark:text-zinc-300 tabular-nums">
                      {isAr
                        ? `التحديات المركزة لهذا الشهر: ${activeChallenges.length} تحديات محددة`
                        : `Active Monthly Focus: ${activeChallenges.length} challenges selected`}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      soundSynth.playTactileClick();
                      haptic.vibrateLight();
                      setIsEditingChallenges((prev) => !prev);
                    }}
                    className="min-h-[44px] px-3.5 py-2 rounded-xl bg-emerald-jewel hover:bg-emerald-jewel/90 text-white font-bold text-xs flex items-center gap-1.5 transition-all shadow-xs cursor-pointer active:scale-95"
                  >
                    {isEditingChallenges ? (
                      <>
                        <X className="w-3.5 h-3.5" />
                        <span>{isAr ? 'إلغاء التعديل' : 'Cancel Edit'}</span>
                      </>
                    ) : (
                      <>
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>{isAr ? 'تعديل تحديات الشهر ✏️' : 'Edit Monthly Challenges ✏️'}</span>
                      </>
                    )}
                  </button>
                </div>

                {/* New Month Welcome Announcement (if current month was not explicitly set yet) */}
                {isNewMonthUnset && !isEditingChallenges && (
                  <div className="p-3 rounded-2xl bg-solar-gold-soft border border-solar-gold/25 dark:bg-solar-gold/10 dark:border-solar-gold/25 flex flex-wrap items-center justify-between gap-2.5 text-xs text-solar-gold-ink dark:text-solar-gold-soft">
                    <div className="flex items-center gap-2">
                      <span className="text-base">✨</span>
                      <span className="font-semibold leading-relaxed">
                        {isAr
                          ? `أهلاً بك في مستهل شهر ${monthDisplayName}! يمكنك مراجعة وتجديد تحدياتك لهذا الشهر الآن.`
                          : `Welcome to ${monthDisplayName}! Review or refresh your monthly focus challenges now.`}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsEditingChallenges(true)}
                      className="min-h-[44px] px-3.5 py-1.5 rounded-xl bg-solar-gold hover:bg-solar-gold/90 text-plum-deep font-bold text-xs shadow-xs cursor-pointer transition-transform active:scale-95"
                    >
                      {isAr ? 'تحديد تحديات الشهر 🚀' : 'Set Challenges 🚀'}
                    </button>
                  </div>
                )}
              </div>

              {/* Challenge Editor Box (Available whenever user wants to modify challenges) */}
              {isEditingChallenges ? (
                <div className="p-4 sm:p-5 rounded-3xl opaline-glass border-2 border-emerald-jewel/40 shadow-md space-y-4 animate-fade-in">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs sm:text-sm font-bold text-plum-deep dark:text-zinc-100 flex items-center gap-1.5">
                        <Target className="w-4 h-4 text-emerald-jewel dark:text-emerald-mist" />
                        <span>{isAr ? `تحديد تحديات شهر ${monthDisplayName}:` : `Select ${monthDisplayName} Challenges:`}</span>
                      </h4>
                      <span className="text-[11px] font-bold text-emerald-jewel dark:text-emerald-mist bg-emerald-mist dark:bg-emerald-jewel/25 px-2 py-0.5 rounded-full border border-emerald-jewel/20 tabular-nums">
                        {isAr ? `تم تحديد ${editingSelection.length}` : `${editingSelection.length} selected`}
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-600 dark:text-zinc-400">
                      {isAr
                        ? '💡 يمكنك اختيار أكثر من تحدٍ، ويمكنك تعديلها في أي وقت خلال الشهر بحسب متطلبات حياتك.'
                        : '💡 Select multiple challenges. You can adjust them anytime during the month.'}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {ALL_CHALLENGES_METADATA.map((c) => {
                      const isSelected = editingSelection.includes(c.id);
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => handleToggleEditingChallenge(c.id)}
                          className={`min-h-[44px] p-3 rounded-2xl border text-start transition-all cursor-pointer flex items-start gap-2.5 ${
                            isSelected
                              ? 'border-emerald-jewel bg-emerald-mist dark:bg-emerald-jewel/15 font-bold ring-2 ring-emerald-jewel/30 shadow-xs'
                              : 'border-plum-border dark:border-white/10 bg-plum-soft/40 dark:bg-plum-royal/20 hover:border-emerald-jewel/40 text-zinc-700 dark:text-zinc-300'
                          }`}
                        >
                          <div
                            className={`w-5 h-5 rounded-lg flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                              isSelected
                                ? 'bg-emerald-jewel text-white'
                                : 'border border-plum-border dark:border-white/20 bg-white dark:bg-plum-deep'
                            }`}
                          >
                            {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="text-xs font-bold flex items-center gap-1.5 text-plum-deep dark:text-white">
                              <span>{isAr ? c.titleAr : c.titleEn}</span>
                              <span>{c.emoji}</span>
                            </div>
                            <div className="text-[11px] text-zinc-600 dark:text-zinc-400 mt-0.5 leading-relaxed">
                              {isAr ? c.descAr : c.descEn}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-plum-border dark:border-white/10">
                    <button
                      type="button"
                      onClick={() => setIsEditingChallenges(false)}
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-plum-soft dark:bg-plum-royal/30 hover:bg-plum-border dark:hover:bg-plum-royal/50 text-plum-deep dark:text-zinc-200 font-bold text-xs transition-colors cursor-pointer"
                    >
                      {isAr ? 'إلغاء' : 'Cancel'}
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveMonthlyChallenges}
                      className="min-h-[44px] px-5 py-2 rounded-xl bg-emerald-jewel hover:bg-emerald-jewel/90 text-white font-bold text-xs shadow-md transition-all cursor-pointer active:scale-95 flex items-center gap-1.5"
                    >
                      <Check className="w-4 h-4 stroke-[2.5]" />
                      <span>{isAr ? 'حفظ واعتماد التحديات ✔' : 'Save Challenges ✔'}</span>
                    </button>
                  </div>
                </div>
              ) : (
                /* Active Challenge Performance Scorecards */
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs px-1">
                    <span className="font-bold text-plum-deep dark:text-zinc-200 flex items-center gap-1.5">
                      <span>🎯</span>
                      <span>{isAr ? 'مؤشرات أداء التحديات المختارة لهذا الشهر:' : 'Active Monthly Challenge Trackers:'}</span>
                    </span>
                    <span className="text-[11px] text-zinc-500 dark:text-zinc-400 font-mono tabular-nums">
                      {isAr ? 'آخر 30 يوماً' : '30-Day Window'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {activeChallenges.map((chId) => {
                      const meta = ALL_CHALLENGES_METADATA.find((c) => c.id === chId);
                      if (!meta) return null;
                      const stats = calculateChallengeMonthlyStats(chId, dailyLogs, userState, isAr);
                      return (
                        <div
                          key={chId}
                          className="p-3.5 rounded-2xl opaline-glass space-y-2.5"
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="text-base">{meta.emoji}</span>
                              <span className="text-xs font-bold text-plum-deep dark:text-zinc-100 truncate">
                                {isAr ? meta.titleAr : meta.titleEn}
                              </span>
                            </div>
                            <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full shrink-0 ${stats.statusBadgeColor}`}>
                              {stats.statusText}
                            </span>
                          </div>

                          {/* Progress Bar */}
                          <div className="space-y-1">
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="text-zinc-600 dark:text-zinc-400 font-semibold">{stats.mainMetricText}</span>
                              <span className="font-mono font-bold text-plum-deep dark:text-zinc-100 tabular-nums">{stats.scorePct}%</span>
                            </div>
                            <div className="w-full h-2 rounded-full bg-plum-soft dark:bg-white/10 overflow-hidden">
                              <div
                                className="h-full bg-emerald-jewel transition-all duration-500 rounded-full"
                                style={{ width: `${stats.scorePct}%` }}
                              />
                            </div>
                          </div>

                          <div className="text-[11px] text-zinc-600 dark:text-zinc-400 flex items-center justify-between pt-0.5">
                            <span>{stats.subMetricText}</span>
                            <span className="font-bold text-emerald-jewel dark:text-emerald-mist">{meta.badgeAr}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Cumulative 30-Day Trajectory */}
              <div className="p-4 rounded-2xl opaline-glass space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-plum-deep dark:text-zinc-100">
                    {isAr ? 'مسار الـ 30 يوماً الماضية الحقيقية' : '30-Day True Trajectory'}
                  </h3>
                  <span className="text-xs font-bold text-emerald-jewel dark:text-emerald-mist font-mono tabular-nums">
                    {monthlyMetrics.monthlyTotalPoints} {isAr ? 'نقطة إجمالية' : 'total pts'}
                  </span>
                </div>
                <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed tabular-nums">
                  {isAr
                    ? `تم تسجيل ${monthlyMetrics.activeDays} يوماً نشطاً هذا الشهر. تم أداء ${monthlyMetrics.monthlyPrayersDone} صلاة في وقتها (${monthlyMetrics.monthlyConsistencyPct}%)، وإنجاز ${monthlyMetrics.monthlyFocusHours} ساعة عمل مركز.`
                    : `${monthlyMetrics.activeDays} active days recorded with ${monthlyMetrics.monthlyPrayersDone} prayers on time.`}
                </p>
              </div>

              {/* Monthly Top Milestone */}
              <div className="p-4 rounded-2xl bg-solar-gold-soft border border-solar-gold/25 dark:bg-solar-gold/10 dark:border-solar-gold/25 text-xs text-solar-gold-ink dark:text-solar-gold-soft space-y-1">
                <span className="font-bold flex items-center gap-1">
                  <Star className="w-4 h-4 text-solar-gold-ink dark:text-solar-gold" />
                  {isAr ? 'الإنجاز الأبرز لهذا الشهر:' : 'Monthly Top Milestone:'}
                </span>
                <p className="text-[11px] text-zinc-700 dark:text-zinc-300">
                  {isAr
                    ? 'بناء عادات الصلاة في وقتها وقراءة سورة البقرة والنوم المنضبط أحدث فارقاً ملموساً في بركة الوقت والتركيز الذهني دون إجهاد.'
                    : 'Consistent prayer on time and circadian rest have unlocked substantial daily barakah.'}
                </p>
              </div>
            </div>
          )}

          {/* TAB 4: CONTINUOUS SPIRITUAL MOTIVATION */}
          {activeTab === 'motivation' && (
            <div className="space-y-3 animate-fade-in">
              <div className="flex items-center gap-2 text-xs font-bold text-plum-deep dark:text-zinc-200 mb-1">
                <Quote className="w-4 h-4 text-emerald-jewel dark:text-emerald-mist" />
                <span>{isAr ? 'أنوار نبوية وحِكم تحفيزية مستمرة:' : 'Spiritual Motivation & Hadiths:'}</span>
              </div>

              {SPIRITUAL_HADITHS_WISDOM.map((item, idx) => (
                <div
                  key={idx}
                  className="p-3.5 rounded-2xl bg-emerald-mist/60 dark:bg-emerald-jewel/15 border border-emerald-jewel/15 dark:border-emerald-jewel/30 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-emerald-jewel dark:text-emerald-mist bg-emerald-mist dark:bg-emerald-jewel/25 px-2 py-0.5 rounded-md">
                      {item.topic}
                    </span>
                    <span className="text-[11px] text-zinc-500 dark:text-zinc-400">{item.source}</span>
                  </div>
                  <p
                    dir="rtl"
                    lang="ar"
                    className="text-sm font-semibold text-plum-deep dark:text-zinc-100 leading-[2.2] tashkeel-text font-serif"
                  >
                    {item.hadith}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
