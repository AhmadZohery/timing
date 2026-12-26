import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Volume2,
  CheckCircle2,
  XCircle,
  HelpCircle,
  ArrowRight,
  ArrowLeft,
  Sparkles,
  Headphones,
  FileEdit,
  Repeat,
  Flame,
  Copy,
  Check,
} from 'lucide-react';
import {
  type VocabularyWord,
  type CefrLevel,
  CEFR_LEVELS_INFO,
} from '../../data/languages/languageMeta';
import { spacedRepetition } from '../../services/spacedRepetitionService';
import { speechService } from '../../services/speechService';
import { soundSynth } from '../../services/soundSynthesizer';
import { haptic } from '../../services/vibrationService';
import { useTranslation } from '../../i18n/LanguageContext';
import { RootDeconstructorCard } from './RootDeconstructorCard';
import { triggerCelebrationConfetti } from '../../utils/gamification';

export type QuizMode = 'multiple_choice' | 'reverse_recall' | 'cloze_sentence' | 'listening';

interface LanguageQuizModalProps {
  isOpen: boolean;
  onClose: () => void;
  words?: VocabularyWord[];
  speechCode: string;
  onCompleted?: (score: number, total: number) => void;
  initialLevel?: CefrLevel | 'ALL';
}

export const LanguageQuizModal: React.FC<LanguageQuizModalProps> = ({
  isOpen,
  onClose,
  words = [],
  speechCode,
  onCompleted,
  initialLevel = 'ALL',
}) => {
  const { language, isRTL } = useTranslation();
  const isAr = language === 'ar';

  const [selectedLevel, setSelectedLevel] = useState<CefrLevel | 'ALL'>(initialLevel);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [isAnswerSubmitted, setIsAnswerSubmitted] = useState(false);
  const [score, setScore] = useState(0);
  const [isFinished, setIsFinished] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [activeQuizMode, setActiveQuizMode] = useState<QuizMode>('multiple_choice');
  const [quizStreak, setQuizStreak] = useState(0);
  const [maxQuizStreak, setMaxQuizStreak] = useState(0);
  const [copiedCert, setCopiedCert] = useState(false);
  const [vocabTick, setVocabTick] = useState(0);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    const targetLang = words?.[0]?.lang;
    void spacedRepetition.ensureLanguageLoaded(targetLang).then(() => {
      if (active) setVocabTick((t) => t + 1);
    });
    return () => {
      active = false;
    };
  }, [isOpen, words]);

  // Guaranteed words fallback so the modal NEVER blocks or fails
  const rawWords = useMemo(() => {
    void vocabTick;
    if (words && words.length > 0) return words;
    const today = spacedRepetition.getTodayWords();
    if (today && today.length > 0) return today;
    return spacedRepetition.getAllWordsForLanguage();
  }, [words, vocabTick]);

  // Words filtered by selectedLevel
  const effectiveWords = useMemo(() => {
    if (selectedLevel === 'ALL') return rawWords;
    const filtered = rawWords.filter((w) => w.level === selectedLevel);
    return filtered.length > 0 ? filtered : rawWords;
  }, [rawWords, selectedLevel]);

  // Level counts
  const levelCounts = useMemo(() => {
    const counts: Record<string, number> = { ALL: rawWords.length };
    CEFR_LEVELS_INFO.forEach((c) => {
      counts[c.level] = rawWords.filter((w) => w.level === c.level).length;
    });
    return counts;
  }, [rawWords]);

  // Reset state when opening with words
  useEffect(() => {
    if (isOpen) {
      setCurrentIndex(0);
      setSelectedOption(null);
      setIsAnswerSubmitted(false);
      setScore(0);
      setQuizStreak(0);
      setMaxQuizStreak(0);
      setIsFinished(false);
      setShowHint(false);
      setCopiedCert(false);
    }
  }, [isOpen, words]);

  const currentWord = effectiveWords[currentIndex] || effectiveWords[0];
  const currentWordProgress = currentWord ? spacedRepetition.getWordProgress(currentWord.id) : undefined;
  const isLeech = currentWord ? spacedRepetition.isLeechWord(currentWord.id) : false;

  // Dynamic Options Generator based on Quiz Mode (deterministic pure selection)
  const { options, correctAnswer } = useMemo(() => {
    void vocabTick;
    if (!currentWord) return { options: [], correctAnswer: '' };
    const lang = currentWord.lang;
    const langWords = spacedRepetition.getAllWordsForLanguage(lang);
    const seed =
      currentWord.id.split('').reduce((acc, ch, idx) => acc + ch.charCodeAt(0) * (idx + 1), 0) +
      currentIndex * 17 +
      activeQuizMode.length * 31;

    const pickDistractors = (pool: string[], count: number): string[] => {
      if (pool.length <= count) return [...pool];
      const result: string[] = [];
      const len = pool.length;
      for (let i = 0; i < count; i++) {
        const idx = (seed + i * 7) % len;
        let candidate = pool[idx];
        let step = 1;
        while (result.includes(candidate) && step < len) {
          candidate = pool[(idx + step) % len];
          step++;
        }
        result.push(candidate);
      }
      return result;
    };

    const rotateOptions = (arr: string[]): string[] => {
      if (arr.length <= 1) return arr;
      const offset = seed % arr.length;
      return [...arr.slice(offset), ...arr.slice(0, offset)];
    };

    if (activeQuizMode === 'reverse_recall' || activeQuizMode === 'cloze_sentence') {
      // Question is Arabic meaning / sentence; options are target words
      const correct = currentWord.word;
      const otherWords = langWords
        .map((w) => w.word)
        .filter((w) => w.toLowerCase() !== correct.toLowerCase());

      const distractors = pickDistractors(otherWords, 3);
      const combined = rotateOptions([correct, ...distractors]);
      return { options: combined, correctAnswer: correct };
    } else {
      // Standard Multiple Choice or Listening: Question is Foreign word/audio; options are Arabic translations
      const correct = currentWord.translationAr;
      const otherTranslations = langWords
        .map((w) => w.translationAr)
        .filter((t) => t !== correct);

      const fallbackDistractors = [
        'المواظبة المستمرة',
        'الانضباط الذاتي',
        'المرونة النفسية',
        'القدرة على التحمل',
        'التركيز العميق',
      ];

      const pool = otherTranslations.length >= 3 ? otherTranslations : [...otherTranslations, ...fallbackDistractors];
      const distractors = pickDistractors(pool, 3);
      const combined = rotateOptions([correct, ...distractors]);
      return { options: combined, correctAnswer: correct };
    }
  }, [currentWord, activeQuizMode, currentIndex, vocabTick]);

  // Automatically speak word in listening mode
  useEffect(() => {
    if (isOpen && activeQuizMode === 'listening' && currentWord) {
      const timer = setTimeout(() => {
        speechService.speak(currentWord.word, speechCode, 0.9);
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [isOpen, activeQuizMode, currentIndex, speechCode, currentWord]);

  const handleSpeakWord = () => {
    soundSynth.playTactileClick();
    speechService.speak(currentWord.word, speechCode, 0.9);
  };

  const handleSelectOption = (option: string) => {
    if (isAnswerSubmitted) return;
    setSelectedOption(option);
  };

  const handleSubmitAnswer = () => {
    if (!selectedOption || isAnswerSubmitted) return;

    const isCorrect = selectedOption.trim() === correctAnswer.trim();
    setIsAnswerSubmitted(true);

    if (isCorrect) {
      const nextStreak = quizStreak + 1;
      setQuizStreak(nextStreak);
      setMaxQuizStreak((prev) => Math.max(prev, nextStreak));
      soundSynth.playCompletionChime();
      haptic.vibrateLight();
      setScore((s) => s + 1);
      spacedRepetition.recordResult(currentWord.id, true, 'medium');

      if (nextStreak === 3 || nextStreak === 5 || nextStreak === 10) {
        haptic.vibrateSprintCelebration();
        triggerCelebrationConfetti();
      }
    } else {
      setQuizStreak(0);
      soundSynth.playWarningSound();
      haptic.vibrateWorkDone();
      spacedRepetition.recordResult(currentWord.id, false);
    }
  };

  const handleNextQuestion = () => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    setSelectedOption(null);
    setIsAnswerSubmitted(false);
    setShowHint(false);

    if (currentIndex + 1 < effectiveWords.length) {
      setCurrentIndex((i) => i + 1);
    } else {
      setIsFinished(true);
      const finalScore = score;
      if (finalScore / effectiveWords.length >= 0.75) {
        soundSynth.playCompletionChime();
        haptic.vibrateSprintCelebration();
        triggerCelebrationConfetti();
      }
      if (onCompleted) {
        onCompleted(finalScore, effectiveWords.length);
      }
    }
  };

  // Keyboard Shortcuts: 1-4 for options, Enter for Submit / Next, Esc to Close
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }

      if (isFinished) {
        if (e.key === 'Enter') {
          e.preventDefault();
          onClose();
        }
        return;
      }

      // Keyboard choices 1, 2, 3, 4
      if (!isAnswerSubmitted) {
        const num = parseInt(e.key, 10);
        if (num >= 1 && num <= options.length) {
          e.preventDefault();
          soundSynth.playTactileClick();
          haptic.vibrateLight();
          setSelectedOption(options[num - 1]);
          return;
        }

        if (e.key === 'Enter' && selectedOption) {
          e.preventDefault();
          handleSubmitAnswer();
        }
      } else {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleNextQuestion();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isFinished, isAnswerSubmitted, selectedOption, options, onClose, handleSubmitAnswer, handleNextQuestion]);

  const progressPercentage = Math.round(((currentIndex + 1) / effectiveWords.length) * 100);
  const ArrowIcon = isRTL ? ArrowLeft : ArrowRight;

  if (!isOpen || !currentWord || typeof document === 'undefined') return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isAr ? 'اختبار المفردات التفاعلي' : 'Interactive Vocabulary Quiz'}
      className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 bg-plum-deep/75 backdrop-blur-md animate-fade-in"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[92vh] rounded-[28px] bg-opaline-canvas dark:bg-zinc-950 border border-plum-border/80 dark:border-white/10 shadow-2xl overflow-hidden flex flex-col animate-scale-in text-zinc-900 dark:text-white cursor-default"
        onClick={(e) => e.stopPropagation()}
        dir={isAr ? 'rtl' : 'ltr'}
      >
        {/* Top Bar: Mode Switcher & Close (Edition 3 Plum Cockpit) */}
        <div className="flex items-center justify-between gap-2 p-4 sm:p-5 border-0 border-b border-solar-gold/25 plum-cockpit text-white shrink-0">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => {
                soundSynth.playTactileClick();
                setActiveQuizMode('multiple_choice');
                setSelectedOption(null);
                setIsAnswerSubmitted(false);
              }}
              className={`touch-target-y px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1 cursor-pointer shrink-0 ${
                activeQuizMode === 'multiple_choice'
                  ? 'bg-solar-gold text-plum-deep shadow-xs'
                  : 'bg-white/10 text-white/80 hover:bg-white/15'
              }`}
            >
              <Repeat className="w-3 h-3" />
              <span>{isAr ? 'ترجمة' : 'Meaning'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                soundSynth.playTactileClick();
                setActiveQuizMode('reverse_recall');
                setSelectedOption(null);
                setIsAnswerSubmitted(false);
              }}
              className={`touch-target-y px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1 cursor-pointer shrink-0 ${
                activeQuizMode === 'reverse_recall'
                  ? 'bg-solar-gold text-plum-deep shadow-xs'
                  : 'bg-white/10 text-white/80 hover:bg-white/15'
              }`}
            >
              <Sparkles className="w-3 h-3" />
              <span>{isAr ? 'استدعاء عكسي' : 'Reverse'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                soundSynth.playTactileClick();
                setActiveQuizMode('cloze_sentence');
                setSelectedOption(null);
                setIsAnswerSubmitted(false);
              }}
              className={`touch-target-y px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1 cursor-pointer shrink-0 ${
                activeQuizMode === 'cloze_sentence'
                  ? 'bg-solar-gold text-plum-deep shadow-xs'
                  : 'bg-white/10 text-white/80 hover:bg-white/15'
              }`}
            >
              <FileEdit className="w-3 h-3" />
              <span>{isAr ? 'فراغ السياق' : 'Cloze'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                soundSynth.playTactileClick();
                setActiveQuizMode('listening');
                setSelectedOption(null);
                setIsAnswerSubmitted(false);
              }}
              className={`touch-target-y px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1 cursor-pointer shrink-0 ${
                activeQuizMode === 'listening'
                  ? 'bg-solar-gold text-plum-deep shadow-xs'
                  : 'bg-white/10 text-white/80 hover:bg-white/15'
              }`}
            >
              <Headphones className="w-3 h-3" />
              <span>{isAr ? 'استماع' : 'Audio'}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? 'إغلاق' : 'Close'}
            className="touch-target w-11 h-11 rounded-full bg-white/10 text-white/85 hover:text-white hover:bg-white/20 flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-4 overflow-y-auto flex-1">
        {/* CEFR Level Selector Filter */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          <button
            type="button"
            onClick={() => {
              soundSynth.playTactileClick();
              haptic.vibrateLight();
              setSelectedLevel('ALL');
              setCurrentIndex(0);
              setSelectedOption(null);
              setIsAnswerSubmitted(false);
            }}
            className={`touch-target-y px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
              selectedLevel === 'ALL'
                ? 'bg-plum-royal text-white dark:bg-solar-gold dark:text-plum-deep shadow-xs'
                : 'opaline-glass text-plum-deep dark:text-zinc-300'
            }`}
          >
            <span>{isAr ? 'الكل' : 'All'}</span>
            <span className="text-[11px] opacity-80 ms-1 font-mono">({levelCounts.ALL || 0})</span>
          </button>
          {CEFR_LEVELS_INFO.map((lvl) => {
            const count = levelCounts[lvl.level] || 0;
            const isSelected = selectedLevel === lvl.level;
            return (
              <button
                key={lvl.level}
                type="button"
                onClick={() => {
                  soundSynth.playTactileClick();
                  haptic.vibrateLight();
                  setSelectedLevel(lvl.level);
                  setCurrentIndex(0);
                  setSelectedOption(null);
                  setIsAnswerSubmitted(false);
                }}
                className={`touch-target-y px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1 border tabular-nums ${
                  isSelected
                    ? 'bg-plum-royal border-plum-royal text-white dark:bg-solar-gold dark:border-solar-gold dark:text-plum-deep shadow-xs'
                    : 'opaline-glass text-plum-deep dark:text-zinc-300 hover:border-plum-royal/50'
                }`}
              >
                <span className="font-mono font-bold">{lvl.level}</span>
                <span className="text-[11px] opacity-80 font-mono">({count})</span>
              </button>
            );
          })}
        </div>

        {/* Quiz Progress Bar & Dynamic Streak Multiplier */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
            <span className="flex items-center gap-1.5">
              <span>{isAr ? 'السؤال' : 'Question'} <bdi dir="ltr">{currentIndex + 1} / {effectiveWords.length}</bdi></span>
              <span className="px-1.5 py-0.5 rounded bg-plum-soft dark:bg-plum-royal/40 text-plum-royal dark:text-plum-soft font-mono font-bold text-[11px]">
                {currentWord.level}
              </span>
            </span>

            <div className="flex items-center gap-2">
              {quizStreak >= 2 && (
                <span className="px-2 py-0.5 rounded-lg bg-solar-gold-soft dark:bg-solar-gold/20 text-solar-gold-ink dark:text-solar-gold font-bold text-[11px] flex items-center gap-1 border border-solar-gold/35 animate-pulse">
                  <Flame className="w-3.5 h-3.5 fill-current" />
                  <span>{quizStreak} {isAr ? 'متتالية!' : 'Streak!'}</span>
                </span>
              )}
              <span className="font-bold text-emerald-jewel dark:text-emerald-mist">
                {score} {isAr ? 'إجابات صحيحة' : 'Correct'}
              </span>
            </div>
          </div>
          <div className="w-full h-1.5 rounded-full bg-plum-soft dark:bg-zinc-800 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-plum-royal via-emerald-jewel to-solar-gold rounded-full transition-all duration-300"
              style={{ width: `${progressPercentage}%` }}
            />
          </div>
        </div>

        {!isFinished ? (
          <div className="space-y-4">
            {/* Question Card Display */}
            <div className="p-4 sm:p-5 rounded-2xl opaline-glass bg-plum-soft/65 dark:bg-plum-royal/25 border border-plum-border dark:border-plum-royal/45 text-center space-y-2">
              {activeQuizMode === 'listening' ? (
                <div className="py-3 space-y-2.5">
                  <div className="w-14 h-14 mx-auto rounded-full plum-cockpit text-solar-gold flex items-center justify-center shadow-md animate-pulse">
                    <Headphones className="w-7 h-7" />
                  </div>
                  <div className="flex items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={handleSpeakWord}
                      className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-white dark:bg-zinc-900 text-plum-royal dark:text-solar-gold font-bold text-xs border border-plum-border dark:border-white/15 shadow-2xs hover:bg-plum-soft/60 cursor-pointer active:scale-95"
                    >
                      <Volume2 className="w-4 h-4" />
                      <span>{isAr ? 'استمع (1.0x)' : 'Play (1.0x)'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        soundSynth.playTactileClick();
                        speechService.speak(currentWord.word, speechCode, 0.75);
                      }}
                      className="min-h-[44px] inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white dark:bg-zinc-900 text-plum-royal dark:text-solar-gold font-mono font-bold text-xs border border-plum-border dark:border-white/15 shadow-2xs hover:bg-plum-soft/60 cursor-pointer active:scale-95"
                      title={isAr ? 'نطق هادئ وبطيء' : 'Slow audio'}
                    >
                      <span>0.75x 🐢</span>
                    </button>
                  </div>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400">
                    {isAr ? 'استمع جيداً ثم اختر المعنى العربي المطابق' : 'Listen carefully and select the Arabic meaning'}
                  </p>
                </div>
              ) : activeQuizMode === 'reverse_recall' ? (
                <div className="py-2 space-y-1">
                  <span className="text-[11px] font-bold text-plum-royal dark:text-solar-gold">
                    {isAr ? 'ما هي الكلمة الأجنبية المطابقة لهذا المعنى؟' : 'What is the foreign word for this?'}
                  </span>
                  <h2 className="text-lg sm:text-xl font-bold text-plum-deep dark:text-white">
                    {currentWord.translationAr}
                  </h2>
                </div>
              ) : activeQuizMode === 'cloze_sentence' ? (
                <div className="py-2 space-y-1.5 text-start sm:text-center">
                  <span className="text-[11px] font-bold text-plum-royal dark:text-solar-gold block">
                    {isAr ? 'أكمل الفراغ بالكلمة الصحيحة:' : 'Fill in the blank with the correct word:'}
                  </span>
                  <p dir="ltr" className="text-sm sm:text-base font-semibold text-plum-deep dark:text-white font-serif">
                    {currentWord.contextSentence
                      ? currentWord.contextSentence.replace(
                          new RegExp(currentWord.word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'),
                          '_______'
                        )
                      : '_______'}
                  </p>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400">
                    «{currentWord.contextSentenceAr}»
                  </p>
                </div>
              ) : (
                <div className="py-2 space-y-1">
                  <div className="flex items-center justify-center gap-2">
                    <h2 className="text-xl sm:text-2xl font-bold text-plum-deep dark:text-white font-mono">
                      {currentWord.word}
                    </h2>
                    <button
                      type="button"
                      onClick={handleSpeakWord}
                      aria-label={isAr ? 'استماع للنطق' : 'Pronounce word'}
                      className="touch-target p-2 rounded-xl text-plum-royal dark:text-solar-gold hover:bg-plum-soft dark:hover:bg-plum-royal/40 cursor-pointer"
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                  </div>
                  <span className="text-xs text-zinc-500 dark:text-zinc-400 font-mono">
                    {currentWord.phonetic} • {currentWord.level}
                  </span>
                </div>
              )}

              {/* Hint Toggle */}
              {showHint && (
                <p dir="ltr" className="text-xs text-solar-gold-ink dark:text-solar-gold font-medium bg-solar-gold-soft dark:bg-solar-gold/15 border border-solar-gold/30 p-2.5 rounded-xl animate-fade-in font-serif">
                  💡 “{currentWord.contextSentence}”
                </p>
              )}
            </div>

            {/* Hint Button */}
            {!isAnswerSubmitted && !showHint && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowHint(true)}
                  className="touch-target-y flex items-center gap-1 text-[11px] font-bold text-zinc-500 hover:text-plum-royal dark:hover:text-solar-gold cursor-pointer"
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                  <span>{isAr ? 'أظهر تلميحاً' : 'Show Hint'}</span>
                </button>
              </div>
            )}

            {/* Options Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {options.map((opt, idx) => {
                const isSelected = selectedOption === opt;
                const isCorrect = opt.trim() === correctAnswer.trim();

                let style = 'opaline-glass text-plum-deep dark:text-zinc-200 hover:border-plum-royal/50';

                if (isAnswerSubmitted) {
                  if (isCorrect) {
                    style = 'bg-emerald-mist dark:bg-emerald-jewel/30 border border-emerald-jewel text-emerald-jewel dark:text-emerald-mist font-bold ring-2 ring-emerald-jewel/30';
                  } else if (isSelected && !isCorrect) {
                    style = 'bg-rose-50 dark:bg-rose-950/40 border border-rose-400 text-rose-700 dark:text-rose-300 font-bold ring-2 ring-rose-500/30';
                  }
                } else if (isSelected) {
                  style = 'bg-plum-soft dark:bg-plum-royal/35 border border-plum-royal text-plum-deep dark:text-white font-bold ring-2 ring-plum-royal/30';
                }

                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={isAnswerSubmitted}
                    onClick={() => handleSelectOption(opt)}
                    className={`min-h-[48px] p-3.5 rounded-2xl text-sm text-start font-medium transition-all flex items-center justify-between gap-3 cursor-pointer ${style}`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-6 h-6 rounded-xl bg-plum-soft/80 dark:bg-zinc-800 text-plum-deep dark:text-zinc-300 text-xs font-mono font-bold tabular-nums flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <span className="truncate font-sans font-semibold">{opt}</span>
                    </div>
                    {isAnswerSubmitted && isCorrect && <CheckCircle2 className="w-4 h-4 text-emerald-jewel dark:text-emerald-mist shrink-0" />}
                    {isAnswerSubmitted && isSelected && !isCorrect && <XCircle className="w-4 h-4 text-rose-600 shrink-0" />}
                  </button>
                );
              })}
            </div>

            {/* Learning Reinforcement Hub (Context Sentence, Collocations & Mnemonic Hook) */}
            {isAnswerSubmitted && (
              <div className="space-y-2 pt-1 animate-fade-in text-start">
                {/* Context Sentence */}
                <div className="p-3 rounded-2xl opaline-glass text-xs space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <p dir="ltr" className="font-serif font-semibold text-plum-deep dark:text-zinc-100 leading-relaxed flex-1">
                      “{currentWord.contextSentence}”
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        soundSynth.playTactileClick();
                        speechService.speak(currentWord.contextSentence, speechCode, 0.9);
                      }}
                      aria-label={isAr ? 'استمع للجملة كاملة' : 'Listen full sentence'}
                      className="touch-target p-1.5 rounded-lg text-plum-royal dark:text-solar-gold hover:bg-plum-soft dark:hover:bg-plum-royal/40 shrink-0 cursor-pointer"
                      title={isAr ? 'استمع للجملة كاملة' : 'Listen full sentence'}
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                  </div>
                  <p className="text-emerald-jewel dark:text-emerald-mist font-sans font-medium">
                    «{currentWord.contextSentenceAr}»
                  </p>
                </div>

                {/* Collocations */}
                {currentWord.collocations && currentWord.collocations.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    <span className="text-[11px] font-bold text-zinc-500 dark:text-zinc-400 shrink-0">
                      {isAr ? '🔗 متلازمات شائعة:' : '🔗 Collocations:'}
                    </span>
                    {currentWord.collocations.map((col, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          soundSynth.playTactileClick();
                          haptic.vibrateLight();
                          speechService.speak(col, speechCode, 0.95);
                        }}
                        className="touch-target-y px-2.5 py-1 rounded-lg bg-plum-soft hover:bg-plum-border/60 dark:bg-plum-royal/35 dark:hover:bg-plum-royal/55 text-plum-royal dark:text-plum-soft border border-plum-border dark:border-plum-royal/50 text-[11px] font-medium flex items-center gap-1 cursor-pointer transition-all active:scale-95"
                        title={isAr ? 'انقر للاستماع للنطق' : 'Click to hear pronunciation'}
                      >
                        <span>{col}</span>
                        <Volume2 className="w-3 h-3 opacity-60" />
                      </button>
                    ))}
                  </div>
                )}

                {/* Mnemonic Hook */}
                {currentWord.mnemonicHook && (
                  <div className="p-2.5 rounded-xl bg-solar-gold-soft dark:bg-solar-gold/15 border border-solar-gold/30 flex items-start gap-2 text-xs">
                    <span className="text-base shrink-0">🧠</span>
                    <div>
                      <span className="font-bold text-solar-gold-ink dark:text-solar-gold block text-[11px]">
                        {isAr ? 'خطاف الذاكرة الصوري (Mnemonic Hook):' : 'Visual Memory Hook:'}
                      </span>
                      <p className="text-plum-deep/85 dark:text-solar-gold-soft/90 text-[11px] leading-relaxed font-sans">
                        {currentWord.mnemonicHook}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Cognitive Knot Breaker & Etymology Deconstructor */}
            {isAnswerSubmitted && (selectedOption?.trim() !== correctAnswer.trim() || isLeech) && (
              <div className="pt-2 animate-fade-in">
                <RootDeconstructorCard
                  word={currentWord}
                  isAr={isAr}
                  isLeech={isLeech}
                  timesIncorrect={currentWordProgress?.timesIncorrect || 1}
                  easeFactor={currentWordProgress?.easeFactor ?? 2.5}
                  defaultExpanded={true}
                />
              </div>
            )}

            {/* Action Bar & Keyboard Hint */}
            <div className="pt-2 space-y-2">
              {!isAnswerSubmitted ? (
                <button
                  type="button"
                  disabled={!selectedOption}
                  onClick={handleSubmitAnswer}
                  className="w-full min-h-[44px] py-3.5 rounded-2xl bg-plum-royal hover:bg-plum-deep disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold text-sm shadow-md active:scale-95 transition-all cursor-pointer"
                >
                  {isAr ? 'تأكيد الإجابة (Enter ↵)' : 'Check Answer (Enter ↵)'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleNextQuestion}
                  className="w-full min-h-[44px] py-3.5 rounded-2xl bg-emerald-jewel hover:bg-emerald-jewel/90 text-white font-bold text-sm shadow-md flex items-center justify-center gap-2 active:scale-95 transition-all cursor-pointer"
                >
                  <span>{isAr ? 'السؤال التالي (Enter ↵)' : 'Next Question (Enter ↵)'}</span>
                  <ArrowIcon className="w-4 h-4" />
                </button>
              )}
              <div className="text-center">
                <span className="text-[11px] font-mono text-zinc-400 dark:text-zinc-500">
                  {isAr ? '⌨️ [اضغط 1-4 للاختيار السريع • Enter للتأكيد والتقدم]' : '⌨️ [Press 1-4 to select • Enter to submit & next]'}
                </span>
              </div>
            </div>
          </div>
        ) : (
          /* Finished Screen with Royal CEFR Certificate Seal */
          <div className="py-4 text-center space-y-4 animate-scale-in">
            {/* Royal CEFR Certificate Seal for High Performers */}
            {score / effectiveWords.length >= 0.75 ? (
              <div className="p-5 rounded-3xl opaline-glass bg-solar-gold-soft/90 dark:bg-solar-gold/12 border-2 border-solar-gold/50 relative overflow-hidden shadow-lg space-y-3">
                <div className="flex items-center justify-between text-[11px] font-mono font-bold text-solar-gold-ink dark:text-solar-gold">
                  <span className="bg-solar-gold/20 px-2.5 py-0.5 rounded-full border border-solar-gold/35">
                    ★ CEFR MASTERY SEAL
                  </span>
                  {maxQuizStreak >= 3 && (
                    <span className="flex items-center gap-1 text-solar-gold-ink dark:text-solar-gold tabular-nums">
                      <Flame className="w-3.5 h-3.5 fill-current" />
                      <span>{isAr ? `أعلى متتالية: ${maxQuizStreak}` : `Max Streak: ${maxQuizStreak}`}</span>
                    </span>
                  )}
                </div>

                <div className="w-16 h-16 mx-auto rounded-3xl plum-cockpit text-solar-gold flex items-center justify-center text-3xl shadow-md ring-4 ring-solar-gold/25 animate-bounce">
                  🏅
                </div>

                <div className="space-y-1">
                  <span className="text-[11px] font-bold text-solar-gold-ink dark:text-solar-gold block font-mono">
                    {isAr ? 'ختم اعتماد الكفاءة اللغوية' : 'Official CEFR Competency Seal'}
                  </span>
                  <h4 className="text-xl font-bold text-plum-deep dark:text-white font-serif">
                    {selectedLevel === 'ALL'
                      ? (isAr ? 'إتقان بنك المفردات الشامل' : 'Comprehensive Vocabulary Mastery')
                      : `${selectedLevel} • ${CEFR_LEVELS_INFO.find((l) => l.level === selectedLevel)?.titleAr || selectedLevel}`}
                  </h4>
                  <p className="text-xs text-zinc-700 dark:text-zinc-300 max-w-sm mx-auto leading-relaxed tabular-nums">
                    {isAr
                      ? `أحرزت دقة إتقان استثنائية بلغت ${Math.round((score / effectiveWords.length) * 100)}% (+${score * 10} XP)، مؤكداً استيعابك العميق للمفردات!`
                      : `Achieved an outstanding ${Math.round((score / effectiveWords.length) * 100)}% accuracy (+${score * 10} XP), validating deep vocabulary retention!`}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    soundSynth.playTactileClick();
                    haptic.vibrateLight();
                    const certText = `🏅 شهادة اعتماد الكفاءة اللغوية (CEFR)\nالمستوى: ${selectedLevel}\nالنتيجة: ${score}/${effectiveWords.length} (${Math.round((score / effectiveWords.length) * 100)}%)\nأعلى متتالية إتقان: ${maxQuizStreak}\nتاريخ الاعتماد: ${new Date().toLocaleDateString('ar-EG')}`;
                    navigator.clipboard.writeText(certText);
                    setCopiedCert(true);
                    setTimeout(() => setCopiedCert(false), 2500);
                  }}
                  className="min-h-[44px] inline-flex items-center gap-1.5 py-2 px-4 rounded-xl bg-solar-gold hover:bg-solar-gold/90 text-plum-deep font-bold text-xs shadow-sm cursor-pointer transition-transform active:scale-95"
                >
                  {copiedCert ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>{isAr ? 'تم نسخ الشهادة للحافظة!' : 'Certificate Copied!'}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>{isAr ? 'نسخ بطاقة الاعتماد والشهادة 📋' : 'Copy Certificate 📋'}</span>
                    </>
                  )}
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="w-16 h-16 mx-auto rounded-3xl bg-emerald-mist dark:bg-emerald-jewel/25 text-emerald-jewel dark:text-emerald-mist flex items-center justify-center shadow-xs text-3xl">
                  🏆
                </div>
                <div className="space-y-1">
                  <h3 className="text-xl font-bold text-plum-deep dark:text-white">
                    {isAr ? 'اكتمل الاختبار بنجاح!' : 'Quiz Completed!'}
                  </h3>
                  <p className="text-sm text-zinc-600 dark:text-zinc-400 tabular-nums">
                    {isAr
                      ? `أحرزت ${score} من إجمالي ${effectiveWords.length} كلمات (+${score * 10} XP)`
                      : `You scored ${score} out of ${effectiveWords.length} words (+${score * 10} XP)`}
                  </p>
                </div>
              </div>
            )}

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  soundSynth.playTactileClick();
                  setCurrentIndex(0);
                  setSelectedOption(null);
                  setIsAnswerSubmitted(false);
                  setScore(0);
                  setQuizStreak(0);
                  setMaxQuizStreak(0);
                  setIsFinished(false);
                  setShowHint(false);
                }}
                className="flex-1 min-h-[44px] py-3 rounded-2xl bg-plum-soft hover:bg-plum-border/60 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-plum-deep dark:text-zinc-200 font-bold text-xs cursor-pointer transition-colors"
              >
                {isAr ? 'إعادة الاختبار 🔄' : 'Retake Quiz 🔄'}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="flex-1 min-h-[44px] py-3 rounded-2xl bg-emerald-jewel hover:bg-emerald-jewel/90 text-white font-bold text-xs shadow-md cursor-pointer transition-all active:scale-95"
              >
                {isAr ? 'تم، متابعة اليوم ✔' : 'Done & Continue ✔'}
              </button>
            </div>
          </div>
        )}
        </div>
      </div>
    </div>,
    document.body
  );
};
