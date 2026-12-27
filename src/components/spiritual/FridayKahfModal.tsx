import React, { useState, useRef, useEffect } from 'react';
import {
  BookOpen,
  Sparkles,
  CheckCircle2,
  Heart,
  RotateCcw,
  Compass,
} from 'lucide-react';
import { PageScreen } from '../../ui/PageScreen';
import { useTranslation } from '../../i18n/LanguageContext';
import { soundSynth } from '../../services/soundSynthesizer';
import { haptic } from '../../services/vibrationService';
import { awardSpiritualHabitPoints } from '../../utils/gamification';
import { SURAH_KAHF_VERSES, KAHF_THEMATIC_STORIES } from '../../data/surahKahfData';

export interface FridayKahfModalProps {
  isOpen: boolean;
  onClose: () => void;
  isCompleted?: boolean;
  onCompleted?: () => void;
  onRewardToast?: (msg: string) => void;
}

type KahfModalTab = 'reader' | 'lessons' | 'salawat';

export const FridayKahfModal: React.FC<FridayKahfModalProps> = ({
  isOpen,
  onClose,
  isCompleted = false,
  onCompleted,
  onRewardToast,
}) => {
  const { language } = useTranslation();
  const isAr = language === 'ar';

  const [activeTab, setActiveTab] = useState<KahfModalTab>('reader');
  const [fontSize, setFontSize] = useState<number>(20);
  const [completed, setCompleted] = useState<boolean>(isCompleted);

  // Salawat counter state
  const [salawatCount, setSalawatCount] = useState<number>(() => {
    return Number(localStorage.getItem('midmar_friday_salawat') || '0');
  });

  const scrollContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setCompleted(isCompleted);
  }, [isCompleted]);

  const handleIncrementSalawat = () => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    const next = salawatCount + 1;
    setSalawatCount(next);
    localStorage.setItem('midmar_friday_salawat', String(next));

    if (next % 100 === 0) {
      soundSynth.playCompletionChime();
      haptic.vibrateSprintCelebration();
      if (onRewardToast) {
        onRewardToast(
          isAr
            ? `👑 هنيئاً لك! أتممت ${next} صلاة على الحبيب المصطفى ﷺ!`
            : `👑 Blessed! You completed ${next} Salawat on the Prophet ﷺ!`
        );
      }
    }
  };

  const handleResetSalawat = () => {
    soundSynth.playTactileClick();
    setSalawatCount(0);
    localStorage.setItem('midmar_friday_salawat', '0');
  };

  const handleMarkCompleted = async () => {
    if (completed) return;
    soundSynth.playCompletionChime();
    haptic.vibrateSprintCelebration();

    try {
      await awardSpiritualHabitPoints('kahf', 'سورة الكهف');
      setCompleted(true);
      if (onCompleted) onCompleted();
      if (onRewardToast) {
        onRewardToast(
          isAr
            ? '✨ تقبل الله! أتممت قراءة سورة الكهف (+30 XP) • نور ما بين الجمعتين'
            : '✨ Accepted! You completed Surah Al-Kahf (+30 XP) • Light between Fridays'
        );
      }
    } catch {}
  };

  return (
    <PageScreen
      isOpen={isOpen}
      onClose={onClose}
      pageId="friday-kahf"
      title={isAr ? 'سورة الكهف والصلاة على النبي ﷺ' : 'Surah Al-Kahf & Friday Salawat'}
      subtitle={isAr ? 'بركة الجمعة • 110 آيات' : 'Friday Barakah • 110 verses'}
      icon={<Sparkles className="w-5 h-5" />}
      desktopMaxWidthClassName="max-w-3xl"
      contentClassName="p-4 sm:p-6 space-y-4"
      headerActions={
        completed ? (
          <span className="hidden sm:flex items-center gap-1 text-xs font-bold text-emerald-mist bg-emerald-jewel/35 px-2.5 py-1 rounded-full border border-emerald-jewel/50">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{isAr ? 'تمت القراءة' : 'Read'}</span>
          </span>
        ) : undefined
      }
      footer={
        activeTab === 'reader' ? (
          <div dir={isAr ? 'rtl' : 'ltr'} className="flex items-center justify-between gap-3">
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              {isAr ? 'أجر القراءة: +30 XP في مضمار' : 'Completion reward: +30 XP'}
            </span>

            <button
              type="button"
              onClick={handleMarkCompleted}
              disabled={completed}
              className={`min-h-[44px] flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-xs shadow-md transition-all active:scale-95 cursor-pointer ${
                completed
                  ? 'bg-emerald-jewel text-white cursor-default opacity-90'
                  : 'bg-emerald-jewel hover:brightness-110 text-white shadow-emerald-jewel/25'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>
                {completed
                  ? isAr
                    ? 'تمت القراءة بنجاح ✓'
                    : 'Completed ✓'
                  : isAr
                  ? 'تأكيد إتمام السورة (+30 XP)'
                  : 'Mark Surah as Read (+30 XP)'}
              </span>
            </button>
          </div>
        ) : undefined
      }
    >
      <div dir={isAr ? 'rtl' : 'ltr'} className="space-y-4">
        {/* Sticky Tab Navigation */}
        <div className="sticky top-0 z-10 -mx-4 sm:-mx-6 -mt-4 sm:-mt-6 px-4 sm:px-6 py-2 bg-opaline-canvas/95 dark:bg-zinc-950/95 border-b border-plum-border/70 dark:border-white/10 flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              soundSynth.playTactileClick();
              setActiveTab('reader');
            }}
            className={`flex-1 min-h-[44px] py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
              activeTab === 'reader'
                ? 'bg-white dark:bg-[#1A1C2E] text-solar-gold-ink dark:text-solar-gold shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>{isAr ? 'المصحف الشريف (110 آيات)' : 'Complete Surah Reader'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundSynth.playTactileClick();
              setActiveTab('lessons');
            }}
            className={`flex-1 min-h-[44px] py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
              activeTab === 'lessons'
                ? 'bg-white dark:bg-[#1A1C2E] text-plum-royal dark:text-solar-gold-soft shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            <span>{isAr ? 'تدبر القصص الأربع والقيادة' : 'The 4 Life Lessons'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundSynth.playTactileClick();
              setActiveTab('salawat');
            }}
            className={`flex-1 min-h-[44px] py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer tabular-nums ${
              activeTab === 'salawat'
                ? 'bg-white dark:bg-[#1A1C2E] text-emerald-jewel dark:text-emerald-300 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Heart className="w-3.5 h-3.5" />
            <span>{isAr ? `الصلاة على النبي (${salawatCount})` : `Salawat (${salawatCount})`}</span>
          </button>
        </div>

        {/* Tab 1: Complete Surah Reader */}
        {activeTab === 'reader' && (
          <div className="space-y-4">
            {/* Font Zoom Controls & Virtues Bar */}
            <div className="p-3.5 rounded-2xl bg-solar-gold-soft/70 dark:bg-solar-gold/10 border border-solar-gold/30 flex items-center justify-between gap-2">
              <span dir="rtl" lang="ar" className="text-xs text-plum-deep dark:text-solar-gold-soft font-medium leading-[2.2] tashkeel-text">
                {isAr
                  ? '«مَنْ قَرَأَ سُورَةَ الْكَهْفِ فِي يَوْمِ الْجُمُعَةِ أَضَاءَ لَهُ مِنَ النُّورِ مَا بَيْنَ الْجُمُعَتَيْنِ»'
                  : '"Whoever reads Surah Al-Kahf on Friday will have a light shining between the two Fridays."'}
              </span>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setFontSize((prev) => Math.max(16, prev - 2))}
                  className="min-w-[44px] min-h-[44px] px-2 py-1 rounded-lg bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  A-
                </button>
                <button
                  type="button"
                  onClick={() => setFontSize((prev) => Math.min(32, prev + 2))}
                  className="min-w-[44px] min-h-[44px] px-2 py-1 rounded-lg bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  A+
                </button>
              </div>
            </div>

            {/* Verses Area */}
            <div
              ref={scrollContainerRef}
              className="p-4 sm:p-7 rounded-3xl space-y-4 bg-solar-gold-soft/25 dark:bg-black/20 border border-solar-gold/20"
              style={{ fontSize: `${fontSize}px` }}
            >
              {/* Basmalah */}
              <div dir="rtl" lang="ar" className="text-center py-4 text-emerald-jewel dark:text-emerald-400 font-quran font-bold leading-[2.2] tashkeel-text">
                بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
              </div>

              {/* Quranic Text Flow */}
              <div dir="rtl" lang="ar" className="leading-[2.4] font-quran text-slate-900 dark:text-zinc-100 text-justify tashkeel-text selection:bg-amber-200 dark:selection:bg-amber-900/50">
                {SURAH_KAHF_VERSES.map((v) => (
                  <span key={v.number} className="inline">
                    {v.text}{' '}
                    <span className="inline-flex items-center justify-center w-7 h-7 mx-1 text-xs font-mono tabular-nums font-bold text-solar-gold-ink dark:text-solar-gold bg-solar-gold-soft dark:bg-amber-950/60 rounded-full border border-solar-gold/40 align-middle">
                      {v.number}
                    </span>{' '}
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: The 4 Life Lessons & Executive Leadership */}
        {activeTab === 'lessons' && (
          <div className="space-y-4">
            <div className="p-3 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800/40 text-xs text-indigo-900 dark:text-indigo-200">
              💡 {isAr
                ? 'سورة الكهف هي درع المسلم ضد فتن الزمان الأربع: فتنة الدين، فتنة المال، فتنة العلم، وفتنة السلطة.'
                : 'Surah Al-Kahf provides immunity against the 4 core trials: Faith, Wealth, Knowledge, and Power.'}
            </div>

            <div className="grid grid-cols-1 gap-4">
              {KAHF_THEMATIC_STORIES.map((story) => (
                <div
                  key={story.id}
                  className="rounded-2xl p-4 sm:p-5 bg-white dark:bg-zinc-900/80 border border-slate-200 dark:border-white/[0.08] shadow-xs space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <span className="text-2xl p-2 rounded-xl bg-slate-100 dark:bg-zinc-800">{story.icon}</span>
                      <div>
                        <span className="text-[10px] font-mono text-indigo-600 dark:text-indigo-400 font-bold">
                          {story.versesRange}
                        </span>
                        <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                          {isAr ? story.titleAr : story.titleEn}
                        </h3>
                      </div>
                    </div>
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed font-sans">
                    {story.summaryAr}
                  </p>

                  <div className="p-3 rounded-xl bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-100 dark:border-indigo-900/30 text-xs space-y-1">
                    <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300 block">
                      {isAr ? 'الدرس القيادي والتنفيذي للمسلم المعاصر:' : 'Leadership & Executive Takeaway:'}
                    </span>
                    <p className="text-slate-800 dark:text-slate-200 font-medium leading-relaxed">
                      {isAr ? story.pmTakeawayAr : story.pmTakeawayEn}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tab 3: Salawat Counter */}
        {activeTab === 'salawat' && (
          <div className="flex flex-col items-center justify-center py-6 sm:py-10 text-center space-y-6">
            <div className="space-y-2 max-w-md">
              <span className="text-xs font-bold text-emerald-jewel dark:text-emerald-400 bg-emerald-mist dark:bg-emerald-950/60 px-3 py-1 rounded-full border border-emerald-jewel/25 dark:border-emerald-800/40">
                {isAr ? 'سيد الأيام والبركة' : 'Friday Master of Days'}
              </span>
              <h3 dir="rtl" lang="ar" className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white leading-[2.2] tashkeel-text">
                «أَكْثِرُوا عَلَيَّ مِنَ الصَّلَاةِ يَوْمَ الْجُمُعَةِ وَلَيْلَةَ الْجُمُعَةِ»
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                {isAr
                  ? 'صلاة واحدة ترفعك بها عشر درجات، وتُحط عنك بها عشر خطيئات، وتكفى بها همك ويُغفر ذنبك.'
                  : 'Sending one blessing upon the Prophet raises you ten ranks, removes ten sins, and relieves your worries.'}
              </p>
            </div>

            {/* Giant Circular Counter Button */}
            <button
              type="button"
              onClick={handleIncrementSalawat}
              className="w-44 h-44 sm:w-52 sm:h-52 rounded-full bg-gradient-to-tr from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white shadow-xl shadow-emerald-600/30 flex flex-col items-center justify-center gap-1 transition-transform active:scale-90 cursor-pointer border-4 border-white/20 select-none group"
            >
              <Heart className="w-8 h-8 fill-white/80 group-hover:scale-125 transition-transform" />
              <span className="text-3xl sm:text-4xl font-mono tabular-nums font-bold">{salawatCount}</span>
              <span className="text-[11px] font-sans font-bold opacity-90">
                {isAr ? 'اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ' : 'Tap to Count'}
              </span>
            </button>

            {/* Alternative Formulation & Reset */}
            <div className="flex items-center gap-4 text-xs">
              <span className="text-slate-400 font-mono">
                {isAr ? 'الصيغة الإبراهيمية أو الموجزة' : 'Ibrahimiyyah or Concise'}
              </span>
              {salawatCount > 0 && (
                <button
                  type="button"
                  onClick={handleResetSalawat}
                  className="min-h-[44px] px-3 flex items-center gap-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{isAr ? 'تصفير العداد' : 'Reset'}</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </PageScreen>
  );
};
