import React from 'react';
import { useAutoAnimate } from '@formkit/auto-animate/react';
import {
  X,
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

  if (!isOpen) return null;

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

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('buffer_modal_title')}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in transition-colors duration-200"
    >
      {/* Backdrop - Click outside to close */}
      <div
        className="fixed inset-0 bg-plum-deep/65 backdrop-blur-xs cursor-pointer"
        onClick={() => {
          soundSynth.playTactileClick();
          haptic.vibrateLight();
          onClose();
        }}
      />
      <div className="relative z-10 w-full max-w-3xl rounded-[28px] bg-opaline-canvas dark:bg-zinc-950 border border-plum-border/80 dark:border-white/10 max-h-[90dvh] overflow-hidden flex flex-col shadow-2xl animate-scale-in">
        {/* Modal Header */}
        <div className="p-5 sm:p-6 plum-cockpit border-0 border-b border-solar-gold/25 flex items-center justify-between text-white shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-xl bg-solar-gold/20 text-solar-gold border border-solar-gold/35 shrink-0 shadow-inner">
              <Clock className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-bold text-white">
                {t('buffer_modal_title')}
              </h3>
              <p className="text-xs text-solar-gold-soft/85">
                {t('buffer_modal_sub')}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t('close')}
            className="touch-target w-11 h-11 rounded-full bg-white/10 text-white/80 hover:text-white hover:bg-white/20 flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-7 space-y-6 overflow-y-auto flex-1">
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
        </div>
      </div>
    </div>
  );
};
