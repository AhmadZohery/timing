import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  CheckCircle2,
  ArrowLeft,
  ArrowRight,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import type { StationId, LifestylePersonaId, StationCustomOverride } from '../../types';
import { resolveStationMetadata, type LifestylePersonaConfig } from '../../utils/lifestyleEngine';
import { soundSynth } from '../../services/soundSynthesizer';
import { haptic } from '../../services/vibrationService';

interface DailyStationsRoadmapProps {
  allStationIds: StationId[];
  completedStations: string[];
  currentSuggestedStation: {
    id: StationId;
    title: string;
    description: string;
    cta: string;
    icon: any;
    badge: string;
    badgeColor: string;
  };
  personaId: LifestylePersonaId;
  personaConfig: LifestylePersonaConfig;
  overrides?: Partial<Record<StationId, StationCustomOverride>>;
  isAr: boolean;
  onSelectStation: (stationId: StationId) => void;
  onOpenLifestyleModal?: () => void;
  className?: string;
}

// Edition 3 compact themes for the daily milestones (Opaline Plum, Jewel Emerald & Solar Gold)
const MILESTONE_THEMES: Record<
  StationId,
  {
    gradient: string;
    activeBorder: string;
    activeRing: string;
    activeBadge: string;
    textAccent: string;
    dotColor: string;
    emoji: string;
  }
> = {
  COMMUTE_MORNING: {
    gradient: 'from-solar-gold-soft/80 via-opaline-canvas to-transparent dark:from-solar-gold/15 dark:via-plum-deep/40 dark:to-transparent',
    activeBorder: 'border-solar-gold/55 dark:border-solar-gold/45',
    activeRing: 'ring-solar-gold/35',
    activeBadge: 'bg-solar-gold-soft text-solar-gold-ink font-bold',
    textAccent: 'text-solar-gold-ink dark:text-solar-gold',
    dotColor: 'bg-solar-gold',
    emoji: '🌅',
  },
  WORK_MICRO_SPRINT: {
    gradient: 'from-plum-soft/85 via-opaline-canvas to-transparent dark:from-plum-royal/35 dark:via-plum-deep/40 dark:to-transparent',
    activeBorder: 'border-plum-royal/45 dark:border-plum-soft/35',
    activeRing: 'ring-plum-royal/30',
    activeBadge: 'bg-plum-royal text-white font-bold',
    textAccent: 'text-plum-royal dark:text-plum-soft',
    dotColor: 'bg-plum-royal',
    emoji: '⚡',
  },
  GYM_ANCHOR: {
    gradient: 'from-solar-gold-soft/75 via-plum-soft/35 to-transparent dark:from-solar-gold/15 dark:via-plum-royal/25 dark:to-transparent',
    activeBorder: 'border-solar-gold/55 dark:border-solar-gold/45',
    activeRing: 'ring-solar-gold/35',
    activeBadge: 'bg-plum-royal text-solar-gold font-bold',
    textAccent: 'text-solar-gold-ink dark:text-solar-gold',
    dotColor: 'bg-solar-gold',
    emoji: '🏋️',
  },
  EVENING_SPRINT: {
    gradient: 'from-plum-soft/80 via-solar-gold-soft/30 to-transparent dark:from-plum-royal/35 dark:via-plum-deep/40 dark:to-transparent',
    activeBorder: 'border-plum-royal/45 dark:border-solar-gold/35',
    activeRing: 'ring-plum-royal/30',
    activeBadge: 'bg-plum-royal text-white font-bold',
    textAccent: 'text-plum-royal dark:text-plum-soft',
    dotColor: 'bg-plum-royal',
    emoji: '💻',
  },
  RETROSPECTIVE_CHECKIN: {
    gradient: 'from-emerald-mist/85 via-opaline-canvas to-transparent dark:from-emerald-jewel/25 dark:via-plum-deep/40 dark:to-transparent',
    activeBorder: 'border-emerald-jewel/45 dark:border-emerald-mist/35',
    activeRing: 'ring-emerald-jewel/30',
    activeBadge: 'bg-emerald-jewel text-white font-bold',
    textAccent: 'text-emerald-jewel dark:text-emerald-mist',
    dotColor: 'bg-emerald-jewel',
    emoji: '📊',
  },
  GRAND_REWARD_STATE: {
    gradient: 'from-emerald-mist/80 via-solar-gold-soft/40 to-transparent dark:from-emerald-jewel/25 dark:via-solar-gold/15 dark:to-transparent',
    activeBorder: 'border-emerald-jewel/50 dark:border-solar-gold/40',
    activeRing: 'ring-emerald-jewel/30',
    activeBadge: 'bg-emerald-jewel text-white font-bold',
    textAccent: 'text-emerald-jewel dark:text-emerald-mist',
    dotColor: 'bg-emerald-jewel',
    emoji: '🏆',
  },
  ONE_SEC_FRICTION: {
    gradient: 'from-solar-gold-soft/80 to-transparent dark:from-solar-gold/15 dark:to-transparent',
    activeBorder: 'border-solar-gold/50',
    activeRing: 'ring-solar-gold/30',
    activeBadge: 'bg-solar-gold-ink text-white font-bold',
    textAccent: 'text-solar-gold-ink dark:text-solar-gold',
    dotColor: 'bg-solar-gold',
    emoji: '⏱️',
  },
  SOCIAL_MEDIA_BREAK: {
    gradient: 'from-plum-soft/80 to-transparent dark:from-plum-royal/30 dark:to-transparent',
    activeBorder: 'border-plum-royal/40',
    activeRing: 'ring-plum-royal/30',
    activeBadge: 'bg-plum-royal text-white font-bold',
    textAccent: 'text-plum-royal dark:text-plum-soft',
    dotColor: 'bg-plum-royal',
    emoji: '🛡️',
  },
  HOME: {
    gradient: 'from-plum-soft/60 to-transparent dark:from-white/5 dark:to-transparent',
    activeBorder: 'border-plum-border',
    activeRing: 'ring-plum-border/40',
    activeBadge: 'bg-plum-deep text-white font-bold',
    textAccent: 'text-plum-deep dark:text-zinc-200',
    dotColor: 'bg-plum-royal',
    emoji: '🏠',
  },
};

