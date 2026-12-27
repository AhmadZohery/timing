import React, { useState, useEffect, useMemo } from 'react';
import {
  Volume2,
  Copy,
  Check,
  Sparkles,
  Share2,
  Briefcase,
  Shuffle,
} from 'lucide-react';
import { PageScreen } from '../../ui/PageScreen';
import { useTranslation } from '../../i18n/LanguageContext';
import { soundSynth } from '../../services/soundSynthesizer';
import { haptic } from '../../services/vibrationService';
import { speechService } from '../../services/speechService';
import { spacedRepetition } from '../../services/spacedRepetitionService';
import type { VocabularyWord } from '../../data/languages/languageMeta';

export interface AgileStandupModalProps {
  isOpen: boolean;
  onClose: () => void;
  onRewardToast?: (msg: string) => void;
}

export const AgileStandupModal: React.FC<AgileStandupModalProps> = ({
  isOpen,
  onClose,
  onRewardToast,
}) => {
  const { language } = useTranslation();
  const isAr = language === 'ar';

  const todayStr = useMemo(() => new Date().toISOString().split('T')[0], []);
  const storageKey = `midmar_standup_${todayStr}`;

  // Form State
  const [yesterdayText, setYesterdayText] = useState('');
  const [todayText, setTodayText] = useState('');
  const [blockersText, setBlockersText] = useState('');
  const [copied, setCopied] = useState(false);
  const [copiedPhrase, setCopiedPhrase] = useState(false);

  // Load from local storage
  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        setYesterdayText(parsed.yesterday || '');
        setTodayText(parsed.today || '');
        setBlockersText(parsed.blockers || '');
      }
    } catch {}
  }, [storageKey]);

  // Save to local storage on change
  const saveDraft = (y: string, t: string, b: string) => {
    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify({ yesterday: y, today: t, blockers: b, date: todayStr })
      );
    } catch {}
  };

  const [englishWords, setEnglishWords] = useState<VocabularyWord[]>(() =>
    spacedRepetition.isLanguageLoaded('en') ? spacedRepetition.getAllWordsForLanguage('en') : []
  );

  useEffect(() => {
    if (!isOpen || englishWords.length > 0) return;
    let active = true;
    void spacedRepetition.ensureLanguageLoaded('en').then((words) => {
      if (active) setEnglishWords(words);
    });
    return () => {
      active = false;
    };
  }, [isOpen, englishWords.length]);

  // Filter PM & Agile vocabulary from lazy-loaded english.ts
  const pmPhrases = useMemo(() => {
    return englishWords.filter((w) => w.category === 'agile_pm_leadership');
  }, [englishWords]);

  const [phraseIndex, setPhraseIndex] = useState(() => {
    return Math.floor(Math.random() * (pmPhrases.length || 1));
  });

  const activePhrase = pmPhrases[phraseIndex] || pmPhrases[0];

  const handleNextPhrase = () => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    setPhraseIndex((prev) => (prev + 1) % pmPhrases.length);
  };

  const handleSpeakPhrase = () => {
    if (!activePhrase) return;
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    speechService.speak(
      `${activePhrase.word}. ${activePhrase.contextSentence}`,
      'en-US'
    );
  };

  const handleCopyPhrase = () => {
    if (!activePhrase) return;
    soundSynth.playCompletionChime();
    haptic.vibrateLight();
    const textToCopy = `"${activePhrase.word}" (${activePhrase.phonetic})\n${activePhrase.translationAr}\nExample: ${activePhrase.contextSentence}`;
    navigator.clipboard.writeText(textToCopy);
    setCopiedPhrase(true);
    setTimeout(() => setCopiedPhrase(false), 2000);
  };

  const handleCopyFullStandup = () => {
    soundSynth.playCompletionChime();
    haptic.vibrateLight();

    const formattedStandup = isAr
      ? `🚀 **تقرير الوقفة اليومية (Daily Standup) - ${todayStr}**\n\n` +
        `✅ **ما تم إنجازه وشحنه بالأمس:**\n${yesterdayText.trim() || '• إنجاز المهام الأساسية المجدولة.'}\n\n` +
        `🎯 **هدف اليوم المحوري (North Star):**\n${todayText.trim() || '• التركيز على الأولوية القصوى والشحن المستمر.'}\n\n` +
        `⚠️ **العوائق وتمدد النطاق (Blockers & Risks):**\n${blockersText.trim() || '• لا توجد عوائق مانعة، المسار سالك بحمد الله.'}\n\n` +
        (activePhrase
          ? `💡 *PM English Power Phrase:* "${activePhrase.word}" - ${activePhrase.translationAr}\n`
          : '')
      : `🚀 **Daily Standup - ${todayStr}**\n\n` +
        `✅ **Yesterday (Shipped Wins):**\n${yesterdayText.trim() || '• Completed core scheduled sprint items.'}\n\n` +
        `🎯 **Today's North Star:**\n${todayText.trim() || '• Moving the needle on highest-leverage deliverable.'}\n\n` +
        `⚠️ **Blockers & Scope Risks:**\n${blockersText.trim() || '• No critical blockers. Runway is clear.'}\n\n` +
        (activePhrase
          ? `💡 *PM Power Phrase:* "${activePhrase.word}" - ${activePhrase.translationAr}\n`
          : '');

    navigator.clipboard.writeText(formattedStandup);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);

    if (onRewardToast) {
      onRewardToast(
        isAr
          ? '📋 تم نسخ تقرير الستاند اب جاهزاً للإرسال في Slack / Teams!'
          : '📋 Standup report copied for Slack / Teams!'
      );
    }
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
      pageId="agile-standup"
      title={isAr ? 'الوقفة اليومية وتكتيكات إدارة المشاريع' : 'Daily Standup & Executive PM Phrases'}
      subtitle={`Agile PM Ritual • ${todayStr}`}
      icon={<Briefcase className="w-5 h-5" />}
      desktopMaxWidthClassName="max-w-2xl"
      contentClassName="p-4 sm:p-6 space-y-5"
      footer={
        <div className="flex items-center justify-between gap-3">
          <span className="text-[11px] text-zinc-500 dark:text-zinc-400 hidden sm:inline">
            {isAr ? 'يتم حفظ المسودة تلقائياً في جهازك' : 'Draft auto-saved locally'}
          </span>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={handleCopyFullStandup}
              className="flex-1 sm:flex-initial min-h-[44px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-plum-royal hover:bg-plum-deep text-white font-bold text-xs shadow-md transition-transform active:scale-95 cursor-pointer"
            >
              {copied ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
              <span>
                {copied
                  ? (isAr ? 'تم نسخ التقرير لـ Slack / Teams!' : 'Copied for Slack / Teams!')
                  : (isAr ? 'نسخ التقرير لـ Slack / Teams' : 'Copy Standup for Slack / Teams')}
              </span>
            </button>

            <button
              type="button"
              onClick={handleClose}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-plum-soft dark:bg-zinc-800 hover:bg-plum-border/70 dark:hover:bg-zinc-700 text-plum-deep dark:text-zinc-200 font-bold text-xs transition-colors cursor-pointer"
            >
              {isAr ? 'إغلاق' : 'Close'}
            </button>
          </div>
        </div>
      }
    >
      {/* Section 1: The 3 Core Standup Questions */}
      <div className="space-y-4">
        {/* Question 1: Yesterday */}
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-plum-deep dark:text-zinc-200 flex items-center gap-1.5">
            <span className="text-emerald-jewel dark:text-emerald-mist font-mono tabular-nums font-bold">1.</span>
            <span>{isAr ? 'ما تم إنجازه وشحنه بالأمس (Yesterday’s Shipped):' : 'What did you ship yesterday?'}</span>
          </label>
          <textarea
            rows={2}
            value={yesterdayText}
            onChange={(e) => {
              setYesterdayText(e.target.value);
              saveDraft(e.target.value, todayText, blockersText);
            }}
            placeholder={
              isAr
                ? 'مثال: إتمام واجهة المستخدم وتكامل الـ API، حل مشكلة التأخير...'
                : 'e.g. Shipped authentication endpoint, closed QA bug tickets...'
            }
            className="w-full p-3 rounded-2xl bg-white dark:bg-zinc-900/70 border border-plum-border dark:border-white/15 text-xs text-plum-deep dark:text-zinc-200 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-jewel/30 leading-relaxed resize-none shadow-2xs"
          />
        </div>

        {/* Question 2: Today (North Star) */}
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-plum-deep dark:text-zinc-200 flex items-center gap-1.5">
            <span className="text-plum-royal dark:text-solar-gold font-mono tabular-nums font-bold">2.</span>
            <span>{isAr ? 'هدف اليوم المحوري (Today’s North Star Focus):' : 'Today’s core high-leverage priority?'}</span>
          </label>
          <textarea
            rows={2}
            value={todayText}
            onChange={(e) => {
              setTodayText(e.target.value);
              saveDraft(yesterdayText, e.target.value, blockersText);
            }}
            placeholder={
              isAr
                ? 'مثال: التركيز على شوطي عمل عميق لإطلاق ميزة التقارير، مراجعة الكود...'
                : 'e.g. 2 deep work sprints on core report architecture, zero context switching...'
            }
            className="w-full p-3 rounded-2xl bg-white dark:bg-zinc-900/70 border border-plum-border dark:border-white/15 text-xs text-plum-deep dark:text-zinc-200 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-plum-royal/30 leading-relaxed resize-none shadow-2xs"
          />
        </div>

        {/* Question 3: Blockers & Scope Creep */}
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-plum-deep dark:text-zinc-200 flex items-center gap-1.5">
            <span className="text-rose-600 dark:text-rose-400 font-mono tabular-nums font-bold">3.</span>
            <span>{isAr ? 'العوائق ومخاطر زحف النطاق (Blockers & Scope Risks):' : 'Any blockers or scope risks?'}</span>
          </label>
          <textarea
            rows={2}
            value={blockersText}
            onChange={(e) => {
              setBlockersText(e.target.value);
              saveDraft(yesterdayText, todayText, e.target.value);
            }}
            placeholder={
              isAr
                ? 'مثال: انتظار موافقة العميل، استهلاك الطاقة في اجتماعات متتابعة...'
                : 'e.g. Waiting on backend contract approval, meeting fatigue...'
            }
            className="w-full p-3 rounded-2xl bg-white dark:bg-zinc-900/70 border border-plum-border dark:border-white/15 text-xs text-plum-deep dark:text-zinc-200 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-rose-500/30 leading-relaxed resize-none shadow-2xs"
          />
        </div>
      </div>

      {/* Section 2: Executive PM English Power Phrase Card of the Day */}
      {activePhrase && (
        <div className="rounded-2xl p-4 sm:p-5 opaline-glass space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="p-1.5 rounded-lg bg-plum-soft dark:bg-plum-royal/40 text-plum-royal dark:text-solar-gold shrink-0">
                <Sparkles className="w-4 h-4" />
              </span>
              <span className="text-[11px] font-bold text-plum-royal dark:text-solar-gold-soft truncate">
                {isAr ? 'تكتيك لغوي إداري بالإنجليزية (Executive PM Phrase)' : 'PM Power Phrase of the Day'}
              </span>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleNextPhrase}
                aria-label={isAr ? 'عبارة إدارية أخرى' : 'Next phrase'}
                title={isAr ? 'عبارة إدارية أخرى' : 'Next phrase'}
                className="w-11 h-11 rounded-xl text-zinc-600 hover:text-plum-deep dark:text-zinc-300 dark:hover:text-white hover:bg-plum-soft dark:hover:bg-white/10 flex items-center justify-center transition-colors cursor-pointer"
              >
                <Shuffle className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleSpeakPhrase}
                aria-label={isAr ? 'استماع للنطق الصحيح' : 'Listen pronunciation'}
                title={isAr ? 'استماع للنطق الصحيح' : 'Listen pronunciation'}
                className="w-11 h-11 rounded-xl text-plum-royal dark:text-solar-gold hover:bg-plum-soft dark:hover:bg-plum-royal/30 flex items-center justify-center transition-colors cursor-pointer"
              >
                <Volume2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Phrase Details */}
          <div className="space-y-1">
            <div className="flex items-baseline gap-2 flex-wrap">
              <h3 className="text-base sm:text-lg font-bold text-plum-deep dark:text-white font-sans">
                {activePhrase.word}
              </h3>
              <span className="text-xs font-mono text-plum-royal dark:text-solar-gold">
                {activePhrase.phonetic}
              </span>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-plum-soft dark:bg-plum-royal/35 text-plum-royal dark:text-plum-soft">
                {activePhrase.level}
              </span>
            </div>
            <p className="text-xs font-bold text-zinc-700 dark:text-zinc-300">
              {activePhrase.translationAr}
            </p>
          </div>

          {/* Context Sentence */}
          <div className="p-3 rounded-xl bg-white/80 dark:bg-zinc-900/60 border border-plum-border/70 dark:border-white/10 text-xs space-y-1">
            <p className="font-sans font-medium text-plum-deep dark:text-zinc-200 italic leading-relaxed" dir="ltr">
              "{activePhrase.contextSentence}"
            </p>
            <p className="text-[11px] text-zinc-600 dark:text-zinc-400 leading-relaxed">
              {activePhrase.contextSentenceAr}
            </p>
          </div>

          {/* Copy Phrase Button */}
          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleCopyPhrase}
              className="min-h-[44px] sm:min-h-[36px] px-2 flex items-center gap-1.5 text-[11px] font-bold text-plum-royal dark:text-solar-gold hover:underline cursor-pointer"
            >
              {copiedPhrase ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedPhrase ? (isAr ? 'تم النسخ!' : 'Copied!') : (isAr ? 'نسخ العبارة' : 'Copy Phrase')}</span>
            </button>
          </div>
        </div>
      )}
    </PageScreen>
  );
};
