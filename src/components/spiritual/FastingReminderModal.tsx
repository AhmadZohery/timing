import React, { useState } from 'react';
import {
  X,
  Calendar,
  CheckCircle2,
  ShieldCheck,
} from 'lucide-react';
import { soundSynth } from '../../services/soundSynthesizer';
import { haptic } from '../../services/vibrationService';
import { awardSpiritualHabitPoints, upsertDailyLog, getBiologicalDate } from '../../utils/gamification';
import { getHijriDateDetails } from '../../utils/prayerCalculator';

export interface FastingReminderModalProps {
  isOpen: boolean;
  onClose: () => void;
  isFastingToday?: boolean;
  onRewardToast?: (msg: string) => void;
}

export const FastingReminderModal: React.FC<FastingReminderModalProps> = ({
  isOpen,
  onClose,
  isFastingToday = false,
  onRewardToast,
}) => {
  const [fastingLogged, setFastingLogged] = useState(isFastingToday);
  const [intentionForTomorrow, setIntentionForTomorrow] = useState(false);

  // Day & Hijri detection
  const now = new Date();
  const dayOfWeek = now.getDay(); // 0 = Sun, 1 = Mon, 2 = Tue, 3 = Wed, 4 = Thu, 5 = Fri, 6 = Sat
  const isTodayMon = dayOfWeek === 1;
  const isTodayThu = dayOfWeek === 4;
  const isTomorrowMon = dayOfWeek === 0;
  const isTomorrowThu = dayOfWeek === 3;

  const hijri = getHijriDateDetails(now);
  const isWhiteDayToday = hijri.isWhiteDay;
  const isWhiteDayTomorrow = hijri.isTomorrowWhiteDay;

  // Calculate next Monday and Thursday
  const getNextDayOfWeek = (targetDay: number) => {
    const d = new Date();
    const current = d.getDay();
    let diff = targetDay - current;
    if (diff <= 0) diff += 7;
    d.setDate(d.getDate() + diff);
    return d.toLocaleDateString('ar-EG', { weekday: 'long', month: 'short', day: 'numeric' });
  };

  const nextMonday = getNextDayOfWeek(1);
  const nextThursday = getNextDayOfWeek(4);

  const handleLogFastingToday = async () => {
    soundSynth.playStreakMilestoneChime();
    haptic.vibrateSprintCelebration();

    setFastingLogged(true);
    const todayStr = getBiologicalDate(true);

    const fastingType = isTodayMon
      ? 'monday'
      : isTodayThu
      ? 'thursday'
      : isWhiteDayToday
      ? 'white_days'
      : 'voluntary';
    await upsertDailyLog(todayStr, {
      fastingDone: true,
      fastingType,
    });

    const title = isWhiteDayToday
      ? `صيام الأيام البيض (${hijri.day} ${hijri.monthNameAr})`
      : isTodayMon
      ? 'صيام يوم الإثنين'
      : isTodayThu
      ? 'صيام يوم الخميس'
      : 'صيام التطوع المبارك';
    const res = await awardSpiritualHabitPoints('fasting' as any, title);
    if (onRewardToast && res.message) {
      onRewardToast(res.message);
    } else if (onRewardToast) {
      onRewardToast('🤍 تقبل الله طاعتك وصيامك! تم تسجيل صيام اليوم بنجاح (+25 نقطة)');
    }
  };

  const handleIntention = () => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    setIntentionForTomorrow(true);
    if (onRewardToast) {
      onRewardToast('🌙 بارك الله فيك! كُتب لك أجر نية الصيام وعزم الطاعة.');
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-plum-deep/70 dark:bg-black/80 backdrop-blur-md animate-fade-in"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="سنن الصيام وفضائله"
        dir="rtl"
        className="w-full max-w-xl max-h-[92dvh] rounded-[28px] opaline-glass bg-opaline-canvas dark:bg-plum-deep border border-plum-border dark:border-white/15 shadow-2xl flex flex-col overflow-hidden text-start cursor-default animate-scale-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="plum-cockpit text-white p-4 sm:p-5 border-0 border-b border-solar-gold/25 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-solar-gold/15 border border-solar-gold/35 text-solar-gold flex items-center justify-center text-xl shrink-0">
              🌙
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 dir="rtl" lang="ar" className="text-base sm:text-lg font-bold text-white tashkeel-text">
                  سُنَنُ الصِّيَامِ وَفَضَائِلُهُ الْمُبَارَكَةُ
                </h3>
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-mist text-emerald-jewel">
                  باب الريان
                </span>
              </div>
              <p dir="rtl" lang="ar" className="text-[11px] text-plum-soft/85 tashkeel-text mt-0.5">
                «كُلُّ عَمَلِ ابْنِ آدَمَ لَهُ إِلَّا الصِّيَامَ فَإِنَّهُ لِي وَأَنَا أَجْزِي بِهِ»
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="min-w-[44px] min-h-[44px] w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-4 scrollbar-thin">
          {/* Status / Quick Action Card */}
          <div className="p-4 rounded-[24px] bg-emerald-mist/85 dark:bg-emerald-jewel/15 border border-emerald-jewel/30 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="space-y-0.5">
                <span className="text-xs font-bold text-emerald-jewel dark:text-emerald-300 block">
                  {isWhiteDayToday
                    ? `اليوم ${hijri.formattedAr} • من الأيام البيض المباركة (صيام الدهر كله) 🌟`
                    : isTodayMon
                    ? `اليوم الإثنين (${hijri.formattedAr}) • يوم عرض الأعمال على الله`
                    : isTodayThu
                    ? `اليوم الخميس (${hijri.formattedAr}) • يوم عرض الأعمال وتجديد العهد`
                    : isWhiteDayTomorrow
                    ? `غداً تبدأ الأيام البيض (${hijri.day + 1} ${hijri.monthNameAr}) • صيام الدهر 🌟`
                    : isTomorrowMon
                    ? 'غداً الإثنين • فرصة الصيام وعرض الأعمال'
                    : isTomorrowThu
                    ? 'غداً الخميس • فرصة الصيام والأجر المضاعف'
                    : `اليوم ${hijri.formattedAr} • صيام التطوع المستحب`}
                </span>
                <span className="text-sm font-bold text-plum-deep dark:text-white block">
                  {fastingLogged
                    ? 'تقبل الله صيامك وطاعتك اليوم 🤍'
                    : 'سجل صيام اليوم أو اعقد نية الصيام للغد'}
                </span>
              </div>

              <div className="w-10 h-10 rounded-2xl bg-white/90 dark:bg-emerald-jewel/25 text-emerald-jewel dark:text-emerald-300 flex items-center justify-center text-xl shrink-0 shadow-2xs border border-emerald-jewel/20">
                {fastingLogged ? '✔' : '✨'}
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1 flex-wrap">
              <button
                type="button"
                onClick={handleLogFastingToday}
                className="flex-1 min-h-[44px] py-2.5 px-4 rounded-full bg-emerald-jewel hover:brightness-110 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-md transition-all cursor-pointer active:scale-95"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{fastingLogged ? 'تم تسجيل الصيام بنجاح ✔' : 'أنا صائم اليوم 🤍 (+25 نقطة)'}</span>
              </button>

              {(isTomorrowMon || isTomorrowThu || isWhiteDayTomorrow) && (
                <button
                  type="button"
                  onClick={handleIntention}
                  className={`min-h-[44px] py-2.5 px-3.5 rounded-full font-bold text-xs transition-all cursor-pointer ${
                    intentionForTomorrow
                      ? 'bg-plum-royal text-white dark:bg-solar-gold dark:text-plum-deep shadow-xs'
                      : 'bg-white/90 dark:bg-plum-deep text-plum-royal dark:text-zinc-200 border border-plum-border dark:border-white/15'
                  }`}
                >
                  <span>
                    {intentionForTomorrow
                      ? 'عُقدت النية 🌙'
                      : isWhiteDayTomorrow
                      ? 'عقد نية الأيام البيض غداً 🌙'
                      : 'عقد نية صيام الغد 🌙'}
                  </span>
                </button>
              )}
            </div>
          </div>

          {/* Schedule of Sunnah Fasting Days */}
          <div className="space-y-2">
            <h4 className="text-xs font-bold text-plum-deep dark:text-zinc-200 flex items-center gap-2">
              <Calendar className="w-4 h-4 text-emerald-jewel dark:text-emerald-400" />
              <span>مواعيد الصيام المستحب القادمة:</span>
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              {/* Monday */}
              <div className="p-3.5 rounded-[22px] bg-solar-gold-soft/85 dark:bg-solar-gold/12 border border-solar-gold/30 space-y-1">
                <div className="flex items-center justify-between text-plum-deep dark:text-solar-gold font-bold">
                  <span>صيام الإثنين القادم:</span>
                  <span className="font-mono tabular-nums text-[11px] text-solar-gold-ink dark:text-solar-gold-soft">{nextMonday}</span>
                </div>
                <p dir="rtl" lang="ar" className="text-[11px] text-plum-deep/85 dark:text-zinc-200 tashkeel-text leading-[2.2]">
                  «تُعْرَضُ الأَعْمَالُ يَوْمَ الاِثْنَيْنِ وَالْخَمِيسِ، فَأُحِبُّ أَنْ يُعْرَضَ عَمَلِي وَأَنَا صَائِمٌ»
                </p>
              </div>

              {/* Thursday */}
              <div className="p-3.5 rounded-[22px] bg-solar-gold-soft/85 dark:bg-solar-gold/12 border border-solar-gold/30 space-y-1">
                <div className="flex items-center justify-between text-plum-deep dark:text-solar-gold font-bold">
                  <span>صيام الخميس القادم:</span>
                  <span className="font-mono tabular-nums text-[11px] text-solar-gold-ink dark:text-solar-gold-soft">{nextThursday}</span>
                </div>
                <p dir="rtl" lang="ar" className="text-[11px] text-plum-deep/85 dark:text-zinc-200 tashkeel-text leading-[2.2]">
                  «فَأُحِبُّ أَنْ يُعْرَضَ عَمَلِي وَأَنَا صَائِمٌ» • ختام صحيفة الأسبوع بطاعة خالصة.
                </p>
              </div>

              {/* White Days */}
              <div className="p-3.5 rounded-[22px] bg-plum-soft/85 dark:bg-plum-royal/30 border border-plum-border dark:border-solar-gold/25 space-y-1 sm:col-span-2">
                <div className="flex items-center justify-between gap-2 text-plum-royal dark:text-plum-soft font-bold">
                  <span>الأيام البيض (13 و 14 و 15 من الشهر الهجري):</span>
                  <span className="font-mono text-[11px] px-2.5 py-0.5 rounded-full bg-white/90 dark:bg-plum-deep/80 text-plum-royal dark:text-solar-gold shrink-0">
                    صيام الدهر كله
                  </span>
                </div>
                <p dir="rtl" lang="ar" className="text-[11px] text-plum-deep/85 dark:text-zinc-200 tashkeel-text leading-[2.2]">
                  «صِيَامُ ثَلَاثَةِ أَيَّامٍ مِنْ كُلِّ شَهْرٍ صِيَامُ الدَّهْرِ كُلِّهِ» • قال ﷺ لأبي ذر: «إذا صمت من الشهر ثلاثة أيام فصم ثلاث عشرة، وأربع عشرة، وخمس عشرة».
                </p>
              </div>
            </div>
          </div>

          {/* Authentic Hadiths Section */}
          <div className="space-y-2">
            <h4 className="text-xs font-bold text-plum-deep dark:text-zinc-200 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-plum-royal dark:text-solar-gold" />
              <span>الأحاديث النبوية الصحيحة في فضل الصيام:</span>
            </h4>

            <div className="space-y-2 text-xs">
              {/* Hadith 1 */}
              <div className="p-3.5 rounded-[22px] opaline-glass space-y-1.5">
                <div className="font-bold text-emerald-jewel dark:text-emerald-300 text-[11px]">1. المباعدة عن النار سبعين خريفاً:</div>
                <p dir="rtl" lang="ar" className="text-plum-deep dark:text-zinc-100 font-quran tashkeel-text leading-[2.2] text-sm">
                  قال رسول الله ﷺ: «مَنْ صَامَ يَوْمًا فِي سَبِيلِ اللَّهِ، بَاعَدَ اللَّهُ وَجْهَهُ عَنِ النَّارِ سَبْعِينَ خَرِيفًا».
                </p>
                <div className="text-[11px] text-plum-royal/70 dark:text-zinc-400 font-mono">متفق عليه (صحيح البخاري ومسلم)</div>
              </div>

              {/* Hadith 2 */}
              <div className="p-3.5 rounded-[22px] opaline-glass space-y-1.5">
                <div className="font-bold text-emerald-jewel dark:text-emerald-300 text-[11px]">2. باب الريان المخصص للصائمين:</div>
                <p dir="rtl" lang="ar" className="text-plum-deep dark:text-zinc-100 font-quran tashkeel-text leading-[2.2] text-sm">
                  قال رسول الله ﷺ: «إِنَّ فِي الْجَنَّةِ بَابًا يُقَالُ لَهُ الرَّيَّانُ، يَدْخُلُ مِنْهُ الصَّائِمُونَ يَوْمَ الْقِيَامَةِ، لَا يَدْخُلُ مِنْهُ أَحَدٌ غَيْرُهُمْ، يُقَالُ: أَيْنَ الصَّائِمُونَ؟ فَيَقُومُونَ لَا يَدْخُلُ مِنْهُ أَحَدٌ غَيْرُهُمْ، فَإِذَا دَخَلُوا أُغْلِقَ فَلَمْ يَدْخُلْ مِنْهُ أَحَدٌ».
                </p>
                <div className="text-[11px] text-plum-royal/70 dark:text-zinc-400 font-mono">متفق عليه (صحيح البخاري ومسلم)</div>
              </div>

              {/* Hadith 3 */}
              <div className="p-3.5 rounded-[22px] opaline-glass space-y-1.5">
                <div className="font-bold text-emerald-jewel dark:text-emerald-300 text-[11px]">3. دعوة الصائم التي لا تُرد ودعاء الإفطار:</div>
                <p dir="rtl" lang="ar" className="text-plum-deep dark:text-zinc-100 font-quran tashkeel-text leading-[2.2] text-sm">
                  كان رسول الله ﷺ إذا أفطر قال: «ذَهَبَ الظَّمَأُ وَابْتَلَّتِ الْعُرُوقُ، وَثَبَتَ الأَجْرُ إِنْ شَاءَ اللَّهُ». وقال ﷺ: «ثَلَاثَةٌ لَا تُرَدُّ دَعْوَتُهُمْ: الصَّائِمُ حَتَّى يُفْطِرَ...».
                </p>
                <div className="text-[11px] text-plum-royal/70 dark:text-zinc-400 font-mono">رواه أبو داود والترمذي وحسنه</div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 sm:p-5 pb-[max(1rem,env(safe-area-inset-bottom))] bg-white/90 dark:bg-plum-deep/95 border-t border-plum-border dark:border-white/10 flex items-center justify-between text-xs text-plum-royal/75 dark:text-zinc-400 shrink-0">
          <span className="font-semibold">فضل الصيام • مضمار</span>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-5 py-2 rounded-full bg-plum-royal hover:bg-plum-deep dark:bg-solar-gold dark:hover:bg-solar-gold/90 text-white dark:text-plum-deep text-xs font-bold transition-colors cursor-pointer"
          >
            إغلاق
          </button>
        </div>
      </div>
    </div>
  );
};