export const DailyStationsRoadmap: React.FC<DailyStationsRoadmapProps> = ({
  allStationIds,
  completedStations,
  currentSuggestedStation,
  personaId,
  personaConfig,
  overrides,
  isAr,
  onSelectStation,
  onOpenLifestyleModal,
  className = '',
}) => {
  // Currently selected station for interactive spotlighting (defaults to suggested station)
  const [selectedStationId, setSelectedStationId] = useState<StationId>(() => {
    return currentSuggestedStation?.id || allStationIds[0] || 'COMMUTE_MORNING';
  });

  const completedCount = completedStations.length;
  const totalCount = allStationIds.length;
  const progressPct = Math.round((completedCount / totalCount) * 100);

  const selectedIndex = allStationIds.indexOf(selectedStationId);
  const activeIndex = selectedIndex !== -1 ? selectedIndex : 0;
  const activeStationId = allStationIds[activeIndex] || 'COMMUTE_MORNING';

  const selectedMeta = resolveStationMetadata(activeStationId, personaId, overrides, isAr);
  const SelectedIcon = selectedMeta.icon;
  const isSelectedCompleted = completedStations.includes(activeStationId);
  const isSelectedSuggested = currentSuggestedStation?.id === activeStationId;

  const currentTheme = MILESTONE_THEMES[activeStationId] || MILESTONE_THEMES.COMMUTE_MORNING;

  // Quick Gym Rest Timer State for Athletic Anchors
  const [restSeconds, setRestSeconds] = useState<number>(0);
  const [isRestRunning, setIsRestRunning] = useState<boolean>(false);

  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | null = null;
    if (isRestRunning && restSeconds > 0) {
      interval = setInterval(() => {
        setRestSeconds((prev) => {
          if (prev <= 1) {
            setIsRestRunning(false);
            soundSynth.playStreakMilestoneChime();
            haptic.vibrateSprintCelebration();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isRestRunning, restSeconds]);

  const handleStartRestTimer = (seconds: number) => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    setRestSeconds(seconds);
    setIsRestRunning(true);
  };

  const handleToggleRestRunning = () => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    setIsRestRunning(!isRestRunning);
  };

  const handleResetRestTimer = () => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    setRestSeconds(0);
    setIsRestRunning(false);
  };

  const handleLaunchStation = (stId: StationId) => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    onSelectStation(stId);
  };

  return (
    <div
      className={`rounded-[24px] opaline-glass p-4 sm:p-5 space-y-4 relative overflow-hidden transition-all ${className}`}
    >
      {/* 1. Header Bar: Title, Persona Badge, and Velocity Progress */}
      <div className="flex items-center justify-between gap-2 flex-wrap relative z-10">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-full bg-emerald-mist dark:bg-emerald-jewel/30 text-emerald-jewel dark:text-emerald-mist flex items-center justify-center text-sm font-bold shrink-0">
            🧭
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-sm font-bold text-plum-deep dark:text-zinc-100">
              {isAr ? 'خريطة محطات اليوم' : 'Daily Stations Roadmap'}
            </h3>

            {/* Persona Badge */}
            <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-plum-soft dark:bg-white/10 text-plum-royal dark:text-zinc-200 border border-plum-border dark:border-white/10 inline-flex items-center gap-1">
              <span>{personaConfig.avatarEmoji}</span>
              <span>{isAr ? personaConfig.titleAr : personaConfig.titleEn}</span>
              {onOpenLifestyleModal && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    soundSynth.playTactileClick();
                    onOpenLifestyleModal();
                  }}
                  className="touch-target-y ms-1 text-emerald-jewel dark:text-emerald-mist hover:underline cursor-pointer font-bold"
                >
                  {isAr ? 'تخصيص' : 'Edit'}
                </button>
              )}
            </span>
          </div>
        </div>

        {/* Compact Progress Gauge */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="w-16 sm:w-24 h-2 rounded-full bg-plum-soft dark:bg-zinc-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-emerald-jewel dark:bg-emerald-mist transition-all duration-500 ease-out"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <span className="text-xs font-mono font-bold text-plum-deep dark:text-zinc-300 tabular-nums">
            <bdi dir="ltr">{completedCount}/{totalCount}</bdi>
          </span>
        </div>
      </div>

      {/* 2. Clean 2-Column / 3-Column Edition 3 Station Cards (Mobile-Friendly 58px+ Touch Targets) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 relative z-10 select-none">
        {allStationIds.map((stId, idx) => {
          const meta = resolveStationMetadata(stId, personaId, overrides, isAr);
          const Icon = meta.icon;
          const isCompleted = completedStations.includes(stId);
          const isSuggestedNow = currentSuggestedStation?.id === stId;
          const isSelected = activeStationId === stId;

          return (
            <motion.button
              key={stId}
              type="button"
              whileTap={{ scale: 0.96 }}
              onMouseEnter={() => setSelectedStationId(stId)}
              onFocus={() => setSelectedStationId(stId)}
              onClick={() => {
                setSelectedStationId(stId);
                handleLaunchStation(stId);
              }}
              className={`relative min-h-[58px] p-2.5 rounded-[20px] border text-start flex items-center justify-between gap-2 transition-all cursor-pointer ${
                isCompleted
                  ? 'bg-emerald-mist/85 dark:bg-emerald-jewel/25 border-emerald-jewel/35 text-plum-deep dark:text-emerald-mist'
                  : isSelected
                  ? 'bg-plum-royal text-white border-solar-gold/50 shadow-md'
                  : isSuggestedNow
                  ? 'bg-solar-gold-soft/85 dark:bg-solar-gold/15 border-solar-gold/45 text-plum-deep dark:text-zinc-100'
                  : 'bg-white/80 dark:bg-white/[0.04] hover:bg-plum-soft/60 dark:hover:bg-white/[0.08] border-plum-border/80 dark:border-white/10'
              }`}
            >
              {isSelected && (
                <motion.span
                  layoutId="roadmap-active-station-ring"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-[20px] ring-2 ring-solar-gold pointer-events-none"
                />
              )}
              <div className="flex items-center gap-2 min-w-0">
                <div
                  className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 relative ${
                    isCompleted
                      ? 'bg-emerald-jewel text-white shadow-2xs'
                      : isSelected
                      ? 'bg-white/15 text-solar-gold'
                      : 'bg-plum-soft/75 dark:bg-white/10 text-plum-royal dark:text-zinc-200 border border-plum-border/70 dark:border-white/10'
                  }`}
                >
                  {isCompleted ? (
                    <CheckCircle2 className="w-4 h-4" />
                  ) : (
                    <Icon className="w-4 h-4" />
                  )}
                  {isSuggestedNow && !isCompleted && (
                    <span className="absolute -top-0.5 -end-0.5 w-2.5 h-2.5 rounded-full bg-solar-gold ring-2 ring-white dark:ring-plum-deep animate-pulse" />
                  )}
                </div>
                <div className="min-w-0">
                  <span
                    className={`block text-xs font-bold truncate leading-tight ${
                      isSelected && !isCompleted
                        ? 'text-white'
                        : 'text-plum-deep dark:text-zinc-100'
                    }`}
                  >
                    {isAr ? meta.shortLabelAr : meta.shortLabelEn}
                  </span>
                  <span
                    className={`block text-[11px] font-mono truncate tabular-nums mt-0.5 ${
                      isSelected && !isCompleted
                        ? 'text-plum-soft/85'
                        : 'text-zinc-500 dark:text-zinc-400'
                    }`}
                  >
                    {meta.shortTime || `#${idx + 1}`}
                  </span>
                </div>
              </div>
            </motion.button>
          );
        })}
      </div>

      {/* 3. Selected Station Launch Capsule with Smooth Crossfade */}
      <AnimatePresence mode="wait">
        <motion.div
          key={activeStationId}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className={`relative z-10 p-3.5 rounded-[22px] bg-gradient-to-r ${currentTheme.gradient} border border-plum-border/80 dark:border-white/10 flex items-center justify-between gap-3`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-10 h-10 rounded-full flex items-center justify-center text-white shrink-0 shadow-2xs ${
                isSelectedCompleted
                  ? 'bg-emerald-jewel'
                  : isSelectedSuggested
                  ? 'bg-solar-gold-ink'
                  : 'bg-plum-royal'
              }`}
            >
              {isSelectedCompleted ? (
                <CheckCircle2 className="w-5 h-5" />
              ) : (
                <SelectedIcon className="w-5 h-5" />
              )}
            </div>

            <div className="min-w-0 space-y-0.5">
              <div className="flex items-center gap-2 flex-wrap">
                <h4 className="text-xs sm:text-sm font-bold text-plum-deep dark:text-white truncate">
                  {isAr ? selectedMeta.titleAr : selectedMeta.titleEn}
                </h4>
                {isSelectedCompleted ? (
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-mist text-emerald-jewel dark:bg-emerald-jewel/35 dark:text-emerald-mist border border-emerald-jewel/25">
                    {isAr ? 'مكتملة ✔' : 'Done ✔'}
                  </span>
                ) : isSelectedSuggested ? (
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-solar-gold-soft dark:bg-solar-gold/20 text-solar-gold-ink dark:text-solar-gold border border-solar-gold/35 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-solar-gold animate-pulse" />
                    <span>{isAr ? 'مقترحة الآن' : 'Suggested'}</span>
                  </span>
                ) : null}
              </div>

              <p className="text-[11px] text-zinc-600 dark:text-zinc-300 line-clamp-1">
                {isAr ? selectedMeta.descriptionAr : selectedMeta.descriptionEn}
              </p>
            </div>
          </div>

          {/* 1-Tap Entry Launch Button */}
          <button
            type="button"
            onClick={() => handleLaunchStation(activeStationId)}
            className={`min-h-[44px] px-4 py-2 rounded-full text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer shrink-0 active:scale-95 ${
              isSelectedCompleted
                ? 'bg-white dark:bg-plum-deep text-emerald-jewel dark:text-emerald-mist border border-emerald-jewel/35'
                : 'bg-plum-royal hover:bg-plum-deep dark:bg-emerald-jewel dark:hover:bg-emerald-jewel/90 text-white shadow-sm'
            }`}
          >
            <span>
              {isSelectedCompleted
                ? isAr
                  ? 'فتح المحطة'
                  : 'Open'
                : isAr
                ? 'ابدأ المحطة'
                : 'Start'}
            </span>
            {isAr ? <ArrowLeft className="w-3.5 h-3.5" /> : <ArrowRight className="w-3.5 h-3.5" />}
          </button>
        </motion.div>
      </AnimatePresence>

      {/* 3.1 Dedicated Gym Rest Timer between sets */}
      {activeStationId === 'GYM_ANCHOR' && (
        <div className="relative z-10 p-3 rounded-2xl bg-solar-gold-soft/75 dark:bg-solar-gold/10 border border-solar-gold/35 dark:border-solar-gold/25 flex items-center justify-between gap-2 flex-wrap text-xs animate-fade-in">
          <div className="flex items-center gap-2">
            <span className="text-base">⏱️</span>
            <div>
              <span className="font-bold text-plum-deep dark:text-solar-gold-soft block text-[11px]">
                {isAr ? 'مؤقت الراحة السريع بين الجولات:' : 'Quick Rest Timer:'}
              </span>
              {restSeconds > 0 ? (
                <span className="font-mono font-bold text-solar-gold-ink dark:text-solar-gold text-xs tabular-nums">
                  <bdi dir="ltr">{Math.floor(restSeconds / 60)}:{(restSeconds % 60).toString().padStart(2, '0')}</bdi> {isRestRunning ? '⏳' : '⏸️'}
                </span>
              ) : (
                <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  {isAr ? 'اختر المدة للبدء' : 'Select interval'}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {[60, 90, 120].map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => handleStartRestTimer(sec)}
                className={`min-h-[44px] min-w-[44px] px-2.5 py-1 rounded-xl font-mono text-xs font-bold tabular-nums cursor-pointer transition-colors ${
                  restSeconds === sec && isRestRunning
                    ? 'bg-plum-royal text-white dark:bg-solar-gold dark:text-plum-deep shadow-xs'
                    : 'bg-white dark:bg-plum-deep/75 text-plum-royal dark:text-solar-gold border border-solar-gold/35'
                }`}
              >
                <bdi dir="ltr">{sec}s</bdi>
              </button>
            ))}

            {restSeconds > 0 && (
              <div className="flex items-center gap-1 ms-1">
                <button
                  type="button"
                  onClick={handleToggleRestRunning}
                  aria-label={isRestRunning ? (isAr ? 'إيقاف مؤقت' : 'Pause timer') : (isAr ? 'استئناف المؤقت' : 'Resume timer')}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-plum-soft dark:bg-white/10 text-plum-royal dark:text-solar-gold cursor-pointer"
                >
                  {isRestRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={handleResetRestTimer}
                  aria-label={isAr ? 'إعادة ضبط المؤقت' : 'Reset timer'}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-plum-soft dark:bg-white/10 text-plum-royal dark:text-solar-gold cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
