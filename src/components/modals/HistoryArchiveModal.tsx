import React, { useState, useMemo, useRef } from 'react';
import { measureElement as defaultMeasureElement, useVirtualizer } from '@tanstack/react-virtual';
import {
  X,
  Calendar as CalendarIcon,
  Flame,
  Clock,
  Dumbbell,
  Mic,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  CheckCircle2,
  Trophy,
  BarChart3,
  CalendarDays,
} from 'lucide-react';
import type { DailyLog, StationId } from '../../types';
import { useTranslation } from '../../i18n/LanguageContext';
import { soundSynth } from '../../services/soundSynthesizer';
import { haptic } from '../../services/vibrationService';

interface HistoryArchiveModalProps {
  isOpen: boolean;
  onClose: () => void;
  dailyLogs: DailyLog[];
  todayDate: string;
}

type TabType = 'calendar' | 'heatmap' | 'analytics';

interface HeatmapDay {
  dateStr: string;
  points: number;
  stationsCount: number;
  focusMin: number;
}

interface VirtualizedHeatmapGridProps {
  yearlyDays: HeatmapDay[];
  isAr: boolean;
  isRTL: boolean;
  getHeatmapColor: (points: number) => string;
  onSelectDay: (dateStr: string) => void;
}

export const VirtualizedHeatmapGrid: React.FC<VirtualizedHeatmapGridProps> = ({
  yearlyDays,
  isAr,
  isRTL,
  getHeatmapColor,
  onSelectDay,
}) => {
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const weekColumns = useMemo(() => {
    const cols: HeatmapDay[][] = [];
    for (let i = 0; i < yearlyDays.length; i += 7) {
      cols.push(yearlyDays.slice(i, i + 7));
    }
    return cols;
  }, [yearlyDays]);

  // TanStack Virtual returns non-memoizable helper functions; React Compiler skips this component safely.
  // oxlint-disable-next-line react/incompatible-library
  const colVirtualizer = useVirtualizer({
    count: weekColumns.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => 14,
    measureElement: (el, entry, instance) => {
      const size = defaultMeasureElement(el, entry, instance);
      return size > 0 ? size : instance.options.estimateSize(instance.indexFromElement(el));
    },
    gap: 6,
    horizontal: true,
    isRtl: isRTL,
    overscan: 4,
    initialRect: { width: 360, height: 140 },
    useFlushSync: false,
  });

  const totalWidth = colVirtualizer.getTotalSize();

  return (
    <div
      ref={scrollRef}
      className="p-4 rounded-2xl opaline-glass overflow-x-auto"
    >
      <div className="space-y-2" style={{ width: `${totalWidth}px`, minWidth: '100%' }}>
        <div
          className="relative"
          style={{ width: `${totalWidth}px`, height: `${7 * 14 + 6 * 6}px` }}
        >
          {colVirtualizer.getVirtualItems().map((virtualCol) => {
            const column = weekColumns[virtualCol.index];
            if (!column) return null;
            return (
              <div
                key={virtualCol.key}
                data-index={virtualCol.index}
                ref={colVirtualizer.measureElement}
                className="flex flex-col gap-1.5"
                style={{
                  position: 'absolute',
                  top: 0,
                  insetInlineStart: 0,
                  transform: `translateX(${isRTL ? -virtualCol.start : virtualCol.start}px)`,
                }}
              >
                {column.map((d) => (
                  <button
                    key={d.dateStr}
                    type="button"
                    onClick={() => onSelectDay(d.dateStr)}
                    title={`${d.dateStr}: ${d.points} ${isAr ? 'نقطة' : 'pts'} • ${d.stationsCount} ${isAr ? 'محطات' : 'stations'}`}
                    className={`w-3.5 h-3.5 rounded-xs transition-transform hover:scale-135 cursor-pointer ${getHeatmapColor(d.points)}`}
                  />
                ))}
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-between text-[11px] text-zinc-500 dark:text-zinc-400 pt-2 font-mono tabular-nums">
          <span>{yearlyDays[0]?.dateStr}</span>
          <span>{yearlyDays[Math.floor(yearlyDays.length / 2)]?.dateStr}</span>
          <span>{yearlyDays[yearlyDays.length - 1]?.dateStr}</span>
        </div>
      </div>
    </div>
  );
};

export const HistoryArchiveModal: React.FC<HistoryArchiveModalProps> = ({
  isOpen,
  onClose,
  dailyLogs,
  todayDate,
}) => {
  const { t, language, isRTL } = useTranslation();
  const isAr = language === 'ar';

  const [activeTab, setActiveTab] = useState<TabType>('calendar');

  // Calendar Month Navigation State (Year & Month: 0-indexed month)
  const todayObj = useMemo(() => new Date(todayDate), [todayDate]);
  const [currentYear, setCurrentYear] = useState<number>(() => todayObj.getFullYear());
  const [currentMonth, setCurrentMonth] = useState<number>(() => todayObj.getMonth());
  const [selectedDate, setSelectedDate] = useState<string>(todayDate);

  // Map daily logs by date for fast O(1) lookup
  const logsMap = useMemo(() => {
    const map = new Map<string, DailyLog>();
    dailyLogs.forEach((log) => {
      map.set(log.date, log);
    });
    return map;
  }, [dailyLogs]);

  // Selected Day's Log
  const selectedLog = useMemo(() => {
    return logsMap.get(selectedDate);
  }, [logsMap, selectedDate]);

  // Month navigation handlers
  const handlePrevMonth = () => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    if (currentMonth === 0) {
      setCurrentMonth(11);
      setCurrentYear((y) => y - 1);
    } else {
      setCurrentMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    if (currentMonth === 11) {
      setCurrentMonth(0);
      setCurrentYear((y) => y + 1);
    } else {
      setCurrentMonth((m) => m + 1);
    }
  };

  const handleTodayJump = () => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    setCurrentYear(todayObj.getFullYear());
    setCurrentMonth(todayObj.getMonth());
    setSelectedDate(todayDate);
  };

  // Calendar Calculation
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  const firstDayOfWeek = new Date(currentYear, currentMonth, 1).getDay(); // 0 = Sun, 6 = Sat

  const monthNamesAr = [
    'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
    'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'
  ];
  const monthNamesEn = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];
  const currentMonthName = isAr ? monthNamesAr[currentMonth] : monthNamesEn[currentMonth];

  const weekDayLabels = isAr
    ? ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت']
    : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  // Monthly aggregated analytics
  const monthlyLogs = dailyLogs.filter((l) => {
    const d = new Date(l.date);
    return d.getFullYear() === currentYear && d.getMonth() === currentMonth;
  });

  const totalMonthlyFocusMin = monthlyLogs.reduce((acc, l) => acc + (l.totalFocusMinutes || 0), 0);
  const totalMonthlyPoints = monthlyLogs.reduce((acc, l) => acc + (l.pointsEarned || 0), 0);
  const totalMonthlyWorkouts = monthlyLogs.filter((l) => l.workoutLog && l.workoutLog.length > 0).length;
  const activeDaysThisMonth = monthlyLogs.filter((l) => (l.pointsEarned || 0) > 0 || (l.completedStations && l.completedStations.length > 0)).length;

  // Yearly Heatmap (365 days) Data
  const generateYearlyDays = () => {
    const days: Array<{ dateStr: string; points: number; stationsCount: number; focusMin: number }> = [];
    const endDate = new Date(todayDate);
    // 52 weeks = 364 days back
    const startDate = new Date(endDate);
    startDate.setDate(endDate.getDate() - 364);

    const cur = new Date(startDate);
    while (cur <= endDate) {
      const dStr = cur.toISOString().split('T')[0];
      const log = logsMap.get(dStr);
      days.push({
        dateStr: dStr,
        points: log?.pointsEarned || 0,
        stationsCount: log?.completedStations?.length || 0,
        focusMin: log?.totalFocusMinutes || 0,
      });
      cur.setDate(cur.getDate() + 1);
    }
    return days;
  };

  const yearlyDays = useMemo(() => generateYearlyDays(), [todayDate, logsMap]);

  const getHeatmapColor = (points: number) => {
    if (points === 0) return 'bg-plum-soft/80 dark:bg-zinc-800/80 hover:ring-1 hover:ring-plum-border';
    if (points < 25) return 'bg-emerald-mist dark:bg-emerald-jewel/30 hover:ring-1 hover:ring-emerald-jewel/40';
    if (points < 50) return 'bg-emerald-jewel/40 dark:bg-emerald-jewel/55 hover:ring-1 hover:ring-emerald-jewel/60';
    if (points < 80) return 'bg-emerald-jewel/70 dark:bg-emerald-jewel/75 hover:ring-1 hover:ring-emerald-jewel';
    return 'bg-emerald-jewel dark:bg-emerald-400 hover:ring-2 hover:ring-solar-gold shadow-xs';
  };

  const stationNameMap: Record<StationId, { ar: string; en: string }> = {
    HOME: { ar: 'الرئيسية (لوحة اليوم)', en: 'Home Dashboard' },
    COMMUTE_MORNING: { ar: 'الانطلاقة الصباحية والقراءة', en: 'Morning Commute & Reading' },
    WORK_MICRO_SPRINT: { ar: 'جلسة العمل والتركيز العميق', en: 'Work & Deep Focus Session' },
    ONE_SEC_FRICTION: { ar: 'صمام التنفس والهدوء', en: '1-Sec Breathing Friction' },
    SOCIAL_MEDIA_BREAK: { ar: 'استراحة الترويح المقيدة', en: 'Controlled Rest Break' },
    GYM_ANCHOR: { ar: 'مرساة النشاط البدني (الجيم)', en: 'Gym & Physical Anchor' },
    EVENING_SPRINT: { ar: 'جلسة الإنجاز المسائي والتواصل', en: 'Evening Sprint & CRM' },
    RETROSPECTIVE_CHECKIN: { ar: 'المراجعة والتقييم المسائي', en: 'Evening Retrospective' },
    GRAND_REWARD_STATE: { ar: 'التتويج ومكافأة اليوم', en: 'Grand Reward & Victory' },
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 animate-fade-in">
      {/* Backdrop - Click outside to close */}
      <div
        className="fixed inset-0 bg-plum-deep/70 backdrop-blur-sm cursor-pointer"
        onClick={() => {
          soundSynth.playTactileClick();
          haptic.vibrateLight();
          onClose();
        }}
      />
      <div className="relative z-10 w-full max-w-5xl max-h-[92vh] rounded-3xl bg-opaline-canvas dark:bg-zinc-950 border border-plum-border dark:border-white/10 shadow-2xl flex flex-col overflow-hidden">
        {/* Top Header */}
        <div className="p-4 sm:p-5 plum-cockpit border-b border-white/10 flex items-center justify-between text-white shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-emerald-jewel/35 text-emerald-mist border border-emerald-mist/30">
              <CalendarIcon className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
                {t('archive_modal_title')}
                <span className="text-[11px] font-semibold tabular-nums px-2 py-0.5 rounded-full bg-emerald-jewel/30 text-emerald-mist border border-emerald-mist/30">
                  {dailyLogs.length} {isAr ? 'يوماً مسجلاً' : 'Days Tracked'}
                </span>
              </h3>
              <p className="text-xs text-plum-soft/90">
                {t('archive_modal_sub')}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label={isAr ? 'إغلاق' : 'Close'}
            className="touch-target min-w-11 min-h-11 flex items-center justify-center p-2 rounded-full bg-white/10 hover:bg-white/20 text-plum-soft hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="px-4 pt-3 border-b border-plum-border dark:border-white/10 flex items-center gap-2 bg-plum-soft/40 dark:bg-zinc-900/50">
          <button
            onClick={() => setActiveTab('calendar')}
            className={`min-h-[44px] flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 transition-all cursor-pointer ${
              activeTab === 'calendar'
                ? 'border-emerald-jewel text-emerald-jewel dark:text-emerald-300 bg-opaline-canvas dark:bg-zinc-950 rounded-t-lg'
                : 'border-transparent text-zinc-600 dark:text-zinc-400 hover:text-plum-royal dark:hover:text-zinc-200'
            }`}
          >
            <CalendarDays className="w-4 h-4" />
            <span>{t('calendar_tab')}</span>
          </button>

          <button
            onClick={() => setActiveTab('heatmap')}
            className={`min-h-[44px] flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 transition-all cursor-pointer ${
              activeTab === 'heatmap'
                ? 'border-emerald-jewel text-emerald-jewel dark:text-emerald-300 bg-opaline-canvas dark:bg-zinc-950 rounded-t-lg'
                : 'border-transparent text-zinc-600 dark:text-zinc-400 hover:text-plum-royal dark:hover:text-zinc-200'
            }`}
          >
            <Flame className="w-4 h-4 text-solar-gold-ink dark:text-solar-gold" />
            <span>{t('heatmap_tab')}</span>
          </button>

          <button
            onClick={() => setActiveTab('analytics')}
            className={`min-h-[44px] flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 transition-all cursor-pointer ${
              activeTab === 'analytics'
                ? 'border-emerald-jewel text-emerald-jewel dark:text-emerald-300 bg-opaline-canvas dark:bg-zinc-950 rounded-t-lg'
                : 'border-transparent text-zinc-600 dark:text-zinc-400 hover:text-plum-royal dark:hover:text-zinc-200'
            }`}
          >
            <BarChart3 className="w-4 h-4 text-plum-royal dark:text-plum-border" />
            <span>{t('analytics_tab')}</span>
          </button>
        </div>

        {/* Modal Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {/* TAB 1: MONTHLY CALENDAR */}
          {activeTab === 'calendar' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Calendar Grid Column */}
              <div className="lg:col-span-7 space-y-4">
                {/* Month Navigator Toolbar */}
                <div className="p-3 rounded-xl opaline-glass flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={handlePrevMonth}
                      className="min-w-11 min-h-11 flex items-center justify-center p-2 rounded-lg bg-white dark:bg-zinc-800 border border-plum-border dark:border-white/10 text-plum-deep dark:text-zinc-200 hover:bg-plum-soft dark:hover:bg-zinc-700 cursor-pointer"
                      title={t('prev_month')}
                      aria-label={t('prev_month')}
                    >
                      {isRTL ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
                    </button>
                    <span className="text-sm font-bold tabular-nums text-plum-deep dark:text-zinc-100 min-w-[130px] text-center">
                      {currentMonthName} {currentYear}
                    </span>
                    <button
                      onClick={handleNextMonth}
                      className="min-w-11 min-h-11 flex items-center justify-center p-2 rounded-lg bg-white dark:bg-zinc-800 border border-plum-border dark:border-white/10 text-plum-deep dark:text-zinc-200 hover:bg-plum-soft dark:hover:bg-zinc-700 cursor-pointer"
                      title={t('next_month')}
                      aria-label={t('next_month')}
                    >
                      {isRTL ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                    </button>
                  </div>

                  <button
                    onClick={handleTodayJump}
                    className="min-h-[44px] px-3.5 py-1.5 text-xs font-bold rounded-lg bg-emerald-mist dark:bg-emerald-jewel/15 text-emerald-jewel dark:text-emerald-300 border border-emerald-jewel/25 hover:bg-emerald-jewel/15 dark:hover:bg-emerald-jewel/25 cursor-pointer"
                  >
                    {isAr ? 'اليوم' : 'Today'}
                  </button>
                </div>

                {/* Days of Week Headers */}
                <div className="grid grid-cols-7 gap-1 text-center">
                  {weekDayLabels.map((dayLabel, idx) => (
                    <div
                      key={idx}
                      className="py-1.5 text-[11px] font-bold text-zinc-600 dark:text-zinc-400"
                    >
                      {dayLabel}
                    </div>
                  ))}
                </div>

                {/* Calendar Days Matrix */}
                <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
                  {/* Empty cells before month start */}
                  {Array.from({ length: firstDayOfWeek }).map((_, i) => (
                    <div
                      key={`empty-${i}`}
                      className="h-14 sm:h-18 rounded-xl bg-plum-soft/30 dark:bg-zinc-900/30 border border-dashed border-plum-border/60 dark:border-white/5 opacity-50"
                    />
                  ))}

                  {/* Days in Month */}
                  {Array.from({ length: daysInMonth }).map((_, i) => {
                    const dayNum = i + 1;
                    const dateStr = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
                    const dayLog = logsMap.get(dateStr);
                    const isSelected = selectedDate === dateStr;
                    const isToday = todayDate === dateStr;
                    const points = dayLog?.pointsEarned || 0;
                    const stationsCount = dayLog?.completedStations?.length || 0;
                    const focusMin = dayLog?.totalFocusMinutes || 0;

                    return (
                      <button
                        key={dateStr}
                        onClick={() => {
                          soundSynth.playTactileClick();
                          haptic.vibrateLight();
                          setSelectedDate(dateStr);
                        }}
                        className={`h-14 sm:h-18 p-1.5 sm:p-2 rounded-xl text-start flex flex-col justify-between border transition-all cursor-pointer relative overflow-hidden ${
                          isSelected
                            ? 'ring-2 ring-emerald-jewel bg-emerald-mist dark:bg-emerald-jewel/20 border-emerald-jewel/50 shadow-sm'
                            : isToday
                            ? 'bg-solar-gold-soft dark:bg-solar-gold/10 border-solar-gold/40'
                            : dayLog
                            ? 'opaline-glass hover:border-emerald-jewel/40'
                            : 'bg-plum-soft/25 dark:bg-zinc-900/40 border-plum-border/60 dark:border-white/5 opacity-80 hover:opacity-100'
                        }`}
                      >
                        <div className="flex items-center justify-between w-full">
                          <span
                            className={`text-xs font-mono font-bold tabular-nums ${
                              isSelected
                                ? 'text-emerald-jewel dark:text-emerald-300'
                                : isToday
                                ? 'text-solar-gold-ink dark:text-solar-gold'
                                : 'text-plum-deep dark:text-zinc-200'
                            }`}
                          >
                            {dayNum}
                          </span>

                          {isToday && (
                            <span className="w-1.5 h-1.5 rounded-full bg-solar-gold" />
                          )}
                        </div>

                        {/* Day Badges */}
                        <div className="w-full space-y-0.5">
                          {points > 0 ? (
                            <div className="flex items-center justify-between text-[11px] font-mono tabular-nums leading-none">
                              <span className="font-bold text-emerald-jewel dark:text-emerald-300">
                                +{points}
                              </span>
                              {focusMin > 0 && (
                                <span className="text-zinc-500 dark:text-zinc-400 text-[11px]">
                                  {focusMin}m
                                </span>
                              )}
                            </div>
                          ) : (
                            <div className="h-2" />
                          )}

                          {stationsCount > 0 && (
                            <div className="flex gap-0.5">
                              {Array.from({ length: Math.min(stationsCount, 5) }).map((_, dotIdx) => (
                                <span
                                  key={dotIdx}
                                  className="w-1 h-1 rounded-full bg-emerald-jewel dark:bg-emerald-400"
                                />
                              ))}
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Monthly Summary Bar */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3 rounded-xl opaline-glass text-center">
                  <div>
                    <span className="text-[11px] text-zinc-500 dark:text-zinc-400 block font-medium">
                      {t('monthly_hours_worked')}
                    </span>
                    <span className="text-sm font-bold font-mono tabular-nums text-plum-royal dark:text-plum-border">
                      {(totalMonthlyFocusMin / 60).toFixed(1)} {isAr ? 'ساعة' : 'hrs'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-zinc-500 dark:text-zinc-400 block font-medium">
                      {t('monthly_days_active')}
                    </span>
                    <span className="text-sm font-bold font-mono tabular-nums text-emerald-jewel dark:text-emerald-300">
                      {activeDaysThisMonth} / {daysInMonth}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-zinc-500 dark:text-zinc-400 block font-medium">
                      {t('monthly_workout_sessions')}
                    </span>
                    <span className="text-sm font-bold font-mono tabular-nums text-plum-royal dark:text-plum-border">
                      {totalMonthlyWorkouts} {isAr ? 'جلسات' : 'sessions'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-zinc-500 dark:text-zinc-400 block font-medium">
                      {isAr ? 'نقاط الشهر المحصلة' : 'Monthly Points'}
                    </span>
                    <span className="text-sm font-bold font-mono tabular-nums text-solar-gold-ink dark:text-solar-gold">
                      {totalMonthlyPoints}
                    </span>
                  </div>
                </div>
              </div>

              {/* Selected Day Inspector Column */}
              <div className="lg:col-span-5 p-5 rounded-2xl opaline-glass space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-plum-border dark:border-white/10">
                  <div className="flex items-center gap-2">
                    <CalendarDays className="w-4 h-4 text-emerald-jewel dark:text-emerald-300" />
                    <h4 className="text-sm font-bold text-plum-deep dark:text-zinc-100">
                      {t('selected_day_details')} <span className="font-mono tabular-nums text-emerald-jewel dark:text-emerald-300">{selectedDate}</span>
                    </h4>
                  </div>
                  {selectedDate === todayDate && (
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-solar-gold-soft dark:bg-solar-gold/15 text-solar-gold-ink dark:text-solar-gold border border-solar-gold/30">
                      {isAr ? 'اليوم النشط' : 'Today'}
                    </span>
                  )}
                </div>

                {selectedLog ? (
                  <div className="space-y-4">
                    {/* Performance Metrics */}
                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="p-2.5 rounded-xl bg-opaline-canvas dark:bg-zinc-900 border border-plum-border dark:border-white/10">
                        <span className="text-[11px] text-zinc-500 dark:text-zinc-400 block">{isAr ? 'النقاط' : 'Points'}</span>
                        <span className="text-base font-bold font-mono tabular-nums text-emerald-jewel dark:text-emerald-300">
                          +{selectedLog.pointsEarned}
                        </span>
                      </div>
                      <div className="p-2.5 rounded-xl bg-opaline-canvas dark:bg-zinc-900 border border-plum-border dark:border-white/10">
                        <span className="text-[11px] text-zinc-500 dark:text-zinc-400 block">{isAr ? 'دقائق التركيز' : 'Focus Time'}</span>
                        <span className="text-base font-bold font-mono tabular-nums text-plum-royal dark:text-plum-border">
                          {selectedLog.totalFocusMinutes || 0}m
                        </span>
                      </div>
                      <div className="p-2.5 rounded-xl bg-opaline-canvas dark:bg-zinc-900 border border-plum-border dark:border-white/10">
                        <span className="text-[11px] text-zinc-500 dark:text-zinc-400 block">{isAr ? 'المحطات' : 'Stations'}</span>
                        <span className="text-base font-bold font-mono tabular-nums text-solar-gold-ink dark:text-solar-gold">
                          {selectedLog.completedStations.length}/6
                        </span>
                      </div>
                    </div>

                    {/* Stations Completed List */}
                    <div className="space-y-1.5">
                      <span className="text-[11px] font-bold text-zinc-700 dark:text-zinc-300 block">
                        {isAr ? 'المحطات المنجزة في هذا اليوم:' : 'Stations Completed:'}
                      </span>
                      {selectedLog.completedStations.length > 0 ? (
                        <div className="space-y-1">
                          {selectedLog.completedStations.map((stId) => (
                            <div
                              key={stId}
                              className="flex items-center gap-2 p-2 rounded-lg bg-white/80 dark:bg-zinc-900/70 border border-plum-border/70 dark:border-white/10 text-xs"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-jewel dark:text-emerald-300 shrink-0" />
                              <span className="font-medium text-plum-deep dark:text-zinc-200">
                                {stationNameMap[stId]?.[language as 'ar' | 'en'] || stId}
                              </span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-zinc-500 dark:text-zinc-400 italic">
                          {isAr ? 'لم تسجل محطات مكتملة' : 'No stations completed'}
                        </p>
                      )}
                    </div>

                    {/* Workday Tasks */}
                    {selectedLog.workdayTasks && selectedLog.workdayTasks.length > 0 && (
                      <div className="space-y-1.5 pt-2 border-t border-plum-border dark:border-white/10">
                        <span className="text-[11px] font-bold text-zinc-700 dark:text-zinc-300 block">
                          {isAr ? 'مهام العمل المسجلة:' : 'Workday Tasks:'}
                        </span>
                        <div className="space-y-1">
                          {selectedLog.workdayTasks.map((t) => (
                            <div
                              key={t.id}
                              className="flex items-center justify-between p-2 rounded-lg bg-white/80 dark:bg-zinc-900/70 border border-plum-border/70 dark:border-white/10 text-xs"
                            >
                              <span className={`font-medium ${t.completed ? 'line-through text-zinc-400 dark:text-zinc-500' : 'text-plum-deep dark:text-zinc-200'}`}>
                                {t.title}
                              </span>
                              <span className="text-[11px] font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
                                {t.estimatedMinutes}m
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Golden Nugget / Wins */}
                    {(selectedLog.goldenNugget || (selectedLog.wins && selectedLog.wins.length > 0)) && (
                      <div className="space-y-2 pt-2 border-t border-plum-border dark:border-white/10">
                        {selectedLog.goldenNugget && (
                          <div className="p-3 rounded-xl bg-solar-gold-soft border border-solar-gold/25 dark:bg-solar-gold/10 text-xs space-y-1">
                            <span className="font-bold text-solar-gold-ink dark:text-solar-gold flex items-center gap-1.5">
                              <Sparkles className="w-3.5 h-3.5 text-solar-gold-ink dark:text-solar-gold" />
                              {isAr ? 'فكرة اليوم الذهبية:' : 'Golden Nugget:'}
                            </span>
                            <p className="text-zinc-800 dark:text-zinc-200 italic">
                              "{selectedLog.goldenNugget}"
                            </p>
                          </div>
                        )}

                        {selectedLog.wins && selectedLog.wins.some((w) => w.trim().length > 0) && (
                          <div className="p-3 rounded-xl bg-emerald-mist border border-emerald-jewel/15 dark:bg-emerald-jewel/15 text-xs space-y-1">
                            <span className="font-bold text-emerald-jewel dark:text-emerald-300 flex items-center gap-1.5">
                              <Trophy className="w-3.5 h-3.5 text-emerald-jewel dark:text-emerald-300" />
                              {isAr ? 'انتصارات اليوم الصغيرة:' : 'Daily Wins:'}
                            </span>
                            <ul className="list-disc list-inside text-zinc-700 dark:text-zinc-200 space-y-0.5">
                              {selectedLog.wins.filter((w) => w.trim().length > 0).map((win, idx) => (
                                <li key={idx}>{win}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Voice Notes Audio Transcript */}
                    {selectedLog.voiceNotes && (
                      <div className="p-3 rounded-xl bg-plum-soft border border-plum-border dark:bg-plum-royal/25 dark:border-white/10 text-xs space-y-1">
                        <span className="font-bold text-plum-royal dark:text-plum-border flex items-center gap-1.5">
                          <Mic className="w-3.5 h-3.5 text-plum-royal dark:text-plum-border" />
                          {isAr ? 'تسجيل المراجعة الصوتية:' : 'Voice Reflection Transcript:'}
                        </span>
                        <p className="text-zinc-700 dark:text-zinc-200 leading-relaxed">
                          {selectedLog.voiceNotes}
                        </p>
                      </div>
                    )}

                    {/* Workout Details */}
                    {selectedLog.workoutRoutine && (
                      <div className="p-2.5 rounded-xl bg-plum-soft border border-plum-border dark:bg-plum-royal/25 dark:border-white/10 text-xs flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Dumbbell className="w-4 h-4 text-plum-royal dark:text-plum-border" />
                          <span className="font-bold text-plum-deep dark:text-zinc-100">
                            {selectedLog.workoutRoutine}
                          </span>
                        </div>
                        {selectedLog.endorphinRating && (
                          <span className="font-mono font-bold tabular-nums text-solar-gold-ink dark:text-solar-gold">
                            ⚡ {selectedLog.endorphinRating}/10
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="py-12 text-center space-y-2">
                    <CalendarDays className="w-10 h-10 text-plum-border dark:text-zinc-600 mx-auto" />
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      {t('no_data_for_day')}
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: YEARLY CONSISTENCY HEATMAP (365 DAYS) */}
          {activeTab === 'heatmap' && (
            <div className="space-y-6">
              <div className="p-4 rounded-xl opaline-glass flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div>
                  <h4 className="text-sm font-bold text-plum-deep dark:text-zinc-100 flex items-center gap-2">
                    <Flame className="w-4 h-4 text-solar-gold-ink dark:text-solar-gold" />
                    {isAr ? 'مصفوفة الاتساق السنوية (365 يوماً - 52 أسبوعاً)' : 'Yearly Consistency Matrix (365 Days)'}
                  </h4>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5">
                    {isAr ? 'كل مربع يمثل يوماً. انقر على أي مربع لاستعراض أنشطة ذلك اليوم.' : 'Each block represents a day. Click any day to view its logs.'}
                  </p>
                </div>

                {/* Heatmap Legend */}
                <div className="flex items-center gap-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                  <span>{isAr ? 'أقل' : 'Less'}</span>
                  <span className="w-3 h-3 rounded-xs bg-plum-soft/80 dark:bg-zinc-800 border border-plum-border dark:border-zinc-700" />
                  <span className="w-3 h-3 rounded-xs bg-emerald-mist dark:bg-emerald-jewel/30" />
                  <span className="w-3 h-3 rounded-xs bg-emerald-jewel/40 dark:bg-emerald-jewel/55" />
                  <span className="w-3 h-3 rounded-xs bg-emerald-jewel/70 dark:bg-emerald-jewel/75" />
                  <span className="w-3 h-3 rounded-xs bg-emerald-jewel dark:bg-emerald-400" />
                  <span>{isAr ? 'أكثر' : 'More'}</span>
                </div>
              </div>

              {/* Heatmap Grid Container (horizontally virtualized by week column) */}
              <VirtualizedHeatmapGrid
                yearlyDays={yearlyDays}
                isAr={isAr}
                isRTL={isRTL}
                getHeatmapColor={getHeatmapColor}
                onSelectDay={(dateStr) => {
                  setSelectedDate(dateStr);
                  setActiveTab('calendar');
                  const dObj = new Date(dateStr);
                  setCurrentYear(dObj.getFullYear());
                  setCurrentMonth(dObj.getMonth());
                }}
              />
            </div>
          )}

          {/* TAB 3: AGGREGATE ANALYTICS */}
          {activeTab === 'analytics' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="p-4 rounded-2xl bg-plum-soft border border-plum-border dark:bg-plum-royal/25 dark:border-white/10 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-plum-royal dark:text-plum-border">
                      {isAr ? 'إجمالي ساعات التركيز الكلية' : 'Total Focus Hours'}
                    </span>
                    <Clock className="w-4 h-4 text-plum-royal dark:text-plum-border" />
                  </div>
                  <span className="text-2xl font-bold font-mono tabular-nums text-plum-deep dark:text-white">
                    {(dailyLogs.reduce((acc, l) => acc + (l.totalFocusMinutes || 0), 0) / 60).toFixed(1)}
                  </span>
                  <span className="text-[11px] text-zinc-600 dark:text-zinc-300 block font-semibold">
                    {isAr ? 'ساعة عمل وعمق محسوبة بدقة' : 'Hours of deep work logged'}
                  </span>
                </div>

                <div className="p-4 rounded-2xl bg-emerald-mist border border-emerald-jewel/15 dark:bg-emerald-jewel/15 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-emerald-jewel dark:text-emerald-300">
                      {isAr ? 'أيام الالتزام والنشاط' : 'Active Tracked Days'}
                    </span>
                    <CalendarDays className="w-4 h-4 text-emerald-jewel dark:text-emerald-300" />
                  </div>
                  <span className="text-2xl font-bold font-mono tabular-nums text-plum-deep dark:text-white">
                    {dailyLogs.length}
                  </span>
                  <span className="text-[11px] text-zinc-600 dark:text-zinc-300 block font-semibold">
                    {isAr ? 'يوماً مسجلاً في قاعدة البيانات' : 'Days stored in offline db'}
                  </span>
                </div>

                <div className="p-4 rounded-2xl bg-plum-soft border border-plum-border dark:bg-plum-royal/25 dark:border-white/10 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-plum-royal dark:text-plum-border">
                      {isAr ? 'جلسات الرياضة المكتملة' : 'Gym Workouts Done'}
                    </span>
                    <Dumbbell className="w-4 h-4 text-plum-royal dark:text-plum-border" />
                  </div>
                  <span className="text-2xl font-bold font-mono tabular-nums text-plum-deep dark:text-white">
                    {dailyLogs.filter((l) => l.workoutLog && l.workoutLog.length > 0).length}
                  </span>
                  <span className="text-[11px] text-zinc-600 dark:text-zinc-300 block font-semibold">
                    {isAr ? 'جلسة تمرين بنجاح' : 'Successful workout anchors'}
                  </span>
                </div>

                <div className="p-4 rounded-2xl bg-solar-gold-soft border border-solar-gold/25 dark:bg-solar-gold/10 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-solar-gold-ink dark:text-solar-gold">
                      {isAr ? 'إجمالي النقاط والمكافآت' : 'Lifetime Points Earned'}
                    </span>
                    <Trophy className="w-4 h-4 text-solar-gold-ink dark:text-solar-gold" />
                  </div>
                  <span className="text-2xl font-bold font-mono tabular-nums text-plum-deep dark:text-white">
                    {dailyLogs.reduce((acc, l) => acc + (l.pointsEarned || 0), 0)}
                  </span>
                  <span className="text-[11px] text-zinc-600 dark:text-zinc-300 block font-semibold">
                    {isAr ? 'نقطة محصلة عبر كل المحطات' : 'Points earned through stations'}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Bottom Footer */}
        <div className="p-4 border-t border-plum-border dark:border-white/10 flex items-center justify-between bg-plum-soft/40 dark:bg-zinc-900/60">
          <div className="text-xs text-zinc-600 dark:text-zinc-400 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-emerald-jewel dark:text-emerald-300" />
            <span>{isAr ? 'البيانات محفوظة بالكامل في جهازك بدون أي اشتراكات أو خوادم خارجية' : 'All history is preserved locally on device (Zero-Cloud / 100% Free)'}</span>
          </div>

          <button
            onClick={onClose}
            className="min-h-[44px] py-2 px-5 rounded-xl bg-plum-royal hover:bg-plum-deep dark:bg-solar-gold dark:text-plum-deep dark:hover:bg-solar-gold/90 text-white text-xs font-bold transition-all cursor-pointer"
          >
            {t('close_archive')}
          </button>
        </div>
      </div>
    </div>
  );
};
