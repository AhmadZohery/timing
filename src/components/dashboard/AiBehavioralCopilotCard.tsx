import React, { useState, useEffect } from 'react';
import {
  Activity,
  Zap,
  Moon,
  Clock,
  TrendingUp,
  Brain,
  Key,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  RotateCw,
  Check,
  X,
} from 'lucide-react';
import type { DailyLog, UserState, UserProfile, UserBehavioralDNA } from '../../types';
import { behavioralLearning } from '../../services/behavioralLearningService';
import { aiCoach } from '../../services/aiCoachService';
import { soundSynth } from '../../services/soundSynthesizer';
import { haptic } from '../../services/vibrationService';
import { db } from '../../db/db';
import { useTranslation } from '../../i18n/LanguageContext';

interface AiBehavioralCopilotCardProps {
  todayLog?: DailyLog;
  userState?: UserState;
  allDailyLogs?: DailyLog[];
  activeProfile?: UserProfile;
  onRewardToast?: (msg: string) => void;
  onStartSuggestedSprint?: (durationMin: number) => void;
  className?: string;
}

export const AiBehavioralCopilotCard: React.FC<AiBehavioralCopilotCardProps> = ({
  todayLog: _todayLog,
  userState,
  allDailyLogs,
  activeProfile,
  onRewardToast,
  onStartSuggestedSprint,
  className = '',
}) => {
  const { language } = useTranslation();
  const isAr = language === 'ar';

  const [dna, setDna] = useState<UserBehavioralDNA | null>(null);
  const [aiReport, setAiReport] = useState<string | null>(null);
  const [isLoadingReport, setIsLoadingReport] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [hasApiKey, setHasApiKey] = useState(false);
  const [isConfigModalOpen, setIsConfigModalOpen] = useState(false);
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [isSavingKey, setIsSavingKey] = useState(false);
  const [appliedSprintSuccess, setAppliedSprintSuccess] = useState(false);

  // Load DNA and check API Key status
  useEffect(() => {
    let isMounted = true;

    async function loadData() {
      try {
        const computedDna = await behavioralLearning.getOrComputeDNA(allDailyLogs);
        if (isMounted) setDna(computedDna);

        const config = await aiCoach.getConfig();
        if (isMounted) {
          setHasApiKey(Boolean(config?.enabled && config?.apiKey));
          if (config?.apiKey) setApiKeyInput(config.apiKey);
        }
      } catch (err) {
        console.warn('Failed to load behavioral DNA or AI config', err);
      }
    }

    loadData();
  }, [allDailyLogs, userState]);

  const handleGenerateReport = async () => {
    if (!dna) return;
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    setIsLoadingReport(true);
    try {
      const report = await behavioralLearning.generateAiBehavioralReport(
        dna,
        allDailyLogs,
        activeProfile
      );
      setAiReport(report);
      setIsExpanded(true);
      soundSynth.playCompletionChime();
      haptic.vibrateWorkDone();
      onRewardToast?.(
        isAr
          ? '🧠 تم استخلاص تقريرك الإدراكي السلوكي بنجاح!'
          : '🧠 Behavioral analysis generated successfully!'
      );
    } catch (err) {
      console.warn('Failed to generate report', err);
    } finally {
      setIsLoadingReport(false);
    }
  };

  const handleApplySprintDuration = async () => {
    if (!dna?.optimalSprintMinutes) return;
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    const optimal = dna.optimalSprintMinutes;

    try {
      const current = await db.user_state.get('current_user');
      if (current) {
        await db.user_state.update(current.id, {
          settings: {
            ...current.settings,
            sprintDurationMinutes: optimal,
          },
        });
      }
      setAppliedSprintSuccess(true);
      onStartSuggestedSprint?.(optimal);
      soundSynth.playCompletionChime();
      onRewardToast?.(
        isAr
          ? `⚡ تم اعتماد ${optimal} دقيقة كمعيار جلساتك الذهبي!`
          : `⚡ Set ${optimal}m as your golden sprint duration!`
      );
      setTimeout(() => setAppliedSprintSuccess(false), 4000);
    } catch (err) {
      console.warn('Failed to apply sprint duration', err);
    }
  };

  const handleSaveApiKey = async () => {
    if (!apiKeyInput.trim()) return;
    setIsSavingKey(true);
    soundSynth.playTactileClick();
    haptic.vibrateLight();

    try {
      await aiCoach.saveConfig({
        provider: 'gemini',
        apiKey: apiKeyInput.trim(),
        model: 'gemini-2.0-flash',
        enabled: true,
      });
      setHasApiKey(true);
      setIsConfigModalOpen(false);
      soundSynth.playStreakMilestoneChime();
      haptic.vibrateSprintCelebration();
      onRewardToast?.(
        isAr
          ? '✔ تم ربط مفتاح Gemini 2.0 بنجاح! الذكاء الإدراكي يعمل بكامل طاقته.'
          : '✔ Gemini 2.0 API Key connected successfully!'
      );
    } catch (err) {
      console.warn('Failed to save API key', err);
    } finally {
      setIsSavingKey(false);
    }
  };

  if (!dna) {
    return null;
  }

  const sleepMultiplierPct = Math.round((dna.sleepProductivityMultiplier - 1) * 100);

  return (
    <div
      className={`rounded-[24px] opaline-glass p-5 sm:p-6 relative overflow-hidden transition-all ${className}`}
    >
      {/* Top Header Row */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-plum-royal text-solar-gold flex items-center justify-center shadow-xs shrink-0">
            <Brain className="w-6 h-6" />
          </div>

          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-base sm:text-lg font-bold text-plum-deep dark:text-white">
                {isAr ? 'المساعد الإدراكي وفهم السلوك' : 'Cognitive Copilot & Behavioral DNA'}
              </h3>
              <span
                className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full inline-flex items-center gap-1 border ${
                  hasApiKey
                    ? 'bg-emerald-mist dark:bg-emerald-jewel/30 text-emerald-jewel dark:text-emerald-mist border-emerald-jewel/25'
                    : 'bg-plum-soft dark:bg-plum-royal/40 text-plum-royal dark:text-plum-soft border-plum-border dark:border-white/15'
                }`}
              >
                <span>{hasApiKey ? '● Gemini 2.0 Active' : '⚡ Local Physics Engine'}</span>
              </span>
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              {isAr
                ? 'تحليل أنماط طاقتك اليومية وكشف أسباب التسويف وضبط وتيرتك الفردية'
                : 'Decodes your focus biology, eliminates procrastination, and sets your sweet spot.'}
            </p>
          </div>
        </div>

        {/* API Key / Engine Settings Trigger */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsConfigModalOpen(true)}
            className="min-h-[44px] px-3.5 py-2 rounded-full opaline-glass border border-plum-border dark:border-white/15 text-plum-deep dark:text-zinc-200 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer active:scale-95"
            title={isAr ? 'إعدادات محرك الذكاء ومفتاح الـ API' : 'AI Engine Settings & API Key'}
          >
            <Key className="w-3.5 h-3.5 text-solar-gold-ink dark:text-solar-gold" />
            <span className="hidden sm:inline">
              {hasApiKey ? (isAr ? 'المفتاح متصل' : 'Key Active') : (isAr ? 'ربط API' : 'Connect API')}
            </span>
          </button>

          <button
            type="button"
            onClick={handleGenerateReport}
            disabled={isLoadingReport}
            className="min-h-[44px] px-4 py-2 rounded-full bg-plum-royal hover:bg-plum-deep dark:bg-solar-gold dark:hover:bg-solar-gold/90 disabled:opacity-50 text-white dark:text-plum-deep text-xs font-bold shadow-sm transition-all flex items-center gap-1.5 cursor-pointer active:scale-95 shrink-0"
          >
            {isLoadingReport ? (
              <>
                <RotateCw className="w-3.5 h-3.5 animate-spin" />
                <span>{isAr ? 'جارِ التحليل...' : 'Analyzing...'}</span>
              </>
            ) : (
              <>
                <Activity className="w-3.5 h-3.5 text-solar-gold dark:text-plum-deep" />
                <span>{isAr ? 'تحليل اليوم الإدراكي' : 'Daily Diagnosis'}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Behavioral DNA 4-Metric Bento Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 relative z-10 mb-4">
        {/* Metric 1: Optimal Sprint */}
        <div className="p-3.5 rounded-[20px] bg-solar-gold-soft/80 dark:bg-solar-gold/10 border border-solar-gold/35 dark:border-solar-gold/25 flex flex-col justify-between space-y-2">
          <div className="flex items-center justify-between text-solar-gold-ink dark:text-solar-gold">
            <span className="text-[11px] font-bold">{isAr ? 'الجلسة الذهبية' : 'Golden Sprint'}</span>
            <Zap className="w-4 h-4 text-solar-gold-ink dark:text-solar-gold" />
          </div>
          <div>
            <div className="text-xl sm:text-2xl font-bold text-plum-deep dark:text-white font-mono tabular-nums">
              <bdi dir="ltr">{dna.optimalSprintMinutes}</bdi>{' '}
              <span className="text-xs font-normal text-zinc-600 dark:text-solar-gold-soft/80">{isAr ? 'دقيقة' : 'min'}</span>
            </div>
            <span className="text-[11px] text-solar-gold-ink dark:text-solar-gold font-bold block mt-0.5">
              {isAr ? 'طاقة تركيز دون تسويف' : 'Frictionless Focus'}
            </span>
          </div>
          <button
            type="button"
            onClick={handleApplySprintDuration}
            className="touch-target-y min-h-[36px] w-full py-1.5 px-2 rounded-full bg-white/90 dark:bg-plum-deep/80 hover:bg-white text-plum-deep dark:text-solar-gold text-[11px] font-bold border border-solar-gold/35 transition-all flex items-center justify-center gap-1 cursor-pointer"
          >
            {appliedSprintSuccess ? (
              <>
                <Check className="w-3 h-3 text-emerald-jewel dark:text-emerald-mist" />
                <span>{isAr ? 'معتمد' : 'Applied'}</span>
              </>
            ) : (
              <span>{isAr ? 'تطبيق كافتراضي' : 'Apply Default'}</span>
            )}
          </button>
        </div>

        {/* Metric 2: Peak Cognitive Window */}
        <div className="p-3.5 rounded-[20px] bg-opaline-canvas dark:bg-white/[0.04] border border-plum-border dark:border-white/10 flex flex-col justify-between space-y-2">
          <div className="flex items-center justify-between text-plum-royal dark:text-plum-soft">
            <span className="text-[11px] font-bold">{isAr ? 'ذروة اليقظة' : 'Peak Hours'}</span>
            <Clock className="w-4 h-4 text-plum-royal dark:text-solar-gold" />
          </div>
          <div>
            <div className="text-sm sm:text-base font-bold text-plum-deep dark:text-white font-mono tabular-nums">
              <bdi dir="ltr">{dna.peakFocusHourStart}:00 - {dna.peakFocusHourEnd}:00</bdi>
            </div>
            <span className="text-[11px] text-plum-royal dark:text-plum-soft font-bold block mt-0.5">
              {isAr ? 'أعلى إنتاجية ذهنية صباحية' : 'Optimal Willpower Peak'}
            </span>
          </div>
          <div className="text-[11px] text-zinc-600 dark:text-zinc-400 font-medium">
            {isAr ? 'احمِ هذه الساعات للمهام الكبرى' : 'Reserve for deep tasks'}
          </div>
        </div>

        {/* Metric 3: Sleep Multiplier */}
        <div className="p-3.5 rounded-[20px] bg-plum-soft/85 dark:bg-plum-royal/30 border border-plum-border dark:border-white/15 flex flex-col justify-between space-y-2">
          <div className="flex items-center justify-between text-plum-royal dark:text-plum-soft">
            <span className="text-[11px] font-bold">{isAr ? 'أثر الاستشفاء' : 'Recovery Boost'}</span>
            <Moon className="w-4 h-4 text-plum-royal dark:text-solar-gold" />
          </div>
          <div>
            <div className="text-xl sm:text-2xl font-bold text-plum-deep dark:text-white font-mono tabular-nums">
              <bdi dir="ltr">+{sleepMultiplierPct}%</bdi>
            </div>
            <span className="text-[11px] text-plum-royal dark:text-plum-soft font-bold block mt-0.5">
              {isAr ? `نوم ${dna.averageSleepDuration} ساعات` : `${dna.averageSleepDuration}h sleep avg`}
            </span>
          </div>
          <div className="text-[11px] text-zinc-600 dark:text-zinc-300/80 font-medium">
            {isAr ? 'مضاعِف نقاط الإنجاز' : 'Energy Multiplier'}
          </div>
        </div>

        {/* Metric 4: Task Velocity & Sessions */}
        <div className="p-3.5 rounded-[20px] bg-emerald-mist/85 dark:bg-emerald-jewel/20 border border-emerald-jewel/25 dark:border-emerald-mist/20 flex flex-col justify-between space-y-2">
          <div className="flex items-center justify-between text-emerald-jewel dark:text-emerald-mist">
            <span className="text-[11px] font-bold">{isAr ? 'معدل الإتمام' : 'Velocity'}</span>
            <TrendingUp className="w-4 h-4 text-emerald-jewel dark:text-emerald-mist" />
          </div>
          <div>
            <div className="text-xl sm:text-2xl font-bold text-plum-deep dark:text-white font-mono tabular-nums">
              <bdi dir="ltr">{dna.completionRatePct}%</bdi>
            </div>
            <span className="text-[11px] text-emerald-jewel dark:text-emerald-mist font-bold block mt-0.5 tabular-nums">
              <bdi dir="ltr">{dna.totalSessionsAnalyzed}</bdi> {isAr ? 'جلسة محللة' : 'sessions logged'}
            </span>
          </div>
          <div className="text-[11px] text-zinc-600 dark:text-emerald-mist/80 font-medium">
            {isAr ? 'وتيرة عمل مستقرة' : 'Steady Momentum'}
          </div>
        </div>
      </div>

      {/* Primary Key Insight Pill */}
      {dna.keyInsights && dna.keyInsights.length > 0 && !isExpanded && (
        <div className="relative z-10 p-3.5 rounded-[20px] bg-plum-soft/75 dark:bg-plum-royal/25 border border-plum-border dark:border-white/15 text-xs text-plum-deep dark:text-zinc-100 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-plum-royal dark:text-solar-gold shrink-0" />
            <p className="line-clamp-2 leading-relaxed font-medium">
              {dna.keyInsights[0].replace(/\*\*/g, '')}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setIsExpanded(true)}
            className="touch-target-y min-h-[36px] text-[11px] font-bold px-3 py-1.5 rounded-full bg-white/90 dark:bg-white/10 text-plum-royal dark:text-white border border-plum-border/70 dark:border-white/15 shrink-0 flex items-center gap-0.5 cursor-pointer"
          >
            <span>{isAr ? 'تفاصيل أكثر' : 'More'}</span>
            <ChevronDown className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Expanded Deep Analysis Report View */}
      {isExpanded && (
        <div className="relative z-10 mt-3 pt-3 border-t border-plum-border/60 dark:border-white/10 space-y-4 animate-fade-in">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-plum-deep dark:text-white flex items-center gap-1.5">
              <Brain className="w-4 h-4 text-plum-royal dark:text-solar-gold" />
              <span>{isAr ? 'التقرير السلوكي والتشخيص الإدراكي الكامل' : 'Full Cognitive Diagnosis Report'}</span>
            </span>

            <button
              type="button"
              onClick={() => setIsExpanded(false)}
              className="touch-target-y text-xs text-zinc-500 dark:text-zinc-400 hover:text-plum-deep dark:hover:text-white flex items-center gap-1 font-bold cursor-pointer"
            >
              <span>{isAr ? 'طي التقرير' : 'Collapse'}</span>
              <ChevronUp className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Report Body */}
          <div className="p-4 rounded-[20px] bg-plum-soft/65 dark:bg-plum-royal/25 border border-plum-border dark:border-white/15 text-xs text-plum-deep dark:text-zinc-100 leading-relaxed font-medium space-y-2 whitespace-pre-line">
            {aiReport ? (
              aiReport
            ) : (
              <div className="space-y-2">
                <div className="font-bold text-plum-royal dark:text-solar-gold">
                  {isAr ? '📌 التوصيات السلوكية الميدانية المستخلصة:' : '📌 Key Behavioral Principles:'}
                </div>
                {dna.keyInsights.map((insight, idx) => (
                  <p key={idx} className="leading-relaxed">
                    {insight.replace(/\*\*/g, '')}
                  </p>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* API Key Modal */}
      {isConfigModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={isAr ? 'ربط مفتاح الذكاء الاصطناعي' : 'Connect Gemini 2.0 AI'}
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in"
        >
          <div className="w-full max-w-md modal-surface border border-plum-border dark:border-white/15 rounded-[28px] overflow-hidden shadow-2xl">
            <div className="plum-cockpit text-white p-5 border-b border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-white/10 border border-solar-gold/30 text-solar-gold flex items-center justify-center font-bold">
                  <Key className="w-4 h-4" />
                </div>
                <h4 className="text-sm font-bold text-white">
                  {isAr ? 'ربط مفتاح الذكاء الاصطناعي (Gemini 2.0)' : 'Connect Gemini 2.0 AI'}
                </h4>
              </div>

              <button
                type="button"
                onClick={() => setIsConfigModalOpen(false)}
                aria-label={isAr ? 'إغلاق' : 'Close'}
                className="min-w-[44px] min-h-[44px] rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
                {isAr
                  ? 'يستخدم النظام مفتاح Gemini 2.0 لتحليل سلوكك بدقة وفهم أسباب التسويف وصياغة خطط إنتاجية وروحية تتناسب مع تفاصيل يومك.'
                  : 'Connect your free Google Gemini API key for deep personalization, tailored routines, and cognitive root cause analysis.'}
              </p>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-plum-deep dark:text-zinc-200">
                    {isAr ? 'مفتاح الـ API الخاص بك:' : 'API Key:'}
                  </label>
                  <a
                    href="https://aistudio.google.com/app/apikey"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[11px] text-plum-royal dark:text-solar-gold hover:underline flex items-center gap-1 font-bold"
                  >
                    <span>{isAr ? 'احصل على مفتاح مجاني' : 'Get free key'}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
                <input
                  type="password"
                  value={apiKeyInput}
                  onChange={(e) => setApiKeyInput(e.target.value)}
                  placeholder="AIzaSy... الصق المفتاح هنا"
                  className="w-full min-h-[44px] px-3.5 py-2.5 opaline-glass border border-plum-border dark:border-white/15 rounded-2xl text-xs font-mono text-plum-deep dark:text-white focus:ring-2 focus:ring-plum-royal dark:focus:ring-solar-gold"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsConfigModalOpen(false)}
                  className="min-h-[44px] px-4 py-2.5 rounded-full opaline-glass border border-plum-border dark:border-white/15 text-plum-deep dark:text-zinc-200 text-xs font-bold cursor-pointer"
                >
                  {isAr ? 'إلغاء' : 'Cancel'}
                </button>
                <button
                  type="button"
                  onClick={handleSaveApiKey}
                  disabled={!apiKeyInput.trim() || isSavingKey}
                  className="min-h-[44px] px-5 py-2.5 rounded-full bg-emerald-jewel hover:bg-emerald-jewel/90 disabled:opacity-50 text-white text-xs font-bold shadow-md cursor-pointer flex items-center gap-1.5"
                >
                  {isSavingKey ? (
                    <span>{isAr ? 'جارِ الحفظ...' : 'Saving...'}</span>
                  ) : (
                    <span>{isAr ? 'حفظ وتفعيل' : 'Save & Activate'}</span>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
