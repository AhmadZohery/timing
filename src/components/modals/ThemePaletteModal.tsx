import React from 'react';
import { X, Sparkles, Check, Palette } from 'lucide-react';
import type { ThemePaletteId } from '../../types';
import { useTheme, PALETTE_CONFIGS } from '../../context/ThemeContext';
import { soundSynth } from '../../services/soundSynthesizer';
import { haptic } from '../../services/vibrationService';
import { useTranslation } from '../../i18n/LanguageContext';

interface ThemePaletteModalProps {
  isOpen: boolean;
  onClose: () => void;
  onRewardToast?: (msg: string) => void;
}

export const ThemePaletteModal: React.FC<ThemePaletteModalProps> = ({
  isOpen,
  onClose,
  onRewardToast,
}) => {
  const { palette, setPalette } = useTheme();
  const { language } = useTranslation();
  const isAr = language === 'ar';

  if (!isOpen) return null;

  const handleSelect = (pId: ThemePaletteId) => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    setPalette(pId);

    if (onRewardToast) {
      const conf = PALETTE_CONFIGS[pId];
      onRewardToast(
        isAr
          ? `🎨 تم تفعيل طراز: ${conf.nameAr}`
          : `🎨 Switched to ${conf.nameEn}`
      );
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 animate-fade-in">
      {/* Backdrop - Click outside to close */}
      <div
        className="fixed inset-0 bg-plum-deep/70 backdrop-blur-sm cursor-pointer"
        onClick={() => {
          soundSynth.playTactileClick();
          haptic.vibrateLight();
          onClose();
        }}
      />
      <div className="relative z-10 w-full max-w-xl flex flex-col rounded-3xl bg-opaline-canvas dark:bg-zinc-950 border border-plum-border dark:border-white/10 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-4 sm:p-5 plum-cockpit border-b border-white/10 shrink-0 text-white">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-solar-gold/20 text-solar-gold flex items-center justify-center shrink-0 border border-solar-gold/35">
              <Palette className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-bold text-white">
                  {isAr ? 'طراز التصميم والباليت الفنية' : 'Boutique Theme Palette'}
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-solar-gold/20 text-solar-gold border border-solar-gold/35 text-[11px] font-semibold">
                  {isAr ? 'تصميم بشري فاخر' : 'De-AI Craft'}
                </span>
              </div>
              <p className="text-xs text-plum-soft/90">
                {isAr
                  ? 'اختر الطابع اللوني الفخم الذي يمنحك الراحة والتركيز التام.'
                  : 'Select an artisanal luxury palette tailored for deep visual comfort.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? 'إغلاق' : 'Close'}
            className="touch-target min-w-11 min-h-11 flex items-center justify-center p-2 rounded-full bg-white/10 text-plum-soft hover:text-white hover:bg-white/20 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Palettes Grid */}
        <div className="p-4 sm:p-5 space-y-3 max-h-[75vh] overflow-y-auto">
          {(
            [
              'obsidian_gold',
              'damascus_sand',
              'cosmic_titanium',
              'nordic_slate',
            ] as ThemePaletteId[]
          ).map((pId) => {
            const conf = PALETTE_CONFIGS[pId];
            const isSelected = palette === pId;

            return (
              <button
                key={pId}
                type="button"
                onClick={() => handleSelect(pId)}
                className={`w-full min-h-[44px] p-4 rounded-2xl text-start transition-all cursor-pointer flex items-center justify-between gap-4 ${
                  isSelected
                    ? 'bg-solar-gold-soft border border-solar-gold/35 ring-2 ring-solar-gold/30 dark:bg-solar-gold/10 dark:border-solar-gold/35'
                    : 'opaline-glass hover:border-plum-royal/30 dark:hover:border-white/20'
                }`}
              >
                <div className="flex items-center gap-3.5">
                  {/* Swatch circle */}
                  <div
                    className={`w-10 h-10 rounded-2xl bg-gradient-to-tr ${conf.bgPreview} border border-white/20 shadow-inner flex items-center justify-center shrink-0`}
                    style={{ borderColor: conf.primaryColor }}
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-full shadow-xs"
                      style={{ backgroundColor: conf.primaryColor }}
                    />
                  </div>

                  <div>
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="font-bold text-sm text-plum-deep dark:text-zinc-100">
                        {isAr ? conf.nameAr : conf.nameEn}
                      </span>
                      <span className="px-1.5 py-0.5 rounded text-[11px] font-semibold bg-plum-soft dark:bg-plum-royal/30 text-plum-royal dark:text-plum-border">
                        {conf.badge}
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-600 dark:text-zinc-400 leading-relaxed">
                      {conf.descAr}
                    </p>
                  </div>
                </div>

                <div className="shrink-0">
                  {isSelected ? (
                    <span className="w-6 h-6 rounded-full bg-emerald-jewel text-white flex items-center justify-center shadow-xs">
                      <Check className="w-3.5 h-3.5" />
                    </span>
                  ) : (
                    <span className="w-6 h-6 rounded-full border border-plum-border dark:border-zinc-600" />
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Footer */}
        <div className="p-4 sm:p-5 border-t border-plum-border dark:border-white/10 shrink-0 flex items-center justify-between bg-plum-soft/40 dark:bg-zinc-900/60">
          <div className="flex items-center gap-1.5 text-xs text-zinc-600 dark:text-zinc-400">
            <Sparkles className="w-4 h-4 text-solar-gold-ink dark:text-solar-gold" />
            <span>{isAr ? 'تُحفظ الإعدادات تلقائياً محلياً' : 'Saved instantly to device'}</span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-5 py-2 rounded-xl bg-plum-royal hover:bg-plum-deep text-white dark:bg-solar-gold dark:text-plum-deep dark:hover:bg-solar-gold/90 text-xs font-bold transition-all cursor-pointer"
          >
            {isAr ? 'تم، إغلاق' : 'Done'}
          </button>
        </div>
      </div>
    </div>
  );
};
