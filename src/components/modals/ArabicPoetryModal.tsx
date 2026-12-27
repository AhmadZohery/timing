import React, { useState, useMemo, useDeferredValue } from 'react';
import {
  BookOpen,
  Volume2,
  Copy,
  Check,
  Search,
  Sparkles,
  ChevronDown,
  ChevronUp,
  Bookmark,
  Feather,
  X,
} from 'lucide-react';
import { CLASSICAL_ARABIC_POETRY, type ClassicalPoemItem } from '../../data/arabicPoetryData';
import { speechService } from '../../services/speechService';
import { soundSynth } from '../../services/soundSynthesizer';
import { haptic } from '../../services/vibrationService';
import { useTranslation } from '../../i18n/LanguageContext';

interface ArabicPoetryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onRewardToast?: (msg: string) => void;
}

export const ArabicPoetryModal: React.FC<ArabicPoetryModalProps> = ({
  isOpen,
  onClose,
  onRewardToast,
}) => {
  const { language } = useTranslation();
  const isAr = language === 'ar';

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTheme, setSelectedTheme] = useState<string>('all');
  const [expandedPoemId, setExpandedPoemId] = useState<string | null>(CLASSICAL_ARABIC_POETRY[0].id);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [bookmarkedIds, setBookmarkedIds] = useState<string[]>(() => {
    if (typeof localStorage === 'undefined') return [];
    try {
      return JSON.parse(localStorage.getItem('midmar_poetry_bookmarks') || '[]');
    } catch {
      return [];
    }
  });

  const themes = useMemo(() => [
    { id: 'all', label: isAr ? 'جميع الأبيات' : 'All Verses', icon: '📜' },
    { id: 'عزة النفس والهمة', label: isAr ? 'عزة النفس والهمة' : 'Pride & Resolve', icon: '🦅' },
    { id: 'الحكمة والصبر', label: isAr ? 'الحكمة والصبر' : 'Wisdom & Patience', icon: '🌊' },
    { id: 'الشجاعة والمروءة', label: isAr ? 'الشجاعة والمروءة' : 'Courage & Chivalry', icon: '🛡️' },
    { id: 'الاجتهاد وطلب العلم', label: isAr ? 'الاجتهاد وطلب العلم' : 'Striving & Mastery', icon: '🌟' },
    { id: 'القناعة والزهد', label: isAr ? 'القناعة والزهد' : 'Contentment', icon: '🕊️' },
    { id: 'الوفاء والصداقة', label: isAr ? 'الوفاء والصداقة' : 'Loyalty & Grace', icon: '🌿' },
  ], [isAr]);

  const deferredSearchQuery = useDeferredValue(searchQuery);

  const filteredPoems = useMemo(() => {
    return CLASSICAL_ARABIC_POETRY.filter((item) => {
      const matchTheme = selectedTheme === 'all' || item.theme === selectedTheme;
      const query = deferredSearchQuery.trim().toLowerCase();
      const matchSearch =
        !query ||
        item.verse.toLowerCase().includes(query) ||
        item.poet.toLowerCase().includes(query) ||
        item.explanation.toLowerCase().includes(query) ||
        item.vocabularyBreakdown.some((v) => v.word.includes(query) || v.meaning.includes(query));
      return matchTheme && matchSearch;
    });
  }, [selectedTheme, deferredSearchQuery]);

  const toggleBookmark = (id: string) => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    setBookmarkedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id];
      try {
        localStorage.setItem('midmar_poetry_bookmarks', JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const handleCopy = (poem: ClassicalPoemItem) => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    const textToCopy = `«${poem.verse}»\n— ${poem.poet} (${poem.era})\n\n💡 الحكمة: ${poem.wisdomTakeaway}`;
    navigator.clipboard.writeText(textToCopy);
    setCopiedId(poem.id);
    onRewardToast?.(isAr ? '📋 تم نسخ البيت مع الحكمة بنجاح!' : 'Poem & wisdom copied!');
    setTimeout(() => setCopiedId(null), 2500);
  };

  const handleSpeak = (poem: ClassicalPoemItem) => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    speechService.speak(poem.verse, 'ar-SA', 0.9);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 animate-fade-in">
      {/* Backdrop - Click outside to close */}
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-md cursor-pointer"
        onClick={() => {
          soundSynth.playTactileClick();
          speechService.stop();
          onClose();
        }}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={isAr ? 'ديوان الحكمة والشعر العربي المشروح' : 'Classical Arabic Poetry & Wisdom Diwan'}
        className="relative z-10 modal-surface border border-plum-border dark:border-white/10 w-full max-w-3xl max-h-[90vh] rounded-3xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="p-4 sm:p-6 plum-cockpit border-b border-white/10 flex items-center justify-between text-white">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-solar-gold/20 text-solar-gold border border-solar-gold/35 flex items-center justify-center font-bold text-lg shadow-inner shrink-0">
              <Feather className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-lg font-bold text-white font-serif">
                  {isAr ? 'ديوان الحكمة والشعر العربي المشروح' : 'Classical Arabic Poetry & Wisdom Diwan'}
                </h2>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-solar-gold/20 text-solar-gold-soft border border-solar-gold/35 tabular-nums">
                  {filteredPoems.length} {isAr ? 'بيتاً محققاً' : 'Verses'}
                </span>
              </div>
              <p className="text-xs text-plum-soft/85">
                {isAr
                  ? 'عيون الشعر التليد، تفكيك المفردات اللغوية الصعبة، والدروس العملية لحياتك اليومية'
                  : 'Masterpiece classical verses with word roots, context, and life takeaways'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              soundSynth.playTactileClick();
              speechService.stop();
              onClose();
            }}
            aria-label={isAr ? 'إغلاق' : 'Close'}
            className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-full bg-white/10 hover:bg-white/20 text-white/80 hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search & Themes Filter */}
        <div className="p-3 sm:p-4 border-b border-plum-border dark:border-white/10 space-y-3 bg-opaline-canvas/70 dark:bg-plum-deep/40">
          <div className="relative">
            <Search className="w-4 h-4 text-zinc-400 absolute start-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={isAr ? 'ابحث عن بيت، شاعر (المتنبي، الشافعي)، أو كلمة معينة...' : 'Search verse, poet, or keyword...'}
              className="w-full ps-9 pe-4 py-2 text-xs rounded-xl bg-white dark:bg-plum-deep border border-plum-border dark:border-white/15 text-plum-deep dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-plum-royal/30"
            />
          </div>

          {/* Theme Badges Bar */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
            {themes.map((th) => (
              <button
                key={th.id}
                type="button"
                onClick={() => {
                  soundSynth.playTactileClick();
                  setSelectedTheme(th.id);
                }}
                className={`touch-target-y px-3 py-2 rounded-full text-xs font-bold whitespace-nowrap transition-all flex items-center gap-1 cursor-pointer active:scale-95 ${
                  selectedTheme === th.id
                    ? 'bg-plum-royal text-white shadow-xs'
                    : 'bg-white dark:bg-plum-deep text-zinc-700 dark:text-zinc-300 border border-plum-border dark:border-white/15 hover:border-solar-gold'
                }`}
              >
                <span>{th.icon}</span>
                <span>{th.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Poems List */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          {filteredPoems.length === 0 ? (
            <div className="py-12 text-center text-zinc-400 dark:text-zinc-500">
              <BookOpen className="w-10 h-10 mx-auto mb-2 opacity-50" />
              <p className="text-sm font-bold">{isAr ? 'لم نجد أبياتاً مطابقة لبحثك' : 'No verses found'}</p>
            </div>
          ) : (
            filteredPoems.map((item) => {
              const isExpanded = expandedPoemId === item.id;
              const isBookmarked = bookmarkedIds.includes(item.id);

              return (
                <div
                  key={item.id}
                  className="rounded-2xl opaline-glass p-4 sm:p-5 transition-all hover:border-solar-gold/50"
                >
                  {/* Top Meta Bar */}
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-solar-gold-soft dark:bg-solar-gold/15 text-solar-gold-ink dark:text-solar-gold border border-solar-gold/25">
                        {item.themeIcon} {item.theme}
                      </span>
                      <span className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 font-bold">
                        {item.poet} • {item.era}
                      </span>
                      {item.meter && (
                        <span className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 hidden sm:inline">
                          [{item.meter}]
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleSpeak(item)}
                        className="touch-target min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] flex items-center justify-center p-1.5 rounded-lg text-zinc-500 hover:text-solar-gold-ink hover:bg-solar-gold-soft dark:hover:text-solar-gold dark:hover:bg-solar-gold/15 transition-colors cursor-pointer"
                        title={isAr ? 'استمع للإلقاء الصوتي' : 'Listen'}
                        aria-label={isAr ? 'استمع للإلقاء الصوتي' : 'Listen'}
                      >
                        <Volume2 className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleCopy(item)}
                        className="touch-target min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] flex items-center justify-center p-1.5 rounded-lg text-zinc-500 hover:text-emerald-jewel hover:bg-emerald-mist dark:hover:text-emerald-mist dark:hover:bg-emerald-jewel/20 transition-colors cursor-pointer"
                        title={isAr ? 'نسخ البيت' : 'Copy'}
                        aria-label={isAr ? 'نسخ البيت' : 'Copy'}
                      >
                        {copiedId === item.id ? <Check className="w-4 h-4 text-emerald-jewel dark:text-emerald-mist" /> : <Copy className="w-4 h-4" />}
                      </button>

                      <button
                        type="button"
                        onClick={() => toggleBookmark(item.id)}
                        className={`touch-target min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] flex items-center justify-center p-1.5 rounded-lg transition-colors cursor-pointer ${
                          isBookmarked
                            ? 'text-solar-gold-ink dark:text-solar-gold bg-solar-gold-soft dark:bg-solar-gold/15'
                            : 'text-zinc-500 hover:text-solar-gold-ink dark:hover:text-solar-gold'
                        }`}
                        title={isAr ? 'حفظ في المفضلة' : 'Bookmark'}
                        aria-label={isAr ? 'حفظ في المفضلة' : 'Bookmark'}
                      >
                        <Bookmark className="w-4 h-4 fill-current" />
                      </button>
                    </div>
                  </div>

                  {/* Poetic Verse with Tashkeel & Dignified Typography */}
                  <div className="text-center py-5 px-3 bg-solar-gold-soft border border-solar-gold/25 dark:bg-solar-gold/10 dark:border-solar-gold/25 rounded-2xl mb-3">
                    <div
                      dir="rtl"
                      lang="ar"
                      className="text-base sm:text-xl font-bold font-serif text-plum-deep dark:text-solar-gold-soft poetic-calligraphy tashkeel-text select-text leading-[2.5] space-y-2 py-1"
                    >
                      {item.verse.split('\n').map((line, lIdx) => (
                        <p key={lIdx} className="px-1 break-words">
                          {line}
                        </p>
                      ))}
                    </div>
                    {item.meterMnemonic && (
                      <div className="mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/70 dark:bg-plum-deep/60 border border-solar-gold/30 text-[11px] font-mono font-bold text-solar-gold-ink dark:text-solar-gold">
                        <span className="opacity-80">{isAr ? 'عروض البحر:' : 'Meter Rhythm:'}</span>
                        <span>{item.meterMnemonic}</span>
                      </div>
                    )}
                  </div>

                  {/* Quick Life Takeaway Banner */}
                  <div className="p-2.5 rounded-xl bg-emerald-mist border border-emerald-jewel/15 dark:bg-emerald-jewel/15 dark:border-emerald-jewel/30 flex items-start gap-2 text-xs text-plum-deep dark:text-emerald-mist">
                    <Sparkles className="w-4 h-4 text-emerald-jewel dark:text-emerald-mist shrink-0 mt-0.5" />
                    <p className="font-medium leading-relaxed">
                      <span className="font-bold">{isAr ? 'الحكمة لواقعك:' : 'Life Takeaway:'}</span> {item.wisdomTakeaway}
                    </p>
                  </div>

                  {/* Toggle Detailed Breakdown Button */}
                  <button
                    type="button"
                    onClick={() => {
                      soundSynth.playTactileClick();
                      setExpandedPoemId(isExpanded ? null : item.id);
                    }}
                    className="mt-3 w-full min-h-[44px] py-1 text-[11px] font-bold text-solar-gold-ink dark:text-solar-gold hover:underline flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <span>{isExpanded ? (isAr ? 'إخفاء الشرح والمفردات اللغوية' : 'Hide details') : (isAr ? 'عرض تفكيك المفردات وشرح السياق' : 'Show vocabulary & context')}</span>
                    {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  </button>

                  {/* Expanded Linguistic Breakdown & Context */}
                  {isExpanded && (
                    <div className="mt-3 pt-3 border-t border-plum-border dark:border-white/10 space-y-3 animate-fade-in text-xs">
                      {/* Context Explanation */}
                      <div>
                        <h4 className="font-bold text-plum-deep dark:text-zinc-200 mb-1 flex items-center gap-1">
                          <span>📖</span>
                          <span>{isAr ? 'شرح المعنى والسياق:' : 'Context & Meaning:'}</span>
                        </h4>
                        <p className="text-zinc-700 dark:text-zinc-300 leading-relaxed ps-5">
                          {item.explanation}
                        </p>
                      </div>

                      {/* Vocabulary Breakdown Grid */}
                      <div>
                        <h4 className="font-bold text-plum-deep dark:text-zinc-200 mb-1.5 flex items-center gap-1">
                          <span>🔍</span>
                          <span>{isAr ? 'معاني المفردات اللغوية في المعجم:' : 'Vocabulary Root Breakdown:'}</span>
                        </h4>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 ps-2">
                          {item.vocabularyBreakdown.map((vocab, vIdx) => (
                            <div
                              key={vIdx}
                              className="p-2.5 rounded-lg bg-plum-soft/60 dark:bg-plum-royal/20 border border-plum-border dark:border-white/10"
                            >
                              <span className="font-bold text-plum-royal dark:text-solar-gold font-serif text-sm">
                                {vocab.word}
                              </span>
                              <p className="text-[11px] text-zinc-700 dark:text-zinc-300 mt-0.5 leading-relaxed">
                                {vocab.meaning}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
