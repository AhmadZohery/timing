import React, { useState } from 'react';
import { ShieldCheck, Check, AlertCircle } from 'lucide-react';
import {
  scheduleService,
  ANOMALY_REASONS,
  type ScheduleAnomalyRecord,
} from '../../services/scheduleService';
import { soundSynth } from '../../services/soundSynthesizer';
import { haptic } from '../../services/vibrationService';
import { useTranslation } from '../../i18n/LanguageContext';
import { AdaptiveSheetModal } from '../../ui/AdaptiveSheetModal';

interface ScheduleAnomalyModalProps {
  isOpen: boolean;
  onClose: () => void;
  expectedSport?: string;
  actualAction?: string;
  onLogged?: (record: ScheduleAnomalyRecord) => void;
}

export const ScheduleAnomalyModal: React.FC<ScheduleAnomalyModalProps> = ({
  isOpen,
  onClose,
  expectedSport = 'gym',
  actualAction = 'rest',
  onLogged,
}) => {
  const { language } = useTranslation();
  const isAr = language === 'ar';

  const eligibleDates = scheduleService.getEligibleGraceDates();
  const [selectedDate, setSelectedDate] = useState(eligibleDates[0]?.dateStr || new Date().toISOString().split('T')[0]);
  const [selectedReason, setSelectedReason] = useState<typeof ANOMALY_REASONS[number]['id']>('travel');
  const [customNote, setCustomNote] = useState('');

  const handleSave = () => {
    soundSynth.playStreakMilestoneChime();
    haptic.vibrateSprintCelebration();

    const reasonObj = ANOMALY_REASONS.find((r) => r.id === selectedReason) || ANOMALY_REASONS[0];

    const record = scheduleService.logScheduleAnomaly({
      date: selectedDate,
      expectedSport,
      actualSportOrAction: actualAction,
      reason: selectedReason,
      reasonLabelAr: isAr ? reasonObj.labelAr : reasonObj.labelEn,
      customNote: customNote.trim() || undefined,
    });

    if (onLogged) {
      onLogged(record);
    }

    onClose();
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
      title={isAr ? 'حماية الشعلة وتوثيق الظرف 🛡️' : 'Streak Shield & Anomaly Logger'}
      subtitle={isAr ? 'مرونة تامة دون أي عقوبات أو تأنيب ضمير' : '100% flexible, zero guilt, zero streak penalty'}
      variant="light"
      backHandlerId="home-anomaly"
      maxWidthClassName="max-w-md"
      closeLabel={isAr ? 'إغلاق' : 'Close'}
      contentClassName="space-y-4"
      footer={
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] py-2 px-4 rounded-xl text-xs font-bold text-zinc-600 dark:text-zinc-400 hover:bg-plum-soft dark:hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            {isAr ? 'إلغاء' : 'Cancel'}
          </button>

          <button
            type="button"
            onClick={handleSave}
            className="min-h-[44px] py-2.5 px-5 rounded-xl bg-emerald-jewel hover:bg-emerald-jewel/90 text-white font-bold text-xs flex items-center gap-2 shadow-md cursor-pointer transition-all active:scale-95"
          >
            <Check className="w-4 h-4" />
            <span>{isAr ? 'توثيق وحماية الشعلة 100%' : 'Protect Streak & Save'}</span>
          </button>
        </div>
      }
    >
      {/* Edition 3 Hero Strip */}
      <div className="plum-cockpit rounded-3xl p-4 text-white flex items-center gap-3">
        <div className="p-2.5 rounded-xl bg-emerald-jewel/30 text-emerald-mist border border-emerald-mist/25 shrink-0">
          <ShieldCheck className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-bold text-white truncate">
            {isAr ? 'درع الـ 48 ساعة لحماية الشعلة' : '48h Streak Shield'}
          </p>
          <p className="text-[11px] text-white/75 truncate">
            {isAr ? 'مرونة تامة دون أي عقوبات أو تأنيب ضمير' : '100% flexible, zero guilt, zero streak penalty'}
          </p>
        </div>
      </div>

      <div className="p-3.5 rounded-2xl bg-solar-gold-soft dark:bg-solar-gold/15 border border-solar-gold/30 text-xs text-solar-gold-ink dark:text-solar-gold space-y-1">
        <div className="font-bold flex items-center gap-1.5">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{isAr ? 'مرونة الجدول واستدراك الـ 48 ساعة:' : '48-Hour Grace Period & Routine Shield:'}</span>
        </div>
        <p className="text-[11px] text-plum-deep/80 dark:text-zinc-300 ps-5 leading-relaxed">
          {isAr
            ? `تتيح لك المنظومة توثيق أي ظرف طارئ حالي أو استدراكه بأثر رجعي خلال 48 ساعة لحماية شعلتك بنسبة 100% دون أي عقوبة.`
            : `Log current or past circumstances within 48h to shield your streak 100% with zero penalty.`}
        </p>
      </div>

      {/* 48-Hour Retroactive Grace Period Date Selector */}
      <div className="space-y-1.5">
        <label className="text-xs font-bold text-plum-deep dark:text-zinc-200 flex items-center justify-between gap-2">
          <span>{isAr ? 'تاريخ اليوم المراد حمايته:' : 'Select Day to Shield:'}</span>
          <span className="text-[11px] text-emerald-jewel dark:text-emerald-mist font-mono font-bold tabular-nums">
            {isAr ? 'درع الـ 48 ساعة 🛡️' : '48h Grace 🛡️'}
          </span>
        </label>

        <div className="grid grid-cols-3 gap-1.5">
          {eligibleDates.map((d) => (
            <button
              key={d.dateStr}
              type="button"
              onClick={() => {
                soundSynth.playTactileClick();
                setSelectedDate(d.dateStr);
              }}
              className={`min-h-[44px] p-2 rounded-xl text-center border transition-all cursor-pointer ${
                selectedDate === d.dateStr
                  ? 'bg-emerald-jewel text-white border-emerald-jewel shadow-2xs font-bold'
                  : 'opaline-glass border-plum-border dark:border-white/10 text-plum-deep dark:text-zinc-300 hover:border-emerald-jewel/50'
              }`}
            >
              <span className="text-[11px] block truncate">{isAr ? d.labelAr : d.labelEn}</span>
              <span className="text-[10px] font-mono tabular-nums opacity-80 block">
                <bdi dir="ltr">{d.dateStr}</bdi>
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Reason Selection Chips */}
      <div className="space-y-2">
        <label className="text-xs font-bold text-plum-deep dark:text-zinc-200 block">
          {isAr ? 'ما هو السبب أو الظرف الطارئ؟' : 'What is the reason or circumstance?'}
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {ANOMALY_REASONS.map((reason) => {
            const isSelected = selectedReason === reason.id;
            return (
              <button
                key={reason.id}
                type="button"
                onClick={() => {
                  soundSynth.playTactileClick();
                  setSelectedReason(reason.id);
                }}
                className={`min-h-[44px] p-2.5 rounded-xl border text-start transition-all cursor-pointer flex items-center gap-2 ${
                  isSelected
                    ? 'bg-emerald-mist dark:bg-emerald-jewel/25 border-emerald-jewel text-emerald-jewel dark:text-emerald-mist shadow-2xs font-bold'
                    : 'opaline-glass border-plum-border dark:border-white/10 text-plum-deep dark:text-zinc-300 hover:border-emerald-jewel/40'
                }`}
              >
                <span className="text-base">{reason.icon}</span>
                <span className="text-xs truncate">{isAr ? reason.labelAr : reason.labelEn}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Optional Notes */}
      <div className="space-y-1.5">
        <label className="text-xs font-bold text-plum-deep dark:text-zinc-300 block">
          {isAr ? 'ملاحظة شخصية (اختياري):' : 'Personal Note (optional):'}
        </label>
        <input
          type="text"
          placeholder={isAr ? 'مثلاً: اجتماع عمل مسائي حتى وقت متأخر' : 'e.g. late evening work meeting'}
          value={customNote}
          onChange={(e) => setCustomNote(e.target.value)}
          className="w-full min-h-[44px] py-2 px-3 rounded-xl bg-white dark:bg-zinc-900 border border-plum-border dark:border-white/15 text-xs text-plum-deep dark:text-white focus:border-emerald-jewel"
        />
      </div>
    </AdaptiveSheetModal>
  );
};
