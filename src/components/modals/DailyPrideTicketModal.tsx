import React, { useState } from 'react';
import {
  Copy,
  Sparkles,
  Flame,
  Award,
  CheckCircle2,
  Clock,
  BookOpen,
} from 'lucide-react';
import { useTranslation } from '../../i18n/LanguageContext';
import { soundSynth } from '../../services/soundSynthesizer';
import { haptic } from '../../services/vibrationService';
import type { DailyLog, UserState } from '../../types';
import { PERSONA_CONFIGS } from '../../utils/lifestyleEngine';
import { WIRD_PRESETS } from '../../utils/spiritualWirdEngine';
import { notify } from '../../ui/toast';
import { AdaptiveSheetModal } from '../../ui/AdaptiveSheetModal';

interface DailyPrideTicketModalProps {
  isOpen: boolean;
  onClose: () => void;
  todayLog?: DailyLog;
  userState?: UserState;
}

export const DailyPrideTicketModal: React.FC<DailyPrideTicketModalProps> = ({
  isOpen,
  onClose,
  todayLog,
  userState,
}) => {
  const { language } = useTranslation();
  const isAr = language === 'ar';
  const [hideWorshipDetails, setHideWorshipDetails] = useState(true);

  const todayStr = new Date().toLocaleDateString(isAr ? 'ar-EG' : 'en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const personaId = userState?.settings?.lifestylePersona || 'builder_exec';
  const persona = PERSONA_CONFIGS[personaId] || PERSONA_CONFIGS.builder_exec;

  const wirdId = userState?.settings?.spiritualWirdConfig?.activePreset || 'baqarah_only';
  const wirdPreset = WIRD_PRESETS[wirdId] || WIRD_PRESETS.baqarah_only;

  const streakDays = userState?.streakDays || 1;
  const totalPoints = userState?.totalPoints || 0;

  // Calculate stats
  const onTimePrayers = Object.values(todayLog?.prayers || {}).filter(
    (p) => p?.status === 'on_time'
  ).length;

  const quranPages =
    (todayLog?.customWirdProgress
      ? Object.values(todayLog.customWirdProgress).reduce((acc, it) => acc + (it.pagesRead || 0), 0)
      : 0) ||
    todayLog?.baqarahProgress?.pagesRead ||
    0;

  const focusMinutes =
    todayLog?.totalFocusMinutes ||
    (todayLog?.focusSessionsCount || 0) * 20;

  // Formatted message to copy with Sacred Tazkiyah Privacy Shield
  const worshipSection = hideWorshipDetails
    ? `🌿 الركيزة الإيمانية: مستمرة بحمد الله وفضله (سرائر بين العبد وربه 🤍)`
    : `🕌 الصلوات المكتوبة: ${onTimePrayers}/5 في وقتها\n📖 الورد القرآني: ${quranPages} صفحة (${wirdPreset.titleAr})`;

  const ticketText = `🎫 بطاقة حصاد اليوم من مِضمار
📅 ${todayStr}
👤 نمط المسار: ${persona.titleAr}

🏆 إنجازات وبركة اليوم:
${worshipSection}
⚡ التركيز والعمل: ${focusMinutes} دقيقة تركيز عميق
🔥 شعلة الاستمرارية: ${streakDays} أيام متواصلة
💎 رصيد البركة والالتزام: ${totalPoints} نقطة

✨ "الحمد لله الذي بنعمته تتم الصالحات.. وأستغفر الله من التقصير والسهو"
#مِضمار #إتقان`;

  const handleCopy = () => {
    soundSynth.playTactileClick();
    navigator.clipboard
      .writeText(ticketText)
      .then(() => {
        notify.success(isAr ? 'تم النسخ بنجاح! جاهز للمشاركة' : 'Copied and ready to share!', {
          duration: 2500,
        });
      })
      .catch(() => {
        notify.error(isAr ? 'تعذر النسخ إلى الحافظة' : 'Failed to copy to clipboard');
      });
  };

  const handleClose = () => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    onClose();
  };

  return (
    <AdaptiveSheetModal
      isOpen={isOpen}
      onClose={handleClose}
      title={isAr ? 'تذكرة فخر اليوم الرسمية' : 'Daily Boarding Pass of Pride'}
      subtitle={todayStr}
      variant="obsidian"
      backHandlerId="app-pride-ticket"
      maxWidthClassName="max-w-md"
      closeLabel={isAr ? 'إغلاق' : 'Close'}
      contentClassName="space-y-4 relative"
      footer={
        <button
          type="button"
          onClick={handleCopy}
          className="w-full min-h-[44px] py-3 px-4 rounded-xl bg-solar-gold hover:bg-solar-gold/90 text-plum-deep font-bold text-xs flex items-center justify-center gap-2 cursor-pointer shadow-md transition-all active:scale-98"
        >
          <Copy className="w-4 h-4" />
          <span>{isAr ? 'نسخ تذكرة الحصاد للمشاركة' : 'Copy Pride Ticket'}</span>
        </button>
      }
    >
      {/* Golden ambient aura */}
      <div className="absolute -top-20 -right-20 w-56 h-56 bg-solar-gold/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-20 -left-20 w-56 h-56 bg-emerald-jewel/15 rounded-full blur-3xl pointer-events-none" />

      {/* Boarding Pass Ticket Brand Strip */}
      <div className="w-full text-center space-y-1 relative z-10">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-solar-gold/20 border border-solar-gold/40 text-solar-gold-soft text-xs font-mono font-bold shadow-xs">
          <Sparkles className="w-3.5 h-3.5 text-solar-gold" />
          <span>{isAr ? 'تذكرة فخر اليوم الرسمية' : 'Daily Boarding Pass of Pride'}</span>
        </div>
        <p className="text-xl sm:text-2xl font-bold text-white">
          مِضـمـار • MIDMAR
        </p>
        <p className="text-xs text-white/65 font-mono">{todayStr}</p>
      </div>

      {/* Luxury Ticket Frame */}
      <div className="w-full rounded-2xl bg-black/25 border-2 border-solar-gold/30 p-5 space-y-4 shadow-xl relative z-10">
        {/* Persona Strip */}
        <div className="flex items-center justify-between pb-3 border-b border-white/10">
          <div className="flex items-center gap-2">
            <span className="text-2xl">{persona.badge.split(' ')[0]}</span>
            <div>
              <span className="text-[11px] text-white/60 uppercase block">نمط الحياة</span>
              <span className="text-xs sm:text-sm font-bold text-white">{isAr ? persona.titleAr : persona.titleEn}</span>
            </div>
          </div>
          <div className="text-end">
            <span className="text-[11px] text-white/60 uppercase block">الشعلة المتواصلة</span>
            <div className="flex items-center gap-1 text-xs font-mono font-bold text-solar-gold tabular-nums">
              <Flame className="w-3.5 h-3.5 fill-solar-gold" />
              <span>{streakDays} أيام</span>
            </div>
          </div>
        </div>

        {/* Core Accomplishment Pillars */}
        <div className="grid grid-cols-2 gap-3 py-1">
          {/* Prayers */}
          <div className="p-3 rounded-xl bg-white/[0.06] border border-white/10">
            <div className="flex items-center gap-1.5 text-xs text-emerald-mist font-semibold mb-1">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>الصلوات المكتوبة</span>
            </div>
            <span className={`font-mono font-bold tabular-nums text-white ${hideWorshipDetails ? 'text-xs text-emerald-mist/90' : 'text-xl'}`}>
              {hideWorshipDetails ? '🔒 سريرة خبيئة' : `${onTimePrayers} / 5`}
            </span>
          </div>

          {/* Wird */}
          <div className="p-3 rounded-xl bg-white/[0.06] border border-white/10">
            <div className="flex items-center gap-1.5 text-xs text-solar-gold font-semibold mb-1">
              <BookOpen className="w-3.5 h-3.5 shrink-0" />
              <span>الورد القرآني</span>
            </div>
            <span className={`font-mono font-bold tabular-nums text-white ${hideWorshipDetails ? 'text-xs text-solar-gold-soft/90' : 'text-xl'}`}>
              {hideWorshipDetails ? (
                '🔒 سريرة خبيئة'
              ) : (
                <>
                  {quranPages} <span className="text-xs text-white/65 font-normal">صفحة</span>
                </>
              )}
            </span>
          </div>

          {/* Focus */}
          <div className="p-3 rounded-xl bg-white/[0.06] border border-white/10">
            <div className="flex items-center gap-1.5 text-xs text-sky-300 font-semibold mb-1">
              <Clock className="w-3.5 h-3.5 shrink-0" />
              <span>التركيز العميق</span>
            </div>
            <span className="text-xl font-mono font-bold tabular-nums text-white">
              {focusMinutes} <span className="text-xs text-white/65 font-normal">دقيقة</span>
            </span>
          </div>

          {/* XP Points */}
          <div className="p-3 rounded-xl bg-white/[0.06] border border-white/10">
            <div className="flex items-center gap-1.5 text-xs text-plum-soft font-semibold mb-1">
              <Award className="w-3.5 h-3.5 shrink-0" />
              <span>نقاط الشرف</span>
            </div>
            <span className="text-xl font-mono font-bold tabular-nums text-plum-soft">+{totalPoints}</span>
          </div>
        </div>

        {/* Inspirational Golden Seal Quote */}
        <div className="pt-2 border-t border-dashed border-white/15 text-center">
          <p className="text-[11px] text-solar-gold-soft/85 font-serif italic">
            "الحمد لله الذي بنعمته تتم الصالحات • أستغفر الله من التقصير والسهو"
          </p>
        </div>
      </div>

      {/* Sacred Tazkiyah Privacy Shield Toggle */}
      <div className="w-full flex items-center justify-between gap-3 p-3 rounded-xl bg-white/[0.06] border border-white/10 text-xs relative z-10">
        <span className="text-white/90 font-medium flex items-center gap-1.5">
          <span>🛡️</span>
          <span>حراسة الإخلاص والسرائر (إخفاء أرقام العبادات عند المشاركة)</span>
        </span>
        <button
          type="button"
          aria-pressed={hideWorshipDetails}
          aria-label={isAr ? 'إخفاء أرقام العبادات عند المشاركة' : 'Hide worship details when sharing'}
          onClick={() => {
            soundSynth.playTactileClick();
            haptic.vibrateLight();
            setHideWorshipDetails(!hideWorshipDetails);
          }}
          className="min-w-[44px] min-h-[44px] flex items-center justify-center shrink-0 cursor-pointer"
        >
          <span
            className={`w-10 h-6 rounded-full transition-colors relative block ${
              hideWorshipDetails ? 'bg-emerald-jewel' : 'bg-white/25'
            }`}
          >
            <span
              className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-all ${
                hideWorshipDetails ? 'end-1' : 'start-1'
              }`}
            />
          </span>
        </button>
      </div>
    </AdaptiveSheetModal>
  );
};
