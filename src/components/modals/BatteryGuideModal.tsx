import React from 'react';
import { BatteryCharging, ShieldAlert, Bell } from 'lucide-react';
import { useTranslation } from '../../i18n/LanguageContext';
import { autonomousNotificationScheduler } from '../../services/autonomousNotificationScheduler';
import { notify } from '../../ui/toast';
import { AdaptiveSheetModal } from '../../ui/AdaptiveSheetModal';

interface BatteryGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const BatteryGuideModal: React.FC<BatteryGuideModalProps> = ({ isOpen, onClose }) => {
  const { t, isRTL } = useTranslation();

  return (
    <AdaptiveSheetModal
      isOpen={isOpen}
      onClose={onClose}
      title={t('battery_modal_title')}
      subtitle={t('battery_modal_sub')}
      variant="light"
      backHandlerId="app-battery-guide"
      maxWidthClassName="max-w-md"
      closeLabel={t('close')}
      contentClassName="space-y-4"
      footer={
        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-plum-royal hover:bg-plum-deep text-white font-bold text-xs shadow-md transition-all cursor-pointer"
        >
          {t('battery_confirm_btn')}
        </button>
      }
    >
      {/* Edition 3 Plum Cockpit Hero */}
      <div className="plum-cockpit rounded-3xl p-4 text-white flex items-center gap-3">
        <div className="p-2.5 rounded-xl bg-emerald-jewel/30 text-emerald-mist border border-emerald-mist/25 shrink-0">
          <BatteryCharging className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-bold text-white truncate">{t('battery_modal_title')}</p>
          <p className="text-xs text-white/75 truncate">{t('battery_modal_sub')}</p>
        </div>
      </div>

      <div className="p-3.5 rounded-2xl bg-solar-gold-soft dark:bg-solar-gold/15 border border-solar-gold/30 text-xs text-plum-deep dark:text-zinc-200 space-y-2 leading-relaxed">
        <div className="flex items-center gap-2 text-solar-gold-ink dark:text-solar-gold font-bold">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <span>{t('battery_why_title')}</span>
        </div>
        <p className="text-plum-deep/80 dark:text-zinc-300">
          {t('battery_why_desc')}
        </p>
      </div>

      <div className="space-y-3">
        <h4 className="text-xs font-bold text-plum-deep dark:text-zinc-200">
          {t('battery_steps_title')}
        </h4>

        <div className="space-y-2 text-xs">
          <div className="p-3 rounded-xl opaline-glass border border-plum-border dark:border-white/10 flex items-start gap-2.5">
            <span className="w-5 h-5 rounded-full bg-plum-soft dark:bg-plum-royal/40 text-plum-royal dark:text-plum-soft flex items-center justify-center font-bold text-[11px] tabular-nums shrink-0">
              1
            </span>
            <p className="text-plum-deep/85 dark:text-zinc-300">
              {t('battery_step_1')}
            </p>
          </div>

          <div className="p-3 rounded-xl opaline-glass border border-plum-border dark:border-white/10 flex items-start gap-2.5">
            <span className="w-5 h-5 rounded-full bg-plum-soft dark:bg-plum-royal/40 text-plum-royal dark:text-plum-soft flex items-center justify-center font-bold text-[11px] tabular-nums shrink-0">
              2
            </span>
            <p className="text-plum-deep/85 dark:text-zinc-300">
              {t('battery_step_2')}
            </p>
          </div>

          <div className="p-3 rounded-xl opaline-glass border border-plum-border dark:border-white/10 flex items-start gap-2.5">
            <span className="w-5 h-5 rounded-full bg-emerald-mist dark:bg-emerald-jewel/30 text-emerald-jewel dark:text-emerald-mist flex items-center justify-center font-bold text-[11px] tabular-nums shrink-0">
              3
            </span>
            <p className="text-plum-deep/85 dark:text-zinc-300">
              {t('battery_step_3')}
            </p>
          </div>
        </div>
      </div>

      <div className="pt-2 border-t border-plum-border/70 dark:border-white/10">
        <button
          type="button"
          onClick={async () => {
            notify.info(
              isRTL ? 'جاري إطلاق التنبيه... أقفل شاشة هاتفك الآن!' : 'Triggering alarm... lock your phone now!'
            );
            const res = await autonomousNotificationScheduler.testLockscreenAlarm(5);
            if (res.success) {
              notify.success(res.message);
            } else {
              notify.error(res.message);
            }
          }}
          className="w-full min-h-[44px] py-2.5 px-3 rounded-xl bg-solar-gold hover:bg-solar-gold/90 text-plum-deep font-bold text-xs shadow-md transition-all cursor-pointer flex items-center justify-center gap-1.5"
        >
          <Bell className="w-4 h-4 animate-bounce" />
          <span>{isRTL ? '🔔 تجربة تنبيه قفل الشاشة فوراً (5 ثوان)' : 'Test Lockscreen Alarm (5s)'}</span>
        </button>
      </div>
    </AdaptiveSheetModal>
  );
};
