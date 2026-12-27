import React, { useState, useEffect, useRef } from 'react';
import { BookOpen, CheckCircle, Plus, Mic, MicOff, Volume2 } from 'lucide-react';
import { PageScreen } from '../../ui/PageScreen';
import { useTranslation } from '../../i18n/LanguageContext';
import { soundSynth } from '../../services/soundSynthesizer';
import { haptic } from '../../services/vibrationService';
import { RecitationCadenceDetector, type VadState } from '../../utils/audioVAD';
import { notify } from '../../ui/toast';

interface QuranPageGridModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentPage: number;
  totalPages: number;
  onSelectPage: (page: number) => void;
  title?: string;
}

export const QuranPageGridModal: React.FC<QuranPageGridModalProps> = ({
  isOpen,
  onClose,
  currentPage,
  totalPages,
  onSelectPage,
  title,
}) => {
  const { language } = useTranslation();
  const isAr = language === 'ar';

  const [isCadenceListening, setIsCadenceListening] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const [vadState, setVadState] = useState<VadState>('idle');
  const detectorRef = useRef<RecitationCadenceDetector | null>(null);

  // Stop detector on unmount or modal close
  useEffect(() => {
    return () => {
      if (detectorRef.current) {
        detectorRef.current.stop();
        detectorRef.current = null;
      }
    };
  }, [isOpen]);

  const toggleCadenceDetection = async () => {
    if (isCadenceListening) {
      if (detectorRef.current) {
        detectorRef.current.stop();
        detectorRef.current = null;
      }
      setIsCadenceListening(false);
      setAudioLevel(0);
      setVadState('idle');
      return;
    }

    if (!RecitationCadenceDetector.isSupported()) {
      alert(isAr ? 'المتصفح لا يدعم الوصول للميكروفون أو Web Audio' : 'Microphone or Web Audio not supported in this browser.');
      return;
    }

    const detector = new RecitationCadenceDetector({
      pauseDurationMs: 1400,
      speechThreshold: 0.035,
    });
    detectorRef.current = detector;

    const started = await detector.start({
      onBreathPause: () => {
        soundSynth.playCompletionChime();
        haptic.vibrateLight();
        notify.info(
          isAr ? '✨ رصد سكتة ترتيل/نفس - انتقال تلقائي' : '✨ Breath pause detected - Auto page bump',
          { duration: 2500 }
        );
        onSelectPage(Math.min(totalPages, currentPage + 1));
      },
      onAudioLevel: (lvl, st) => {
        setAudioLevel(lvl);
        setVadState(st);
      },
    });

    if (started) {
      setIsCadenceListening(true);
      soundSynth.playTactileClick();
      haptic.vibrateLight();
    } else {
      detectorRef.current = null;
    }
  };

  const handleClose = () => {
    if (detectorRef.current) {
      detectorRef.current.stop();
      detectorRef.current = null;
    }
    setIsCadenceListening(false);
    setAudioLevel(0);
    setVadState('idle');
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    onClose();
  };

  const handlePageClick = (pageNum: number) => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    onSelectPage(pageNum);
  };

  const pages = Array.from({ length: totalPages }, (_, i) => i + 1);

  return (
    <PageScreen
      isOpen={isOpen}
      onClose={handleClose}
      pageId="quran-page-grid"
      title={title || (isAr ? `خريطة صفحات الورد (${totalPages} صفحة)` : `Wird ${totalPages}-Page Visualizer`)}
      subtitle={
        isAr
          ? `أنت حالياً عند الصفحة ${currentPage} من أصل ${totalPages} صفحة`
          : `Currently on page ${currentPage} of ${totalPages}`
      }
      icon={<BookOpen className="w-5 h-5" />}
      desktopMaxWidthClassName="max-w-2xl"
      contentClassName="p-4 sm:p-6 space-y-5"
    >
      {/* Quick controls */}
      <div className="p-3.5 rounded-2xl opaline-glass flex items-center justify-between gap-3">
        <span className="text-xs text-zinc-600 dark:text-zinc-400">
          {isAr ? 'انقر على أي صفحة لتحديث موضع قراءتك فورياً:' : 'Click any page to jump your reading position:'}
        </span>
        <button
          type="button"
          onClick={() => handlePageClick(Math.min(totalPages, currentPage + 1))}
          className="min-h-[44px] px-3.5 py-2 rounded-xl bg-emerald-jewel hover:bg-emerald-jewel/90 text-white font-bold text-xs flex items-center gap-1 cursor-pointer shadow-xs shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{isAr ? '+1 صفحة تالية' : '+1 Next Page'}</span>
        </button>
      </div>

      {/* OPP-0102: Smart Recitation Breath & Cadence Tracker */}
      <div className="p-3.5 rounded-2xl opaline-glass space-y-2">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 min-w-0">
            <span className={`p-2 rounded-xl shrink-0 ${isCadenceListening ? 'bg-emerald-mist dark:bg-emerald-jewel/30 text-emerald-jewel dark:text-emerald-mist animate-pulse' : 'bg-plum-soft dark:bg-zinc-800 text-plum-deep dark:text-zinc-300'}`}>
              {isCadenceListening ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
            </span>
            <div className="min-w-0">
              <span className="text-xs font-bold text-plum-deep dark:text-zinc-100 flex items-center gap-1.5 flex-wrap">
                <span>{isAr ? 'المساعد الصوتي لترتيل الورد' : 'Voice Recitation Cadence Helper'}</span>
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-mist dark:bg-emerald-jewel/25 text-emerald-jewel dark:text-emerald-mist font-mono">
                  OPP-0102
                </span>
              </span>
              <span className="text-[11px] text-zinc-600 dark:text-zinc-400 block leading-relaxed">
                {isAr
                  ? 'تقليب الصفحات تلقائياً عند السكتات والتنفس (معالجة لحظية بالذاكرة دون حفظ أي صوت)'
                  : 'Auto-advances page upon breath pauses (100% in-memory / zero audio persisted)'}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={toggleCadenceDetection}
            className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-xs shrink-0 ${
              isCadenceListening
                ? 'bg-rose-600 hover:bg-rose-500 text-white'
                : 'bg-emerald-jewel hover:bg-emerald-jewel/90 text-white'
            }`}
          >
            {isCadenceListening ? (
              <>
                <MicOff className="w-3.5 h-3.5" />
                <span>{isAr ? 'إيقاف الميكروفون' : 'Stop'}</span>
              </>
            ) : (
              <>
                <Mic className="w-3.5 h-3.5" />
                <span>{isAr ? 'تفعيل المساعد 🎙️' : 'Start Mic 🎙️'}</span>
              </>
            )}
          </button>
        </div>

        {/* Real-time Visualizer Meter */}
        {isCadenceListening && (
          <div className="pt-2 border-t border-plum-border/70 dark:border-white/10 space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-zinc-600 dark:text-zinc-400 flex items-center gap-1">
                <Volume2 className="w-3.5 h-3.5 text-emerald-jewel dark:text-emerald-mist" />
                <span>
                  {vadState === 'speaking'
                    ? (isAr ? 'ترتيل نشط... 📖' : 'Reciting active...')
                    : vadState === 'paused'
                    ? (isAr ? 'سكتة تنفس / رصد الوقف... ⏳' : 'Breath pause...')
                    : (isAr ? 'في انتظار البدء بالتلاوة...' : 'Listening for recitation...')}
                </span>
              </span>
            </div>
            <div className="w-full h-1.5 bg-plum-soft dark:bg-zinc-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-jewel transition-all duration-75 rounded-full"
                style={{ width: `${Math.min(100, Math.max(8, audioLevel * 100))}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* 48-Page Grid */}
      <div className="grid grid-cols-6 sm:grid-cols-8 md:grid-cols-12 gap-2 text-center">
        {pages.map((p) => {
          const isRead = p <= currentPage;
          const isCurrent = p === currentPage;
          // Known Quranic Sajdah pages (مواضع سجدات التلاوة في المصحف الشريف)
          const isSajdahPage = [175, 250, 271, 318, 333, 341, 377, 415, 479, 528, 574, 589, 597].includes(p);

          return (
            <button
              key={p}
              type="button"
              onClick={() => handlePageClick(p)}
              title={isSajdahPage ? (isAr ? '۩ موضع سجدة تلاوة مسنونة' : '۩ Quranic Sajdah Page') : undefined}
              className={`h-11 rounded-xl font-mono tabular-nums text-xs font-bold flex flex-col items-center justify-center transition-all cursor-pointer relative ${
                isCurrent
                  ? 'bg-emerald-jewel text-white shadow-md ring-2 ring-solar-gold scale-105'
                  : isRead
                  ? 'bg-emerald-mist dark:bg-emerald-jewel/25 border border-emerald-jewel/30 dark:border-emerald-jewel/45 text-emerald-jewel dark:text-emerald-mist'
                  : 'bg-white/75 dark:bg-zinc-900/60 border border-plum-border/70 dark:border-white/10 text-zinc-600 dark:text-zinc-400 hover:border-emerald-jewel/60 hover:text-plum-deep dark:hover:text-zinc-100'
              }`}
            >
              {isSajdahPage && (
                <span className="absolute top-0.5 end-1 text-[11px] text-solar-gold-ink dark:text-solar-gold font-serif leading-none" title="سجدة تلاوة">
                  ۩
                </span>
              )}
              <span>{p}</span>
              {isRead && !isCurrent && (
                <CheckCircle className="w-2.5 h-2.5 text-emerald-jewel dark:text-emerald-mist" />
              )}
            </button>
          );
        })}
      </div>

      <div className="pt-3 flex items-center justify-between text-[11px] text-zinc-600 dark:text-zinc-400 border-t border-plum-border/70 dark:border-white/10">
        <span>{isAr ? '۩ رمز سجدات التلاوة المسنونة في المصحف' : '۩ Quranic Sajdah verses'}</span>
        <span className="font-mono tabular-nums">{isAr ? `إجمالي الصفحات: ${totalPages} صفحة` : `Total: ${totalPages} pages`}</span>
      </div>
    </PageScreen>
  );
};
