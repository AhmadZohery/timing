import React, { useState, useRef, useEffect } from 'react';
import {
  X,
  Play,
  Pause,
  CheckCircle2,
  Sparkles,
  Type,
  ShieldCheck,
} from 'lucide-react';
import { soundSynth } from '../../services/soundSynthesizer';
import { haptic } from '../../services/vibrationService';
import { awardSpiritualHabitPoints } from '../../utils/gamification';
import { CraftedSvgMark } from '../../ui/CraftedSvgMark';

export interface SurahMulkModalProps {
  isOpen: boolean;
  onClose: () => void;
  isCompleted?: boolean;
  onCompleted?: () => void;
  onRewardToast?: (msg: string) => void;
}

export const SURAH_MULK_VERSES: Array<{ number: number; text: string }> = [
  { number: 1, text: "تَبَارَكَ الَّذِي بِيَدِهِ الْمُلْكُ وَهُوَ عَلَىٰ كُلِّ شَيْءٍ قَدِيرٌ" },
  { number: 2, text: "الَّذِي خَلَقَ الْمَوْتَ وَالْحَيَاةَ لِيَبْلُوَكُمْ أَيُّكُمْ أَحْسَنُ عَمَلًا ۚ وَهُوَ الْعَزِيزُ الْغَفُورُ" },
  { number: 3, text: "الَّذِي خَلَقَ سَبْعَ سَمَاوَاتٍ طِبَاقًا ۖ مَّا تَرَىٰ فِي خَلْقِ الرَّحْمَٰنِ مِن تَفَاوُتٍ ۖ فَارْجِعِ الْبَصَرَ هَلْ تَرَىٰ مِن فُطُورٍ" },
  { number: 4, text: "ثُمَّ ارْجِعِ الْبَصَرَ كَرَّتَيْنِ يَنقَلِبْ إِلَيْكَ الْبَصَرُ خَاسِئًا وَهُوَ حَسِيرٌ" },
  { number: 5, text: "وَلَقَدْ زَيَّنَّا السَّمَاءَ الدُّنْيَا بِمَصَابِيحَ وَجَعَلْنَاهَا رُجُومًا لِّلشَّيَاطِينِ ۖ وَأَعْتَدْنَا لَهُمْ عَذَابَ السَّعِيرِ" },
  { number: 6, text: "وَلِلَّذِينَ كَفَرُوا بِرَبِّهِمْ عَذَابُ جَهَنَّمَ ۖ وَبِئْسَ الْمَصِيرُ" },
  { number: 7, text: "إِذَا أُلْقُوا فِيهَا سَمِعُوا لَهَا شَهِيقًا وَهِيَ تَفُورُ" },
  { number: 8, text: "تَكَادُ تَمَيَّزُ مِنَ الْغَيْظِ ۖ كُلَّمَا أُلْقِيَ فِيهَا فَوْجٌ سَأَلَهُمْ خَزَنَتُهَا أَلَمْ يَأْتِكُمْ نَذِيرٌ" },
  { number: 9, text: "قَالُوا بَلَىٰ قَدْ جَاءَنَا نَذِيرٌ فَكَذَّبْنَا وَقُلْنَا مَا نَزَّلَ اللَّهُ مِن شَيْءٍ إِنْ أَنتُمْ إِلَّا فِي ضَلَالٍ كَبِيرٍ" },
  { number: 10, text: "وَقَالُوا لَوْ كُنَّا نَسْمَعُ أَوْ نَعْقِلُ مَا كُنَّا فِي أَصْحَابِ السَّعِيرِ" },
  { number: 11, text: "فَاعْتَرَفُوا بِذَنبِهِمْ فَسُحْقًا لِّأَصْحَابِ السَّعِيرِ" },
  { number: 12, text: "إِنَّ الَّذِينَ يَخْشَوْنَ رَبَّهُم بِالْغَيْبِ لَهُم مَّغْفِرَةٌ وَأَجْرٌ كَبِيرٌ" },
  { number: 13, text: "وَأَسِرُّوا قَوْلَكُمْ أَوِ اجْهَرُوا بِهِ ۖ إِنَّهُ عَلِيمٌ بِذَاتِ الصُّدُورِ" },
  { number: 14, text: "أَلَا يَعْلَمُ مَنْ خَلَقَ وَهُوَ اللَّطِيفُ الْخَبِيرُ" },
  { number: 15, text: "هُوَ الَّذِي جَعَلَ لَكُمُ الْأَرْضَ ذَلُولًا فَامْشُوا فِي مَنَاكِبِهَا وَكُلُوا مِن رِّزْقِهِ ۖ وَإِلَيْهِ النُّشُورُ" },
  { number: 16, text: "أَأَمِنتُم مَّن فِي السَّمَاءِ أَن يَخْسِفَ بِكُمُ الْأَرْضَ فَإِذَا هِيَ تَمُورُ" },
  { number: 17, text: "أَمْ أَمِنتُم مَّن فِي السَّمَاءِ أَن يُرْسِلَ عَلَيْكُمْ حَاصِبًا ۖ فَسَتَعْلَمُونَ كَيْفَ نَذِيرِ" },
  { number: 18, text: "وَلَقَدْ كَذَّبَ الَّذِينَ مِن قَبْلِهِمْ فَكَيْفَ كَانَ نَكِيرِ" },
  { number: 19, text: "أَوَلَمْ يَرَوْا إِلَى الطَّيْرِ فَوْقَهُمْ صَافَّاتٍ وَيَقْبِضْنَ ۚ مَا يُمْسِكُهُنَّ إِلَّا الرَّحْمَٰنُ ۚ إِنَّهُ بِكُلِّ شَيْءٍ بَصِيرٌ" },
  { number: 20, text: "أَمَّنْ هَٰذَا الَّذِي هُوَ جُندٌ لَّكُمْ يَنصُرُكُم مِّن دُونِ الرَّحْمَٰنِ ۚ إِنِ الْكَافِرُونَ إِلَّا فِي غُرُورٍ" },
  { number: 21, text: "أَمَّنْ هَٰذَا الَّذِي يَرْزُقُكُمْ إِنْ أَمْسَكَ رِزْقَهُ ۚ بَل لَّجُّوا فِي عُتُوٍّ وَنُفُورٍ" },
  { number: 22, text: "أَفَمَن يَمْشِي مُكِبًّا عَلَىٰ وَجْهِهِ أَهْدَىٰ أَمَّن يَمْشِي سَوِيًّا عَلَىٰ صِرَاطٍ مُّسْتَقِيمٍ" },
  { number: 23, text: "قُلْ هُوَ الَّذِي أَنشَأَكُمْ وَجَعَلَ لَكُمُ السَّمْعَ وَالْأَبْصَارَ وَالْأَفْئِدَةَ ۖ قَلِيلًا مَّا تَشْكُرُونَ" },
  { number: 24, text: "قُلْ هُوَ الَّذِي ذَرَأَكُمْ فِي الْأَرْضِ وَإِلَيْهِ تُحْشَرُونَ" },
  { number: 25, text: "وَيَقُولُونَ مَتَىٰ هَٰذَا الْوَعْدُ إِن كُنتُمْ صَادِقِينَ" },
  { number: 26, text: "قُلْ إِنَّمَا الْعِلْمُ عِندَ اللَّهِ وَإِنَّمَا أَنَا نَذِيرٌ مُّبِينٌ" },
  { number: 27, text: "فَلَمَّا رَأَوْهُ زُلْفَةً سِيئَتْ وُجُوهُ الَّذِينَ كَفَرُوا وَقِيلَ هَٰذَا الَّذِي كُنتُم بِهِ تَدَّعُونَ" },
  { number: 28, text: "قُلْ أَرَأَيْتُمْ إِنْ أَهْلَكَنِيَ اللَّهُ وَمَن مَّعِيَ أَوْ رَحِمَنَا فَمَن يُجِيرُ الْكَافِرِينَ مِنْ عَذَابٍ أَلِيمٍ" },
  { number: 29, text: "قُلْ هُوَ الرَّحْمَٰنُ آمَنَّا بِهِ وَعَلَيْهِ تَوَكَّلْنَا ۖ فَسَتَعْلَمُونَ مَنْ هُوَ فِي ضَلَالٍ مُّبِينٍ" },
  { number: 30, text: "قُلْ أَرَأَيْتُمْ إِنْ أَصْبَحَ مَاؤُكُمْ غَوْرًا فَمَن يَأْتِيكُم بِمَاءٍ مَّعِينٍ" },
];

