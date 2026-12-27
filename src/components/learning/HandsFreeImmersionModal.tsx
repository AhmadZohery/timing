import React, { useState, useEffect, useRef } from 'react';
import {
  Play,
  Pause,
  SkipForward,
  SkipBack,
  Headphones,
  Gauge,
} from 'lucide-react';
import type { VocabularyWord } from '../../data/languages/languageMeta';
import { speechService } from '../../services/speechService';
import { soundSynth } from '../../services/soundSynthesizer';
import { haptic } from '../../services/vibrationService';
import { PageScreen } from '../../ui/PageScreen';

interface HandsFreeImmersionModalProps {
  isOpen: boolean;
  onClose: () => void;
  words: VocabularyWord[];
  speechCode: string;
  isAr: boolean;
  languageName: string;
}

export const HandsFreeImmersionModal: React.FC<HandsFreeImmersionModalProps> = ({
  isOpen,
  onClose,
  words,
  speechCode,
  isAr,
  languageName,
}) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speechRate, setSpeechRate] = useState<number>(0.9);
  const [phase, setPhase] = useState<'speaking_word' | 'recall_pause' | 'speaking_sentence' | 'idle'>('idle');

  const timerRef = useRef<any>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (timerRef.current) clearTimeout(timerRef.current);
      speechService.stop();
    };
  }, []);

  const handleClose = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    speechService.stop();
    setIsPlaying(false);
    onClose();
  };

  const togglePlay = () => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    if (isPlaying) {
      if (timerRef.current) clearTimeout(timerRef.current);
      speechService.stop();
      setIsPlaying(false);
      setPhase('idle');
    } else {
      setIsPlaying(true);
    }
  };

  const handleNext = () => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    speechService.stop();
    if (timerRef.current) clearTimeout(timerRef.current);
    setCurrentIndex((prev) => (prev + 1) % words.length);
  };

  const handlePrev = () => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    speechService.stop();
    if (timerRef.current) clearTimeout(timerRef.current);
    setCurrentIndex((prev) => (prev - 1 + words.length) % words.length);
  };

  // Keyboard navigation & controls (Space: Play/Pause, Arrows: Next/Prev, 1-4: Speed, Esc: Close)
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        e.preventDefault();
        handleNext();
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault();
        handlePrev();
      } else if (e.key === '1') {
        soundSynth.playTactileClick();
        haptic.vibrateLight();
        setSpeechRate(0.75);
      } else if (e.key === '2') {
        soundSynth.playTactileClick();
        haptic.vibrateLight();
        setSpeechRate(0.9);
      } else if (e.key === '3') {
        soundSynth.playTactileClick();
        haptic.vibrateLight();
        setSpeechRate(1.0);
      } else if (e.key === '4') {
        soundSynth.playTactileClick();
        haptic.vibrateLight();
        setSpeechRate(1.2);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isPlaying, words.length, speechRate]);

  const currentWord = words[currentIndex] || words[0];

  // Continuous Immersion Sequencer Loop
  useEffect(() => {
    if (!isOpen || !isPlaying || !currentWord) return;

    let isCancelled = false;

    const runImmersionSequence = async () => {
      if (isCancelled) return;

      // 1. Speak word
      setPhase('speaking_word');
      haptic.vibrateLight();
      await speechService.speak(currentWord.word, speechCode, speechRate);

      if (isCancelled || !isMountedRef.current) return;

      // 2. Active recall pause (2.5 seconds)
      setPhase('recall_pause');
      timerRef.current = setTimeout(async () => {
        if (isCancelled || !isMountedRef.current) return;

        // 3. Speak context sentence
        setPhase('speaking_sentence');
        if (currentWord.contextSentence) {
          await speechService.speak(currentWord.contextSentence, speechCode, speechRate * 0.95);
        }

        if (isCancelled || !isMountedRef.current) return;

        // 4. Brief transition pause before next word (1.2 seconds)
        timerRef.current = setTimeout(() => {
          if (isCancelled || !isMountedRef.current) return;
          setCurrentIndex((prev) => (prev + 1) % words.length);
        }, 1200);
      }, 2500);
    };

    runImmersionSequence();

    return () => {
      isCancelled = true;
      if (timerRef.current) clearTimeout(timerRef.current);
      speechService.stop();
    };
  }, [isOpen, isPlaying, currentIndex, speechCode, speechRate, words.length]);

  if (words.length === 0) return null;

  const controlsFooter = (
    <div className="space-y-3 max-w-xl mx-auto w-full select-none">
      <div className="flex items-center justify-center gap-3 sm:gap-6">
        {/* Prev */}
        <button
          type="button"
          onClick={handlePrev}
          aria-label={isAr ? 'الكلمة السابقة' : 'Previous Word'}
          className="min-h-[44px] min-w-[44px] p-3 rounded-2xl bg-plum-soft dark:bg-zinc-900 border border-plum-border dark:border-zinc-800 text-plum-deep dark:text-zinc-300 hover:bg-plum-border/60 dark:hover:bg-zinc-800 transition-all active:scale-95 cursor-pointer flex items-center justify-center gap-1.5"
          title={isAr ? 'الكلمة السابقة (←)' : 'Previous Word (←)'}
        >
          <SkipBack className="w-5 h-5" />
          <kbd className="hidden sm:inline-block font-mono text-[10px] text-zinc-500 dark:text-zinc-400 bg-white/80 dark:bg-zinc-800 px-1 py-0.5 rounded border border-plum-border dark:border-zinc-700">←</kbd>
        </button>

        {/* Big Play / Pause */}
        <button
          type="button"
          onClick={togglePlay}
          className={`min-h-[48px] py-3 px-6 sm:px-8 rounded-3xl font-bold text-sm sm:text-base flex items-center gap-2.5 shadow-lg transition-all active:scale-95 cursor-pointer ${
            isPlaying
              ? 'bg-solar-gold hover:bg-solar-gold/90 text-plum-deep shadow-solar-gold/25'
              : 'bg-plum-royal hover:bg-plum-deep text-white shadow-plum-royal/30'
          }`}
        >
          {isPlaying ? (
            <>
              <Pause className="w-5 h-5 fill-current" />
              <span>{isAr ? 'إيقاف مؤقت' : 'Pause'}</span>
            </>
          ) : (
            <>
              <Play className="w-5 h-5 fill-current" />
              <span>{isAr ? 'بدء الاستماع المتواصل ⚡' : 'Start Immersion ⚡'}</span>
            </>
          )}
          <kbd
            className={`hidden sm:inline-block font-mono text-[10px] px-2 py-0.5 rounded-md ${
              isPlaying
                ? 'bg-plum-deep/15 text-plum-deep border border-plum-deep/20'
                : 'bg-white/15 text-white border border-white/25'
            }`}
          >
            Space
          </kbd>
        </button>

        {/* Next */}
        <button
          type="button"
          onClick={handleNext}
          aria-label={isAr ? 'الكلمة التالية' : 'Next Word'}
          className="min-h-[44px] min-w-[44px] p-3 rounded-2xl bg-plum-soft dark:bg-zinc-900 border border-plum-border dark:border-zinc-800 text-plum-deep dark:text-zinc-300 hover:bg-plum-border/60 dark:hover:bg-zinc-800 transition-all active:scale-95 cursor-pointer flex items-center justify-center gap-1.5"
          title={isAr ? 'الكلمة التالية (→)' : 'Next Word (→)'}
        >
          <kbd className="hidden sm:inline-block font-mono text-[10px] text-zinc-500 dark:text-zinc-400 bg-white/80 dark:bg-zinc-800 px-1 py-0.5 rounded border border-plum-border dark:border-zinc-700">→</kbd>
          <SkipForward className="w-5 h-5" />
        </button>
      </div>

      {/* Speed Selector */}
      <div className="flex items-center justify-center gap-2 flex-wrap">
        <span className="text-[11px] font-bold text-zinc-500 dark:text-zinc-400 flex items-center gap-1">
          <Gauge className="w-3.5 h-3.5" />
          <span>{isAr ? 'سرعة الإلقاء:' : 'Playback Speed:'}</span>
        </span>
        {[
          { rate: 0.75, key: '1' },
          { rate: 0.9, key: '2' },
          { rate: 1.0, key: '3' },
          { rate: 1.2, key: '4' },
        ].map(({ rate, key }) => (
          <button
            key={rate}
            type="button"
            onClick={() => {
              soundSynth.playTactileClick();
              haptic.vibrateLight();
              setSpeechRate(rate);
            }}
            className={`min-h-[44px] sm:min-h-[34px] px-3 py-1 rounded-xl text-xs font-mono font-bold tabular-nums transition-colors cursor-pointer flex items-center gap-1 ${
              speechRate === rate
                ? 'bg-plum-royal text-white dark:bg-solar-gold dark:text-plum-deep shadow-xs'
                : 'bg-plum-soft dark:bg-zinc-900 text-plum-deep dark:text-zinc-400 hover:bg-plum-border/60 dark:hover:text-zinc-200 border border-plum-border dark:border-zinc-800'
            }`}
          >
            <span>{rate}x</span>
            <kbd className="text-[9px] opacity-60">[{key}]</kbd>
          </button>
        ))}
      </div>

      {/* Keyboard Helper Hint */}
      <div className="text-center pt-1 border-t border-plum-border/60 dark:border-zinc-800">
        <p className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
          {isAr
            ? '⌨️ [Space: تشغيل/إيقاف مؤقت • ←/→: الكلمة السابقة/التالية • 1-4: السرعة • Esc: إغلاق]'
            : '⌨️ [Space: Play/Pause • ←/→: Prev/Next • 1-4: Speed • Esc: Close]'}
        </p>
      </div>
    </div>
  );

  return (
    <PageScreen
      isOpen={isOpen}
      onClose={handleClose}
      pageId="hands-free-immersion"
      title={isAr ? 'الانغماس الصوتي المتواصل (Hands-Free)' : 'Hands-Free Audio Immersion'}
      subtitle={
        <>
          <span className="font-mono">{languageName}</span> •{' '}
          {isAr
            ? 'تعلم ذاتي مستمر أثناء المشي أو الجيم أو التنقل دون لمس الشاشة'
            : 'Continuous loop of words, recall silence & context sentences'}
        </>
      }
      icon={<Headphones className="w-5 h-5 animate-pulse" />}
      footer={controlsFooter}
      desktopMaxWidthClassName="max-w-2xl"
      contentClassName="p-4 sm:p-6 flex flex-col"
    >
      {/* Main Center Stage (Plum Cockpit Hero) */}
      <div className="plum-cockpit rounded-3xl p-5 sm:p-8 flex flex-col items-center justify-center my-auto space-y-8 text-center max-w-2xl mx-auto w-full select-none text-white">
        {/* Counter & Level Badge */}
        <div className="flex items-center gap-2">
          <span className="font-mono text-xs font-black text-indigo-300 bg-indigo-950/80 px-3 py-1 rounded-full border border-indigo-800/60">
            {currentIndex + 1} / {words.length}
          </span>
          <span className="text-[10px] uppercase font-bold text-zinc-400 bg-zinc-900 px-2.5 py-1 rounded-full border border-zinc-800">
            {currentWord.level} • {currentWord.partOfSpeech}
          </span>
          {currentWord.isIdiom && (
            <span className="text-[10px] font-bold text-amber-300 bg-amber-950/80 px-2.5 py-1 rounded-full border border-amber-800/60">
              {isAr ? 'تعبير اصطلاحي 🎭' : 'Idiom 🎭'}
            </span>
          )}
        </div>

        {/* Big Word Display with Ambient Glow */}
        <div className="space-y-3">
          <h1 className="text-5xl sm:text-7xl font-black font-serif tracking-tight text-zinc-100 drop-shadow-[0_0_40px_rgba(99,102,241,0.25)]">
            {currentWord.word}
          </h1>
          <p className="font-mono text-sm sm:text-base text-indigo-400">
            {currentWord.phonetic}
          </p>
        </div>

        {/* Dynamic Phase Indicator / Audio Waves */}
        <div className="flex flex-col items-center gap-2">
          <div className="flex items-center gap-1.5 h-8">
            {[0.4, 0.8, 1.2, 0.6, 1.0, 0.7, 0.3].map((height, i) => (
              <span
                key={i}
                className={`w-1.5 rounded-full transition-all duration-300 ${
                  isPlaying && phase !== 'idle'
                    ? 'bg-indigo-400 animate-pulse'
                    : 'bg-zinc-800'
                }`}
                style={{
                  height: isPlaying && phase !== 'idle' ? `${height * 28}px` : '6px',
                  animationDelay: `${i * 120}ms`,
                }}
              />
            ))}
          </div>

          <span className="text-xs uppercase font-mono tracking-widest text-zinc-400">
            {phase === 'speaking_word' && (isAr ? '🔊 نطق الكلمة المستهدفة...' : '🔊 Speaking Word...')}
            {phase === 'recall_pause' && (isAr ? '🧠 صمت الاستدعاء الذهني النشط...' : '🧠 Active Recall Silence...')}
            {phase === 'speaking_sentence' && (isAr ? '📖 نطق الجملة السياقية الكاملة...' : '📖 Context Sentence...')}
            {phase === 'idle' && (isAr ? 'اضغط تشغيل لبدء الانغماس الصوتي' : 'Press Play to Begin Immersion')}
          </span>
        </div>

        {/* Arabic Translation Card */}
        <div className="w-full p-5 rounded-3xl bg-zinc-900/80 border border-zinc-800/90 backdrop-blur-xl space-y-2">
          <h2 className="text-2xl sm:text-3xl font-black text-emerald-400">
            {currentWord.translationAr}
          </h2>
          {currentWord.contextSentence && (
            <div
              role="button"
              tabIndex={0}
              onClick={() => {
                soundSynth.playTactileClick();
                haptic.vibrateLight();
                speechService.speak(currentWord.contextSentence, speechCode, speechRate * 0.95);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  soundSynth.playTactileClick();
                  haptic.vibrateLight();
                  speechService.speak(currentWord.contextSentence, speechCode, speechRate * 0.95);
                }
              }}
              className="pt-2 border-t border-zinc-800/70 text-xs sm:text-sm text-zinc-300 space-y-1 cursor-pointer hover:bg-zinc-800/40 p-2 rounded-xl transition-all"
              title={isAr ? 'اضغط للاستماع للجملة السياقية 🔊' : 'Click to hear sentence 🔊'}
            >
              <div className="flex items-center justify-between text-indigo-400 text-[11px] font-bold">
                <span>{isAr ? '📖 جملة السياق (اضغط للاستماع):' : '📖 Context Sentence (tap to hear):'}</span>
                <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-indigo-950/60 border border-indigo-800/40">🔊 TTS</span>
              </div>
              <p className="italic text-zinc-200">"{currentWord.contextSentence}"</p>
              <p className="text-emerald-400/90">"{currentWord.contextSentenceAr}"</p>
            </div>
          )}
        </div>
      </div>
    </PageScreen>
  );
};
