import React, { useState, useEffect } from 'react';
import {
  ArrowRight,
  ArrowLeft,
  Home,
  Zap,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import type { UserState } from '../../types';
import { soundSynth } from '../../services/soundSynthesizer';
import { haptic } from '../../services/vibrationService';
import { useTranslation } from '../../i18n/LanguageContext';
import { resolveStationMetadata, PERSONA_CONFIGS } from '../../utils/lifestyleEngine';
import { triggerCelebrationConfetti } from '../../utils/gamification';

interface PositiveFrictionViewProps {
  stationId: 'ONE_SEC_FRICTION' | 'SOCIAL_MEDIA_BREAK';
  onNextStation: () => void;
  onReturnHome: () => void;
  onOpenZeroInertia?: () => void;
  userState?: UserState;
  onRewardToast?: (msg: string) => void;
}

export const PositiveFrictionView: React.FC<PositiveFrictionViewProps> = ({
  stationId,
  onNextStation,
  onReturnHome,
  onOpenZeroInertia,
  userState,
  onRewardToast,
}) => {
  const { language, isRTL } = useTranslation();
  const isAr = language === 'ar';

  const personaId = userState?.settings?.lifestylePersona || 'builder_exec';
  const persona = PERSONA_CONFIGS[personaId] || PERSONA_CONFIGS.builder_exec;
  const meta = resolveStationMetadata(stationId, personaId, userState?.settings?.stationCustomOverrides, isAr);

  // Box Breathing cycle (4s Inhale, 4s Hold, 4s Exhale, 4s Rest = 16s cycle)
  const [breathPhase, setBreathPhase] = useState<'inhale' | 'hold' | 'exhale' | 'rest'>('inhale');
  const [breathCount, setBreathCount] = useState(4);
  const [completedBreaths, setCompletedBreaths] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setBreathCount((prev) => {
        if (prev <= 1) {
          setBreathPhase((currPhase) => {
            if (currPhase === 'inhale') return 'hold';
            if (currPhase === 'hold') return 'exhale';
            if (currPhase === 'exhale') return 'rest';
            // Rest finished: complete 1 breath cycle
            setCompletedBreaths((c) => c + 1);
            return 'inhale';
          });
          return 4;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  const getBreathLabel = () => {
    if (isAr) {
      switch (breathPhase) {
        case 'inhale': return 'شَهِيق عَميق (املأ الرئتين)';
        case 'hold': return 'احبِس النَّفَس (صفاء ذهني)';
        case 'exhale': return 'زَفِير هَادئ (تفريغ التوتر)';
        case 'rest': return 'استِقرَار وتأمُّل';
      }
    } else {
      switch (breathPhase) {
        case 'inhale': return 'Deep Inhale (Fill lungs)';
        case 'hold': return 'Hold Breath (Stillness)';
        case 'exhale': return 'Slow Exhale (Release tension)';
        case 'rest': return 'Ground & Pause';
      }
    }
  };

  const ArrowIcon = isAr ? ArrowLeft : ArrowRight;
  const StationIcon = meta.icon;
  const title = isAr ? meta.titleAr : meta.titleEn;
  const description = isAr ? meta.descriptionAr : meta.descriptionEn;
  const stationStepNumber = stationId === 'ONE_SEC_FRICTION' ? 3 : 4;

  const handleProceedWithCelebration = (e: React.MouseEvent<HTMLButtonElement>) => {
    soundSynth.playCompletionChime();
    haptic.vibrateSprintCelebration();
    try {
      const x = e.clientX ? e.clientX / window.innerWidth : 0.5;
      const y = e.clientY ? e.clientY / window.innerHeight : 0.6;
      confetti({ disableForReducedMotion: true,
        particleCount: 55,
        spread: 65,
        origin: { x, y },
        colors: ['#126e55', '#e9f5f0', '#d49b35', '#3f234b'],
      });
    } catch {
      triggerCelebrationConfetti();
    }
    if (onRewardToast) {
      onRewardToast(
        isAr
          ? '🌟 أحسنت باجتياز وقفة الهدوء بوعي كامل (+10 XP)'
          : '🌟 Great job completing your positive friction pause (+10 XP)'
      );
    }
    onNextStation();
  };

  return (
    <div className="space-y-5 animate-fade-in max-w-3xl mx-auto py-2" dir={isRTL ? 'rtl' : 'ltr'}>
      {/* Edition 3 Plum Cockpit Station Hero Banner */}
      <div className="plum-cockpit rounded-[28px] text-white p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-12 h-12 rounded-2xl bg-solar-gold/20 border border-solar-gold/35 text-solar-gold flex items-center justify-center shadow-inner shrink-0">
            <StationIcon className="w-6 h-6" />
          </div>
          <div className="min-w-0 space-y-1 text-start">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-full bg-white/10 text-white/90 text-[11px] font-bold border border-white/15">
                {isAr ? `المحطة ${stationStepNumber} من 8` : `Station ${stationStepNumber} of 8`}
              </span>
              <span className="text-[11px] text-white/80 font-bold">
                {persona.badge} • <bdi dir="ltr" className="font-mono tabular-nums text-solar-gold">{meta.shortTime}</bdi>
              </span>
            </div>
            <h2 className="text-base sm:text-lg font-bold text-white truncate">
              {title}
            </h2>
          </div>
        </div>

        <div className="shrink-0 flex items-center gap-2 self-end sm:self-center">
          {completedBreaths > 0 && (
            <span className="text-xs px-3 py-1.5 rounded-full bg-emerald-mist text-emerald-jewel font-bold shadow-xs">
              {isAr ? 'مكتملة اليوم ✓' : 'Completed ✓'}
            </span>
          )}
          <span className="text-xs px-3.5 py-1.5 rounded-full bg-solar-gold-soft text-plum-deep font-mono font-bold tabular-nums shadow-sm">
            <bdi dir="ltr">+10 XP</bdi>
          </span>
        </div>
      </div>

      {/* Positive Friction Context Banner — Edition 3 Plum Soft Surface */}
      <div className="opaline-glass bg-plum-soft/75 dark:bg-plum-royal/25 p-5 rounded-[28px] border border-plum-border dark:border-plum-royal/45 text-center space-y-2">
        <span className="inline-block px-3 py-1 rounded-full bg-white/90 dark:bg-plum-deep/80 text-[11px] font-mono font-bold text-plum-royal dark:text-solar-gold border border-plum-border/60 dark:border-white/10 shadow-2xs">
          {isAr ? 'وقفة كسر الاندفاع الدوباميني (One-Sec Positive Friction)' : 'Positive Friction & Dopamine Interrupt'}
        </span>
        <p className="text-xs sm:text-sm text-plum-deep dark:text-zinc-200 max-w-xl mx-auto leading-relaxed font-medium">
          {description}
        </p>
      </div>

      {/* Interactive Dopamine Breathing Regulator — Edition 3 Opaline Glass */}
      <div className="p-6 sm:p-8 rounded-[28px] opaline-glass flex flex-col items-center justify-center text-center space-y-5">
        <div className="space-y-1">
          <h3 className="text-sm sm:text-base font-bold text-plum-deep dark:text-zinc-100">
            {isAr ? 'دائرة التنفس الصندوقي لتهدئة الجهاز العصبي' : 'Box Breathing Nervous Reset'}
          </h3>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
            {isAr ? '4 ثوانٍ شهيق • 4 ثوانٍ حبس • 4 ثوانٍ زفير • 4 ثوانٍ ثبات' : '4s Inhale • 4s Hold • 4s Exhale • 4s Rest'}
          </p>
        </div>

        {/* Pulsing Breathing Circle */}
        <div className="relative w-44 h-44 sm:w-48 sm:h-48 flex items-center justify-center">
          <div
            className={`absolute inset-0 rounded-full transition-all duration-1000 ${
              breathPhase === 'inhale'
                ? 'scale-100 bg-emerald-mist dark:bg-emerald-jewel/25 border-2 border-emerald-jewel animate-pulse'
                : breathPhase === 'hold'
                ? 'scale-105 bg-solar-gold-soft dark:bg-solar-gold/20 border-2 border-solar-gold'
                : breathPhase === 'exhale'
                ? 'scale-85 bg-plum-soft dark:bg-plum-royal/30 border-2 border-plum-royal'
                : 'scale-90 bg-opaline-canvas dark:bg-plum-deep/50 border-2 border-plum-border dark:border-solar-gold/40'
            }`}
          />
          <div className="relative z-10 flex flex-col items-center justify-center space-y-1">
            <span className="text-3xl sm:text-4xl font-bold font-mono text-plum-deep dark:text-zinc-100 tabular-nums">
              {breathCount}
            </span>
            <span className="text-[11px] font-bold text-plum-deep dark:text-zinc-200 max-w-[130px] text-center tashkeel-text">
              {getBreathLabel()}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-400 font-mono font-medium">
          <span>{isAr ? 'الدورات المكتملة:' : 'Completed Cycles:'}</span>
          <span className="px-2.5 py-0.5 rounded-full bg-emerald-mist dark:bg-emerald-jewel/30 text-emerald-jewel dark:text-emerald-mist font-bold tabular-nums">
            {completedBreaths}
          </span>
        </div>
      </div>

      {/* Conscious Decision Branching — Edition 3 Action Grid */}
      <div className="p-5 sm:p-6 rounded-[28px] opaline-glass space-y-4">
        <h4 className="text-xs font-bold text-zinc-500 dark:text-zinc-400 text-center">
          {isAr ? 'سؤال الوعي والنية: ما هي خطوتك التالية؟' : 'Conscious Intent: What is your next move?'}
        </h4>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {/* Action 1: Return to Focus / Home — Plum Soft */}
          <button
            type="button"
            onClick={() => {
              soundSynth.playTactileClick();
              haptic.vibrateLight();
              onReturnHome();
            }}
            className="opaline-glass bg-plum-soft/80 dark:bg-plum-royal/25 bento-press min-h-[44px] p-4 rounded-[22px] border border-plum-border dark:border-plum-royal/45 text-plum-deep dark:text-zinc-100 text-xs font-bold transition-all cursor-pointer flex flex-col items-center gap-2 text-center"
          >
            <div className="w-9 h-9 rounded-xl bg-plum-royal text-white flex items-center justify-center shadow-xs">
              <Home className="w-4 h-4" />
            </div>
            <span>{isAr ? 'العودة للرئيسية والتركيز' : 'Return to Home'}</span>
          </button>

          {/* Action 2: 3-Min Zero Inertia Break — Solar Gold Soft */}
          <button
            type="button"
            onClick={() => {
              soundSynth.playTactileClick();
              haptic.vibrateLight();
              if (onOpenZeroInertia) {
                onOpenZeroInertia();
              }
            }}
            className="opaline-glass bg-solar-gold-soft/85 dark:bg-solar-gold/15 bento-press min-h-[44px] p-4 rounded-[22px] border border-solar-gold/35 text-plum-deep dark:text-solar-gold-soft text-xs font-bold transition-all cursor-pointer flex flex-col items-center gap-2 text-center"
          >
            <div className="w-9 h-9 rounded-xl bg-solar-gold-ink text-white flex items-center justify-center shadow-xs">
              <Zap className="w-4 h-4" />
            </div>
            <span>{isAr ? 'كسر الجمود (مهمة مصغرة 3د)' : 'Zero-Inertia Break (3m)'}</span>
          </button>

          {/* Action 3: Proceed to Next Station — Jewel Emerald CTA */}
          <button
            type="button"
            onClick={handleProceedWithCelebration}
            className="bento-press min-h-[44px] p-4 rounded-[22px] bg-emerald-jewel hover:bg-emerald-jewel/90 text-white text-xs font-bold transition-all cursor-pointer flex flex-col items-center gap-2 text-center shadow-md"
          >
            <div className="w-9 h-9 rounded-xl bg-white/20 text-white flex items-center justify-center">
              <ArrowIcon className="w-4 h-4" />
            </div>
            <span>{isAr ? 'إتمام المحطة والانتقال للتالية ⚡' : 'Complete & Next Station ⚡'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
