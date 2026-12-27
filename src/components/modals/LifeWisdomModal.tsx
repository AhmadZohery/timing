import React, { useState, useMemo, useDeferredValue } from 'react';
import {
  Brain,
  Search,
  Bookmark,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
  Lightbulb,
} from 'lucide-react';
import { PageScreen } from '../../ui/PageScreen';
import { LIFE_WISDOM_ITEMS, type LifeWisdomItem } from '../../data/lifeWisdomData';
import { soundSynth } from '../../services/soundSynthesizer';
import { haptic } from '../../services/vibrationService';
import { useTranslation } from '../../i18n/LanguageContext';

interface LifeWisdomModalProps {
  isOpen: boolean;
  onClose: () => void;
  onRewardToast?: (msg: string) => void;
}

export const LifeWisdomModal: React.FC<LifeWisdomModalProps> = ({
  isOpen,
  onClose,
  onRewardToast,
}) => {
  const { language } = useTranslation();
  const isAr = language === 'ar';

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [expandedId, setExpandedId] = useState<string | null>(LIFE_WISDOM_ITEMS[0].id);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [bookmarkedIds, setBookmarkedIds] = useState<string[]>(() => {
    if (typeof localStorage === 'undefined') return [];
    try {
      return JSON.parse(localStorage.getItem('midmar_wisdom_bookmarks') || '[]');
    } catch {
      return [];
    }
  });

  const categories = useMemo(() => [
    { id: 'all', label: isAr ? 'جميع المعارف' : 'All Knowledge', icon: '🧠' },
    { id: 'mental_models', label: isAr ? 'نماذج التفكير' : 'Mental Models', icon: '⚖️' },
    { id: 'productivity_decisions', label: isAr ? 'الإنتاجية والقرارات' : 'Productivity & Time', icon: '⏳' },
    { id: 'health_body', label: isAr ? 'علوم الجسد والصحة' : 'Body & Health', icon: '🫁' },
    { id: 'psychology_relations', label: isAr ? 'علم النفس والعلاقات' : 'Psychology & Relations', icon: '🧘' },
  ], [isAr]);

  const deferredSearchQuery = useDeferredValue(searchQuery);

  const filteredItems = useMemo(() => {
    return LIFE_WISDOM_ITEMS.filter((item) => {
      const matchCategory = selectedCategory === 'all' || item.category === selectedCategory;
      const query = deferredSearchQuery.trim().toLowerCase();
      const matchSearch =
        !query ||
        item.titleAr.toLowerCase().includes(query) ||
        item.titleEn.toLowerCase().includes(query) ||
        item.summaryAr.toLowerCase().includes(query) ||
        item.detailedExplanationAr.toLowerCase().includes(query) ||
        item.tags.some((t) => t.toLowerCase().includes(query));
      return matchCategory && matchSearch;
    });
  }, [selectedCategory, deferredSearchQuery]);

  const toggleBookmark = (id: string) => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    setBookmarkedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id];
      try {
        localStorage.setItem('midmar_wisdom_bookmarks', JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const handleCopy = (item: LifeWisdomItem) => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    const textToCopy = `💡 ${item.titleAr} (${item.titleEn})\n\n«${item.summaryAr}»\n\n📌 الخطوة العملية: ${item.practicalActionAr}`;
    navigator.clipboard.writeText(textToCopy);
    setCopiedId(item.id);
    onRewardToast?.(isAr ? '📋 تم نسخ النموذج المعرفي بنجاح!' : 'Mental model copied!');
    setTimeout(() => setCopiedId(null), 2500);
  };

  const handleClose = () => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    onClose();
  };

  return (
    <PageScreen
      isOpen={isOpen}
      onClose={handleClose}
      pageId="life-wisdom"
      title={isAr ? 'خزانة النماذج الفكرية والمعارف الحياتية' : 'Mental Models & Life Wisdom Vault'}
      subtitle={
        isAr
          ? 'قوانين التفكير، إدارة الوقت، علوم الجسد، والإسعافات الأولية التي تفيدك في حياتك اليومية'
          : 'Actionable mental models, time laws, and practical life hacks'
      }
      icon={<Brain className="w-5 h-5" />}
      desktopMaxWidthClassName="max-w-3xl"
      contentClassName="p-4 sm:p-6 space-y-4"
    >
      {/* Search & Category Filter */}
      <div className="sticky top-0 z-10 -mx-4 sm:-mx-6 -mt-4 sm:-mt-6 px-4 sm:px-6 py-3 border-b border-plum-border/70 dark:border-white/10 space-y-2.5 bg-opaline-canvas/95 dark:bg-zinc-950/95">
        <div className="flex items-center gap-2">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-zinc-400 absolute start-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={isAr ? 'ابحث عن نموذج (باريتو، باركنسون، تنفس، نوم، قرار)...' : 'Search models, rules, or health hacks...'}
              className="w-full ps-9 pe-4 py-2.5 min-h-[44px] text-xs rounded-xl bg-white dark:bg-plum-deep border border-plum-border dark:border-white/15 text-plum-deep dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-plum-royal/30"
            />
          </div>
          <span className="shrink-0 text-[11px] font-bold px-2.5 py-1.5 rounded-full bg-plum-soft dark:bg-plum-royal/30 text-plum-royal dark:text-plum-soft border border-plum-border dark:border-white/15 tabular-nums">
            {filteredItems.length} {isAr ? 'مبدأ ونموذج' : 'Models'}
          </span>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                soundSynth.playTactileClick();
                setSelectedCategory(cat.id);
              }}
              className={`min-h-[44px] sm:min-h-[38px] px-3 py-2 rounded-full text-xs font-bold whitespace-nowrap transition-all flex items-center gap-1 cursor-pointer active:scale-95 ${
                selectedCategory === cat.id
                  ? 'bg-plum-royal text-white shadow-xs'
                  : 'bg-white dark:bg-plum-deep text-zinc-700 dark:text-zinc-300 border border-plum-border dark:border-white/15 hover:border-plum-royal'
              }`}
            >
              <span>{cat.icon}</span>
              <span>{cat.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Items List */}
      <div className="space-y-4">
          {filteredItems.length === 0 ? (
            <div className="py-12 text-center text-zinc-400 dark:text-zinc-500">
              <Brain className="w-10 h-10 mx-auto mb-2 opacity-50" />
              <p className="text-sm font-bold">{isAr ? 'لم نجد معارف مطابقة لبحثك' : 'No items found'}</p>
            </div>
          ) : (
            filteredItems.map((item) => {
              const isExpanded = expandedId === item.id;
              const isBookmarked = bookmarkedIds.includes(item.id);

              return (
                <div
                  key={item.id}
                  className="rounded-2xl opaline-glass p-4 sm:p-5 transition-all hover:border-plum-royal/40"
                >
                  {/* Top Bar */}
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-plum-soft dark:bg-plum-royal/25 text-plum-royal dark:text-plum-soft border border-plum-border dark:border-white/10">
                        {item.icon} {item.categoryLabelAr}
                      </span>
                      <span className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 font-bold">
                        {item.titleEn}
                      </span>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleCopy(item)}
                        className="touch-target min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] flex items-center justify-center p-1.5 rounded-lg text-zinc-500 hover:text-plum-royal hover:bg-plum-soft dark:hover:text-plum-soft dark:hover:bg-plum-royal/25 transition-colors cursor-pointer"
                        title={isAr ? 'نسخ الفكرة' : 'Copy'}
                        aria-label={isAr ? 'نسخ الفكرة' : 'Copy'}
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

                  {/* Title & Core Summary */}
                  <div className="mb-3">
                    <h3 className="text-base sm:text-lg font-bold text-plum-deep dark:text-white mb-1 select-text">
                      {item.titleAr}
                    </h3>
                    <p className="text-xs sm:text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed font-medium select-text">
                      {item.summaryAr}
                    </p>
                  </div>

                  {/* Practical Action Banner */}
                  <div className="p-3 rounded-xl bg-emerald-mist border border-emerald-jewel/15 dark:bg-emerald-jewel/15 dark:border-emerald-jewel/30 flex items-start gap-2.5 text-xs text-plum-deep dark:text-emerald-mist">
                    <Lightbulb className="w-4 h-4 text-emerald-jewel dark:text-emerald-mist shrink-0 mt-0.5" />
                    <p className="leading-relaxed select-text">
                      <span className="font-bold text-emerald-jewel dark:text-emerald-mist">{isAr ? 'التطبيق العملي اليوم:' : 'Action:'} </span>
                      {item.practicalActionAr}
                    </p>
                  </div>

                  {/* Toggle Detailed Explanation */}
                  <button
                    type="button"
                    onClick={() => {
                      soundSynth.playTactileClick();
                      setExpandedId(isExpanded ? null : item.id);
                    }}
                    className="mt-3 w-full min-h-[44px] py-1 text-[11px] font-bold text-plum-royal dark:text-solar-gold hover:underline flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <span>{isExpanded ? (isAr ? 'إخفاء الشرح والمثال' : 'Hide details') : (isAr ? 'عرض الشرح المتعمق ومثال واقعي' : 'Show deep explanation & example')}</span>
                    {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  </button>

                  {/* Expanded Explanation */}
                  {isExpanded && (
                    <div className="mt-3 pt-3 border-t border-plum-border dark:border-white/10 space-y-2.5 text-xs animate-fade-in">
                      <div>
                        <h4 className="font-bold text-plum-deep dark:text-zinc-200 mb-1 flex items-center gap-1">
                          <span>🔍</span>
                          <span>{isAr ? 'الشرح العلمي والمنطقي:' : 'Deep Explanation:'}</span>
                        </h4>
                        <p className="text-zinc-700 dark:text-zinc-300 leading-relaxed ps-5 select-text">
                          {item.detailedExplanationAr}
                        </p>
                      </div>

                      <div className="p-2.5 rounded-xl bg-plum-soft/60 dark:bg-plum-royal/20 border border-plum-border dark:border-white/10">
                        <span className="font-bold text-plum-deep dark:text-zinc-100 block mb-0.5">
                          {isAr ? '🌱 مثال حي من واقع الحياة:' : 'Real-life Example:'}
                        </span>
                        <p className="text-[11px] text-zinc-700 dark:text-zinc-300 select-text leading-relaxed">
                          {item.realLifeExampleAr}
                        </p>
                      </div>

                      {/* Tags */}
                      <div className="flex items-center gap-1.5 flex-wrap pt-1">
                        {item.tags.map((tag, tIdx) => (
                          <span
                            key={tIdx}
                            className="text-[11px] px-2 py-0.5 rounded-md bg-plum-soft/80 dark:bg-plum-royal/25 text-plum-royal dark:text-plum-soft"
                          >
                            #{tag}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
      </div>
    </PageScreen>
  );
};
