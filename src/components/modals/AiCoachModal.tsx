import React, { useState, useEffect, useRef } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  X,
  Compass,
  Settings,
  Send,
  Activity,
  Brain,
  Split,
  BarChart2,
  CheckCircle2,
  Plus,
  Key,
  Dna,
  Zap,
  Moon,
  BookOpen,
} from 'lucide-react';
import type {
  AiChatMessage,
  DeconstructedStep,
  DailyLog,
  UserProfile,
  UserState,
  UserBehavioralDNA,
} from '../../types';
import { aiCoach, type CoachingContext } from '../../services/aiCoachService';
import { behavioralLearning } from '../../services/behavioralLearningService';
import { db } from '../../db/db';
import { soundSynth } from '../../services/soundSynthesizer';
import { haptic } from '../../services/vibrationService';
import { useTranslation } from '../../i18n/LanguageContext';
import { renderInsightHtml } from '../../utils/safeHtml';
import { notify } from '../../ui/toast';

interface AiCoachModalProps {
  isOpen: boolean;
  onClose: () => void;
  userState: UserState | undefined;
  todayLog: DailyLog | undefined;
  dailyLogs: DailyLog[];
  activeProfile?: UserProfile;
  onOpenSettings?: () => void;
}

type TabMode = 'chat' | 'decisions' | 'deconstruct' | 'diagnostics' | 'dna';

