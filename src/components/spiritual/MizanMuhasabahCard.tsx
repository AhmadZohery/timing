import React, { useState } from 'react';
import {
  Scale,
  Check,
  ShieldCheck,
  HeartHandshake,
  BookOpen,
  Eye,
  MessageSquareOff,
  Home,
  Briefcase,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { soundSynth } from '../../services/soundSynthesizer';
import { haptic } from '../../services/vibrationService';
import { useTranslation } from '../../i18n/LanguageContext';

export interface MuhasabahItem {
  id: string;
  titleAr: string;
  titleEn: string;
  descAr: string;
  descEn: string;
  icon: any;
  color: string;
}

const MUHASABAH_CHECKPOINTS: MuhasabahItem[] = [
  {
    id: 'prayers_on_time',
    titleAr: 'إتقان الفرائض الخمس في أوقاتها',
    titleEn: '5 Daily Prayers on Time with Khushu',
    descAr: 'المحافظة على الصلوات في مواقيتها بخشوع دون تأخير أو كسل',
    descEn: 'Maintaining prayers in their proper windows with focus',
    icon: ShieldCheck,
    color: 'emerald',
  },
  {
    id: 'tongue_restraint',
    titleAr: 'حفظ اللسان والنزاهة من اللغو',
    titleEn: 'Restraint of Tongue & Avoidance of Gossip',
    descAr: 'براءة اليوم من الغيبة، النميمة، الكذب، الشتم، والجدال العقيم',
    descEn: 'Purity from backbiting, gossip, lying, foul speech, and futile arguments',
    icon: MessageSquareOff,
    color: 'rose',
  },
  {
    id: 'gaze_limbs',
    titleAr: 'حفظ الجوارح والنقاء الرقمي',
    titleEn: 'Safeguarding Gaze & Digital Purity',
    descAr: 'غض البصر، حفظ السمع، وتطهير العين من المحتوى الخادش والمحرم',
    descEn: 'Lowering the gaze and shielding digital consumption from haram',
    icon: Eye,
    color: 'indigo',
  },
  {
    id: 'quran_wird',
    titleAr: 'وِرد القرآن الكريم والتدبر',
    titleEn: 'Quran Daily Portion & Contemplation',
    descAr: 'حظ من كتاب الله: تلاوة حزب، أو حفظ، أو تدبر آيات بينات',
    descEn: 'A portion of Quran: recitation, memorization, or reflection',
    icon: BookOpen,
    color: 'amber',
  },
  {
    id: 'sadaqah_charity',
    titleAr: 'الصدقة والإحسان ونفع الخلق',
    titleEn: 'Daily Charity & Altruistic Service',
    descAr: 'بذل مال، إطعام طعام، سقيا ماء، تفريج كربة، أو تبسم وكلمة طيبة',
    descEn: 'Financial gift, feeding food, providing water, or a kind word',
    icon: HeartHandshake,
    color: 'teal',
  },
  {
    id: 'family_kin',
    titleAr: 'بر الوالدين وصلة الرحم والأهل',
    titleEn: 'Honoring Parents & Kinship Duties',
    descAr: 'مكالمة والدين، بر، صلة رحم، أو تطييب نفوس أهل البيت والعيال',
    descEn: 'Calling parents, honoring relatives, and bringing joy to the home',
    icon: Home,
    color: 'purple',
  },
  {
    id: 'work_integrity',
    titleAr: 'صدق النية وإتقان السعي وأكل الحلال',
    titleEn: 'Work Integrity & Halal Earnings',
    descAr: 'الإخلاص في العمل، أداء الأمانات والمهام دون غش أو تضييع للأوقات',
    descEn: 'Sincerity in work, fulfilling duties honestly without wasting time',
    icon: Briefcase,
    color: 'sky',
  },
];

const SADAQAH_CHANNELS = [
  { id: 'food', labelAr: 'إطعام طعام', labelEn: 'Feeding Food' },
  { id: 'water', labelAr: 'سقيا ماء', labelEn: 'Water Giving' },
  { id: 'orphan', labelAr: 'كفالة يتيم / إعانة', labelEn: 'Orphan Care' },
  { id: 'distress', labelAr: 'تفريج كربة مسلم', labelEn: 'Relieving Distress' },
  { id: 'knowledge', labelAr: 'نشر علم نافع', labelEn: 'Sharing Knowledge' },
  { id: 'kind_word', labelAr: 'كلمة طيبة وتبسم', labelEn: 'Kind Word' },
];

export const MizanMuhasabahCard: React.FC<{
  todayDate?: string;
  onRewardToast?: (msg: string) => void;
}> = ({ todayDate, onRewardToast }) => {
  const { language } = useTranslation();
  const isAr = language === 'ar';
  const effectiveDate = todayDate || new Date().toISOString().split('T')[0];
  const storageKey = `midmar_muhasabah_${effectiveDate}`;

  const [checkedIds, setCheckedIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [selectedSadaqah, setSelectedSadaqah] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(`midmar_sadaqah_${effectiveDate}`);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [isExpanded, setIsExpanded] = useState(true);

  const toggleCheck = (id: string) => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();

    setCheckedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id];
      localStorage.setItem(storageKey, JSON.stringify(next));

      if (next.length === MUHASABAH_CHECKPOINTS.length && !prev.includes(id)) {
        soundSynth.playStreakMilestoneChime();
        haptic.vibrateSprintCelebration();
        if (onRewardToast) {
          onRewardToast(
            isAr
              ? 'ما شاء الله! اكتمل ميزان المحاسبة اليومي 7/7 (صحيفة بيضاء مشرقة) ✨'
              : 'SubhanAllah! 7/7 Daily Accountability completed (Pure Ledger) ✨'
          );
        }
      }
      return next;
    });
  };

  const toggleSadaqah = (channelId: string, channelNameAr: string) => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();

    setSelectedSadaqah((prev) => {
      const next = prev.includes(channelId)
        ? prev.filter((c) => c !== channelId)
        : [...prev, channelId];
      localStorage.setItem(`midmar_sadaqah_${effectiveDate}`, JSON.stringify(next));

      if (!prev.includes(channelId)) {
        // Auto-check the sadaqah checkpoint in the main grid if not checked
        if (!checkedIds.includes('sadaqah_charity')) {
          const nextChecks = [...checkedIds, 'sadaqah_charity'];
          setCheckedIds(nextChecks);
          localStorage.setItem(storageKey, JSON.stringify(nextChecks));
        }

        if (onRewardToast) {
          onRewardToast(
            isAr
              ? `تقبّل الله صدقتك في مصرف (${channelNameAr}) (+10 XP) 🌿`
              : `Logged charity in ${channelId} (+10 XP)`
          );
        }
      }
      return next;
    });
  };

  const score = Math.round((checkedIds.length / MUHASABAH_CHECKPOINTS.length) * 100);

  const handleSliderChange = (targetCount: number) => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    const clamped = Math.max(0, Math.min(MUHASABAH_CHECKPOINTS.length, targetCount));
    const nextIds = MUHASABAH_CHECKPOINTS.slice(0, clamped).map((c) => c.id);
    setCheckedIds(nextIds);
    localStorage.setItem(storageKey, JSON.stringify(nextIds));
    if (clamped === MUHASABAH_CHECKPOINTS.length && checkedIds.length < MUHASABAH_CHECKPOINTS.length) {
      soundSynth.playStreakMilestoneChime();
      haptic.vibrateSprintCelebration();
      if (onRewardToast) {
        onRewardToast(
          isAr
            ? 'ما شاء الله! اكتمل ميزان المحاسبة اليومي 7/7 (صحيفة بيضاء مشرقة) ✨'
            : 'SubhanAllah! 7/7 Daily Accountability completed (Pure Ledger) ✨'
        );
      }
    }
  };

  const getPastelUncheckedSurface = (color: string) => {
    switch (color) {
      case 'rose':
      case 'amber':
        return 'bg-solar-gold-soft/55 dark:bg-white/[0.04] border-solar-gold/25 dark:border-white/10 hover:bg-solar-gold-soft/85 dark:hover:bg-white/[0.07]';
      case 'indigo':
      case 'purple':
        return 'bg-plum-soft/65 dark:bg-white/[0.04] border-plum-border dark:border-white/10 hover:bg-plum-soft/95 dark:hover:bg-white/[0.07]';
      default:
        return 'bg-emerald-mist/55 dark:bg-white/[0.04] border-emerald-jewel/20 dark:border-white/10 hover:bg-emerald-mist/85 dark:hover:bg-white/[0.07]';
    }
  };

  return (
    <div className="p-4 sm:p-6 rounded-[26px] opaline-glass space-y-4 transition-all">
      {/* Header Bar */}
      <div className="flex items-center justify-between gap-3 border-b border-plum-border/70 dark:border-white/10 pb-3.5">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl plum-cockpit text-solar-gold shadow-2xs shrink-0">
            <Scale className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[11px] font-bold text-plum-royal/75 dark:text-solar-gold">
                {isAr ? 'ميزان المحاسبة والمساءلة اليومية' : 'Daily Mizan & Self-Audit'}
              </span>
              <span
                className={`text-[11px] px-2.5 py-0.5 rounded-full font-mono tabular-nums font-bold border ${
                  score === 100
                    ? 'bg-emerald-mist dark:bg-emerald-jewel/25 text-emerald-jewel dark:text-emerald-300 border-emerald-jewel/35'
                    : score >= 70
                    ? 'bg-solar-gold-soft dark:bg-solar-gold/15 text-solar-gold-ink dark:text-solar-gold border-solar-gold/35'
                    : 'bg-plum-soft dark:bg-plum-royal/40 text-plum-royal dark:text-plum-soft border-plum-border dark:border-white/15'
                }`}
              >
                <bdi dir="ltr">{checkedIds.length} / {MUHASABAH_CHECKPOINTS.length} ({score}%)</bdi>
              </span>
            </div>
            <h3
              dir="rtl"
              lang="ar"
              className="tashkeel-text leading-[2.2] text-sm sm:text-base font-bold text-plum-deep dark:text-white"
            >
              {isAr ? '«حَاسِبُوا أَنْفُسَكُمْ قَبْلَ أَنْ تُحَاسَبُوا»' : 'Account for yourselves before you are judged'}
            </h3>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            soundSynth.playTactileClick();
            setIsExpanded(!isExpanded);
          }}
          aria-label={isExpanded ? (isAr ? 'طي ميزان المحاسبة' : 'Collapse') : (isAr ? 'توسيع ميزان المحاسبة' : 'Expand')}
          className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full bg-plum-soft dark:bg-white/10 hover:brightness-95 text-plum-royal dark:text-solar-gold border border-plum-border dark:border-white/15 transition-all active:scale-95 cursor-pointer shrink-0"
        >
          {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
      </div>

      {isExpanded && (
        <div className="space-y-4 animate-fade-in">
          {/* Classical Quote Banner */}
          <div className="p-4 rounded-[26px] bg-solar-gold-soft/75 dark:bg-solar-gold/10 border border-solar-gold/30 flex flex-wrap items-center justify-between gap-3 text-xs">
            <p
              dir="rtl"
              lang="ar"
              className="tashkeel-text leading-[2.2] font-quran text-sm sm:text-base text-plum-deep dark:text-solar-gold-soft font-normal flex-1 min-w-[220px]"
            >
              «حَاسِبُوا أَنْفُسَكُمْ قَبْلَ أَنْ تُحَاسَبُوا، وَزِنُوا أَنْفُسَكُمْ قَبْلَ أَنْ تُوزَنُوا، فَإِنَّهُ أَهْوَنُ عَلَيْكُمْ فِي الْحِسَابِ غَدًا أَنْ تُحَاسَبُوا الْيَوْمَ»
              <span className="block text-[11px] text-solar-gold-ink dark:text-solar-gold font-sans font-bold mt-1">
                — أمير المؤمنين عمر بن الخطاب رضي الله عنه
              </span>
            </p>
            <div className="px-3 py-1.5 rounded-full plum-cockpit text-solar-gold-soft font-bold text-[11px] shrink-0">
              {score === 100
                ? isAr ? '🌟 صحيفة بيضاء مشرقة' : '🌟 Pure Ledger'
                : score >= 70
                ? isAr ? '🌿 مجاهدة ويقظة نفس' : '🌿 Vigilant Soul'
                : isAr ? '🤲 تدارك واستغفار' : '🤲 Seek Forgiveness'}
            </div>
          </div>

          {/* Interactive Mizan Balance Slider */}
          <div className="p-3.5 rounded-[22px] plum-cockpit text-white space-y-2">
            <div className="flex items-center justify-between text-[11px] font-bold">
              <span className="text-solar-gold-soft flex items-center gap-1.5">
                <Scale className="w-3.5 h-3.5 text-solar-gold" />
                <span>{isAr ? 'مؤشر كفة الميزان اليومي التفاعلي' : 'Interactive Daily Mizan Scale'}</span>
              </span>
              <span className="font-mono tabular-nums font-bold px-2.5 py-0.5 rounded-full bg-solar-gold text-plum-deep">
                <bdi dir="ltr">{checkedIds.length} / {MUHASABAH_CHECKPOINTS.length}</bdi>
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={MUHASABAH_CHECKPOINTS.length}
              step={1}
              value={checkedIds.length}
              onChange={(e) => handleSliderChange(Number(e.target.value))}
              className="w-full accent-solar-gold h-2 bg-white/20 rounded-full cursor-pointer"
            />
          </div>

          {/* 7 Checkpoints Grid (Opaline Plum & Jewel Emerald Cards) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {MUHASABAH_CHECKPOINTS.map((item) => {
              const isChecked = checkedIds.includes(item.id);
              const Icon = item.icon;

              return (
                <div
                  key={item.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => toggleCheck(item.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      toggleCheck(item.id);
                    }
                  }}
                  className={`min-h-[64px] p-3.5 rounded-[24px] border transition-all cursor-pointer flex items-start gap-3 select-none active:scale-[0.98] ${
                    isChecked
                      ? 'bg-emerald-mist dark:bg-emerald-jewel/25 text-plum-deep dark:text-emerald-100 border-emerald-jewel/40 shadow-xs'
                      : getPastelUncheckedSurface(item.color)
                  }`}
                >
                  <div
                    className={`w-6 h-6 rounded-xl flex items-center justify-center shrink-0 mt-0.5 text-xs transition-colors ${
                      isChecked
                        ? 'bg-emerald-jewel text-white font-bold shadow-2xs'
                        : 'border border-plum-royal/30 dark:border-white/25 bg-white/85 dark:bg-plum-deep/65 text-transparent'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5 stroke-[2.75]" />
                  </div>

                  <div className="space-y-0.5 min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <Icon
                        className={`w-3.5 h-3.5 shrink-0 ${
                          isChecked ? 'text-emerald-jewel dark:text-emerald-300' : 'text-plum-royal dark:text-solar-gold'
                        }`}
                      />
                      <h4
                        className={`text-xs font-bold truncate ${
                          isChecked
                            ? 'text-plum-deep dark:text-emerald-100'
                            : 'text-plum-deep dark:text-white'
                        }`}
                      >
                        {isAr ? item.titleAr : item.titleEn}
                      </h4>
                    </div>
                    <p
                      className={`text-[11px] leading-snug line-clamp-2 font-medium ${
                        isChecked
                          ? 'text-plum-deep/80 dark:text-emerald-100/85'
                          : 'text-plum-royal/75 dark:text-zinc-300'
                      }`}
                    >
                      {isAr ? item.descAr : item.descEn}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Sadaqah Channels 1-Tap Bar */}
          <div className="p-4 rounded-[26px] bg-plum-soft/65 dark:bg-white/[0.04] border border-plum-border dark:border-white/10 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-plum-deep dark:text-plum-soft flex items-center gap-1.5">
                <HeartHandshake className="w-4 h-4 text-plum-royal dark:text-solar-gold shrink-0" />
                <span>{isAr ? 'مصارف الصدقة اليومية (سجّل ما تصدقت به بنقرة)' : 'Daily Sadaqah Channels'}</span>
              </span>
              <span className="text-[11px] font-mono tabular-nums font-bold px-2.5 py-0.5 rounded-full bg-plum-royal text-solar-gold-soft dark:bg-solar-gold dark:text-plum-deep shrink-0">
                {selectedSadaqah.length} {isAr ? 'مصارف موثقة' : 'logged'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {SADAQAH_CHANNELS.map((ch) => {
                const isSelected = selectedSadaqah.includes(ch.id);
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => toggleSadaqah(ch.id, ch.labelAr)}
                    className={`min-h-[44px] py-2 px-3.5 rounded-full text-[11px] font-bold transition-all cursor-pointer flex items-center gap-1.5 active:scale-95 ${
                      isSelected
                        ? 'bg-emerald-jewel text-white shadow-xs'
                        : 'bg-white dark:bg-plum-deep/70 text-plum-deep dark:text-zinc-200 border border-plum-border dark:border-white/15 hover:bg-emerald-mist dark:hover:bg-emerald-jewel/20'
                    }`}
                  >
                    {isSelected && <Check className="w-3.5 h-3.5 text-white" />}
                    <span>{isAr ? ch.labelAr : ch.labelEn}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

