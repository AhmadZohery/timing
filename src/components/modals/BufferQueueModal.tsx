import React from 'react';
import { useAutoAnimate } from '@formkit/auto-animate/react';
import {
  Clock,
  CheckCircle,
  Calendar,
  AlertCircle,
  Gift,
  ShieldCheck,
} from 'lucide-react';
import type { BufferItem } from '../../types';
import { db } from '../../db/db';
import { soundSynth } from '../../services/soundSynthesizer';
import { haptic } from '../../services/vibrationService';
import { useTranslation } from '../../i18n/LanguageContext';
import { AdaptiveSheetModal } from '../../ui/AdaptiveSheetModal';

interface BufferQueueModalProps {
  isOpen: boolean;
  onClose: () => void;
  bufferItems: BufferItem[];
  weeklyBufferCount: number;
}

export const BufferQueueModal: React.FC<BufferQueueModalProps> = ({
  isOpen,
  onClose,
  bufferItems,
  weeklyBufferCount,
}) => {
  const { t, language } = useTranslation();
  const [pendingListRef] = useAutoAnimate<HTMLDivElement>();
  const [resolvedListRef] = useAutoAnimate<HTMLDivElement>();

  const pendingItems = bufferItems.filter((item) => item.status === 'pending');
  const resolvedItems = bufferItems.filter((item) => item.status === 'resolved');

  const handleResolveTask = async (id: string) => {
    soundSynth.playCompletionChime();
    haptic.vibrateWorkDone();
    await db.buffer_queue.update(id, {
      status: 'resolved',
      resolvedAt: new Date().toISOString(),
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
      title={t('buffer_modal_title')}
      subtitle={t('buffer_modal_sub')}
      variant="light"
      backHandlerId="app-buffer"
      maxWidthClassName="max-w-3xl"
      closeLabel={t('close')}
      contentClassName="space-y-5 bg-opaline-canvas dark:bg-zinc-950"
    >
      {/* Edition 3 Plum Cockpit Hero */}
      <div className="plum-cockpit rounded-3xl p-4 text-white flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="p-2.5 rounded-xl bg-solar-gold/20 text-solar-gold border border-solar-gold/35 shrink-0 shadow-inner">
            <Clock className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-sm sm:text-base font-bold text-white truncate">
              {t('buffer_modal_title')}
            </p>
            <p className="text-xs text-solar-gold-soft/85 truncate">
              {t('buffer_modal_sub')}
            </p>
          </div>
        </div>
        <span className="text-[11px] px-2.5 py-1 rounded-full bg-white/10 text-solar-gold border border-solar-gold/35 font-mono tabular-nums font-bold shrink-0">
          <bdi dir="ltr">{weeklyBufferCount}/2</bdi>
        </span>
      </div>

      {/* Behavioral Rule Box */}
      <div className="p-4 rounded-2xl bg-solar-gold-soft dark:bg-solar-gold/15 border border-solar-gold/30 dark:border-solar-gold/40 text-xs text-plum-deep dark:text-zinc-200 space-y-2 leading-relaxed">
        <div className="flex items-center justify-between text-solar-gold-ink dark:text-solar-gold font-bold gap-2 flex-wrap">
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-jewel dark:text-emerald-mist shrink-0" />
            <span>{t('buffer_streak_protection')}</span>
          </span>
          <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-white/85 dark:bg-plum-deep/70 text-solar-gold-ink dark:text-solar-gold border border-solar-gold/35 font-mono tabular-nums font-bold">
            {t('buffer_count_label')} <bdi dir="ltr">{weeklyBufferCount}/2</bdi>
          </span>
        </div>
        <p className="text-plum-deep/80 dark:text-zinc-300">
          {t('buffer_explanation')}
        </p>
      </div>

      {/* Pending Items List */}
      <div className="space-y-3">
        <h4 className="text-xs font-bold text-plum-deep dark:text-zinc-200 flex items-center gap-1.5 tabular-nums">
          <AlertCircle className="w-4 h-4 text-solar-gold-ink dark:text-solar-gold shrink-0" />
          <span>{language === 'ar' ? `المهام المعلقة في البافر (${pendingItems.length})` : `Pending Buffer Tasks (${pendingItems.length})`}</span>
        </h4>

        {pendingItems.length === 0 ? (
          <div className="p-5 rounded-2xl bg-emerald-mist dark:bg-emerald-jewel/20 border border-emerald-jewel/25 dark:border-emerald-jewel/40 text-center space-y-2">
            <div className="inline-flex p-2.5 rounded-full bg-emerald-jewel/15 dark:bg-emerald-jewel/35 text-emerald-jewel dark:text-emerald-mist">
              <Gift className="w-5 h-5" />
            </div>
            <h5 className="text-xs font-bold text-emerald-jewel dark:text-emerald-mist">
              {t('buffer_empty_title')}
            </h5>
            <p className="text-[11px] text-plum-deep/75 dark:text-zinc-300 max-w-sm mx-auto leading-relaxed">
              {t('buffer_empty_desc')}
            </p>
          </div>
        ) : (
          <div ref={pendingListRef} className="space-y-2.5">
            {pendingItems.map((item) => (
              <div
                key={item.id}
                className="p-3.5 rounded-2xl opaline-glass flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <h5 className="text-xs font-bold text-plum-deep dark:text-zinc-100">{item.taskTitle}</h5>
                  <div className="flex items-center gap-2 text-[11px] text-zinc-600 dark:text-zinc-400 mt-1 tabular-nums">
                    <span className="flex items-center gap-1 font-mono">
                      <Calendar className="w-3 h-3 text-plum-royal dark:text-solar-gold" />
                      <bdi dir="ltr">{item.originalDate}</bdi>
                    </span>
                    <span>•</span>
                    <span>{item.durationMin} {language === 'ar' ? 'دقيقة' : 'min'}</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleResolveTask(item.id)}
                  className="min-h-[44px] py-2 px-3.5 rounded-xl bg-emerald-jewel hover:bg-emerald-jewel/90 text-white font-bold text-xs flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer shrink-0 shadow-xs"
                >
                  <CheckCircle className="w-3.5 h-3.5" />
                  <span>{t('buffer_resolve_btn')}</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Resolved History */}
      {resolvedItems.length > 0 && (
        <div className="pt-3 border-t border-plum-border dark:border-white/10 space-y-2">
          <h4 className="text-[11px] font-bold text-zinc-600 dark:text-zinc-400">{language === 'ar' ? 'المهام المنجزة مؤخراً في البافر:' : 'Recently Resolved in Buffer:'}</h4>
          <div ref={resolvedListRef} className="space-y-1.5 opacity-80">
            {resolvedItems.slice(0, 3).map((item) => (
              <div
                key={item.id}
                className="p-2.5 rounded-xl opaline-glass text-xs text-zinc-600 dark:text-zinc-400 flex items-center justify-between gap-2"
              >
                <span className="line-through">{item.taskTitle}</span>
                <span className="text-[11px] text-emerald-jewel dark:text-emerald-mist font-mono font-bold shrink-0">✔ Done</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </AdaptiveSheetModal>
  );
};