export const AiCoachModal: React.FC<AiCoachModalProps> = ({
  isOpen,
  onClose,
  userState,
  todayLog,
  dailyLogs,
  activeProfile,
  onOpenSettings,
}) => {
  const { language } = useTranslation();
  const isAr = language === 'ar';

  const [activeTab, setActiveTab] = useState<TabMode>('chat');
  const activeStudyCourses = useLiveQuery(
    async () => {
      try {
        return await db.study_courses.filter((c) => c.status === 'active').toArray();
      } catch {
        return [];
      }
    },
    [],
    []
  );
  const [messages, setMessages] = useState<AiChatMessage[]>(() => {
    const saved = localStorage.getItem('midmar_ai_chat_history');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        // ignore
      }
    }
    return [
      {
        id: 'msg_welcome',
        sender: 'assistant',
        text: isAr
          ? 'مرحباً بك! أنا "مِضمار"، مرشدك الذكي لكسر التسويف وتسهيل الالتزام. ما الذي تشعر بصعوبة في بدئه الآن؟'
          : 'Welcome! I am Midmar, your cognitive accountability coach. What are you finding difficult to start right now?',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ];
  });

  const [inputText, setInputText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [hasApiKey, setHasApiKey] = useState(false);
  const [showQuickKeyInput, setShowQuickKeyInput] = useState(false);
  const [quickApiKey, setQuickApiKey] = useState('');
  const [isSavingQuickKey, setIsSavingQuickKey] = useState(false);
  const [quickKeySuccess, setQuickKeySuccess] = useState<boolean | null>(null);

  // Decisions state
  const [isAnalyzingDecisions, setIsAnalyzingDecisions] = useState(false);
  const [decisionsResult, setDecisionsResult] = useState<{
    headline: string;
    analysisPoints: string[];
    suggestedAdjustments: Array<{ title: string; actionText: string; actionType: string }>;
  } | null>(null);

  // Deconstructor state
  const [taskToDeconstruct, setTaskToDeconstruct] = useState('');
  const [deconstructedSteps, setDeconstructedSteps] = useState<DeconstructedStep[]>([]);
  const [isDeconstructing, setIsDeconstructing] = useState(false);

  // Diagnostics state
  const [diagnosticsText, setDiagnosticsText] = useState<string | null>(null);
  const [isDiagnosing, setIsDiagnosing] = useState(false);

  // Behavioral DNA State
  const [userDNA, setUserDNA] = useState<UserBehavioralDNA | null>(null);
  const [dnaReportText, setDnaReportText] = useState<string | null>(null);
  const [isGeneratingDnaReport, setIsGeneratingDnaReport] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  // Check if API key is present and compute DNA
  useEffect(() => {
    if (isOpen) {
      aiCoach.getConfig().then((cfg) => {
        setHasApiKey(Boolean(cfg?.apiKey && cfg.enabled));
      });
      behavioralLearning.getOrComputeDNA(dailyLogs).then((dna) => {
        setUserDNA(dna);
      });
    }
  }, [isOpen, dailyLogs]);

  // Scroll to bottom of chat
  useEffect(() => {
    if (activeTab === 'chat') {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, activeTab, isTyping]);

  if (!isOpen) return null;

  // Build current context for AI
  const coachingContext: CoachingContext = {
    profileName: activeProfile?.name || 'صديقي',
    roleTemplate: activeProfile?.roleTemplate || 'عام',
    energyLevel: userState?.energyLevel || 'عادية',
    streakDays: userState?.streakDays || 0,
    completedStationsCount: todayLog?.completedStations?.length || 0,
    todayTasks: todayLog?.workdayTasks?.map((t) => ({
      title: t.title,
      completed: t.completed,
      estimatedMinutes: t.estimatedMinutes,
    })),
    recentWins: todayLog?.wins,
    voiceNotes: todayLog?.voiceNotes,
    pastWeekConsistencyPct: Math.min(
      100,
      Math.round(
        (dailyLogs.slice(0, 7).reduce((acc, l) => acc + l.completedStations.length, 0) / 42) * 100
      )
    ),
    activeStudyCourses: activeStudyCourses?.map((c) => ({
      title: c.title,
      progress: `${c.completedUnits}/${c.totalUnits} ${c.unitType}`,
      todayQuota: c.recommendedDailyUnits || c.plannedUnitsPerDay,
      paceStatus: c.currentPaceStatus,
    })),
  };

  const handleSendMessage = async (textToSend?: string) => {
    const text = textToSend || inputText;
    if (!text.trim() || isTyping) return;

    soundSynth.playTactileClick();
    haptic.vibrateLight();

    const userMsg: AiChatMessage = {
      id: `usr_${Date.now()}`,
      sender: 'user',
      text: text.trim(),
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    const updated = [...messages, userMsg];
    setMessages(updated);
    setInputText('');
    setIsTyping(true);

    try {
      const reply = await aiCoach.askCoach(text.trim(), coachingContext);
      const botMsg: AiChatMessage = {
        id: `bot_${Date.now()}`,
        sender: 'assistant',
        text: reply,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      const finalMsgs = [...updated, botMsg];
      setMessages(finalMsgs);
      localStorage.setItem('midmar_ai_chat_history', JSON.stringify(finalMsgs.slice(-20)));
      soundSynth.playCompletionChime();
      haptic.vibrateLight();
    } catch (err) {
      console.warn('AI chat error', err);
    } finally {
      setIsTyping(false);
    }
  };

  const handleDeconstruct = async () => {
    if (!taskToDeconstruct.trim() || isDeconstructing) return;
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    setIsDeconstructing(true);

    try {
      const steps = await aiCoach.deconstructTask(taskToDeconstruct.trim(), coachingContext);
      setDeconstructedSteps(steps);
      soundSynth.playCompletionChime();
      haptic.vibrateSprintCelebration();
    } finally {
      setIsDeconstructing(false);
    }
  };

  const handleAddStepsToWorkday = async () => {
    if (!deconstructedSteps.length) return;
    soundSynth.playCompletionChime();
    haptic.vibrateSprintCelebration();

    const todayStr = new Date().toISOString().split('T')[0];
    const profileId = activeProfile?.id || 'profile_default';

    for (const step of deconstructedSteps) {
      await db.workday_tasks.add({
        id: `wt_ai_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        title: step.title,
        estimatedMinutes: step.durationMin,
        actualMinutes: 0,
        completed: false,
        priority: 'high',
        date: todayStr,
        profileId,
      });
    }

    notify.success(isAr ? 'تمت إضافة الخطوات لجدول مهام اليوم بنجاح' : 'Added steps to today tasks', {
      duration: 3500,
    });
  };

  const handleDiagnose = async () => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    setIsDiagnosing(true);

    try {
      const diagnosis = await aiCoach.diagnoseHabitPatterns(dailyLogs, coachingContext);
      setDiagnosticsText(diagnosis);
      soundSynth.playCompletionChime();
      haptic.vibrateSprintCelebration();
    } finally {
      setIsDiagnosing(false);
    }
  };

  const handleGenerateDnaReport = async () => {
    if (!userDNA) return;
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    setIsGeneratingDnaReport(true);

    try {
      const report = await behavioralLearning.generateAiBehavioralReport(
        userDNA,
        dailyLogs,
        activeProfile
      );
      setDnaReportText(report);
      soundSynth.playCompletionChime();
      haptic.vibrateSprintCelebration();
    } finally {
      setIsGeneratingDnaReport(false);
    }
  };

  const handleAnalyzeDecisions = async () => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    setIsAnalyzingDecisions(true);
    try {
      const res = await aiCoach.analyzeBehavioralDecisions(dailyLogs, coachingContext);
      setDecisionsResult(res);
      soundSynth.playCompletionChime();
      haptic.vibrateSprintCelebration();
    } finally {
      setIsAnalyzingDecisions(false);
    }
  };

  const handleSaveQuickKey = async () => {
    if (!quickApiKey.trim()) return;
    setIsSavingQuickKey(true);
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    try {
      const res = await aiCoach.testConnection({
        provider: 'gemini',
        apiKey: quickApiKey.trim(),
        model: 'gemini-2.0-flash',
        enabled: true,
      });
      setQuickKeySuccess(res.success);
      if (res.success) {
        soundSynth.playCompletionChime();
        haptic.vibrateSprintCelebration();
        await aiCoach.saveConfig({
          provider: 'gemini',
          apiKey: quickApiKey.trim(),
          model: 'gemini-2.0-flash',
          enabled: true,
        });
        setHasApiKey(true);
        setTimeout(() => setShowQuickKeyInput(false), 2000);
      } else {
        soundSynth.playTactileClick();
      }
    } finally {
      setIsSavingQuickKey(false);
    }
  };

  const quickPrompts = isAr
    ? [
        'حاسس بكسل ومقاومة ومش قادر أبدأ 🥱',
        'طاقتي منخفضة وعاوز أنجز الأهم فقط 🛡️',
        'عندي تشتت شديد بسبب السوشيال ميديا 🌊',
        'ساعدني أقسم وقت يومي بدون إرهاق 🎯',
      ]
    : [
        'Feeling lazy and resisting to start 🥱',
        'My energy is low, keep only bare minimum 🛡️',
        'Distracted by social media loops 🌊',
        'Help me plan today effortlessly 🎯',
      ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[100] flex items-center justify-center p-3.5 sm:p-4 animate-fade-in"
    >
      {/* Backdrop - Click outside to close */}
      <div
        className="fixed inset-0 bg-plum-deep/75 backdrop-blur-sm cursor-pointer"
        onClick={() => {
          soundSynth.playTactileClick();
          haptic.vibrateLight();
          onClose();
        }}
      />
      <div className="relative z-10 w-full max-w-2xl max-h-[88dvh] bg-opaline-canvas dark:bg-zinc-950 rounded-3xl border border-plum-border dark:border-white/10 flex flex-col overflow-hidden shadow-2xl animate-scale-in">

        {/* Header */}
        <div className="p-4 sm:p-5 plum-cockpit border-b border-white/10 flex items-center justify-between text-white shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-solar-gold/20 text-solar-gold border border-solar-gold/35">
              <Compass className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base sm:text-lg font-bold text-white">
                  {isAr ? 'المرشد السلوكي والاستراتيجي' : 'Behavioral Mindset Guide'}
                </h3>
                <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${
                  hasApiKey
                    ? 'bg-emerald-jewel/35 text-emerald-mist border-emerald-mist/35'
                    : 'bg-white/10 text-plum-soft border-white/20'
                }`}>
                  {hasApiKey ? (isAr ? '● Gemini 2.0 متصل' : '● Gemini Connected') : (isAr ? 'تحليل محلي مدمج' : 'Offline Heuristics')}
                </span>
              </div>
              <p className="text-xs text-plum-soft/90">
                {isAr ? 'يفهم سياقك، يفكك مهامك الصعبة، ويجعل التزامك سهلاً للغاية' : 'Learns your patterns and removes friction'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setShowQuickKeyInput(!showQuickKeyInput)}
              className={`touch-target min-w-11 min-h-11 flex items-center justify-center p-2 rounded-xl transition-colors cursor-pointer ${
                hasApiKey
                  ? 'text-emerald-mist bg-emerald-jewel/30 hover:bg-emerald-jewel/45'
                  : 'text-solar-gold bg-solar-gold/20 hover:bg-solar-gold/30'
              }`}
              title={isAr ? 'ربط مفتاح الذكاء الاصطناعي السريع' : 'Quick AI API Setup'}
              aria-label={isAr ? 'ربط مفتاح الذكاء الاصطناعي السريع' : 'Quick AI API Setup'}
            >
              <Key className="w-4 h-4" />
            </button>

            {onOpenSettings && (
              <button
                onClick={onOpenSettings}
                className="touch-target min-w-11 min-h-11 flex items-center justify-center p-2 rounded-xl text-plum-soft hover:text-white bg-white/10 hover:bg-white/20 transition-colors cursor-pointer"
                title={isAr ? 'إعدادات مفتاح الـ API' : 'AI API Settings'}
                aria-label={isAr ? 'إعدادات مفتاح الـ API' : 'AI API Settings'}
              >
                <Settings className="w-4 h-4" />
              </button>
            )}

            <button
              onClick={onClose}
              aria-label={isAr ? 'إغلاق' : 'Close'}
              className="touch-target min-w-11 min-h-11 flex items-center justify-center p-2 rounded-full bg-white/10 hover:bg-white/20 text-plum-soft hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Quick API Key Collapsible Bar */}
        {showQuickKeyInput && (
          <div className="p-3.5 bg-plum-soft/80 dark:bg-plum-royal/20 border-b border-plum-border dark:border-white/10 space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="font-bold text-plum-deep dark:text-white flex items-center gap-1.5">
                <Key className="w-3.5 h-3.5 text-plum-royal dark:text-solar-gold" />
                <span>ربط مفتاح Gemini API المجاني:</span>
              </span>
              <a
                href="https://aistudio.google.com/app/apikey"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[11px] text-plum-royal dark:text-solar-gold font-bold hover:underline"
              >
                احصل على مفتاح مجاني من Google ↗
              </a>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="password"
                value={quickApiKey}
                onChange={(e) => {
                  setQuickApiKey(e.target.value);
                  setQuickKeySuccess(null);
                }}
                placeholder="AIzaSy... الصق مفتاح الـ API هنا"
                className="flex-1 min-h-[44px] px-3 py-1.5 rounded-xl bg-white dark:bg-black/40 border border-plum-border dark:border-white/15 text-xs font-mono focus:outline-none focus:border-plum-royal dark:focus:border-solar-gold"
              />
              <button
                type="button"
                onClick={handleSaveQuickKey}
                disabled={!quickApiKey.trim() || isSavingQuickKey}
                className="min-h-[44px] px-3.5 py-1.5 rounded-xl bg-plum-royal hover:bg-plum-deep dark:bg-solar-gold dark:text-plum-deep dark:hover:bg-solar-gold/90 text-white font-bold text-xs cursor-pointer disabled:opacity-50"
              >
                {isSavingQuickKey ? 'جاري الفحص...' : quickKeySuccess ? 'متصل ✔' : 'حفظ وتفعيل'}
              </button>
            </div>
            {quickKeySuccess && (
              <p className="text-[11px] text-emerald-jewel dark:text-emerald-300 font-bold">تم تفعيل Gemini API بنجاح! يعمل بكامل طاقته الآن.</p>
            )}
          </div>
        )}

        {/* Tab Selector */}
        <div className="flex items-center px-4 pt-2 border-b border-plum-border dark:border-white/10 bg-plum-soft/40 dark:bg-zinc-900/50 gap-2 overflow-x-auto scrollbar-none">
          <button
            onClick={() => {
              soundSynth.playTactileClick();
              setActiveTab('chat');
            }}
            className={`min-h-[44px] py-2 px-3 text-xs font-bold border-b-2 transition-all cursor-pointer flex items-center gap-1.5 shrink-0 ${
              activeTab === 'chat'
                ? 'border-plum-royal text-plum-royal dark:border-solar-gold dark:text-solar-gold bg-opaline-canvas dark:bg-zinc-950 rounded-t-lg shadow-2xs'
                : 'border-transparent text-zinc-600 dark:text-zinc-400 hover:text-plum-royal dark:hover:text-zinc-200'
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            <span>{isAr ? 'محادثة المرشد' : 'Coach Chat'}</span>
          </button>

          <button
            onClick={() => {
              soundSynth.playTactileClick();
              setActiveTab('decisions');
            }}
            className={`min-h-[44px] py-2 px-3 text-xs font-bold border-b-2 transition-all cursor-pointer flex items-center gap-1.5 shrink-0 ${
              activeTab === 'decisions'
                ? 'border-plum-royal text-plum-royal dark:border-solar-gold dark:text-solar-gold bg-opaline-canvas dark:bg-zinc-950 rounded-t-lg shadow-2xs'
                : 'border-transparent text-zinc-600 dark:text-zinc-400 hover:text-plum-royal dark:hover:text-zinc-200'
            }`}
          >
            <Zap className="w-3.5 h-3.5 text-solar-gold-ink dark:text-solar-gold" />
            <span>{isAr ? 'الخيارات المنطقية الذكية' : 'Adaptive Decisions'}</span>
          </button>

          <button
            onClick={() => {
              soundSynth.playTactileClick();
              setActiveTab('deconstruct');
            }}
            className={`min-h-[44px] py-2 px-3 text-xs font-bold border-b-2 transition-all cursor-pointer flex items-center gap-1.5 shrink-0 ${
              activeTab === 'deconstruct'
                ? 'border-plum-royal text-plum-royal dark:border-solar-gold dark:text-solar-gold bg-opaline-canvas dark:bg-zinc-950 rounded-t-lg shadow-2xs'
                : 'border-transparent text-zinc-600 dark:text-zinc-400 hover:text-plum-royal dark:hover:text-zinc-200'
            }`}
          >
            <Split className="w-3.5 h-3.5" />
            <span>{isAr ? 'تفكيك مهمة' : 'Deconstruct'}</span>
          </button>

          <button
            onClick={() => {
              soundSynth.playTactileClick();
              setActiveTab('diagnostics');
            }}
            className={`min-h-[44px] py-2 px-3 text-xs font-bold border-b-2 transition-all cursor-pointer flex items-center gap-1.5 shrink-0 ${
              activeTab === 'diagnostics'
                ? 'border-plum-royal text-plum-royal dark:border-solar-gold dark:text-solar-gold bg-opaline-canvas dark:bg-zinc-950 rounded-t-lg shadow-2xs'
                : 'border-transparent text-zinc-600 dark:text-zinc-400 hover:text-plum-royal dark:hover:text-zinc-200'
            }`}
          >
            <BarChart2 className="w-3.5 h-3.5" />
            <span>{isAr ? 'تشخيص الالتزام' : 'Diagnostics'}</span>
          </button>

          <button
            onClick={() => {
              soundSynth.playTactileClick();
              setActiveTab('dna');
            }}
            className={`min-h-[44px] py-2 px-3 text-xs font-bold border-b-2 transition-all cursor-pointer flex items-center gap-1.5 shrink-0 ${
              activeTab === 'dna'
                ? 'border-plum-royal text-plum-royal dark:border-solar-gold dark:text-solar-gold bg-opaline-canvas dark:bg-zinc-950 rounded-t-lg shadow-2xs'
                : 'border-transparent text-zinc-600 dark:text-zinc-400 hover:text-plum-royal dark:hover:text-zinc-200'
            }`}
          >
            <Dna className="w-3.5 h-3.5 text-plum-royal dark:text-plum-border" />
            <span>{isAr ? 'البصمة السلوكية' : 'Behavioral DNA'}</span>
          </button>
        </div>

        {/* Tab 1: AI Coach Chat */}
        {activeTab === 'chat' && (
          <div className="flex-1 flex flex-col overflow-hidden min-h-[360px]">
            {/* Messages Scroll Area */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3.5">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex items-start gap-2.5 ${
                    msg.sender === 'user' ? 'justify-end' : 'justify-start'
                  }`}
                >
                  {msg.sender === 'assistant' && (
                    <div className="w-7 h-7 rounded-lg bg-plum-royal text-solar-gold flex items-center justify-center shrink-0 mt-1 shadow-xs border border-solar-gold/25">
                      <Brain className="w-3.5 h-3.5" />
                    </div>
                  )}

                  <div
                    className={`max-w-[85%] sm:max-w-[78%] p-3.5 rounded-2xl text-xs leading-relaxed whitespace-pre-wrap ${
                      msg.sender === 'user'
                        ? 'bg-plum-royal text-white rounded-be-xs shadow-sm'
                        : 'opaline-glass text-zinc-900 dark:text-zinc-100 rounded-bs-xs'
                    }`}
                  >
                    <p>{msg.text}</p>
                    <span className={`text-[11px] block mt-1.5 font-mono tabular-nums ${
                      msg.sender === 'user' ? 'text-plum-soft/85 text-end' : 'text-zinc-500 dark:text-zinc-400'
                    }`}>
                      {msg.timestamp}
                    </span>
                  </div>
                </div>
              ))}

              {isTyping && (
                <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400 p-2">
                  <div className="w-2 h-2 rounded-full bg-plum-royal dark:bg-solar-gold animate-bounce" />
                  <div className="w-2 h-2 rounded-full bg-plum-royal dark:bg-solar-gold animate-bounce delay-100" />
                  <div className="w-2 h-2 rounded-full bg-plum-royal dark:bg-solar-gold animate-bounce delay-200" />
                  <span className="text-[11px] font-medium me-1">
                    {isAr ? 'المرشد يحلل سياقك ويكتب...' : 'Coach is analyzing...'}
                  </span>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Quick 1-Tap Prompts */}
            <div className="px-4 py-2 border-t border-plum-border dark:border-white/10 flex items-center gap-1.5 overflow-x-auto no-scrollbar bg-plum-soft/40 dark:bg-zinc-900/50">
              {quickPrompts.map((prompt, idx) => (
                <button
                  key={idx}
                  onClick={() => handleSendMessage(prompt)}
                  className="shrink-0 min-h-[36px] text-[11px] font-medium py-1.5 px-3 rounded-full opaline-glass text-zinc-700 dark:text-zinc-200 hover:border-plum-royal/50 hover:text-plum-royal dark:hover:text-solar-gold transition-colors cursor-pointer active:scale-95"
                >
                  {prompt}
                </button>
              ))}
            </div>

            {/* Input Bar */}
            <div className="p-3 sm:p-4 border-t border-plum-border dark:border-white/10 bg-opaline-canvas dark:bg-zinc-950 flex items-center gap-2">
              <input
                type="text"
                placeholder={isAr ? 'اسأل المرشد.. مثلاً: حاسس بكسل، أو عاوز أبدأ مهمة...' : 'Ask the coach...'}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleSendMessage();
                  }
                }}
                className="flex-1 min-h-[44px] py-2.5 px-4 rounded-xl bg-white dark:bg-zinc-900 border border-plum-border dark:border-white/10 text-xs text-plum-deep dark:text-zinc-100 focus:outline-hidden focus:border-plum-royal dark:focus:border-solar-gold"
              />

              <button
                onClick={() => handleSendMessage()}
                disabled={!inputText.trim() || isTyping}
                aria-label={isAr ? 'إرسال' : 'Send'}
                className="touch-target min-w-11 min-h-11 flex items-center justify-center p-2.5 rounded-xl bg-plum-royal hover:bg-plum-deep dark:bg-solar-gold dark:text-plum-deep dark:hover:bg-solar-gold/90 text-white transition-all disabled:opacity-40 disabled:cursor-not-allowed shadow-md active:scale-95 cursor-pointer"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Tab 2: Adaptive Logical Decisions & Behavior Analysis */}
        {activeTab === 'decisions' && (
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
            <div className="p-4 rounded-2xl bg-solar-gold-soft border border-solar-gold/25 dark:bg-solar-gold/10 space-y-2">
              <div className="flex items-center gap-2 text-solar-gold-ink dark:text-solar-gold font-bold text-xs sm:text-sm">
                <Compass className="w-4 h-4 text-solar-gold-ink dark:text-solar-gold" />
                <span>{isAr ? 'الخيارات والقرارات المنطقية المناسبة ليومك' : 'Adaptive Daily Decisions'}</span>
              </div>
              <p className="text-xs text-zinc-700 dark:text-zinc-200 leading-relaxed font-medium">
                {isAr
                  ? 'يقوم المحرك بفحص سجلات الأيام الماضية، وساعات نومك، ومعدل إنجاز المهام والصلوات، لاقتراح القرارات الأكثر منطقية وملاءمة لطاقتك اليوم.'
                  : 'Analyzes your recent logs, sleep patterns, and completion rates to propose optimal adaptive decisions.'}
              </p>
            </div>

            {/* Analysis Trigger CTA */}
            <div className="text-center py-1">
              <button
                type="button"
                onClick={handleAnalyzeDecisions}
                disabled={isAnalyzingDecisions}
                className="w-full min-h-[44px] py-3 px-5 rounded-2xl bg-plum-royal hover:bg-plum-deep text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md active:scale-98 transition-all cursor-pointer disabled:opacity-50"
              >
                {isAnalyzingDecisions ? (
                  <>
                    <Activity className="w-4 h-4 animate-spin text-white" />
                    <span>{isAr ? 'جاري تحليل سلوكك واستخلاص القرارات المنطقية...' : 'Analyzing behavior...'}</span>
                  </>
                ) : (
                  <>
                    <Compass className="w-4 h-4 text-solar-gold" />
                    <span>{isAr ? 'حلل سلوكي واقترح الخيارات المنطقية لليوم' : 'Analyze My Behavior & Recommend Decisions'}</span>
                  </>
                )}
              </button>
            </div>

            {/* Results Display */}
            {decisionsResult && (
              <div className="space-y-4 animate-scale-in">
                {/* Headline Card */}
                <div className="p-4 rounded-2xl opaline-glass border-2 border-plum-royal/30 dark:border-solar-gold/30 space-y-1">
                  <div className="flex items-center gap-2 text-plum-royal dark:text-solar-gold font-bold text-[11px]">
                    <CheckCircle2 className="w-4 h-4 text-emerald-jewel dark:text-emerald-300" />
                    <span>{isAr ? 'التشخيص العام للحالة التشغيلية:' : 'Operational Diagnosis:'}</span>
                  </div>
                  <h4 className="text-sm sm:text-base font-bold text-plum-deep dark:text-white leading-normal">
                    {decisionsResult.headline}
                  </h4>
                </div>

                {/* Behavioral Observations */}
                {decisionsResult.analysisPoints.length > 0 && (
                  <div className="p-4 rounded-2xl bg-plum-soft border border-plum-border dark:bg-plum-royal/25 dark:border-white/10 space-y-2">
                    <span className="text-xs font-bold text-plum-deep dark:text-white flex items-center gap-1.5">
                      <span>🔍</span>
                      <span>{isAr ? 'ملاحظات سلوكية مستخلصة من أسبوعك الأخير:' : 'Behavioral Observations:'}</span>
                    </span>
                    <ul className="space-y-1.5 text-xs text-zinc-700 dark:text-zinc-200 leading-relaxed pe-2">
                      {decisionsResult.analysisPoints.map((pt, idx) => (
                        <li key={idx} className="flex items-start gap-1.5">
                          <span className="text-plum-royal dark:text-solar-gold font-bold shrink-0">•</span>
                          <span>{pt}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Suggested Logical Adjustments */}
                {decisionsResult.suggestedAdjustments.length > 0 && (
                  <div className="space-y-2">
                    <span className="text-xs font-bold text-plum-deep dark:text-white flex items-center gap-1.5">
                      <span>🎯</span>
                      <span>{isAr ? 'القرارات والتعديلات المنطقية الموصى بها:' : 'Recommended Decisions:'}</span>
                    </span>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {decisionsResult.suggestedAdjustments.map((adj, idx) => (
                        <div
                          key={idx}
                          className="p-3.5 rounded-2xl opaline-glass space-y-1.5 flex flex-col justify-between"
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-plum-deep dark:text-white leading-normal">
                                {adj.title}
                              </span>
                              <span className="text-[11px] font-bold px-1.5 py-0.5 rounded-md bg-plum-soft dark:bg-plum-royal/35 text-plum-royal dark:text-plum-border shrink-0">
                                {adj.actionType}
                              </span>
                            </div>
                            <p className="text-[11px] text-zinc-600 dark:text-zinc-400 leading-relaxed mt-1">
                              {adj.actionText}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Tab 3: Task Deconstructor */}
        {activeTab === 'deconstruct' && (
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
            <div className="p-4 rounded-2xl bg-plum-soft border border-plum-border dark:bg-plum-royal/25 dark:border-white/10 space-y-2">
              <div className="flex items-center gap-2 text-plum-royal dark:text-plum-border font-bold text-xs">
                <Split className="w-4 h-4 text-plum-royal dark:text-plum-border" />
                <span>{isAr ? 'مفكك المهام الذري (Atomic Task Deconstructor)' : 'Atomic Task Deconstructor'}</span>
              </div>
              <p className="text-xs text-zinc-700 dark:text-zinc-200 leading-relaxed">
                {isAr
                  ? 'أي مهمة تشعر أنها ثقيلة، يفككها الذكاء الاصطناعي إلى 3 خطوات متسلسلة مدتها 3 إلى 10 دقائق فقط، لتزيل أي خوف أو ارتباك من عقلك الباطن فوراً!'
                  : 'Break down daunting tasks into 3 microscopic steps (3-10 minutes each) that eliminate procrastination.'}
              </p>
            </div>

            <div className="space-y-3">
              <label className="text-xs font-bold text-zinc-700 dark:text-zinc-300 block">
                {isAr ? 'ما هي المهمة التي تؤجلها أو تشعر بثقلها؟' : 'What task are you putting off?'}
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  placeholder={isAr ? 'مثلاً: إنهاء التقرير المالي، كتابة الـ API، أو تنظيف الغرفة...' : 'e.g., Finish report, build API endpoint...'}
                  value={taskToDeconstruct}
                  onChange={(e) => setTaskToDeconstruct(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleDeconstruct();
                  }}
                  className="flex-1 min-h-[44px] py-2.5 px-3.5 rounded-xl bg-white dark:bg-zinc-900 border border-plum-border dark:border-white/10 text-xs text-plum-deep dark:text-zinc-100 focus:outline-hidden focus:border-plum-royal dark:focus:border-solar-gold"
                />

                <button
                  onClick={handleDeconstruct}
                  disabled={!taskToDeconstruct.trim() || isDeconstructing}
                  className="min-h-[44px] py-2.5 px-4 rounded-xl bg-plum-royal hover:bg-plum-deep dark:bg-solar-gold dark:text-plum-deep dark:hover:bg-solar-gold/90 text-white font-bold text-xs flex items-center gap-1.5 transition-all shadow-md disabled:opacity-40 cursor-pointer shrink-0"
                >
                  <Split className="w-3.5 h-3.5" />
                  <span>{isDeconstructing ? (isAr ? 'جاري التفكيك...' : 'Deconstructing...') : (isAr ? 'فكك المهمة' : 'Deconstruct')}</span>
                </button>
              </div>
            </div>

            {deconstructedSteps.length > 0 && (
              <div className="space-y-3 pt-3 border-t border-plum-border dark:border-white/10 animate-fade-in">
                <span className="text-xs font-bold text-plum-deep dark:text-zinc-200 block">
                  {isAr ? 'الخطوات المجهرية المقترحة (ابدأ بالخطوة 1 فقط):' : 'Proposed atomic steps (start with Step 1 only):'}
                </span>

                <div className="space-y-2">
                  {deconstructedSteps.map((step, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-xl opaline-glass flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="w-6 h-6 rounded-full bg-plum-soft dark:bg-plum-royal/35 text-plum-royal dark:text-plum-border font-bold font-mono tabular-nums text-[11px] flex items-center justify-center shrink-0">
                          {idx + 1}
                        </span>
                        <span className="font-medium text-plum-deep dark:text-zinc-200">
                          {step.title}
                        </span>
                      </div>

                      <span className="text-[11px] font-mono font-bold tabular-nums px-2 py-0.5 rounded-md bg-plum-soft/60 dark:bg-zinc-800 text-plum-royal dark:text-zinc-300 shrink-0 border border-plum-border dark:border-white/10">
                        {step.durationMin} {isAr ? 'د' : 'min'}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="pt-2 flex items-center justify-between gap-2">
                  <button
                    onClick={handleAddStepsToWorkday}
                    className="min-h-[44px] py-2.5 px-4 rounded-xl bg-emerald-jewel hover:bg-emerald-jewel/90 text-white font-bold text-xs flex items-center gap-1.5 transition-all shadow-md cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{isAr ? 'إضافة الخطوات لجدول مهام اليوم' : 'Add to today tasks'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tab 3: Habit Diagnostics */}
        {activeTab === 'diagnostics' && (
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
            <div className="p-4 rounded-2xl bg-solar-gold-soft border border-solar-gold/25 dark:bg-solar-gold/10 space-y-2">
              <div className="flex items-center gap-2 text-solar-gold-ink dark:text-solar-gold font-bold text-xs">
                <BarChart2 className="w-4 h-4 text-solar-gold-ink dark:text-solar-gold" />
                <span>{isAr ? 'تحليل صعوبة الالتزام واكتشاف العقبات' : 'Commitment Diagnostics & Habit Analysis'}</span>
              </div>
              <p className="text-xs text-zinc-700 dark:text-zinc-200 leading-relaxed">
                {isAr
                  ? 'يقوم النظام بمراجعة سجلاتك ومحطاتك غير المكتملة في الأيام السابقة ليخبرك بالسبب الواقعي الذي جعل الالتزام صعباً عليك، ويقترح تعديلاً بسيطاً جداً.'
                  : 'Scans your recent completion logs to diagnose why friction was high and gives an actionable fix.'}
              </p>
            </div>

            <div className="text-center py-2">
              <button
                onClick={handleDiagnose}
                disabled={isDiagnosing}
                className="min-h-[44px] py-3 px-6 rounded-xl bg-solar-gold hover:bg-solar-gold/90 text-plum-deep font-bold text-xs flex items-center justify-center gap-2 mx-auto shadow-md active:scale-95 transition-all cursor-pointer"
              >
                <Activity className="w-4 h-4 text-plum-deep" />
                <span>{isDiagnosing ? (isAr ? 'جاري قراءة وتحليل السجلات...' : 'Analyzing logs...') : (isAr ? 'تشخيص أسباب صعوبة الالتزام' : 'Diagnose My Patterns')}</span>
              </button>
            </div>

            {diagnosticsText && (
              <div className="p-4 sm:p-5 rounded-2xl opaline-glass space-y-3 animate-fade-in">
                <h4 className="text-xs font-bold text-plum-deep dark:text-zinc-200 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-jewel dark:text-emerald-300" />
                  {isAr ? 'نتيجة التشخيص والتوصيات:' : 'Diagnostic Results & Recommendations:'}
                </h4>
                <div className="text-xs text-zinc-700 dark:text-zinc-300 whitespace-pre-wrap leading-relaxed">
                  {diagnosticsText}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tab 4: Behavioral DNA & Pattern Learning ("بصمتك السلوكية") */}
        {activeTab === 'dna' && (
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
            {/* Header intro */}
            <div className="p-4 rounded-2xl bg-plum-soft border border-plum-border dark:bg-plum-royal/25 dark:border-white/10 space-y-1.5">
              <div className="flex items-center gap-2 text-plum-royal dark:text-plum-border font-bold text-xs">
                <Dna className="w-4 h-4 text-plum-royal dark:text-plum-border" />
                <span>{isAr ? 'البصمة السلوكية الفردية (Behavioral DNA)' : 'Personal Behavioral DNA'}</span>
              </div>
              <p className="text-xs text-zinc-700 dark:text-zinc-200 leading-relaxed">
                {isAr
                  ? 'يتعلم النظام تلقائياً من عاداتك الحقيقية المسجلة محلياً، ويستخرج توقيتات ذروة طاقتك، ومدة الجلسة الأنسب لطبيعتك دون أي افتراضات مسبقة.'
                  : 'The system learns automatically from your real local logs to extract peak hours and optimal focus duration.'}
              </p>
            </div>

            {/* 4 Metric Highlight Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {/* Peak Hours */}
              <div className="p-3.5 rounded-2xl opaline-glass space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-zinc-600 dark:text-zinc-400 flex items-center gap-1.5">
                    <Zap className="w-3.5 h-3.5 text-plum-royal dark:text-plum-border" />
                    <span>{isAr ? 'ساعات ذروة التركيز' : 'Peak Focus Window'}</span>
                  </span>
                  <span className="text-[11px] font-bold tabular-nums px-1.5 py-0.5 rounded bg-plum-soft dark:bg-plum-royal/30 text-plum-royal dark:text-plum-border border border-plum-border dark:border-white/10">
                    {userDNA?.completionRatePct || 85}% {isAr ? 'إتمام' : 'rate'}
                  </span>
                </div>
                <div className="text-sm font-mono font-bold tabular-nums text-plum-deep dark:text-zinc-100">
                  {userDNA?.peakFocusHourStart || 9}:00 ص - {userDNA?.peakFocusHourEnd || 12}:00 م
                </div>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  {isAr ? 'أعلى نافذة تنجز فيها مهامك الصعبة دون تسويف' : 'Best time for your hardest tasks'}
                </p>
              </div>

              {/* Optimal Sprint */}
              <div className="p-3.5 rounded-2xl opaline-glass space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-zinc-600 dark:text-zinc-400 flex items-center gap-1.5">
                    <Zap className="w-3.5 h-3.5 text-solar-gold-ink dark:text-solar-gold" />
                    <span>{isAr ? 'الجلسة الذهبية المقترحة' : 'Optimal Sprint'}</span>
                  </span>
                  <span className="text-[11px] font-bold px-1.5 py-0.5 rounded bg-solar-gold-soft dark:bg-solar-gold/15 text-solar-gold-ink dark:text-solar-gold border border-solar-gold/25">
                    {isAr ? 'مُقترح لك' : 'Optimal'}
                  </span>
                </div>
                <div className="text-sm font-mono font-bold tabular-nums text-plum-deep dark:text-zinc-100">
                  {userDNA?.optimalSprintMinutes || 20} {isAr ? 'دقيقة تركيز صافي' : 'minutes focus'}
                </div>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  {isAr ? 'المدة الواقعية التي تنهيها بنجاح دون إجهاد ذهني' : 'Frictionless sprint duration'}
                </p>
              </div>

              {/* Sleep Multiplier */}
              <div className="p-3.5 rounded-2xl opaline-glass space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-zinc-600 dark:text-zinc-400 flex items-center gap-1.5">
                    <Moon className="w-3.5 h-3.5 text-plum-royal dark:text-plum-border" />
                    <span>{isAr ? 'معامل أثر النوم على الإنجاز' : 'Sleep Multiplier'}</span>
                  </span>
                  <span className="text-[11px] font-bold tabular-nums px-1.5 py-0.5 rounded bg-plum-soft dark:bg-plum-royal/30 text-plum-royal dark:text-plum-border border border-plum-border dark:border-white/10">
                    {userDNA?.averageSleepDuration || 7} {isAr ? 'ساعات' : 'hrs avg'}
                  </span>
                </div>
                <div className="text-sm font-mono font-bold tabular-nums text-emerald-jewel dark:text-emerald-300">
                  +{Math.round(((userDNA?.sleepProductivityMultiplier || 1.35) - 1) * 100)}% {isAr ? 'زيادة كفاءة' : 'efficiency'}
                </div>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  {isAr ? 'في الأيام التي تنام فيها جيداً يرتفع إنجازك تلقائياً' : 'Productivity boosts after 7+ hrs sleep'}
                </p>
              </div>

              {/* Best Prayer Window */}
              <div className="p-3.5 rounded-2xl opaline-glass space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-zinc-600 dark:text-zinc-400 flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5 text-emerald-jewel dark:text-emerald-300" />
                    <span>{isAr ? 'نافذة البركة الصباحية' : 'Blessing Window'}</span>
                  </span>
                  <span className="text-[11px] font-bold px-1.5 py-0.5 rounded bg-emerald-mist dark:bg-emerald-jewel/20 text-emerald-jewel dark:text-emerald-300 border border-emerald-jewel/20">
                    {isAr ? 'صفاء ذهني' : 'Calm'}
                  </span>
                </div>
                <div className="text-sm font-mono font-bold tabular-nums text-plum-deep dark:text-zinc-100">
                  {userDNA?.bestPrayerTimeWindow || '05:30 ص - 07:00 ص'}
                </div>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  {isAr ? 'التوقيت الأصفى لسورة البقرة والأذكار قبل زحام اليوم' : 'Ideal time for Quran & morning adhkar'}
                </p>
              </div>
            </div>

            {/* Key Insights List */}
            {userDNA?.keyInsights && userDNA.keyInsights.length > 0 && (
              <div className="space-y-2 pt-1">
                <h4 className="text-xs font-bold text-plum-deep dark:text-zinc-200 flex items-center gap-1.5">
                  <Brain className="w-3.5 h-3.5 text-plum-royal dark:text-solar-gold" />
                  <span>{isAr ? 'ملاحظات وتوصيات مستخلصة من وتيرتك:' : 'Learned Habits & Insights:'}</span>
                </h4>
                <div className="space-y-1.5">
                  {userDNA.keyInsights.map((insight, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-xl opaline-glass text-xs text-zinc-700 dark:text-zinc-300 leading-relaxed [&_strong]:font-bold [&_strong]:text-plum-royal dark:[&_strong]:text-solar-gold"
                      dangerouslySetInnerHTML={{
                        __html: renderInsightHtml(insight),
                      }}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* AI Report Button */}
            <div className="pt-2 text-center">
              <button
                type="button"
                onClick={handleGenerateDnaReport}
                disabled={isGeneratingDnaReport}
                className="min-h-[44px] py-3 px-6 rounded-xl bg-plum-royal hover:bg-plum-deep text-white font-bold text-xs flex items-center justify-center gap-2 mx-auto shadow-md active:scale-95 transition-all cursor-pointer disabled:opacity-50"
              >
                <Brain className="w-4 h-4 text-solar-gold" />
                <span>
                  {isGeneratingDnaReport
                    ? (isAr ? 'جاري استخراج التقرير بالذكاء الاصطناعي...' : 'Generating AI report...')
                    : (isAr ? 'تحليل متقدم للبصمة السلوكية' : 'Generate Behavioral Persona Report')}
                </span>
              </button>
            </div>

            {/* AI Report Text Output */}
            {dnaReportText && (
              <div className="p-4 sm:p-5 rounded-2xl opaline-glass border border-plum-border dark:border-white/15 space-y-3 animate-fade-in">
                <div className="flex items-center gap-2 text-plum-royal dark:text-plum-border font-bold text-xs border-b border-plum-border dark:border-white/10 pb-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-jewel dark:text-emerald-300" />
                  <span>{isAr ? 'التقرير السلوكي الشخصي المعمق:' : 'Deep Behavioral Persona Analysis:'}</span>
                </div>
                <div className="text-xs text-zinc-700 dark:text-zinc-300 whitespace-pre-wrap leading-relaxed space-y-2">
                  {dnaReportText}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
