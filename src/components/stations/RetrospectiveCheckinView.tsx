import React, { useState, useEffect } from 'react';
import {
  Mic,
  MicOff,
  Lightbulb,
  Star,
  CheckCircle,
  Save,
  ArrowLeft,
  ArrowRight,
  Trophy,
  Anchor,
} from 'lucide-react';
import { speechService } from '../../services/speechService';
import { soundSynth } from '../../services/soundSynthesizer';
import { haptic } from '../../services/vibrationService';
import { useTranslation } from '../../i18n/LanguageContext';
import { ZeroTypingChips, ZERO_TYPING_PRESETS } from '../common/ZeroTypingChips';
import { MizanMuhasabahCard } from '../spiritual/MizanMuhasabahCard';
import confetti from 'canvas-confetti';
import { getBiologicalDate, upsertDailyLog, triggerCelebrationConfetti } from '../../utils/gamification';
import { notify } from '../../ui/toast';

interface RetrospectiveCheckinViewProps {
  isCompleted: boolean;
  onCompleteStation: () => void;
  onNextStation: () => void;
  voiceNotes: string;
  goldenNugget: string;
  onSaveRetrospective: (voiceNotes: string, goldenNugget: string) => void;
  onOpenEvaluation?: () => void;
  onRewardToast?: (msg: string) => void;
}

