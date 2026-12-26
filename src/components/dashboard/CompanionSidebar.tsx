import React, { useState } from 'react';
import {
  Target,
  Zap,
  CheckCircle,
  Volume2,
  VolumeX,
  CloudRain,
  Radio,
  Clock,
  ChevronRight,
  Headphones,
  Trophy,
} from 'lucide-react';
import type { Goal, DailyLog, BufferItem, UserState } from '../../types';
import { HabitConsistencyRadar } from './HabitConsistencyRadar';
import { soundSynth } from '../../services/soundSynthesizer';
import { haptic } from '../../services/vibrationService';
import { db } from '../../db/db';
import { useTranslation } from '../../i18n/LanguageContext';

interface CompanionSidebarProps {
  dailyLogs: DailyLog[];
  todayDate: string;
  userState: UserState | undefined;
  todayLog: DailyLog | undefined;
  goals: Goal[];
  bufferItems: BufferItem[];
  onOpenGoalsModal: () => void;
  onOpenBufferModal: () => void;
  onOpenArchiveModal?: () => void;
  onOpenEvaluationModal?: () => void;
}

export const CompanionSidebar: React.FC<CompanionSidebarProps> = ({
  dailyLogs,
  todayDate,
  userState,
  todayLog,
  goals,
  bufferItems,
  onOpenGoalsModal,
  onOpenBufferModal,
  onOpenArchiveModal,
  onOpenEvaluationModal,
}) => {
  const { language } = useTranslation();
  const isAr = language === 'ar';

  const [ambientSound, setAmbientSound] = useState<('none' | 'brown' | 'rain' | 'alpha' | 'theta')>('none');
  const [volume, setVolume] = useState(0.5);

  // Find the selected anchor micro-step from all goals
  const selectedAnchorId = todayLog?.selectedAnchorMicroStepId;
  let activeAnchorStep: { goalTitle: string; title: string; durationMin: number; completed: boolean; goalId: string; stepId: string } | null = null;

  for (const g of goals) {
    const step = g.microSteps.find((s) => s.id === selectedAnchorId || s.isTodayAnchor);
    if (step) {
      activeAnchorStep = {
        goalTitle: g.title,
        title: step.title,
        durationMin: step.durationMin,
        completed: step.completed,
        goalId: g.id,
        stepId: step.id,
      };
      break;
    }
  }

  // Toggle anchor completion
  const handleToggleAnchor = async () => {
    if (!activeAnchorStep) return;
    soundSynth.playTactileClick();
    haptic.vibrateLight();

    const goal = await db.goals.get(activeAnchorStep.goalId);
    if (!goal) return;

    const updated = goal.microSteps.map((s) =>
      s.id === activeAnchorStep?.stepId ? { ...s, completed: !s.completed } : s
    );

    await db.goals.update(activeAnchorStep.goalId, { microSteps: updated });
  };

  // Toggle ambient sound directly from sidebar
  const handleSetAmbient = (type: 'none' | 'brown' | 'rain' | 'alpha' | 'theta') => {
    soundSynth.playTactileClick();
    setAmbientSound(type);
    if (type === 'none') {
      soundSynth.stopAmbient();
    } else {
      soundSynth.startAmbient(type, volume);
    }
  };

  const handleVolumeChange = (newVol: number) => {
    setVolume(newVol);
    if (ambientSound !== 'none') {
      soundSynth.startAmbient(ambientSound, newVol);
    }
  };

  const pendingBufferCount = bufferItems.filter((i) => i.status === 'pending').length;
  const tomorrowAnchor = localStorage.getItem('midmar_tomorrow_anchor');

  return (
    <aside className="space-y-4 transition-colors">
      {/* 1. 7-Day Multi-Station Consistency Matrix */}
      <HabitConsistencyRadar
        dailyLogs={dailyLogs}
        todayDate={todayDate}
        streakDays={userState?.streakDays || 0}
        streakShields={userState?.streakShields || 0}
        totalPoints={userState?.totalPoints || 0}
        onOpenArchiveModal={onOpenArchiveModal}
      />

      {/* Quick LifeOS Evaluation & Scorecard Launcher */}
      {onOpenEvaluationModal && (
        <button
          type="button"
          onClick={() => {
            soundSynth.playTactileClick();
            haptic.vibrateLight();
            onOpenEvaluationModal();
          }}
          className="min-h-[48px] w-full py-3 px-4 rounded-[24px] plum-cockpit hover:brightness-105 text-white text-xs font-bold flex items-center justify-between transition-all active:scale-[0.98] cursor-pointer group"
        >
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-xl bg-solar-gold/20 border border-solar-gold/35 text-solar-gold group-hover:scale-105 transition-transform">
              <Trophy className="w-4 h-4" />
            </div>
            <span>{isAr ? 'لوحة التقييم الدوري والتحفيز 📊' : 'Evaluation & Scorecard 📊'}</span>
          </div>
          <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-white/15 text-solar-gold-soft border border-white/15">
            {isAr ? 'حصادك' : 'Report'}
          </span>
        </button>
      )}

      {/* 2. Today's Strategic Anchor Micro-Step */}
      <div className="p-4 sm:p-5 rounded-[24px] opaline-glass space-y-3.5 transition-colors">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-2xl bg-plum-royal text-solar-gold dark:bg-solar-gold/20 dark:text-solar-gold shadow-2xs shrink-0">
              <Zap className="w-4 h-4 fill-current" />
            </div>
            <h4 className="text-xs font-bold text-plum-deep dark:text-white">
              {isAr ? 'مرساة اليوم غير القابلة للتفاوض' : 'Today’s Non-Negotiable Anchor'}
            </h4>
          </div>

          <button
            type="button"
            onClick={() => {
              soundSynth.playTactileClick();
              haptic.vibrateLight();
              onOpenGoalsModal();
            }}
            className="touch-target-y text-[11px] px-2.5 py-1 rounded-full bg-emerald-mist hover:bg-emerald-mist/80 dark:bg-emerald-jewel/25 dark:hover:bg-emerald-jewel/35 text-emerald-jewel dark:text-emerald-mist font-bold border border-emerald-jewel/25 active:scale-95 transition-all cursor-pointer shrink-0"
          >
            {isAr ? 'تغيير' : 'Change'}
          </button>
        </div>

        {activeAnchorStep ? (
          <button
            type="button"
            onClick={handleToggleAnchor}
            className={`min-h-[52px] w-full p-3.5 rounded-2xl border flex items-center justify-between gap-3 cursor-pointer text-start transition-all active:scale-[0.98] ${
              activeAnchorStep.completed
                ? 'bg-emerald-mist dark:bg-emerald-jewel/25 text-plum-deep dark:text-emerald-mist border-emerald-jewel/35 shadow-2xs'
                : 'bg-plum-soft/55 dark:bg-white/5 border-plum-border dark:border-white/10 hover:bg-plum-soft dark:hover:bg-white/10'
            }`}
          >
            <div className="space-y-0.5 min-w-0">
              <span className={`text-xs font-bold block truncate ${
                activeAnchorStep.completed ? 'line-through text-plum-deep/65 dark:text-emerald-mist/75' : 'text-plum-deep dark:text-white'
              }`}>
                {activeAnchorStep.title}
              </span>
              <span className={`text-[11px] font-medium block truncate tabular-nums ${
                activeAnchorStep.completed ? 'text-emerald-jewel dark:text-emerald-mist/90' : 'text-zinc-600 dark:text-zinc-400'
              }`}>
                {activeAnchorStep.goalTitle} • <bdi dir="ltr">{activeAnchorStep.durationMin}</bdi> {isAr ? 'دقيقة' : 'min'}
              </span>
            </div>

            <div className={`w-6 h-6 rounded-xl border flex items-center justify-center shrink-0 transition-colors ${
              activeAnchorStep.completed
                ? 'bg-emerald-jewel border-emerald-jewel text-white'
                : 'border-plum-royal/30 dark:border-zinc-600 bg-white dark:bg-zinc-900'
            }`}>
              {activeAnchorStep.completed && <CheckCircle className="w-4 h-4 stroke-[2.5]" />}
            </div>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              soundSynth.playTactileClick();
              haptic.vibrateLight();
              onOpenGoalsModal();
            }}
            className="min-h-[48px] w-full p-3.5 rounded-2xl bg-emerald-mist/50 dark:bg-emerald-jewel/15 border border-dashed border-emerald-jewel/40 hover:bg-emerald-mist/80 dark:hover:bg-emerald-jewel/25 text-center cursor-pointer transition-all active:scale-[0.98]"
          >
            <span className="text-xs text-emerald-jewel dark:text-emerald-mist font-bold block">
              {isAr ? '+ اختر خطوة مجهرية كمرساة لليوم' : '+ Select today’s non-negotiable step'}
            </span>
          </button>
        )}

        {tomorrowAnchor && (
          <button
            type="button"
            onClick={() => {
              soundSynth.playTactileClick();
              haptic.vibrateLight();
              onOpenGoalsModal();
            }}
            className="touch-target-y w-full pt-2.5 border-t border-plum-border/60 dark:border-white/10 flex items-center justify-between text-[11px] text-plum-deep dark:text-zinc-200 font-medium cursor-pointer hover:opacity-80"
          >
            <span>⚓ {isAr ? 'مرساة صباح الغد:' : 'Tomorrow Anchor:'}</span>
            <span className="font-bold truncate max-w-[160px] px-2 py-0.5 rounded-lg bg-solar-gold-soft dark:bg-solar-gold/20 text-solar-gold-ink dark:text-solar-gold">{tomorrowAnchor}</span>
          </button>
        )}
      </div>

      {/* 3. Focus Sound Synthesizer Deck (Web Audio API) */}
      <div className="p-4 sm:p-5 rounded-[24px] opaline-glass bg-plum-soft/45 dark:bg-plum-deep/65 border border-plum-border dark:border-white/10 space-y-3.5 transition-colors">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-2xl bg-plum-royal text-plum-soft dark:bg-plum-soft/15 dark:text-plum-soft shadow-2xs shrink-0">
              <Headphones className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-plum-deep dark:text-white">
                {isAr ? 'مولد الأصوات وموجات التركيز' : 'Procedural Sound Synthesizer'}
              </h4>
              <span className="text-[11px] font-medium text-plum-royal/75 dark:text-zinc-300">Web Audio API • Binaural Beats</span>
            </div>
          </div>

          {ambientSound !== 'none' && (
            <div className="flex items-center gap-0.5 px-2 py-1 rounded-full bg-plum-royal dark:bg-plum-deep border border-solar-gold/30">
              <span className="w-1 h-3 rounded-full bg-solar-gold animate-pulse" />
              <span className="w-1 h-4 rounded-full bg-emerald-mist animate-pulse delay-75" />
              <span className="w-1 h-2 rounded-full bg-plum-soft animate-pulse delay-150" />
            </div>
          )}
        </div>

        {/* Ambient Sound Options (Opaline Plum & Solar Gold pills) */}
        <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5 text-xs font-medium">
          <button
            type="button"
            onClick={() => handleSetAmbient('brown')}
            className={`min-h-[44px] py-2 px-1.5 rounded-xl border flex items-center justify-center gap-1 cursor-pointer transition-all active:scale-95 ${
              ambientSound === 'brown'
                ? 'bg-plum-royal dark:bg-solar-gold border-plum-royal dark:border-solar-gold text-white dark:text-plum-deep shadow-xs font-bold'
                : 'bg-white/80 dark:bg-white/5 border-plum-border/80 dark:border-white/10 text-plum-deep dark:text-zinc-200 hover:bg-plum-soft dark:hover:bg-white/10'
            }`}
          >
            <Radio className="w-3 h-3" />
            <span className="text-[11px]">Brown</span>
          </button>

          <button
            type="button"
            onClick={() => handleSetAmbient('rain')}
            className={`min-h-[44px] py-2 px-1.5 rounded-xl border flex items-center justify-center gap-1 cursor-pointer transition-all active:scale-95 ${
              ambientSound === 'rain'
                ? 'bg-plum-royal dark:bg-solar-gold border-plum-royal dark:border-solar-gold text-white dark:text-plum-deep shadow-xs font-bold'
                : 'bg-white/80 dark:bg-white/5 border-plum-border/80 dark:border-white/10 text-plum-deep dark:text-zinc-200 hover:bg-plum-soft dark:hover:bg-white/10'
            }`}
          >
            <CloudRain className="w-3 h-3" />
            <span className="text-[11px]">Rain</span>
          </button>

          <button
            type="button"
            onClick={() => handleSetAmbient('alpha')}
            className={`min-h-[44px] py-2 px-1.5 rounded-xl border flex items-center justify-center gap-1 cursor-pointer transition-all active:scale-95 ${
              ambientSound === 'alpha'
                ? 'bg-plum-royal dark:bg-solar-gold border-plum-royal dark:border-solar-gold text-white dark:text-plum-deep shadow-xs font-bold'
                : 'bg-white/80 dark:bg-white/5 border-plum-border/80 dark:border-white/10 text-plum-deep dark:text-zinc-200 hover:bg-plum-soft dark:hover:bg-white/10'
            }`}
          >
            <Radio className="w-3 h-3" />
            <span className="text-[11px]">Alpha</span>
          </button>

          <button
            type="button"
            onClick={() => handleSetAmbient('theta')}
            className={`min-h-[44px] py-2 px-1.5 rounded-xl border flex items-center justify-center gap-1 cursor-pointer transition-all active:scale-95 ${
              ambientSound === 'theta'
                ? 'bg-emerald-jewel dark:bg-emerald-mist border-emerald-jewel dark:border-emerald-mist text-white dark:text-plum-deep shadow-xs font-bold'
                : 'bg-white/80 dark:bg-white/5 border-plum-border/80 dark:border-white/10 text-plum-deep dark:text-zinc-200 hover:bg-plum-soft dark:hover:bg-white/10'
            }`}
          >
            <Radio className="w-3 h-3" />
            <span className="text-[11px]">Theta</span>
          </button>

          <button
            type="button"
            onClick={() => handleSetAmbient('none')}
            className={`min-h-[44px] py-2 px-1.5 rounded-xl border flex items-center justify-center gap-1 cursor-pointer transition-all active:scale-95 ${
              ambientSound === 'none'
                ? 'bg-plum-deep dark:bg-white/15 border-plum-deep dark:border-white/20 text-white font-bold'
                : 'bg-white/80 dark:bg-white/5 border-plum-border/80 dark:border-white/10 text-zinc-600 dark:text-zinc-400 hover:bg-white dark:hover:bg-white/10'
            }`}
          >
            <VolumeX className="w-3 h-3" />
            <span className="text-[11px]">{isAr ? 'كتم' : 'Mute'}</span>
          </button>
        </div>

        {/* Volume Slider */}
        <div className="flex items-center gap-2.5 pt-1 bg-white/85 dark:bg-white/5 px-3 py-2 rounded-2xl border border-plum-border/80 dark:border-white/10">
          <button
            type="button"
            onClick={() => handleSetAmbient('none')}
            aria-label={isAr ? 'كتم الصوت' : 'Mute'}
            className="touch-target text-plum-royal dark:text-plum-soft shrink-0 cursor-pointer hover:scale-110 transition-transform"
            title={isAr ? 'كتم الصوت' : 'Mute'}
          >
            <Volume2 className="w-3.5 h-3.5" />
          </button>
          <input
            type="range"
            min={0.1}
            max={1}
            step={0.05}
            value={volume}
            aria-label={isAr ? 'مستوى الصوت' : 'Volume level'}
            onChange={(e) => handleVolumeChange(parseFloat(e.target.value))}
            className="w-full accent-plum-royal dark:accent-solar-gold h-1.5 bg-plum-soft dark:bg-zinc-800 rounded-lg cursor-pointer"
          />
          <span className="text-[11px] font-mono font-bold tabular-nums text-plum-deep dark:text-plum-soft w-9 text-end">
            <bdi dir="ltr">{Math.round(volume * 100)}%</bdi>
          </span>
        </div>
      </div>

      {/* 4. Goals Velocity Quick Preview */}
      <div className="p-4 sm:p-5 rounded-[24px] opaline-glass space-y-3.5 transition-colors">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-2xl bg-emerald-jewel text-white dark:bg-emerald-jewel/35 dark:text-emerald-mist shadow-2xs shrink-0">
              <Target className="w-4 h-4" />
            </div>
            <h4 className="text-xs font-bold text-plum-deep dark:text-white">
              {isAr ? 'سرعة الأهداف الكبرى' : 'Active Goal Velocity'}
            </h4>
          </div>

          <button
            type="button"
            onClick={() => {
              soundSynth.playTactileClick();
              haptic.vibrateLight();
              onOpenGoalsModal();
            }}
            className="touch-target-y text-[11px] px-2.5 py-1 rounded-full bg-emerald-mist hover:bg-emerald-mist/80 dark:bg-emerald-jewel/25 dark:hover:bg-emerald-jewel/35 text-emerald-jewel dark:text-emerald-mist flex items-center gap-0.5 cursor-pointer font-bold active:scale-95 transition-all shrink-0"
          >
            <span>{isAr ? 'عرض الكل' : 'View All'}</span>
            <ChevronRight className="w-3 h-3 rtl:-scale-x-100" />
          </button>
        </div>

        <div className="space-y-2">
          {goals.slice(0, 3).map((g) => {
            const pct = Math.min(100, Math.round((g.currentValue / g.targetValue) * 100));
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => {
                  soundSynth.playTactileClick();
                  haptic.vibrateLight();
                  onOpenGoalsModal();
                }}
                className="min-h-[48px] w-full p-2.5 rounded-2xl bg-opaline-canvas dark:bg-white/5 hover:bg-emerald-mist/45 dark:hover:bg-white/10 border border-plum-border/70 dark:border-white/10 space-y-1.5 text-start transition-all active:scale-[0.99] cursor-pointer"
              >
                <div className="flex items-center justify-between text-[11px] gap-2">
                  <span className="font-bold text-plum-deep dark:text-zinc-100 truncate max-w-[175px]">
                    {g.title}
                  </span>
                  <span className="font-mono font-bold tabular-nums text-emerald-jewel dark:text-emerald-mist shrink-0">
                    <bdi dir="ltr">{g.currentValue}/{g.targetValue}</bdi> {g.unit} (<bdi dir="ltr">{pct}%</bdi>)
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-plum-soft dark:bg-zinc-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-emerald-jewel dark:bg-emerald-mist transition-all duration-500"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 5. Saturday Buffer Health Card */}
      <div className="p-4 sm:p-5 rounded-[24px] opaline-glass bg-solar-gold-soft/75 dark:bg-solar-gold/10 border border-solar-gold/35 dark:border-solar-gold/25 space-y-3 transition-colors">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-2xl bg-plum-royal text-solar-gold dark:bg-solar-gold/20 dark:text-solar-gold shadow-2xs shrink-0">
              <Clock className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-plum-deep dark:text-white">
                {isAr ? 'صمام بافر السبت (3 ساعات)' : 'Saturday Buffer Health'}
              </h4>
              <span className="text-[11px] font-medium text-solar-gold-ink dark:text-solar-gold">
                {isAr ? 'تأجيل آمن يحمي شعلتك' : 'Zero-guilt streak protection'}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              soundSynth.playTactileClick();
              haptic.vibrateLight();
              onOpenBufferModal();
            }}
            className="touch-target-y text-[11px] px-3 py-1 rounded-full bg-plum-royal dark:bg-solar-gold text-white dark:text-plum-deep font-bold tabular-nums cursor-pointer shadow-2xs active:scale-95 transition-transform shrink-0"
          >
            <bdi dir="ltr">{pendingBufferCount}</bdi> {isAr ? 'مؤجل' : 'Queued'}
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            soundSynth.playTactileClick();
            haptic.vibrateLight();
            onOpenBufferModal();
          }}
          className="min-h-[44px] w-full p-3 rounded-2xl bg-white/85 dark:bg-white/5 hover:bg-white dark:hover:bg-white/10 border border-solar-gold/30 dark:border-white/10 text-xs text-plum-deep dark:text-zinc-200 flex items-center justify-between cursor-pointer transition-all active:scale-[0.98]"
        >
          <span className="font-bold">{isAr ? 'المتاح للتأجيل هذا الأسبوع:' : 'Buffer capacity remaining:'}</span>
          <span className="font-mono font-bold tabular-nums px-2 py-0.5 rounded-lg bg-emerald-mist dark:bg-emerald-jewel/30 text-emerald-jewel dark:text-emerald-mist">
            <bdi dir="ltr">{Math.max(0, 2 - (userState?.weeklyBufferCount || 0))} / 2</bdi>
          </span>
        </button>
      </div>
    </aside>
  );
};

