import React, { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  Activity,
  Award,
  BookOpen,
  CheckCircle2,
  Compass,
  Disc,
  Headphones,
  Lightbulb,
  MapPin,
  MoonStar,
  Shield,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import type { DailyLog, StationId, UserState } from '../../types';
import { soundSynth } from '../../services/soundSynthesizer';
import { haptic } from '../../services/vibrationService';
import { useTranslation } from '../../i18n/LanguageContext';
import { resolveStationMetadata, LIFESTYLE_PERSONAS } from '../../utils/lifestyleEngine';
import { getHijriDateDetails } from '../../utils/prayerCalculator';
import { useAudioState } from '../../services/gymFaithAudioService';
import { Sheet } from '../../ui/Sheet';
import { ListRow } from '../../ui/ListRow';
import { CraftedSvgMark } from '../../ui/CraftedSvgMark';
import {
  MidmarTodayIcon,
  MidmarMihrabIcon,
  MidmarWorkIcon,
  MidmarMoreIcon,
} from '../../ui/MidmarIcons';

export interface MobileBottomTabBarProps {
  currentStation: StationId;
  completedStations: string[];
  onSelectStation: (stationId: StationId) => void;
  userState?: UserState;
  todayLog?: DailyLog;
  onOpenLifestyleModal?: () => void;
  onOpenEvaluationModal?: () => void;
  onOpenCompanionHub?: () => void;
  onOpenWirdModal?: () => void;
  onOpenAdhkarModal?: () => void;
  onOpenTadabburModal?: () => void;
  onOpenSmartTasbih?: () => void;
  onOpenPrayerLocation?: () => void;
  onOpenFaithAudio?: () => void;
  onOpenNiyyahModal?: () => void;
}

type ActiveSheet = 'mihrab' | 'work' | 'more' | null;

const WORK_STATION_BUCKETS: ReadonlyArray<{
  id: 'exec' | 'shield' | 'harvest';
  labelAr: string;
  labelEn: string;
  stations: readonly Exclude<StationId, 'HOME'>[];
}> = [
  {
    id: 'exec',
    labelAr: 'تنفيذ',
    labelEn: 'Execute',
    stations: ['COMMUTE_MORNING', 'WORK_MICRO_SPRINT', 'GYM_ANCHOR', 'EVENING_SPRINT'],
  },
  {
    id: 'shield',
    labelAr: 'درع التشتت',
    labelEn: 'Focus Shield',
    stations: ['ONE_SEC_FRICTION', 'SOCIAL_MEDIA_BREAK'],
  },
  {
    id: 'harvest',
    labelAr: 'الحصاد',
    labelEn: 'Harvest',
    stations: ['RETROSPECTIVE_CHECKIN', 'GRAND_REWARD_STATE'],
  },
];

const TOTAL_WORK_STATIONS = 8;

const PILL_SPRING = {
  type: 'spring' as const,
  stiffness: 400,
  damping: 30,
};

const REDUCED_TRANSITION = {
  duration: 0.01,
};

export const MobileBottomTabBar: React.FC<MobileBottomTabBarProps> = ({
  currentStation,
  completedStations,
  onSelectStation,
  userState,
  todayLog,
  onOpenLifestyleModal,
  onOpenEvaluationModal,
  onOpenCompanionHub,
  onOpenWirdModal,
  onOpenAdhkarModal,
  onOpenTadabburModal,
  onOpenSmartTasbih,
  onOpenPrayerLocation,
  onOpenFaithAudio,
  onOpenNiyyahModal,
}) => {
  const { language } = useTranslation();
  const isAr = language === 'ar';
  const prefersReducedMotion = Boolean(useReducedMotion());

  const [activeSheet, setActiveSheet] = useState<ActiveSheet>(null);
  const isPlayingAudio = useAudioState((state) => state.isPlaying);

  const personaId = userState?.settings?.lifestylePersona || 'builder_exec';
  const personaConfig = LIFESTYLE_PERSONAS[personaId] || LIFESTYLE_PERSONAS.builder_exec;
  const overrides = userState?.settings?.stationCustomOverrides;
  const hijriInfo = useMemo(() => getHijriDateDetails(), []);

  const isHomeActive = currentStation === 'HOME';
  const isWorkActive = currentStation !== 'HOME';
  const pillTransition = prefersReducedMotion ? REDUCED_TRANSITION : PILL_SPRING;

  const triggerFeedback = () => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
  };

  const handleSelectStation = (id: StationId) => {
    triggerFeedback();
    setActiveSheet(null);
    onSelectStation(id);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleOpenCallback = (cb?: () => void) => {
    triggerFeedback();
    setActiveSheet(null);
    cb?.();
  };

  const handleWorkTabClick = () => {
    if (isHomeActive) {
      handleSelectStation('WORK_MICRO_SPRINT');
      return;
    }
    triggerFeedback();
    setActiveSheet((prev) => (prev === 'work' ? null : 'work'));
  };

  const completedCount = completedStations.filter((id) => id !== 'HOME').length;
  const adhkarDone = Boolean(todayLog?.adhkarMorningDone || todayLog?.adhkarEveningDone);

  const sanctuaryCards: Array<{
    id: string;
    title: string;
    subtitle: string;
    icon: React.ComponentType<{ className?: string }>;
    iconToneClass: string;
    liveDot?: boolean;
    onClick: () => void;
  }> = [
    {
      id: 'prayer-qibla',
      title: isAr ? 'مواقيت الصلاة والقبلة' : 'Prayer & Qibla',
      subtitle: isAr ? 'القبلة ومواقيت الأذان' : '3D Qibla & Adhan',
      icon: MapPin,
      iconToneClass: 'text-habit-gold',
      onClick: () => handleOpenCallback(onOpenPrayerLocation),
    },
    {
      id: 'atheer-audio',
      title: isAr ? 'مَسمَع' : 'Masma‘',
      subtitle: isPlayingAudio
        ? isAr
          ? 'بث حي الآن'
          : 'Live now'
        : isAr
        ? 'إذاعات العالم والدروس'
        : 'World radio & lessons',
      icon: Headphones,
      iconToneClass: 'text-habit-emerald',
      liveDot: isPlayingAudio,
      onClick: () => handleOpenCallback(onOpenFaithAudio),
    },
    {
      id: 'quran-wird',
      title: isAr ? 'ورد القرآن والحفظ' : 'Quran Wird',
      subtitle: todayLog?.quranWirdDone
        ? isAr
          ? 'مكتمل اليوم'
          : 'Completed today'
        : isAr
        ? 'متابعة السورة والصفحات'
        : 'Track daily pages',
      icon: BookOpen,
      iconToneClass: 'text-habit-mint',
      onClick: () => handleOpenCallback(onOpenWirdModal),
    },
    {
      id: 'adhkar',
      title: isAr ? 'الأذكار وحصن المسلم' : 'Adhkar',
      subtitle: adhkarDone
        ? isAr
          ? 'مكتمل اليوم'
          : 'Completed today'
        : isAr
        ? 'صباح · مساء · نوم'
        : 'Morning · Evening',
      icon: Shield,
      iconToneClass: 'text-habit-violet-glow',
      onClick: () => handleOpenCallback(onOpenAdhkarModal),
    },
    {
      id: 'mulk-kahf',
      title: isAr ? 'سورة الملك والكهف' : 'Mulk & Kahf',
      subtitle: isAr ? 'ورد الليل والجمعة' : 'Night & Friday reading',
      icon: MoonStar,
      iconToneClass: 'text-habit-teal-glow',
      onClick: () =>
        onOpenWirdModal
          ? handleOpenCallback(onOpenWirdModal)
          : handleSelectStation('RETROSPECTIVE_CHECKIN'),
    },
    {
      id: 'smart-tasbih',
      title: isAr ? 'المسبحة الذكية' : 'Smart Tasbih',
      subtitle: isAr ? 'تسبيح واستغفار لمسي' : 'Haptic Dhikr counter',
      icon: Disc,
      iconToneClass: 'text-habit-mint',
      onClick: () => handleOpenCallback(onOpenSmartTasbih),
    },
    {
      id: 'tadabbur',
      title: isAr ? 'آية وتدبر اليوم' : 'Daily Tadabbur',
      subtitle: isAr ? 'تفسير ابن كثير وتأمل' : 'Ibn Kathir & reflection',
      icon: Lightbulb,
      iconToneClass: 'text-habit-gold',
      onClick: () => handleOpenCallback(onOpenTadabburModal),
    },
    {
      id: 'niyyah-fasting',
      title: isAr ? 'النية والصيام' : 'Niyyah & Fasting',
      subtitle: hijriInfo.isWhiteDay
        ? isAr
          ? 'اليوم من أيام البيض'
          : 'White Day fasting'
        : hijriInfo.isTomorrowWhiteDay
        ? isAr
          ? 'غداً أول أيام البيض'
          : 'White Days tomorrow'
        : isAr
        ? 'تجديد النية وصيام السنة'
        : 'Intentions & Sunnah fast',
      icon: Sparkles,
      iconToneClass: 'text-habit-emerald',
      onClick: () => {
        if (onOpenNiyyahModal) {
          handleOpenCallback(onOpenNiyyahModal);
        } else if (onOpenTadabburModal) {
          handleOpenCallback(onOpenTadabburModal);
        } else {
          handleSelectStation('COMMUTE_MORNING');
        }
      },
    },
  ];

  return (
    <>
      {/* Unified 4-Tab Plum Liquid-Glass Dock (< lg screens) */}
      <nav
        aria-label={isAr ? 'التنقل الرئيسي' : 'Primary Navigation'}
        className="lg:hidden fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] inset-x-3 sm:inset-x-8 max-w-md mx-auto z-40"
      >
        <div className="plum-dock relative rounded-[28px] bg-plum-deep/92 backdrop-blur-lg border border-solar-gold/20 p-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_14px_36px_-8px_rgba(42,22,51,0.5)] grid grid-cols-4 gap-1 select-none">
          {/* TAB 1: اليوم / Today */}
          <button
            type="button"
            onClick={() => handleSelectStation('HOME')}
            aria-current={isHomeActive ? 'page' : undefined}
            className={`relative min-h-[50px] min-w-[44px] flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-[22px] transition-colors cursor-pointer select-none active:scale-[0.97] motion-reduce:active:scale-100 ${
              isHomeActive ? 'text-white' : 'text-white/65 hover:text-white/90'
            }`}
          >
            {isHomeActive && (
              <motion.span
                layoutId="unified-dock-pill"
                transition={pillTransition}
                className="absolute inset-0 rounded-[22px] bg-white/14 border border-solar-gold/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]"
                aria-hidden="true"
              />
            )}
            <MidmarTodayIcon
              size={21}
              className={`relative z-10 transition-colors ${
                isHomeActive ? 'text-solar-gold' : ''
              }`}
            />
            <span
              className={`text-[11px] font-semibold leading-tight relative z-10 truncate max-w-full ${
                isHomeActive ? 'text-white' : ''
              }`}
            >
              {isAr ? 'اليوم' : 'Today'}
            </span>
          </button>

          {/* TAB 2: المحراب / Sanctuary */}
          <button
            type="button"
            onClick={() => {
              triggerFeedback();
              setActiveSheet((prev) => (prev === 'mihrab' ? null : 'mihrab'));
            }}
            aria-expanded={activeSheet === 'mihrab'}
            aria-haspopup="dialog"
            className={`relative min-h-[50px] min-w-[44px] flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-[22px] transition-colors cursor-pointer select-none active:scale-[0.97] motion-reduce:active:scale-100 ${
              activeSheet === 'mihrab'
                ? 'bg-solar-gold/20 text-white border border-solar-gold/25'
                : 'text-white/65 hover:text-white/90'
            }`}
          >
            <MidmarMihrabIcon
              size={21}
              className={`relative z-10 transition-colors ${
                activeSheet === 'mihrab' ? 'text-solar-gold' : ''
              }`}
            />
            <span className="text-[11px] font-semibold leading-tight relative z-10 inline-flex items-center justify-center gap-1 max-w-full">
              <span className="truncate">{isAr ? 'المحراب' : 'Sanctuary'}</span>
              {isPlayingAudio && (
                <span
                  aria-label={isAr ? 'بث صوتي نشط' : 'Audio playing'}
                  className="w-1.5 h-1.5 rounded-full bg-habit-emerald shrink-0"
                />
              )}
            </span>
          </button>

          {/* TAB 3: العمل / Work */}
          <button
            type="button"
            onClick={handleWorkTabClick}
            aria-current={isWorkActive ? 'page' : undefined}
            aria-expanded={activeSheet === 'work'}
            aria-haspopup={isWorkActive ? 'dialog' : undefined}
            className={`relative min-h-[50px] min-w-[44px] flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-[22px] transition-colors cursor-pointer select-none active:scale-[0.97] motion-reduce:active:scale-100 ${
              isWorkActive ? 'text-white' : 'text-white/65 hover:text-white/90'
            }`}
          >
            {isWorkActive && (
              <motion.span
                layoutId="unified-dock-pill"
                transition={pillTransition}
                className="absolute inset-0 rounded-[22px] bg-white/14 border border-solar-gold/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]"
                aria-hidden="true"
              />
            )}
            <MidmarWorkIcon
              size={21}
              className={`relative z-10 transition-colors ${
                isWorkActive ? 'text-solar-gold' : ''
              }`}
            />
            <span
              className={`text-[11px] font-semibold leading-tight relative z-10 truncate max-w-full ${
                isWorkActive ? 'text-white' : ''
              }`}
            >
              {isAr ? 'العمل' : 'Work'}
            </span>
          </button>

          {/* TAB 4: المزيد / More */}
          <button
            type="button"
            onClick={() => {
              triggerFeedback();
              setActiveSheet((prev) => (prev === 'more' ? null : 'more'));
            }}
            aria-expanded={activeSheet === 'more'}
            aria-haspopup="dialog"
            className={`relative min-h-[50px] min-w-[44px] flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-[22px] transition-colors cursor-pointer select-none active:scale-[0.97] motion-reduce:active:scale-100 ${
              activeSheet === 'more'
                ? 'bg-solar-gold/20 text-white border border-solar-gold/25'
                : 'text-white/65 hover:text-white/90'
            }`}
          >
            <MidmarMoreIcon
              size={21}
              className={`relative z-10 transition-colors ${
                activeSheet === 'more' ? 'text-solar-gold' : ''
              }`}
            />
            <span className="text-[11px] font-semibold leading-tight relative z-10 truncate max-w-full">
              {isAr ? 'المزيد' : 'More'}
            </span>
          </button>
        </div>
      </nav>

      {/* SHEET 1: MihrabHubSheet (Obsidian Sanctuary) */}
      <Sheet
        isOpen={activeSheet === 'mihrab'}
        onClose={() => setActiveSheet(null)}
        variant="obsidian"
        backHandlerId="mobile-mihrab-sheet"
        snapPoints={[0.62, 0.92]}
        initialSnap={0}
        title={
          <span className="inline-flex items-center gap-2.5">
            <CraftedSvgMark variant="mihrab" size={24} className="text-habit-gold shrink-0" />
            <span>{isAr ? 'المحراب' : 'Sanctuary'}</span>
          </span>
        }
        subtitle={isAr ? 'مساحة السكينة والعبادة' : 'Space of serenity and worship'}
        contentClassName="px-4 py-4 pb-8"
      >
        <div className="grid grid-cols-2 gap-2.5">
          {sanctuaryCards.map((card) => {
            const CardIcon = card.icon;
            return (
              <button
                key={card.id}
                type="button"
                onClick={card.onClick}
                className="min-h-[88px] rounded-[24px] p-3.5 bg-white/8 hover:bg-white/12 border border-white/10 text-start flex flex-col justify-between gap-2 transition-transform cursor-pointer active:scale-[0.97] motion-reduce:active:scale-100"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="w-9 h-9 rounded-[14px] bg-white/10 flex items-center justify-center shrink-0">
                    <CardIcon className={`w-4 h-4 ${card.iconToneClass}`} aria-hidden="true" />
                  </span>
                  {card.liveDot && (
                    <span
                      aria-hidden="true"
                      className="w-2 h-2 rounded-full bg-habit-emerald shrink-0"
                    />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-white leading-snug truncate">
                    {card.title}
                  </div>
                  <div className="text-[11px] font-medium text-zinc-300 mt-0.5 truncate">
                    {card.subtitle}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </Sheet>

      {/* SHEET 2: WorkStationsSheet (8 Non-HOME Stations in 3 Buckets) */}
      <Sheet
        isOpen={activeSheet === 'work'}
        onClose={() => setActiveSheet(null)}
        variant="light"
        backHandlerId="mobile-work-sheet"
        snapPoints={[0.65, 0.92]}
        initialSnap={0}
        title={isAr ? 'العمل والمحطات' : 'Work & Stations'}
        subtitle={
          isAr
            ? `${completedCount} من ${TOTAL_WORK_STATIONS} محطات مكتملة اليوم`
            : `${completedCount} of ${TOTAL_WORK_STATIONS} stations completed today`
        }
        contentClassName="px-4 py-3 pb-8 space-y-4"
      >
        {WORK_STATION_BUCKETS.map((bucket) => (
          <section key={bucket.id} aria-label={isAr ? bucket.labelAr : bucket.labelEn} className="space-y-2">
            <h3 className="text-xs font-bold text-zinc-600 dark:text-zinc-400 px-1">
              {isAr ? bucket.labelAr : bucket.labelEn}
            </h3>
            <div className="space-y-1.5">
              {bucket.stations.map((stationId) => {
                const meta = resolveStationMetadata(stationId, personaId, overrides, isAr);
                const StationIcon = meta.icon;
                const isActive = currentStation === stationId;
                const isCompleted = completedStations.includes(stationId);

                return (
                  <ListRow
                    key={stationId}
                    onClick={() => handleSelectStation(stationId)}
                    leading={
                      isCompleted ? (
                        <CheckCircle2 className="w-4 h-4 text-habit-green-ink" />
                      ) : (
                        <StationIcon className="w-4 h-4" />
                      )
                    }
                    title={isAr ? meta.titleAr : meta.titleEn}
                    meta={isAr ? meta.descriptionAr : meta.descriptionEn}
                    trailing={
                      isActive ? (
                        <span className="px-2.5 py-0.5 rounded-full bg-habit-obsidian dark:bg-white text-white dark:text-zinc-950 text-[11px] font-semibold">
                          {isAr ? 'الآن' : 'Now'}
                        </span>
                      ) : isCompleted ? (
                        <span className="px-2.5 py-0.5 rounded-full bg-habit-green-ink text-white text-[11px] font-semibold">
                          {isAr ? 'مكتمل' : 'Done'}
                        </span>
                      ) : (
                        <span className="text-[11px] font-medium tabular-nums">
                          <bdi dir="ltr">{meta.shortTime}</bdi>
                        </span>
                      )
                    }
                    showChevron={!isActive && !isCompleted}
                    className={
                      isActive
                        ? 'bg-habit-mint-soft/80 dark:bg-emerald-950/60 border border-habit-green-ink/35'
                        : 'bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-white/10'
                    }
                  />
                );
              })}
            </div>
          </section>
        ))}
      </Sheet>

      {/* SHEET 3: MoreHubSheet (Light) */}
      <Sheet
        isOpen={activeSheet === 'more'}
        onClose={() => setActiveSheet(null)}
        variant="light"
        backHandlerId="mobile-more-sheet"
        snapPoints={[0.65, 0.92]}
        initialSnap={0}
        title={isAr ? 'المزيد' : 'More'}
        subtitle={isAr ? personaConfig.titleAr : personaConfig.titleEn}
        contentClassName="px-4 py-3 pb-8 space-y-4"
      >
        <section aria-label={isAr ? 'القيادة والمتابعة' : 'Command & Review'} className="space-y-1.5">
          <h3 className="text-xs font-bold text-zinc-600 dark:text-zinc-400 px-1">
            {isAr ? 'القيادة والمتابعة' : 'Command & Review'}
          </h3>

          {onOpenCompanionHub && (
            <ListRow
              onClick={() => handleOpenCallback(onOpenCompanionHub)}
              leading={<Activity className="w-4 h-4 text-habit-teal-ink" />}
              title={isAr ? 'الرادار التنفيذي والأثر الأسبوعي' : 'Executive Radar & Hub'}
              meta={
                isAr
                  ? 'الأثر الأسبوعي · صندوق التأجيل · الأصوات'
                  : 'Weekly matrix · Buffer queue · Soundscape'
              }
              className="bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-white/10"
            />
          )}

          {onOpenEvaluationModal && (
            <ListRow
              onClick={() => handleOpenCallback(onOpenEvaluationModal)}
              leading={<Award className="w-4 h-4 text-habit-flame-ink" />}
              title={isAr ? 'تقييم اليوم وتذكرة الفخر' : 'Daily Review & Pride Ticket'}
              meta={
                isAr
                  ? 'تقرير البركة والمراجعة المسائية'
                  : 'Barakah report & evening review'
              }
              className="bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-white/10"
            />
          )}

          <ListRow
            onClick={() => {
              triggerFeedback();
              setActiveSheet('work');
            }}
            leading={<Compass className="w-4 h-4 text-emerald-jewel" />}
            title={isAr ? 'خريطة محطات اليوم' : 'All Daily Stations'}
            meta={
              isAr
                ? `${completedCount} من ${TOTAL_WORK_STATIONS} محطات مكتملة`
                : `${completedCount} of ${TOTAL_WORK_STATIONS} stations completed`
            }
            className="bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-white/10"
          />
        </section>

        <section aria-label={isAr ? 'التخصيص والوصول السريع' : 'Personalization & Shortcuts'} className="space-y-1.5">
          <h3 className="text-xs font-bold text-zinc-600 dark:text-zinc-400 px-1">
            {isAr ? 'التخصيص والوصول السريع' : 'Personalization & Shortcuts'}
          </h3>

          {onOpenLifestyleModal && (
            <ListRow
              onClick={() => handleOpenCallback(onOpenLifestyleModal)}
              leading={<SlidersHorizontal className="w-4 h-4 text-habit-teal-ink" />}
              title={isAr ? 'نمط الحياة وتخصيص المحطات' : 'Lifestyle Persona & Stations'}
              meta={isAr ? personaConfig.titleAr : personaConfig.titleEn}
              className="bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-white/10"
            />
          )}

          <ListRow
            onClick={() => {
              triggerFeedback();
              setActiveSheet('mihrab');
            }}
            leading={<BookOpen className="w-4 h-4 text-emerald-jewel" />}
            title={isAr ? 'محراب السكينة والقرآن' : 'Mihrab & Quran Sanctuary'}
            meta={
              isAr
                ? 'الصلاة · القرآن · الأذكار · مَسمَع'
                : 'Prayer · Quran · Adhkar · Masma‘'
            }
            className="bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-white/10"
          />
        </section>
      </Sheet>
    </>
  );
};