export const RetrospectiveCheckinView: React.FC<RetrospectiveCheckinViewProps> = ({
  isCompleted,
  onCompleteStation,
  onNextStation,
  voiceNotes: initialVoiceNotes,
  goldenNugget: initialGoldenNugget,
  onSaveRetrospective,
  onOpenEvaluation,
  onRewardToast,
}) => {
  const { t, language } = useTranslation();
  const isAr = language === 'ar';

  const [isRecording, setIsRecording] = useState(false);
  const [voiceText, setVoiceText] = useState(initialVoiceNotes || '');
  const [goldenNuggetText, setGoldenNuggetText] = useState(initialGoldenNugget || '');
  const [dayRating, setDayRating] = useState<number>(() =>
    Number(localStorage.getItem('midmar_day_rating') || '4')
  );
  const [speechSupported, setSpeechSupported] = useState(true);

  useEffect(() => {
    setSpeechSupported(speechService.isSupported());
  }, []);

  const handleToggleVoice = () => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();

    if (isRecording) {
      speechService.stopListening();
      setIsRecording(false);
    } else {
      if (!speechSupported) {
        notify.error(
          language === 'ar'
            ? 'ميزة التعرف على الصوت غير مدعومة في متصفحك الحالي، يمكنك الكتابة يدوياً.'
            : 'Voice recognition is not supported in this browser. Please type manually.',
          { duration: 4000 }
        );
        return;
      }

      setIsRecording(true);
      speechService.startListening(
        (transcript) => {
          setVoiceText((prev) => (prev ? `${prev} ${transcript}` : transcript));
        },
        (error) => {
          console.warn('Speech error:', error);
          setIsRecording(false);
        },
        () => {
          setIsRecording(false);
        }
      );
    }
  };

  const persistDraft = () => {
    onSaveRetrospective(voiceText, goldenNuggetText);
    try {
      const wins = [
        localStorage.getItem('midmar_win_1') || '',
        localStorage.getItem('midmar_win_2') || '',
        localStorage.getItem('midmar_win_3') || '',
      ].filter(Boolean);
      const tomorrowAnchor = localStorage.getItem('midmar_tomorrow_anchor') || '';
      upsertDailyLog(getBiologicalDate(), {
        voiceNotes: voiceText,
        goldenNugget: goldenNuggetText,
        moodRating: dayRating,
        notes: [wins.length ? `Wins: ${wins.join(' | ')}` : '', tomorrowAnchor ? `Anchor: ${tomorrowAnchor}` : '']
          .filter(Boolean)
          .join(' • '),
      } as any).catch(() => {});
    } catch {}
  };

  const handleSave = () => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    persistDraft();
    notify.success(language === 'ar' ? 'تم الحفظ ✔' : 'Saved ✔');
  };

  const handleComplete = (e: React.MouseEvent<HTMLButtonElement>) => {
    persistDraft();
    soundSynth.playCompletionChime();
    haptic.vibrateSprintCelebration();
    try {
      const x = e.clientX ? e.clientX / window.innerWidth : 0.5;
      const y = e.clientY ? e.clientY / window.innerHeight : 0.6;
      confetti({ disableForReducedMotion: true,
        particleCount: 55,
        spread: 65,
        origin: { x, y },
        colors: ['#126e55', '#d49b35', '#3f234b', '#e9f5f0'],
      });
    } catch {
      triggerCelebrationConfetti();
    }
    onCompleteStation();
  };

  const ArrowIcon = language === 'ar' ? ArrowLeft : ArrowRight;

  return (
    <div className="space-y-4 transition-colors duration-200">
      {/* Edition 3 Plum Cockpit Station Hero Banner */}
      <div className="plum-cockpit relative overflow-hidden rounded-[28px] text-white p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(68%_60%_at_100%_0%,rgba(212,155,53,0.24)_0%,transparent_72%)]"
        />
        <div className="relative z-10 flex items-center gap-3.5 min-w-0">
          <div className="w-12 h-12 rounded-2xl bg-solar-gold text-plum-deep flex items-center justify-center shadow-md shrink-0">
            <Mic className="w-6 h-6" />
          </div>
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-full bg-white/12 text-white/95 text-[11px] font-semibold border border-white/15">
                {isAr ? 'المحطة 7 من 8' : 'Station 7 of 8'}
              </span>
              <span className="text-[11px] font-mono text-solar-gold font-bold tabular-nums">
                {t('station_5_badge')} • <bdi dir="ltr">21:30 - 22:00</bdi>
              </span>
            </div>
            <h2 className="text-base sm:text-lg font-bold text-white truncate">
              {t('station_5_heading')}
            </h2>
          </div>
        </div>

        <div className="relative z-10 shrink-0 flex items-center gap-2 self-end sm:self-center">
          {isCompleted && (
            <span className="text-xs px-3 py-1.5 rounded-full bg-emerald-mist text-emerald-jewel font-bold shadow-xs">
              {isAr ? 'مكتملة اليوم ✓' : 'Completed ✓'}
            </span>
          )}
          <span className="text-xs px-3.5 py-1.5 rounded-full bg-solar-gold text-plum-deep font-mono font-bold tabular-nums shadow-sm">
            +10 XP
          </span>
        </div>
      </div>

      {/* Mizan Al-Muhasabah: Classical Islamic Daily Audit & Purity Index */}
      <MizanMuhasabahCard onRewardToast={onRewardToast} />

      {/* Responsive 2-Column Grid for Retrospective Content */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left Column: Voice Journal & Golden Nugget (Edition 3 Opaline Glass) */}
        <div className="lg:col-span-6 space-y-4">
          {/* Voice-to-Text Card — Edition 3 Opaline Glass & Royal Plum */}
          <div className="opaline-glass p-5 sm:p-6 rounded-[28px] border border-plum-border/80 dark:border-white/10 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="space-y-1">
                <h3 className="text-sm sm:text-base font-bold text-plum-deep dark:text-zinc-100 flex items-center gap-1.5 flex-wrap">
                  <span>{t('voice_question')}</span>
                  <span className="text-[11px] font-semibold text-plum-royal dark:text-solar-gold">
                    {t('voice_subtext')}
                  </span>
                </h3>
                <p className="text-xs text-zinc-600 dark:text-zinc-300">
                  {t('voice_desc')}
                </p>
              </div>

              {/* Voice Record Button */}
              <button
                type="button"
                onClick={handleToggleVoice}
                aria-label={isRecording ? (isAr ? 'إيقاف التسجيل الصوتي' : 'Stop Recording') : (isAr ? 'بدء التسجيل الصوتي' : 'Start Voice Recording')}
                className={`min-h-[44px] min-w-[44px] p-3.5 rounded-2xl transition-all cursor-pointer shadow-md tap-spring active:scale-90 shrink-0 flex items-center justify-center ${
                  isRecording
                    ? 'bg-rose-600 text-white animate-pulse shadow-rose-500/30 ring-4 ring-rose-500/25'
                    : 'bg-plum-royal hover:bg-plum-deep text-white dark:bg-solar-gold dark:hover:bg-solar-gold/90 dark:text-plum-deep'
                }`}
                title={isRecording ? 'Stop Recording' : 'Start Voice Recording'}
              >
                {isRecording ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
              </button>
            </div>

            {/* Status indicator with animated audio waves */}
            {isRecording && (
              <div className="p-3.5 rounded-[20px] bg-rose-50 dark:bg-rose-950/45 border border-rose-300 dark:border-rose-500/40 flex items-center justify-between gap-3 animate-fade-in">
                <div className="flex items-center gap-2.5">
                  <div className="flex items-end gap-1 h-5">
                    <span className="w-1 bg-rose-600 rounded-full animate-[bounce_0.6s_infinite_100ms] h-3" />
                    <span className="w-1 bg-rose-600 rounded-full animate-[bounce_0.8s_infinite_200ms] h-5" />
                    <span className="w-1 bg-rose-600 rounded-full animate-[bounce_0.5s_infinite_300ms] h-4" />
                    <span className="w-1 bg-rose-600 rounded-full animate-[bounce_0.7s_infinite_150ms] h-2" />
                    <span className="w-1 bg-rose-600 rounded-full animate-[bounce_0.9s_infinite_250ms] h-5" />
                  </div>
                  <span className="text-xs text-rose-900 dark:text-rose-200 font-bold">
                    {language === 'ar' ? 'جاري الاستماع وتفريغ الصوت فورا...' : 'Listening actively & transcribing...'}
                  </span>
                </div>
                <span className="text-[11px] font-mono text-rose-800 dark:text-rose-300 font-bold tabular-nums">
                  🎙️ {voiceText.trim() ? voiceText.trim().split(/\s+/).length : 0} {language === 'ar' ? 'كلمة' : 'words'}
                </span>
              </div>
            )}

            {/* Text Area */}
            <textarea
              rows={4}
              placeholder={t('voice_placeholder')}
              value={voiceText}
              onChange={(e) => setVoiceText(e.target.value)}
              className="w-full p-3.5 rounded-2xl bg-white dark:bg-plum-deep/75 border border-plum-border dark:border-white/15 text-xs text-plum-deep dark:text-zinc-100 placeholder:text-zinc-400 focus:border-plum-royal dark:focus:border-solar-gold focus:ring-2 focus:ring-plum-royal/15 dark:focus:ring-solar-gold/25 leading-relaxed resize-none shadow-2xs"
            />

            {/* Live Words & 1-Tap Extract to Golden Nugget */}
            {voiceText.trim().length > 0 && (
              <div className="flex items-center justify-between gap-2 pt-0.5">
                <span className="text-[11px] text-zinc-600 dark:text-zinc-400 font-mono tabular-nums">
                  {voiceText.trim().split(/\s+/).length} {language === 'ar' ? 'كلمة مفرغة' : 'words transcribed'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    soundSynth.playTactileClick();
                    haptic.vibrateLight();
                    const sentences = voiceText.split(/[.\n!?،]/).map((s) => s.trim()).filter(Boolean);
                    const best = sentences[sentences.length - 1] || voiceText;
                    setGoldenNuggetText(best);
                    if (onRewardToast) {
                      onRewardToast(language === 'ar' ? '💡 تم استخراج فكرة اليوم الذهبية من حديثك الصوتي!' : 'Extracted golden nugget from your voice!');
                    }
                  }}
                  className="min-h-[44px] px-2 text-xs font-bold text-plum-royal dark:text-solar-gold hover:underline cursor-pointer flex items-center gap-1"
                >
                  <span>💡</span>
                  <span>{language === 'ar' ? 'استخراج كفكرة ذهبية لليوم' : 'Extract to Golden Nugget'}</span>
                </button>
              </div>
            )}

            {/* Zero-Typing Chips for Reflections */}
            <ZeroTypingChips
              label={language === 'ar' ? 'اقتراحات للمراجعة النفسية' : 'Quick Reflection Chips'}
              chips={ZERO_TYPING_PRESETS.reflections}
              onSelect={(chip) => setVoiceText((prev) => (prev ? `${prev} • ${chip}` : chip))}
            />
          </div>

          {/* One Golden Nugget Field — Edition 3 Opaline Glass & Solar Gold */}
          <div className="opaline-glass p-5 sm:p-6 rounded-[28px] border border-solar-gold/35 dark:border-solar-gold/25 space-y-3.5">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-2xl bg-solar-gold-soft dark:bg-solar-gold/20 text-solar-gold-ink dark:text-solar-gold border border-solar-gold/35 flex items-center justify-center shadow-xs shrink-0">
                <Lightbulb className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-bold text-plum-deep dark:text-zinc-100">
                  {t('golden_nugget_title')}
                </h3>
                <p className="text-[11px] text-zinc-600 dark:text-zinc-300">
                  {t('golden_nugget_desc')}
                </p>
              </div>
            </div>

            <input
              type="text"
              placeholder={t('golden_nugget_placeholder')}
              value={goldenNuggetText}
              onChange={(e) => setGoldenNuggetText(e.target.value)}
              className="w-full min-h-[44px] px-4 py-3 rounded-2xl bg-white dark:bg-plum-deep/75 border border-plum-border dark:border-white/15 text-xs text-plum-deep dark:text-solar-gold placeholder:text-zinc-400 focus:border-solar-gold focus:ring-2 focus:ring-solar-gold/25 font-medium shadow-2xs"
            />

            {/* Zero-Typing Chips for Golden Nugget */}
            <ZeroTypingChips
              chips={ZERO_TYPING_PRESETS.goldenNuggets}
              onSelect={(chip) => setGoldenNuggetText(chip)}
            />
          </div>
        </div>

        {/* Right Column: 3 Micro-Wins (Jewel Emerald Accent) + Ivy Lee Tomorrow Anchor + Rating */}
        <div className="lg:col-span-6 space-y-4">
          {/* 3 Daily Micro-Wins — Edition 3 Opaline Glass & Jewel Emerald */}
          <div className="opaline-glass p-5 sm:p-6 rounded-[28px] border border-emerald-jewel/25 dark:border-emerald-jewel/35 space-y-3.5">
            <h3 className="text-xs sm:text-sm font-bold text-plum-deep dark:text-zinc-100 flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-emerald-mist dark:bg-emerald-jewel/25 text-emerald-jewel dark:text-emerald-mist border border-emerald-jewel/25 flex items-center justify-center shadow-2xs">
                <CheckCircle className="w-4 h-4" />
              </div>
              <span>{t('daily_wins_title')}</span>
            </h3>
            <div className="space-y-2.5">
              {[1, 2, 3].map((num) => (
                <input
                  key={num}
                  id={`midmar-win-input-${num}`}
                  type="text"
                  placeholder={(t as any)[`win_${num}_placeholder`] || `Win ${num}...`}
                  defaultValue={localStorage.getItem(`midmar_win_${num}`) || ''}
                  onChange={(e) => localStorage.setItem(`midmar_win_${num}`, e.target.value)}
                  className="w-full min-h-[44px] py-2.5 px-4 rounded-2xl bg-white dark:bg-plum-deep/75 border border-plum-border dark:border-white/15 text-xs text-plum-deep dark:text-zinc-100 placeholder:text-zinc-400 focus:border-emerald-jewel dark:focus:border-emerald-mist focus:ring-2 focus:ring-emerald-jewel/20"
                />
              ))}
            </div>

            {/* Zero-Typing Chips for Daily Wins */}
            <ZeroTypingChips
              label={language === 'ar' ? 'انتصارات شائعة بنقرة واحدة' : 'Common Wins (1-Tap)'}
              chips={ZERO_TYPING_PRESETS.wins}
              onSelect={(chip) => {
                for (const num of [1, 2, 3]) {
                  const val = localStorage.getItem(`midmar_win_${num}`);
                  if (!val) {
                    localStorage.setItem(`midmar_win_${num}`, chip);
                    const el = document.getElementById(`midmar-win-input-${num}`) as HTMLInputElement;
                    if (el) el.value = chip;
                    break;
                  }
                }
              }}
            />
          </div>

          {/* Tomorrow Morning Non-Negotiable Anchor Task (Ivy Lee Method) — Edition 3 Opaline Glass */}
          <div className="p-5 sm:p-6 rounded-[28px] opaline-glass border border-plum-border/80 dark:border-white/10 space-y-3">
            <div className="space-y-1">
              <h3 className="text-xs sm:text-sm font-bold text-plum-deep dark:text-zinc-100 flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-plum-royal text-solar-gold dark:bg-solar-gold dark:text-plum-deep flex items-center justify-center shadow-2xs">
                  <Anchor className="w-4 h-4" />
                </div>
                <span>{t('tomorrow_anchor_title')}</span>
              </h3>
              <p className="text-[11px] text-zinc-600 dark:text-zinc-400 leading-relaxed">
                {t('tomorrow_anchor_desc')}
              </p>
            </div>
            <input
              id="tomorrow-anchor-input"
              type="text"
              placeholder={t('tomorrow_anchor_placeholder')}
              defaultValue={localStorage.getItem('midmar_tomorrow_anchor') || ''}
              onChange={(e) => localStorage.setItem('midmar_tomorrow_anchor', e.target.value)}
              className="w-full min-h-[44px] py-3 px-4 rounded-2xl bg-opaline-canvas dark:bg-plum-deep/75 border border-plum-border dark:border-white/15 text-xs text-plum-deep dark:text-zinc-100 font-bold placeholder:text-zinc-400 focus:border-plum-royal dark:focus:border-solar-gold focus:ring-2 focus:ring-plum-royal/15 dark:focus:ring-solar-gold/25 shadow-2xs"
            />

            {/* Zero-Typing Chips for Tomorrow Anchor */}
            <ZeroTypingChips
              chips={ZERO_TYPING_PRESETS.anchors}
              onSelect={(chip) => {
                localStorage.setItem('midmar_tomorrow_anchor', chip);
                const el = document.getElementById('tomorrow-anchor-input') as HTMLInputElement;
                if (el) el.value = chip;
              }}
            />
          </div>

          {/* Day Rating (1 to 5 Stars) — Edition 3 Solar Gold Soft */}
          <div className="opaline-glass bg-solar-gold-soft/85 dark:bg-solar-gold/12 border border-solar-gold/35 p-4 sm:p-5 rounded-[28px] flex flex-col sm:flex-row items-center justify-between gap-3">
            <span className="text-xs sm:text-sm font-bold text-plum-deep dark:text-zinc-100">
              {t('day_rating_title')}
            </span>
            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 4, 5].map((star) => {
                return (
                  <button
                    key={star}
                    type="button"
                    aria-label={`${star}/5`}
                    aria-pressed={star <= dayRating}
                    onClick={() => {
                      soundSynth.playTactileClick();
                      haptic.vibrateLight();
                      setDayRating(star);
                      localStorage.setItem('midmar_day_rating', String(star));
                      upsertDailyLog(getBiologicalDate(), { moodRating: star } as any).catch(() => {});
                      notify.success(language === 'ar' ? 'تم حفظ تقييم اليوم ✔' : 'Day rating saved ✔', {
                        id: 'day-rating-saved',
                      });
                    }}
                    className={`min-h-[44px] min-w-[44px] tap-spring p-2 sm:p-2.5 rounded-2xl transition-all active:scale-90 cursor-pointer flex items-center justify-center ${
                      star <= dayRating
                        ? 'bg-solar-gold text-plum-deep shadow-xs'
                        : 'bg-white/75 dark:bg-white/[0.06] border border-plum-border/70 dark:border-white/10 text-solar-gold-ink/45 dark:text-solar-gold/45 hover:text-solar-gold-ink dark:hover:text-solar-gold'
                    }`}
                  >
                    <Star className="w-5 h-5 fill-current" />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Save & Complete Actions — Edition 3 Opaline Glass CTA */}
      <div className="p-5 rounded-[28px] opaline-glass border border-plum-border/80 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
        <button
          type="button"
          onClick={handleSave}
          className="tap-spring min-h-[44px] py-2.5 px-5 rounded-full bg-plum-soft hover:bg-plum-border/75 dark:bg-white/10 dark:hover:bg-white/15 text-plum-deep dark:text-zinc-100 border border-plum-border dark:border-white/10 font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer shadow-2xs active:scale-95 self-start sm:self-center"
        >
          <Save className="w-4 h-4 text-plum-royal dark:text-solar-gold" />
          <span>{t('save_draft')}</span>
        </button>

        <div className="flex items-center gap-2 self-end sm:self-center">
          {onOpenEvaluation && (
            <button
              type="button"
              onClick={() => {
                soundSynth.playTactileClick();
                haptic.vibrateLight();
                onOpenEvaluation();
              }}
              className="tap-spring min-h-[44px] py-2.5 px-4 rounded-full bg-solar-gold-soft hover:bg-solar-gold/25 dark:bg-solar-gold/15 dark:hover:bg-solar-gold/25 text-solar-gold-ink dark:text-solar-gold border border-solar-gold/35 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-2xs active:scale-95"
              title={language === 'ar' ? 'عرض تقرير وتقييم اليوم والأسبوع' : 'View Evaluation Report'}
            >
              <Trophy className="w-4 h-4 text-solar-gold-ink dark:text-solar-gold" />
              <span className="hidden sm:inline">{language === 'ar' ? 'تقرير وتقييم اليوم' : 'Evaluation Report'}</span>
            </button>
          )}

          {!isCompleted ? (
            <button
              type="button"
              onClick={handleComplete}
              className="tap-spring min-h-[44px] py-3 px-6 rounded-full bg-emerald-jewel hover:bg-emerald-jewel/90 text-white font-bold text-xs flex items-center gap-2 transition-all shadow-md active:scale-95 cursor-pointer"
            >
              <CheckCircle className="w-4 h-4" />
              <span>{t('finish_day_reward')} (+10 XP)</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                soundSynth.playTactileClick();
                haptic.vibrateLight();
                onNextStation();
              }}
              className="tap-spring min-h-[44px] py-3 px-6 rounded-full bg-plum-royal hover:bg-plum-deep text-white dark:bg-solar-gold dark:hover:bg-solar-gold/90 dark:text-plum-deep font-bold text-xs flex items-center gap-2 transition-all shadow-md active:scale-95 cursor-pointer"
            >
              <span>{t('station_6_title')}</span>
              <ArrowIcon className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
