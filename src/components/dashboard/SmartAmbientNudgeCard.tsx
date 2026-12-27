import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  X,
  Zap,
  Coffee,
  BookOpen,
  ArrowLeft,
  Check,
} from 'lucide-react';
import type { DailyLog, UserState, StationId, SmartNudge } from '../../types';
import { behavioralLearning } from '../../services/behavioralLearningService';
import { getTodayWorkRhythm } from '../../utils/workRhythm';
import { soundSynth } from '../../services/soundSynthesizer';
import { haptic } from '../../services/vibrationService';

interface SmartAmbientNudgeCardProps {
  todayLog?: DailyLog;
  userState?: UserState;
  dailyLogs?: DailyLog[];
  onSelectStation: (station: StationId) => void;
  onOpenSleepRest: () => void;
  onStartSuggestedSprint?: (durationMin: number) => void;
  onRewardToast?: (msg: string) => void;
  className?: string;
}

export const SmartAmbientNudgeCard: React.FC<SmartAmbientNudgeCardProps> = ({
  todayLog,
  userState,
  dailyLogs,
  onSelectStation,
  onOpenSleepRest,
  onStartSuggestedSprint,
  onRewardToast,
  className = '',
}) => {
  const [currentNudge, setCurrentNudge] = useState<SmartNudge | null>(null);
  const [isDismissing, setIsDismissing] = useState(false);
  const [isApplied, setIsApplied] = useState(false);

  useEffect(() => {
    let isMounted = true;

    async function evaluateNudge() {
      try {
        const dna = await behavioralLearning.getOrComputeDNA(dailyLogs);
        const rhythm = getTodayWorkRhythm(new Date(), userState?.settings?.workRhythmConfig);
        const nudge = behavioralLearning.getBestContextualNudge(
          dna,
          new Date(),
          todayLog,
          userState,
          rhythm.rhythm
        );
        if (isMounted) {
          setCurrentNudge(nudge);
          setIsApplied(false);
        }
      } catch (err) {
        console.warn('Failed to evaluate smart nudge', err);
      }
    }

    evaluateNudge();
    const interval = setInterval(evaluateNudge, 60 * 1000); // Re-evaluate every 60s
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [todayLog, userState, dailyLogs]);

  if (!currentNudge || isDismissing) {
    return null;
  }

  const handleApply = async () => {
    soundSynth.playTactileClick();
    haptic.vibrateWorkDone();
    setIsApplied(true);

    // Record positive feedback
    await behavioralLearning.recordFeedback(currentNudge.id, 'applied');

    // Execute designated action
    if (currentNudge.actionType === 'start_suggested_sprint') {
      const dur = currentNudge.actionPayload?.duration || 20;
      onStartSuggestedSprint?.(dur);
      onSelectStation('WORK_MICRO_SPRINT');
      onRewardToast?.(`⚡ تم تفعيل جلسة الـ ${dur} دقيقة المقترحة لتركيزك!`);
    } else if (currentNudge.actionType === 'navigate_station' && currentNudge.actionStation) {
      onSelectStation(currentNudge.actionStation);
    } else if (currentNudge.actionType === 'open_sleep') {
      onOpenSleepRest();
    }

    // Dismiss after brief confirmation
    setTimeout(() => {
      setIsDismissing(true);
      setTimeout(() => setCurrentNudge(null), 300);
    }, 1200);
  };

  const handleDismiss = async () => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    setIsDismissing(true);

    // Record dismissal for cooldown
    await behavioralLearning.recordFeedback(currentNudge.id, 'dismissed');

    onRewardToast?.('👍 تمام، لن نقترح عليك هذا الآن وسنتركك تركز.');
    setTimeout(() => setCurrentNudge(null), 300);
  };

  // Dynamic icon based on category
  const renderCategoryIcon = () => {
    switch (currentNudge.category) {
      case 'focus_optimization':
        return <Zap className="w-4 h-4 text-solar-gold" aria-hidden="true" />;
      case 'prayer_harmony':
        return <BookOpen className="w-4 h-4 text-emerald-mist" aria-hidden="true" />;
      case 'recovery_rest':
        return <Coffee className="w-4 h-4 text-solar-gold-soft" aria-hidden="true" />;
      default:
        return <Sparkles className="w-4 h-4 text-solar-gold" aria-hidden="true" />;
    }
  };

  return (
    <div
      dir="rtl"
      className={`relative overflow-hidden rounded-[24px] plum-cockpit text-white p-3.5 sm:p-4 transition-all duration-300 animate-fade-in ${className}`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 relative z-10">
        {/* Content Info */}
        <div className="flex items-start gap-3 min-w-0">
          <div className="p-2.5 rounded-2xl bg-white/10 text-white shrink-0 mt-0.5 border border-white/15 shadow-xs">
            {renderCategoryIcon()}
          </div>

          <div className="space-y-0.5 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-solar-gold-soft text-plum-deep">
                {currentNudge.wittyTag}
              </span>
              <h4 className="text-xs sm:text-sm font-bold text-white truncate">
                {currentNudge.headline}
              </h4>
            </div>
            <p className="text-xs text-white/80 leading-relaxed max-w-2xl">
              {currentNudge.message}
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
          {currentNudge.actionLabel && !isApplied ? (
            <button
              type="button"
              onClick={handleApply}
              className="min-h-[44px] px-4 py-2 rounded-full bg-solar-gold hover:brightness-105 text-plum-deep text-xs font-bold shadow-[inset_0_1px_0_rgba(255,255,255,0.3)] flex items-center gap-1.5 transition-all cursor-pointer active:scale-95 shrink-0"
            >
              <span>{currentNudge.actionLabel}</span>
              <ArrowLeft className="w-3.5 h-3.5 ltr:-scale-x-100" aria-hidden="true" />
            </button>
          ) : isApplied ? (
            <span className="min-h-[44px] px-4 py-2 rounded-full bg-emerald-jewel text-white text-xs font-bold flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5" />
              <span>تم التطبيق بنجاح!</span>
            </span>
          ) : null}

          <button
            type="button"
            onClick={handleDismiss}
            title="مش وقته (تخطي دون إزعاج)"
            aria-label="مش وقته — تخطي الاقتراح"
            className="w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 text-white/75 hover:text-white flex items-center justify-center transition-colors cursor-pointer border border-white/15"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
};
