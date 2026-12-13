/**
 * Unified Toast System (Sonner) — DESIGN.md §7 & §8
 *
 * TODO (gradual migration of remaining hand-rolled toast / timed status states):
 * - src/components/Header.tsx (streakToast)
 * - src/components/modals/QuickReminderModal.tsx (testPushStatus async banner)
 * - src/components/modals/SettingsBackupModal.tsx (notificationMsg, serverSyncMsg, securityStatus, aiTestResult, importStatus)
 * - src/components/modals/CustomDeckModal.tsx (successMsg + auto-close timer)
 * - src/components/modals/QuickPinModal.tsx (statusMsg validation + auto-close timer)
 * - src/components/modals/CalendarPrayerShieldModal.tsx (savedCount confirmation)
 * - src/components/modals/BatteryGuideModal.tsx (testMsg status)
 * - src/components/modals/PrayerLocationModal.tsx (gpsError status)
 * - src/components/learning/CefrAdvancementModal.tsx (copiedCert)
 * - src/components/learning/LanguageQuizModal.tsx (copiedCert)
 * - src/components/spiritual/NawafilGuideModal.tsx (copiedId)
 * - src/components/spiritual/NiyyahSanctuaryModal.tsx (isCopied)
 * - src/components/stations/RetrospectiveCheckinView.tsx (voiceError, isSaved)
 * - src/components/stations/CommuteMorningView.tsx (isQuoteSaved)
 * - src/components/stations/EveningSprintView.tsx (savedNotes)
 * - src/components/stations/GrandRewardView.tsx (isGratitudeSaved)
 * - src/components/dashboard/AiBehavioralCopilotCard.tsx (appliedSprintSuccess)
 * - src/components/common/ErrorBoundary.tsx (copied)
 * - src/components/learning/CourseStudyHub.tsx (isCopied)
 * - src/components/learning/ExecutiveEnglishStudioModal.tsx (copiedTemplateId)
 * - src/components/learning/LanguageMasteryCard.tsx (isCopiedWord)
 * - src/components/modals/ArabicPoetryModal.tsx (copiedId)
 * - src/components/modals/DailyTadabburModal.tsx (copied)
 * - src/components/modals/LifeWisdomModal.tsx (copiedId)
 * - src/components/spiritual/DailyTadabburCard.tsx (copied)
 * - src/components/spiritual/PrayerTimesBar.tsx (copiedId)
 * - src/components/spiritual/ResonantAyaCapsule.tsx (copied)
 * - src/components/work/AgileStandupModal.tsx (copied, copiedPhrase)
 * - src/components/work/ScopeDecisionMatrixModal.tsx (copiedPushback)
 * - Child onRewardToast / onToast prop-drilling in HomeDashboardView, stations, and modals
 */

import type { CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { Toaster, toast, type ExternalToast } from 'sonner';
import { AlertCircle, CheckCircle2, Info, Sparkles } from 'lucide-react';
import { useTranslation } from '../i18n/LanguageContext';
import { useTheme } from '../context/ThemeContext';
import { haptic } from '../services/vibrationService';

export interface NotifyAction {
  label: string;
  onClick: () => void;
}

export interface NotifyOptions {
  action?: NotifyAction;
  duration?: number;
  description?: string;
  id?: string | number;
}

function toSonnerOptions(options?: NotifyOptions, extra?: ExternalToast): ExternalToast | undefined {
  if (!options && !extra) return undefined;
  const result: ExternalToast = { ...extra };
  if (options?.duration !== undefined) result.duration = options.duration;
  if (options?.description !== undefined) result.description = options.description;
  if (options?.id !== undefined) result.id = options.id;
  if (options?.action) {
    result.action = {
      label: options.action.label,
      onClick: options.action.onClick,
    };
  }
  return result;
}

// oxlint-disable-next-line react/only-export-components -- shared notify imperative API exported alongside <AppToaster />
export const notify = {
  success: (msg: string, options?: NotifyOptions) => {
    haptic.vibrateLight();
    return toast.success(
      msg,
      toSonnerOptions(options, {
        className: '!border-habit-emerald/45',
      })
    );
  },

  error: (msg: string, options?: NotifyOptions) => {
    return toast.error(msg, toSonnerOptions(options));
  },

  info: (msg: string, options?: NotifyOptions) => {
    return toast.info(msg, toSonnerOptions(options));
  },

  reward: (msg: string, options?: NotifyOptions) => {
    haptic.vibrateLight();
    return toast.success(
      msg,
      toSonnerOptions(options, {
        className: '!border-habit-gold/60 ring-1 ring-habit-gold/30',
        icon: <Sparkles className="w-4 h-4 text-habit-gold shrink-0" />,
      })
    );
  },
};

export function AppToaster() {
  const { dir } = useTranslation();
  const { theme } = useTheme();

  const toaster = (
    <Toaster
      position="top-center"
      dir={dir}
      theme={theme}
      richColors={false}
      duration={3500}
      className="font-sans"
      style={{ zIndex: 110, fontFamily: 'inherit' } as CSSProperties}
      offset={{ top: 'calc(env(safe-area-inset-top, 0px) + 16px)' }}
      mobileOffset={{ top: 'calc(env(safe-area-inset-top, 0px) + 12px)', left: 16, right: 16 }}
      icons={{
        success: <CheckCircle2 className="w-4 h-4 text-habit-emerald shrink-0" />,
        error: <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />,
        info: <Info className="w-4 h-4 text-habit-teal-glow shrink-0" />,
      }}
      toastOptions={{
        classNames: {
          toast:
            '!bg-habit-obsidian/95 dark:!bg-zinc-900/95 !text-zinc-50 !rounded-2xl !shadow-(--shadow-photometric-lg) !font-sans !text-xs !leading-relaxed backdrop-blur-xl !px-4 !py-3 !border',
          default: '!border-zinc-800 dark:!border-zinc-700/80',
          info: '!border-habit-teal-glow/40',
          error: '!border-rose-500/50',
          warning: '!border-habit-gold/50',
          success: '',
          title: '!font-semibold !text-zinc-50 !leading-snug',
          description: '!text-zinc-300 !text-xs !leading-relaxed',
          actionButton:
            '!bg-habit-green-ink hover:!bg-habit-green-ink-deep !text-white !rounded-xl !px-3 !py-1.5 !text-xs !font-semibold !h-auto cursor-pointer',
          cancelButton:
            '!bg-zinc-800 hover:!bg-zinc-700 !text-zinc-200 !rounded-xl !px-2.5 !py-1 !text-xs !h-auto cursor-pointer',
          closeButton:
            '!bg-habit-obsidian dark:!bg-zinc-900 !border-zinc-700 !text-zinc-300 hover:!text-white',
          icon: '!text-current shrink-0',
        },
      }}
    />
  );

  if (typeof document !== 'undefined') {
    return createPortal(toaster, document.body);
  }

  return toaster;
}
