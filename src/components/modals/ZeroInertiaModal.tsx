import React, { useState, useEffect } from 'react';
import {
  AlertTriangle,
  X,
  Play,
  CheckCircle,
  Zap,
  Smile,
} from 'lucide-react';
import { useWorkerTimer } from '../../hooks/useWorkerTimer';
import { soundSynth } from '../../services/soundSynthesizer';
import { haptic } from '../../services/vibrationService';
import { useTranslation } from '../../i18n/LanguageContext';

interface ZeroInertiaModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCompletedInertiaBreak: () => void;
}

const MICRO_TASKS_AR = [
  'اقرأ آية واحدة فقط من المصحف الشريف بتدبر',
  'افتح محرر الأكواد واكتب سطراً واحداً فقط أو تعليق توضيحي',
  'اشرب كوب ماء كبير وقم بعمل 5 حركات إطالة خفيفة',
  'اقرأ صفحة واحدة أو فقرة واحدة من كتابك الحالي',
];

const MICRO_TASKS_EN = [
  'Read just one Ayah mindfully from the Holy Quran',
  'Open your code editor and write exactly one line or comment',
  'Drink a tall glass of water and do 5 gentle mobility stretches',
  'Read one single page or paragraph from your current book',
];

export const ZeroInertiaModal: React.FC<ZeroInertiaModalProps> = ({
  isOpen,
  onClose,
  onCompletedInertiaBreak,
}) => {
  const { t, language } = useTranslation();

  const [selectedTaskIndex, setSelectedTaskIndex] = useState(0);
  const [isStarted, setIsStarted] = useState(false);
  const [isDone, setIsDone] = useState(false);

  const microTasks = language === 'ar' ? MICRO_TASKS_AR : MICRO_TASKS_EN;

  // 3-minute non-threatening micro-timer (180 sec)
  const timer = useWorkerTimer();

  useEffect(() => {
    if (!isOpen) {
      setIsStarted(false);
      setIsDone(false);
      timer.stopTimer();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleStartMicroTask = () => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    setIsStarted(true);
    timer.startTimer(3 * 60, () => {
      soundSynth.playCompletionChime();
      haptic.vibrateWorkDone();
      setIsDone(true);
    });
  };

  const handleCompleteEarly = () => {
    soundSynth.playCompletionChime();
    haptic.vibrateWorkDone();
    timer.stopTimer();
    setIsDone(true);
  };

  const handleFinishAndResume = () => {
    onCompletedInertiaBreak();
    onClose();
  };

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in transition-colors duration-200">
      {/* Backdrop - Click outside to close */}
      <div
        className="fixed inset-0 bg-slate-900/60 dark:bg-black/80 backdrop-blur-sm cursor-pointer"
        onClick={() => {
          soundSynth.playTactileClick();
          haptic.vibrateLight();
          onClose();
        }}
      />
      <div className="relative z-10 w-full max-w-md rounded-3xl modal-surface border border-plum-border dark:border-white/10 overflow-hidden">
        {/* Modal Header */}
        <div className="px-6 py-4 plum-cockpit border-b border-white/10 flex items-center justify-between text-white">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-xl bg-solar-gold/20 text-solar-gold border border-solar-gold/35 shrink-0">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">
                {t('panic_modal_title')}
              </h3>
              <p className="text-xs text-solar-gold-soft">
                {t('panic_modal_sub')}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label={t('close')}
            className="touch-target w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full bg-white/10 text-white/80 hover:text-white hover:bg-white/20 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {!isDone ? (
            <>
              {/* Cognitive Safe Space Message */}
              <div className="p-3.5 rounded-xl bg-plum-soft border border-plum-border dark:bg-plum-royal/25 dark:border-white/10 text-xs text-plum-deep dark:text-zinc-200 space-y-1.5 leading-relaxed">
                <span className="font-bold text-solar-gold-ink dark:text-solar-gold flex items-center gap-1">
                  <Smile className="w-3.5 h-3.5" />
                  <span>{t('panic_safe_space_title')}</span>
                </span>
                <p className="text-zinc-700 dark:text-zinc-300">
                  {t('panic_safe_space_desc')}
                </p>
              </div>

              {/* Micro-Tasks Selection */}
              {!isStarted && (
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-plum-deep dark:text-zinc-300 block">
                    {t('panic_choose_task')}
                  </label>
                  {microTasks.map((task, idx) => (
                    <button
                      key={idx}
                      onClick={() => {
                        soundSynth.playTactileClick();
                        setSelectedTaskIndex(idx);
                      }}
                      className={`w-full min-h-[44px] p-2.5 rounded-xl text-xs text-start transition-all cursor-pointer flex items-center justify-between gap-2 ${
                        selectedTaskIndex === idx
                          ? 'bg-plum-soft border border-plum-royal/40 dark:bg-plum-royal/30 dark:border-solar-gold/40 text-plum-royal dark:text-plum-soft font-bold ring-2 ring-plum-royal/20'
                          : 'opaline-glass text-zinc-700 dark:text-zinc-300 hover:text-plum-deep dark:hover:text-zinc-100'
                      }`}
                    >
                      <span>{task}</span>
                      {selectedTaskIndex === idx && <Zap className="w-3.5 h-3.5 text-solar-gold-ink dark:text-solar-gold shrink-0" />}
                    </button>
                  ))}
                </div>
              )}

              {/* Timer Active View */}
              {isStarted && (
                <div className="p-6 rounded-2xl bg-plum-soft border border-plum-border dark:bg-plum-royal/25 dark:border-white/10 text-center space-y-3">
                  <div className="text-xs text-zinc-600 dark:text-zinc-400 font-medium">
                    {language === 'ar' ? 'المهمة المجهرية الجارية الآن:' : 'Task in progress:'}
                  </div>
                  <div className="text-sm font-bold text-plum-deep dark:text-zinc-100">
                    {microTasks[selectedTaskIndex]}
                  </div>
                  <div className="text-4xl font-mono font-bold text-plum-royal dark:text-solar-gold tabular-nums">
                    <bdi dir="ltr">{formatTime(timer.remainingSec)}</bdi>
                  </div>
                  <p className="text-[11px] text-zinc-600 dark:text-zinc-400 font-medium">
                    {language === 'ar' ? 'ابقَ مع هذه الدقائق الـ 3 فقط. ضغط خارجي منعدم تماماً.' : 'Stay with these 3 minutes. Zero external pressure.'}
                  </p>
                </div>
              )}

              {/* Actions */}
              <div className="pt-2 flex items-center gap-2">
                {!isStarted ? (
                  <button
                    onClick={handleStartMicroTask}
                    className="w-full min-h-[44px] py-3 px-4 rounded-xl bg-plum-royal hover:bg-plum-deep text-white font-bold text-xs flex items-center justify-center gap-2 transition-all shadow-md shadow-plum-royal/20 active:scale-95 cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-white" />
                    <span>{t('panic_start_btn')}</span>
                  </button>
                ) : (
                  <button
                    onClick={handleCompleteEarly}
                    className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-emerald-jewel hover:bg-emerald-jewel/90 text-white font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer shadow-md"
                  >
                    <CheckCircle className="w-4 h-4" />
                    <span>{t('panic_early_done')}</span>
                  </button>
                )}
              </div>
            </>
          ) : (
            /* Success Screen */
            <div className="p-6 rounded-2xl bg-emerald-mist border border-emerald-jewel/15 dark:bg-emerald-jewel/15 dark:border-emerald-jewel/30 text-center space-y-4">
              <div className="w-12 h-12 mx-auto rounded-full bg-emerald-jewel/15 text-emerald-jewel dark:text-emerald-mist flex items-center justify-center shadow-xs">
                <CheckCircle className="w-6 h-6" />
              </div>

              <div className="space-y-1">
                <h4 className="text-base font-bold text-emerald-jewel dark:text-emerald-mist">
                  {t('panic_success_title')}
                </h4>
                <p className="text-xs text-zinc-700 dark:text-zinc-300 leading-relaxed">
                  {t('panic_success_desc')}
                </p>
              </div>

              <button
                onClick={handleFinishAndResume}
                className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-emerald-jewel hover:bg-emerald-jewel/90 text-white font-bold text-xs transition-all cursor-pointer shadow-md"
              >
                {t('panic_resume_btn')}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
