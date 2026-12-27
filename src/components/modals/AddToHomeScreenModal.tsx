import React from 'react';
import { createPortal } from 'react-dom';
import { Smartphone, PlusSquare, Share, CheckCircle2, X, Sparkles, MoreVertical, Download } from 'lucide-react';
import type { PwaInstallState } from '../../hooks/usePwaInstall';

interface AddToHomeScreenModalProps {
  pwaState: PwaInstallState;
  isOpen: boolean;
  onClose: () => void;
}

export const AddToHomeScreenModal: React.FC<AddToHomeScreenModalProps> = ({
  pwaState,
  isOpen,
  onClose,
}) => {
  if (!isOpen || typeof document === 'undefined') return null;

  const handleInstallClick = async () => {
    if (pwaState.isInstallable) {
      const success = await pwaState.promptInstall();
      if (success) {
        onClose();
      }
    }
  };

  const handleAlreadyInstalled = () => {
    pwaState.markAsInstalled();
    onClose();
  };

  const handleDismissLater = () => {
    pwaState.dismissForLater(7);
    onClose();
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[110] flex items-center justify-center p-3.5 sm:p-4 animate-fade-in"
    >
      {/* Backdrop - Click outside to close */}
      <div
        className="fixed inset-0 bg-plum-deep/70 backdrop-blur-sm cursor-pointer"
        onClick={onClose}
      />
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative z-10 w-full max-w-md bg-opaline-canvas dark:bg-zinc-950 rounded-3xl shadow-2xl border border-plum-border dark:border-white/10 overflow-hidden transition-all max-h-[88dvh] flex flex-col animate-scale-in"
        dir="rtl"
      >
        {/* Opaline Plum Cockpit Header */}
        <div className="plum-cockpit px-6 pt-5 pb-6 text-white relative shrink-0 border-b border-white/10">
          <div className="flex items-center justify-between mb-4">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-solar-gold/20 border border-solar-gold/35 text-[11px] font-semibold text-solar-gold">
              <Sparkles className="w-3.5 h-3.5" />
              تثبيت أيقونة الموبايل الدائمة
            </span>
            <button
              type="button"
              onClick={onClose}
              className="touch-target min-w-11 min-h-11 flex items-center justify-center p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-plum-soft hover:text-white transition-colors cursor-pointer"
              title="إغلاق"
              aria-label="إغلاق"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-4">
            <img
              src="./favicon.svg?v=20261020"
              alt="مِضمار"
              className="w-14 h-14 rounded-2xl shadow-lg border border-solar-gold/40 shrink-0"
            />
            <div>
              <h3 className="text-lg font-bold text-white leading-normal">
                ثبّت تطبيق «مِضمار» على هاتفك
              </h3>
              <p className="text-xs text-plum-soft/90 mt-1 leading-relaxed">
                افتح مِضمار بضغطة واحدة من شاشة هاتفك الرئيسية (أيقونة فورية أو ملف APK مستقل قابل للتحديث دائماً).
              </p>
            </div>
          </div>
        </div>

        {/* Content Body */}
        <div className="px-6 pb-6 pt-5 overflow-y-auto overscroll-contain space-y-4">
          {/* Direct 1-Tap Install Button (when browser exposes beforeinstallprompt) */}
          {pwaState.isInstallable && (
            <button
              type="button"
              onClick={handleInstallClick}
              className="w-full min-h-[44px] py-3.5 px-4 bg-emerald-jewel hover:bg-emerald-jewel/90 text-white font-bold rounded-2xl shadow-md flex items-center justify-center gap-2 text-sm transition-all transform active:scale-98 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>📲 تثبيت الأيقونة الذكية فوراً (تتحدث تلقائياً)</span>
            </button>
          )}

          {/* Direct Android APK Download / In-Place Upgrade Button */}
          {!pwaState.isIos && (
            <a
              href="https://github.com/AhmadZohery/timing/releases/download/latest/midmar-lifeos.apk"
              target="_blank"
              rel="noopener noreferrer"
              className="w-full min-h-[44px] py-3.5 px-4 bg-plum-deep hover:bg-plum-royal dark:bg-solar-gold/15 dark:hover:bg-solar-gold/25 text-solar-gold border border-solar-gold/40 font-bold rounded-2xl shadow-md flex items-center justify-between gap-2 text-xs sm:text-sm transition-all active:scale-98 cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <Download className="w-4 h-4 text-solar-gold shrink-0" />
                <span>📦 تحميل / تحديث ملف الأندرويد المباشر (APK)</span>
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-solar-gold text-plum-deep text-[11px] font-bold shrink-0">
                APK رسمي
              </span>
            </a>
          )}

          {/* Step-by-Step Instructions for iOS or Android */}
          {pwaState.isIos ? (
            <div className="bg-solar-gold-soft border border-solar-gold/25 dark:bg-solar-gold/10 rounded-2xl p-4 space-y-3">
              <div className="flex items-center gap-2 text-solar-gold-ink dark:text-solar-gold font-bold text-sm">
                <Smartphone className="w-4 h-4 text-solar-gold-ink dark:text-solar-gold" />
                <span>خطوتان سريعتان في متصفح Safari (آيفون):</span>
              </div>
              <div className="space-y-2.5 text-xs text-zinc-800 dark:text-zinc-200">
                <div className="flex items-start gap-2.5 opaline-glass p-2.5 rounded-xl">
                  <span className="w-5 h-5 rounded-full bg-solar-gold text-plum-deep flex items-center justify-center text-xs font-bold tabular-nums shrink-0 mt-0.5">1</span>
                  <div>
                    اضغط على زر المشاركة <Share className="inline w-3.5 h-3.5 mx-1 text-plum-royal dark:text-plum-border" /> في شريط سفاري السفلي.
                  </div>
                </div>
                <div className="flex items-start gap-2.5 opaline-glass p-2.5 rounded-xl">
                  <span className="w-5 h-5 rounded-full bg-solar-gold text-plum-deep flex items-center justify-center text-xs font-bold tabular-nums shrink-0 mt-0.5">2</span>
                  <div>
                    مرر لأسفل القائمة واضغط على <span className="font-bold underline text-solar-gold-ink dark:text-solar-gold">«إضافة إلى الصفحة الرئيسية» (Add to Home Screen)</span> <PlusSquare className="inline w-3.5 h-3.5 mx-1 text-zinc-700 dark:text-zinc-300" />.
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-emerald-mist border border-emerald-jewel/15 dark:bg-emerald-jewel/15 rounded-2xl p-4 space-y-3">
              <div className="flex items-center gap-2 text-emerald-jewel dark:text-emerald-300 font-bold text-xs sm:text-sm">
                <Smartphone className="w-4 h-4 text-emerald-jewel dark:text-emerald-300 shrink-0" />
                <span>
                  {pwaState.isInstallable
                    ? 'أو ثبّت الأيقونة يدوياً من قائمة المتصفح:'
                    : 'خطوتان سريعتان لتثبيت الأيقونة على شاشة هاتفك (أندرويد / Chrome):'}
                </span>
              </div>
              <div className="space-y-2.5 text-xs text-zinc-800 dark:text-zinc-200">
                <div className="flex items-start gap-2.5 opaline-glass p-2.5 rounded-xl">
                  <span className="w-5 h-5 rounded-full bg-emerald-jewel text-white flex items-center justify-center text-xs font-bold tabular-nums shrink-0 mt-0.5">1</span>
                  <div>
                    اضغط على أيقونة القائمة <MoreVertical className="inline w-3.5 h-3.5 mx-0.5 text-emerald-jewel dark:text-emerald-300" /> <span className="font-bold">(الثلاث نقاط أعلى المتصفح)</span>.
                  </div>
                </div>
                <div className="flex items-start gap-2.5 opaline-glass p-2.5 rounded-xl">
                  <span className="w-5 h-5 rounded-full bg-emerald-jewel text-white flex items-center justify-center text-xs font-bold tabular-nums shrink-0 mt-0.5">2</span>
                  <div>
                    اختر <span className="font-bold underline text-emerald-jewel dark:text-emerald-300">«تثبيت التطبيق» (Install app)</span> أو <span className="font-bold underline text-emerald-jewel dark:text-emerald-300">«الإضافة إلى الشاشة الرئيسية» (Add to Home screen)</span>.
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Action Buttons: Never Ask Again / Dismiss */}
          <div className="space-y-2 pt-1 border-t border-plum-border dark:border-white/10">
            <button
              type="button"
              onClick={handleAlreadyInstalled}
              className="w-full min-h-[44px] py-2.5 px-3 rounded-xl bg-plum-soft hover:bg-plum-border/70 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-plum-deep dark:text-zinc-200 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-jewel dark:text-emerald-300" />
              <span>لدي الأيقونة بالفعل على الشاشة</span>
            </button>

            <button
              type="button"
              onClick={handleDismissLater}
              className="w-full min-h-[44px] py-2 px-3 text-zinc-500 hover:text-plum-royal dark:text-zinc-400 dark:hover:text-zinc-200 text-xs font-medium transition-colors cursor-pointer"
            >
              تذكيري لاحقاً
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