export const SurahMulkModal: React.FC<SurahMulkModalProps> = ({
  isOpen,
  onClose,
  isCompleted = false,
  onCompleted,
  onRewardToast,
}) => {
  const [fontSizeLevel, setFontSizeLevel] = useState<'normal' | 'large' | 'huge'>('large');
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [isAudioLoading, setIsAudioLoading] = useState(false);
  const [readVerses, setReadVerses] = useState<Set<number>>(new Set());
  const [done, setDone] = useState(isCompleted);

  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    setDone(isCompleted);
  }, [isCompleted]);

  // Clean up audio on unmount or close
  useEffect(() => {
    if (!isOpen && audioRef.current) {
      audioRef.current.pause();
      setIsPlayingAudio(false);
    }
  }, [isOpen]);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  const toggleAudio = () => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();

    if (!audioRef.current) {
      const audio = new Audio('https://server8.mp3quran.net/afs/067.mp3');
      audioRef.current = audio;

      audio.addEventListener('waiting', () => setIsAudioLoading(true));
      audio.addEventListener('playing', () => {
        setIsAudioLoading(false);
        setIsPlayingAudio(true);
      });
      audio.addEventListener('pause', () => setIsPlayingAudio(false));
      audio.addEventListener('ended', () => setIsPlayingAudio(false));
      audio.addEventListener('error', () => {
        setIsAudioLoading(false);
        setIsPlayingAudio(false);
      });
    }

    if (isPlayingAudio) {
      audioRef.current.pause();
    } else {
      setIsAudioLoading(true);
      audioRef.current.play().catch(() => {
        setIsAudioLoading(false);
      });
    }
  };

  const handleToggleVerse = (num: number) => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    setReadVerses((prev) => {
      const next = new Set(prev);
      if (next.has(num)) {
        next.delete(num);
      } else {
        next.add(num);
      }
      return next;
    });
  };

  const handleCompleteAll = async () => {
    soundSynth.playStreakMilestoneChime();
    haptic.vibrateSprintCelebration();

    setDone(true);
    setReadVerses(new Set(SURAH_MULK_VERSES.map((v) => v.number)));

    const res = await awardSpiritualHabitPoints('mulk', 'سورة الملك المنجية');
    if (onRewardToast && res.message) {
      onRewardToast(res.message);
    } else if (onRewardToast) {
      onRewardToast('✨ هنيئاً لك! شَفَعَت لصاحبها؛ تم تسجيل قراءة سورة الملك (+15 نقطة) 🤍');
    }

    if (onCompleted) {
      onCompleted();
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-plum-deep/70 backdrop-blur-xs animate-fade-in"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="سورة الملك"
        className="w-full max-w-2xl h-[90dvh] sm:h-auto sm:max-h-[92dvh] rounded-[28px] bg-opaline-canvas dark:bg-zinc-950 border border-plum-border/80 dark:border-white/10 shadow-2xl flex flex-col overflow-hidden text-start cursor-default animate-scale-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="plum-cockpit border-0 border-b border-solar-gold/25 text-white p-4 sm:p-5 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-solar-gold/15 border border-solar-gold/30 text-solar-gold flex items-center justify-center shrink-0">
              <CraftedSvgMark variant="crescent" size={24} className="text-solar-gold" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 dir="rtl" lang="ar" className="text-base sm:text-lg font-bold text-white tashkeel-text">
                  سُورَةُ الْمُلْكِ (الْمُنْجِيَة)
                </h3>
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-mist text-emerald-jewel tabular-nums">
                  30 آية كاملة
                </span>
              </div>
              <p dir="rtl" lang="ar" className="text-[11px] text-white/80 tashkeel-text mt-0.5">
                «مَانِعَةٌ مِنْ عَذَابِ الْقَبْرِ، تَشْفَعُ لِصَاحِبِهَا حَتَّى يُغْفَرَ لَهُ»
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* Font size cycler */}
            <button
              type="button"
              onClick={() => {
                soundSynth.playTactileClick();
                setFontSizeLevel((prev) =>
                  prev === 'normal' ? 'large' : prev === 'large' ? 'huge' : 'normal'
                );
              }}
              className="w-11 h-11 flex items-center justify-center rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
              title="تغيير حجم الخط"
              aria-label="تغيير حجم الخط"
            >
              <Type className="w-4 h-4" />
            </button>

            {/* Recitation Audio */}
            <button
              type="button"
              onClick={toggleAudio}
              className={`min-h-[44px] px-3.5 rounded-full transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                isPlayingAudio
                  ? 'bg-solar-gold text-plum-deep font-bold shadow-md animate-pulse'
                  : 'bg-white/10 hover:bg-white/20 text-white'
              }`}
              title="تلاوة خاشعة (مشاري العفاسي)"
              aria-label="تلاوة خاشعة (مشاري العفاسي)"
            >
              {isAudioLoading ? (
                <span className="w-4 h-4 border-2 border-solar-gold border-t-transparent rounded-full animate-spin inline-block" />
              ) : isPlayingAudio ? (
                <Pause className="w-4 h-4 fill-current" />
              ) : (
                <Play className="w-4 h-4 fill-current" />
              )}
              <span className="text-[11px] font-bold hidden sm:inline">
                {isAudioLoading ? 'تحميل...' : isPlayingAudio ? 'إيقاف' : 'استماع 🎙️'}
              </span>
            </button>

            {/* Close */}
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className="w-11 h-11 flex items-center justify-center rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Hadith Benefit Banner */}
        <div className="px-4 py-2.5 bg-plum-soft dark:bg-plum-royal/30 border-b border-plum-border dark:border-plum-royal/50 flex items-center justify-between gap-2 text-[11px] text-plum-deep dark:text-plum-soft">
          <span className="flex items-center gap-1.5 font-medium">
            <ShieldCheck className="w-4 h-4 text-plum-royal dark:text-solar-gold shrink-0" />
            <span dir="rtl" lang="ar" className="tashkeel-text">سنة نبوية مؤكدة: كان النبي ﷺ لا ينام حتى يقرأ ﴿تَبَارَكَ الَّذِي بِيَدِهِ الْمُلْكُ﴾.</span>
          </span>
          <span className="font-mono tabular-nums font-bold text-[11px] px-2.5 py-0.5 rounded-full bg-white/85 dark:bg-plum-deep/70 text-plum-deep dark:text-plum-soft border border-plum-border/70 dark:border-white/10 shrink-0">
            <bdi dir="ltr">{readVerses.size}/30</bdi> آية
          </span>
        </div>

        {/* Verses Scroll Container */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 space-y-4 scrollbar-thin">
          {/* Basmalah */}
          <div dir="rtl" lang="ar" className="text-center py-2">
            <span className="font-quran text-xl sm:text-2xl text-solar-gold-ink dark:text-solar-gold tashkeel-text">
              بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
            </span>
          </div>

          <div
            dir="rtl"
            lang="ar"
            className={`leading-[2.4] font-quran text-plum-deep dark:text-zinc-100 space-y-3 ${
              fontSizeLevel === 'normal'
                ? 'text-base sm:text-lg'
                : fontSizeLevel === 'large'
                ? 'text-lg sm:text-2xl'
                : 'text-2xl sm:text-3xl'
            }`}
          >
            {SURAH_MULK_VERSES.map((v) => {
              const isChecked = readVerses.has(v.number) || done;
              return (
                <div
                  key={v.number}
                  role="button"
                  tabIndex={0}
                  onClick={() => handleToggleVerse(v.number)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleToggleVerse(v.number);
                    }
                  }}
                  className={`p-3.5 rounded-[24px] border transition-all cursor-pointer flex items-start justify-between gap-3 ${
                    isChecked
                      ? 'bg-emerald-mist dark:bg-emerald-jewel/25 border-emerald-jewel/35 dark:border-emerald-jewel/50 text-plum-deep dark:text-emerald-mist'
                      : 'opaline-glass hover:border-plum-royal/40 dark:hover:border-solar-gold/40'
                  }`}
                >
                  <p className="flex-1 select-text font-quran leading-[2.4] tashkeel-text">
                    {v.text}
                  </p>
                  <div className="shrink-0 flex items-center gap-1.5 mt-1">
                    <span
                      className={`w-7 h-7 rounded-full flex items-center justify-center font-mono tabular-nums text-xs font-bold transition-colors ${
                        isChecked
                          ? 'bg-emerald-jewel text-white'
                          : 'bg-plum-soft dark:bg-plum-royal/40 text-plum-deep dark:text-plum-soft'
                      }`}
                    >
                      {v.number}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-4 sm:p-5 pb-[max(1rem,env(safe-area-inset-bottom))] bg-white/90 dark:bg-zinc-900/90 border-t border-plum-border dark:border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-400 w-full sm:w-auto justify-between sm:justify-start">
            <span className="flex items-center gap-1.5 text-solar-gold-ink dark:text-solar-gold font-bold tabular-nums">
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>مكافأة الليلة: +30 نقطة همة وإيمان</span>
            </span>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={handleCompleteAll}
              className="flex-1 sm:flex-initial min-h-[44px] px-6 py-2.5 rounded-full bg-emerald-jewel hover:bg-emerald-jewel/90 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-lg transition-all cursor-pointer active:scale-95"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{done ? 'تمت القراءة بنجاح اليوم ✔' : 'أتممت قراءة سورة الملك كاملة 🤍'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2.5 rounded-full bg-plum-soft hover:bg-plum-border/70 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-plum-deep dark:text-zinc-200 text-xs font-bold transition-colors cursor-pointer"
            >
              إغلاق
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
