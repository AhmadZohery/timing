import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Calendar,
  ShieldAlert,
  ShieldCheck,
  Clock,
  Upload,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  Trash2,
  FileText,
} from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useTranslation } from '../../i18n/LanguageContext';
import { db } from '../../db/db';
import { parseICS } from '../../utils/icsParser';
import {
  computePrayerShieldBuffers,
  findConflictFreeFocusSlots,
} from '../../utils/prayerShield';
import { soundSynth } from '../../services/soundSynthesizer';
import { haptic } from '../../services/vibrationService';
import {
  calculatePrayerTimes,
  getLocalDayKey,
  dateFromLocalDayKey,
} from '../../utils/prayerCalculator';
import type { ExternalCalendarEvent, PrayerShieldBuffer, FocusSlot } from '../../types';
import { notify } from '../../ui/toast';

interface CalendarPrayerShieldModalProps {
  isOpen: boolean;
  onClose: () => void;
  onEventsImported?: (count: number) => void;
}

export const CalendarPrayerShieldModal: React.FC<CalendarPrayerShieldModalProps> = ({
  isOpen,
  onClose,
  onEventsImported,
}) => {
  const { language } = useTranslation();
  const isAr = language === 'ar';

  const [activeTab, setActiveTab] = useState<'upload' | 'paste' | 'schedule'>('upload');
  const [rawIcsText, setRawIcsText] = useState('');
  const [fileName, setFileName] = useState('');
  const [parsedEvents, setParsedEvents] = useState<ExternalCalendarEvent[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [bufferBefore, setBufferBefore] = useState(15);
  const [bufferAfter, setBufferAfter] = useState(25);

  const userState = useLiveQuery(() => db.user_state.get('current_user'), []);
  const [currentTime, setCurrentTime] = useState(() => new Date());
  const dayKey = useMemo(() => getLocalDayKey(currentTime), [currentTime]);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 60000);

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        setCurrentTime(new Date());
      }
    };

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibilityChange);
    }

    return () => {
      clearInterval(timer);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      }
    };
  }, []);

  // Load existing external events from Dexie on mount
  useEffect(() => {
    if (!isOpen) return;
    db.external_calendar_events
      .toArray()
      .then((events) => {
        if (events && events.length > 0) {
          setParsedEvents(events);
        }
      })
      .catch((err) => console.warn('Failed to load existing calendar events:', err));
  }, [isOpen]);

  // Compute today's prayer times map
  const prayerTimesMap: Record<string, Date | string> = useMemo(() => {
    const pLoc = userState?.settings?.prayerLocation;
    const pt = calculatePrayerTimes(
      dateFromLocalDayKey(dayKey),
      pLoc?.latitude ?? 24.7136,
      pLoc?.longitude ?? 46.6753,
      pLoc?.calculationMethod ?? 'umm_al_qura'
    );
    return {
      fajr: pt.fajr,
      dhuhr: pt.dhuhr,
      asr: pt.asr,
      maghrib: pt.maghrib,
      isha: pt.isha,
    };
  }, [userState?.settings?.prayerLocation, dayKey]);

  // Compute prayer shield buffers and conflicts
  const buffers: PrayerShieldBuffer[] = useMemo(() => {
    return computePrayerShieldBuffers(
      prayerTimesMap,
      parsedEvents,
      bufferBefore,
      bufferAfter,
      dateFromLocalDayKey(dayKey)
    );
  }, [prayerTimesMap, parsedEvents, bufferBefore, bufferAfter, dayKey]);

  // Compute optimal focus slots
  const focusSlots: FocusSlot[] = useMemo(() => {
    return findConflictFreeFocusSlots(
      buffers,
      parsedEvents,
      7,
      22,
      45,
      dateFromLocalDayKey(dayKey)
    );
  }, [buffers, parsedEvents, dayKey]);

  // Summary statistics
  const totalConflicts = useMemo(() => {
    return buffers.filter((b) => b.isConflict).length;
  }, [buffers]);

  const totalProtectedMinutes = useMemo(() => {
    return buffers.length * (bufferBefore + bufferAfter);
  }, [buffers, bufferBefore, bufferAfter]);

  if (!isOpen) return null;

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    soundSynth.playTactileClick();
    haptic.vibrateLight();
    setFileName(file.name);
    setIsProcessing(true);

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      if (text) {
        try {
          const events = parseICS(text);
          setParsedEvents(events);
          setRawIcsText(text);
          setActiveTab('schedule');
        } catch (err) {
          console.error('ICS parsing error:', err);
        }
      }
      setIsProcessing(false);
    };
    reader.readAsText(file);
  };

  const handleParsePastedText = () => {
    if (!rawIcsText.trim()) return;
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    setIsProcessing(true);

    try {
      const events = parseICS(rawIcsText);
      setParsedEvents(events);
      setActiveTab('schedule');
    } catch (err) {
      console.error('ICS parsing error:', err);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSaveToIndexedDb = async () => {
    if (parsedEvents.length === 0) return;
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    setIsProcessing(true);

    try {
      const timestamp = Date.now();
      const recordsToSave = parsedEvents.map((evt) => ({
        ...evt,
        updatedAt: timestamp,
      }));

      await db.external_calendar_events.bulkPut(recordsToSave);
      if (onEventsImported) {
        onEventsImported(recordsToSave.length);
      }
      notify.success(
        isAr
          ? `تم حفظ ${recordsToSave.length} موعد في التقويم المحلي ✅`
          : `Saved ${recordsToSave.length} events locally ✅`
      );
    } catch (err) {
      console.error('Failed to save external calendar events:', err);
      notify.error(
        isAr ? 'تعذر حفظ مواعيد التقويم محلياً' : 'Failed to save calendar events locally'
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const handleClearCalendar = async () => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    try {
      await db.external_calendar_events.clear();
      setParsedEvents([]);
      setFileName('');
      setRawIcsText('');
    } catch (err) {
      console.warn('Failed to clear calendar events:', err);
    }
  };

  const formatTime = (date: Date | number) => {
    const d = typeof date === 'number' ? new Date(date) : date;
    return d.toLocaleTimeString(isAr ? 'ar-SA' : 'en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isAr ? 'درع الصلوات ومزامنة التقويم' : 'Calendar Prayer Shield'}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 animate-fade-in transition-colors"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-plum-deep/65 backdrop-blur-xs cursor-pointer"
        onClick={() => {
          soundSynth.playTactileClick();
          haptic.vibrateLight();
          onClose();
        }}
      />

      {/* Modal Dialog */}
      <div className="relative z-10 w-full max-w-3xl rounded-[28px] bg-opaline-canvas dark:bg-zinc-950 border border-plum-border/80 dark:border-white/10 max-h-[92dvh] overflow-hidden flex flex-col shadow-2xl animate-scale-in">
        {/* Header */}
        <div className="p-5 sm:p-6 plum-cockpit border-0 border-b border-solar-gold/25 flex items-center justify-between text-white shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-xl bg-solar-gold/20 text-solar-gold border border-solar-gold/35 shrink-0 shadow-inner">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-bold text-white flex items-center gap-2 flex-wrap">
                <span>{isAr ? 'درع الصلوات ومزامنة التقويم' : 'Calendar Prayer Shield'}</span>
                <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-solar-gold/20 text-solar-gold-soft border border-solar-gold/35 font-mono font-bold">
                  OPP-0104
                </span>
              </h3>
              <p className="text-xs text-white/75 mt-0.5">
                {isAr
                  ? 'حماية أوقات الصلوات والسنن من تعارضات اجتماعات العمل عبر استيراد ملفات التقويم .ics محلياً 100%'
                  : 'Zero-cloud RFC 5545 iCalendar parser guarding sacred prayer buffers against meeting clashes'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="touch-target w-11 h-11 rounded-full bg-white/10 text-white/80 hover:text-white hover:bg-white/20 flex items-center justify-center transition-colors cursor-pointer shrink-0"
            aria-label={isAr ? 'إغلاق' : 'Close'}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-5 overflow-y-auto flex-1">
          {/* Tab Navigation */}
          <div className="flex items-center gap-2 border-b border-plum-border dark:border-white/10 pb-2.5 flex-wrap">
            <button
              type="button"
              onClick={() => setActiveTab('upload')}
              className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'upload'
                  ? 'bg-plum-royal dark:bg-solar-gold text-white dark:text-plum-deep shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:bg-plum-soft dark:hover:bg-zinc-800'
              }`}
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{isAr ? 'رفع ملف .ics' : 'Upload .ics'}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('paste')}
              className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'paste'
                  ? 'bg-plum-royal dark:bg-solar-gold text-white dark:text-plum-deep shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:bg-plum-soft dark:hover:bg-zinc-800'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{isAr ? 'لصق نص التقويم' : 'Paste Raw iCal'}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('schedule')}
              className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 tabular-nums ${
                activeTab === 'schedule'
                  ? 'bg-plum-royal dark:bg-solar-gold text-white dark:text-plum-deep shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:bg-plum-soft dark:hover:bg-zinc-800'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>{isAr ? `الجدول والتعارضات (${parsedEvents.length})` : `Schedule (${parsedEvents.length})`}</span>
            </button>
          </div>

          {/* Tab 1: Upload */}
          {activeTab === 'upload' && (
            <div className="space-y-4">
              <label className="border-2 border-dashed border-solar-gold/50 hover:border-solar-gold rounded-2xl p-6 sm:p-8 flex flex-col items-center justify-center text-center cursor-pointer transition-colors bg-solar-gold-soft/80 dark:bg-solar-gold/15">
                <Upload className="w-10 h-10 text-solar-gold-ink dark:text-solar-gold mb-2" />
                <span className="text-sm font-bold text-plum-deep dark:text-zinc-100">
                  {fileName ? fileName : (isAr ? 'اضغط لاختيار ملف .ics أو اسحبه هنا' : 'Click to select .ics file or drag & drop')}
                </span>
                <span className="text-xs text-zinc-600 dark:text-zinc-400 mt-1">
                  {isAr ? 'متوافق مع تقويم جوجل، Outlook، و Apple Calendar' : 'Compatible with Google Calendar, Outlook, Apple Calendar'}
                </span>
                <input
                  type="file"
                  accept=".ics,text/calendar"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            </div>
          )}

          {/* Tab 2: Paste */}
          {activeTab === 'paste' && (
            <div className="space-y-3">
              <textarea
                value={rawIcsText}
                onChange={(e) => setRawIcsText(e.target.value)}
                placeholder={
                  isAr
                    ? 'الصق نص تقويم iCalendar هنا (يبدأ بـ BEGIN:VCALENDAR...)'
                    : 'Paste RFC 5545 iCalendar string here (starts with BEGIN:VCALENDAR...)'
                }
                rows={6}
                className="w-full text-xs font-mono p-3.5 rounded-2xl border border-plum-border dark:border-white/15 bg-white dark:bg-zinc-900 text-plum-deep dark:text-zinc-200 focus:outline-none focus:ring-2 focus:ring-plum-royal dark:focus:ring-solar-gold"
              />
              <button
                type="button"
                onClick={handleParsePastedText}
                disabled={!rawIcsText.trim() || isProcessing}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-plum-royal hover:bg-plum-deep dark:bg-solar-gold dark:hover:bg-solar-gold/90 disabled:opacity-50 text-white dark:text-plum-deep font-bold text-xs flex items-center gap-2 cursor-pointer shadow-xs transition-all"
              >
                <Sparkles className="w-4 h-4" />
                <span>{isProcessing ? (isAr ? 'جارٍ التحليل...' : 'Parsing...') : (isAr ? 'تحليل النص واستخراج المواعيد' : 'Parse iCal Text')}</span>
              </button>
            </div>
          )}

          {/* Buffer Zone Settings */}
          <div className="p-3.5 rounded-2xl opaline-glass flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-plum-deep dark:text-zinc-200 font-bold">
              <Clock className="w-4 h-4 text-solar-gold-ink dark:text-solar-gold" />
              <span>{isAr ? 'حرم الصلاة الوقائي:' : 'Prayer Buffer Protection:'}</span>
            </div>
            <div className="flex items-center gap-3 flex-wrap">
              <label className="flex items-center gap-1.5 text-zinc-600 dark:text-zinc-400">
                <span>{isAr ? 'قبل الأذان (وضوء/استعداد):' : 'Before (Wudu):'}</span>
                <select
                  value={bufferBefore}
                  onChange={(e) => setBufferBefore(Number(e.target.value))}
                  className="bg-white dark:bg-zinc-900 border border-plum-border dark:border-white/15 text-plum-deep dark:text-zinc-100 rounded-lg px-2 py-1 font-bold tabular-nums"
                >
                  <option value={10}>10 د</option>
                  <option value={15}>15 د</option>
                  <option value={20}>20 د</option>
                  <option value={30}>30 د</option>
                </select>
              </label>
              <label className="flex items-center gap-1.5 text-zinc-600 dark:text-zinc-400">
                <span>{isAr ? 'بعد الأذان (صلاة/سنن/أذكار):' : 'After (Prayer/Sunnah):'}</span>
                <select
                  value={bufferAfter}
                  onChange={(e) => setBufferAfter(Number(e.target.value))}
                  className="bg-white dark:bg-zinc-900 border border-plum-border dark:border-white/15 text-plum-deep dark:text-zinc-100 rounded-lg px-2 py-1 font-bold tabular-nums"
                >
                  <option value={15}>15 د</option>
                  <option value={25}>25 د</option>
                  <option value={35}>35 د</option>
                  <option value={45}>45 د</option>
                </select>
              </label>
            </div>
          </div>

          {/* Tab 3 / Main Display: Schedule & Conflict Analysis */}
          {activeTab === 'schedule' && (
            <div className="space-y-4">
              {/* Status Summary Banner */}
              <div className={`p-4 rounded-2xl border flex items-center justify-between gap-3 flex-wrap sm:flex-nowrap ${
                totalConflicts > 0
                  ? 'bg-rose-50 dark:bg-rose-950/35 border-rose-200 dark:border-rose-800/50 text-rose-900 dark:text-rose-200'
                  : 'bg-emerald-mist dark:bg-emerald-jewel/20 border-emerald-jewel/25 dark:border-emerald-jewel/40 text-emerald-jewel dark:text-emerald-mist'
              }`}>
                <div className="flex items-center gap-3">
                  {totalConflicts > 0 ? (
                    <AlertTriangle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0" />
                  ) : (
                    <ShieldCheck className="w-5 h-5 text-emerald-jewel dark:text-emerald-mist shrink-0" />
                  )}
                  <div className="text-xs tabular-nums">
                    <div className="font-bold">
                      {totalConflicts > 0
                        ? (isAr ? `تنبيه: تم رصد ${totalConflicts} تعارض مع أوقات الصلاة!` : `Warning: ${totalConflicts} meeting conflicts detected with prayer buffers!`)
                        : (isAr ? 'ما شاء الله! جميع مواعيدك اليوم خارج حرم الصلوات الخمس.' : 'All meetings today are clear of sacred prayer buffers.')}
                    </div>
                    <div className="text-[11px] opacity-85">
                      {isAr
                        ? `تم فحص ${buffers.length} صلوات، وإجمالي وقت الحرم المحمي: ${totalProtectedMinutes} دقيقة`
                        : `Protected ${buffers.length} prayers with ${totalProtectedMinutes} total buffer minutes.`}
                    </div>
                  </div>
                </div>

                {parsedEvents.length > 0 && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={handleSaveToIndexedDb}
                      disabled={isProcessing}
                      className="min-h-[44px] px-3.5 py-2 rounded-xl bg-emerald-jewel hover:bg-emerald-jewel/90 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-xs"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{isAr ? 'حفظ محلياً' : 'Save'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleClearCalendar}
                      className="touch-target w-11 h-11 rounded-xl hover:bg-rose-100 dark:hover:bg-rose-900/40 text-rose-700 dark:text-rose-300 flex items-center justify-center cursor-pointer"
                      title={isAr ? 'مسح مواعيد التقويم' : 'Clear events'}
                      aria-label={isAr ? 'مسح مواعيد التقويم' : 'Clear events'}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              {/* Prayer Shield Buffer Cards */}
              <div className="space-y-2">
                <h4 className="text-xs font-bold text-plum-deep dark:text-zinc-300 uppercase">
                  {isAr ? 'أوقات الصلوات والحرم الوقائي اليوم:' : "Today's Sacred Prayer Buffers:"}
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {buffers.map((buf) => (
                    <div
                      key={buf.prayerName}
                      className={`p-3.5 rounded-2xl text-xs transition-all ${
                        buf.isConflict
                          ? 'bg-rose-50 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-800/50'
                          : 'opaline-glass'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="font-bold text-plum-deep dark:text-zinc-100">
                          {buf.prayerNameAr}
                        </span>
                        <span className="font-mono tabular-nums text-emerald-jewel dark:text-emerald-mist font-bold">
                          <bdi dir="ltr">{formatTime(buf.prayerTime)}</bdi>
                        </span>
                      </div>
                      <div className="text-[11px] text-zinc-600 dark:text-zinc-400 flex items-center justify-between gap-2">
                        <span>{isAr ? 'حرم الصلاة الوقائي:' : 'Buffer zone:'}</span>
                        <span className="font-mono tabular-nums">
                          <bdi dir="ltr">{formatTime(buf.bufferStart)} - {formatTime(buf.bufferEnd)}</bdi>
                        </span>
                      </div>

                      {buf.isConflict && (
                        <div className="mt-2 pt-2 border-t border-rose-200 dark:border-rose-800/60 space-y-1">
                          <div className="font-bold text-rose-700 dark:text-rose-300 text-[11px] flex items-center gap-1">
                            <AlertTriangle className="w-3 h-3" />
                            <span>{isAr ? 'تعارض مع:' : 'Clash with:'}</span>
                          </div>
                          {buf.conflictingEvents.map((evt) => (
                            <div key={evt.id} className="text-[11px] text-rose-800 dark:text-rose-200 truncate tabular-nums">
                              • {evt.summary} (<bdi dir="ltr">{formatTime(evt.startTime)} - {formatTime(evt.endTime)}</bdi>)
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Optimal Focus Slots */}
              {focusSlots.length > 0 && (
                <div className="space-y-2 pt-2">
                  <h4 className="text-xs font-bold text-plum-deep dark:text-zinc-300 uppercase flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-solar-gold-ink dark:text-solar-gold" />
                    <span>{isAr ? 'فترات التركيز الذهبي المقترحة (خالية من الاجتماعات والصلوات):' : 'Golden Deep-Work Focus Slots:'}</span>
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {focusSlots.slice(0, 4).map((slot, idx) => (
                      <div
                        key={idx}
                        className="p-3 rounded-2xl bg-solar-gold-soft dark:bg-solar-gold/15 border border-solar-gold/30 dark:border-solar-gold/40 text-xs flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2">
                          <Clock className="w-3.5 h-3.5 text-solar-gold-ink dark:text-solar-gold shrink-0" />
                          <span className="font-mono tabular-nums font-bold text-plum-deep dark:text-zinc-100">
                            <bdi dir="ltr">{formatTime(slot.start)} - {formatTime(slot.end)}</bdi>
                          </span>
                        </div>
                        <span className="px-2.5 py-0.5 rounded-full bg-white/85 dark:bg-plum-deep/70 text-solar-gold-ink dark:text-solar-gold border border-solar-gold/35 font-bold text-[11px] tabular-nums shrink-0">
                          {slot.durationMinutes} {isAr ? 'دقيقة تركيز' : 'min focus'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
