import React, { useState } from 'react';
import {
  X,
  Sparkles,
  Check,
  Compass,
  Edit3,
  Sliders,
  RotateCcw,
} from 'lucide-react';
import type {
  StationId,
  LifestylePersonaId,
  StationCustomOverride,
  UserState,
} from '../../types';
import { db } from '../../db/db';
import { LIFESTYLE_PERSONAS, resolveStationMetadata } from '../../utils/lifestyleEngine';
import { soundSynth } from '../../services/soundSynthesizer';
import { haptic } from '../../services/vibrationService';
import { useTranslation } from '../../i18n/LanguageContext';

import { SmartRoutineWizardModal } from './SmartRoutineWizardModal';

interface LifestyleStationCustomizerModalProps {
  isOpen: boolean;
  onClose: () => void;
  userState?: UserState;
  onRewardToast?: (msg: string) => void;
}

const PRIMARY_STATIONS: StationId[] = [
  'COMMUTE_MORNING',
  'WORK_MICRO_SPRINT',
  'GYM_ANCHOR',
  'EVENING_SPRINT',
  'RETROSPECTIVE_CHECKIN',
  'GRAND_REWARD_STATE',
];

export const LifestyleStationCustomizerModal: React.FC<LifestyleStationCustomizerModalProps> = ({
  isOpen,
  onClose,
  userState,
  onRewardToast,
}) => {
  const { language } = useTranslation();
  const isAr = language === 'ar';

  const currentPersona = userState?.settings?.lifestylePersona || 'builder_exec';
  const currentOverrides = userState?.settings?.stationCustomOverrides || {};

  const [selectedPersona, setSelectedPersona] = useState<LifestylePersonaId>(currentPersona);
  const [overrides, setOverrides] = useState<Partial<Record<StationId, StationCustomOverride>>>(currentOverrides);
  const [editingStation, setEditingStation] = useState<StationId | null>(null);
  const [isWizardOpen, setIsWizardOpen] = useState(false);

  // Form edit fields
  const [editTitle, setEditTitle] = useState('');
  const [editShortLabel, setEditShortLabel] = useState('');
  const [editSubtitle, setEditSubtitle] = useState('');

  if (!isOpen) return null;

  const handleSelectPersona = (pId: LifestylePersonaId) => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    setSelectedPersona(pId);
  };

  const handleStartEditStation = (stId: StationId) => {
    soundSynth.playTactileClick();
    const meta = resolveStationMetadata(stId, selectedPersona, overrides, isAr);
    setEditingStation(stId);
    setEditTitle(meta.titleAr);
    setEditShortLabel(meta.shortLabelAr);
    setEditSubtitle(meta.shortTime);
  };

  const handleSaveStationEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStation) return;

    soundSynth.playTactileClick();
    haptic.vibrateLight();

    setOverrides({
      ...overrides,
      [editingStation]: {
        customTitle: editTitle.trim(),
        customShortLabel: editShortLabel.trim(),
        customSubtitle: editSubtitle.trim(),
      },
    });

    setEditingStation(null);
  };

  const handleResetOverrides = () => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    setOverrides({});
  };

  const handleSaveAll = async () => {
    soundSynth.playCompletionChime();
    haptic.vibrateSprintCelebration();

    if (userState?.id) {
      await db.user_state.update(userState.id, {
        settings: {
          ...userState.settings,
          lifestylePersona: selectedPersona,
          stationCustomOverrides: overrides,
        },
      });
    }

    if (onRewardToast) {
      const persona = LIFESTYLE_PERSONAS[selectedPersona];
      onRewardToast(
        isAr
          ? `✨ تم تفعيل نمط: ${persona.titleAr} وتحديث مصفوفة محطاتك اليومية!`
          : `✨ Activated ${persona.titleEn} lifestyle routine!`
      );
    }

    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isAr ? 'نمط الحياة وتخصيص محطات اليوم' : 'Lifestyle Flow & Station Blueprint'}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 animate-fade-in"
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
      <div className="relative z-10 w-full max-w-3xl max-h-[92dvh] flex flex-col rounded-[28px] bg-opaline-canvas dark:bg-zinc-950 border border-plum-border/80 dark:border-white/10 overflow-hidden shadow-2xl animate-scale-in">
        {/* Header */}
        <div className="flex items-center justify-between p-4 sm:p-5 plum-cockpit border-0 border-b border-solar-gold/25 shrink-0 text-white">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-solar-gold/20 text-solar-gold flex items-center justify-center shadow-inner shrink-0 border border-solar-gold/35">
              <Compass className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-lg font-bold text-white">
                  {isAr ? 'نمط الحياة وتخصيص محطات اليوم' : 'Lifestyle Flow & Station Blueprint'}
                </h2>
                <span className="px-2.5 py-0.5 rounded-full bg-solar-gold/20 text-solar-gold-soft border border-solar-gold/35 text-[11px] font-bold">
                  {isAr ? 'يناسب جميع الحالات' : 'All Lifestyles'}
                </span>
              </div>
              <p className="text-xs text-white/75">
                {isAr
                  ? 'سواء كنت طالباً، باحثاً، مستقلاً، أو تُنظم شؤون بيتك بلا وظيفة رسمية؛ النظام يتكيف معك بالكامل.'
                  : 'Tailor your daily flow whether you are a student, freelancer, homemaker, or builder.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? 'إغلاق' : 'Close'}
            className="touch-target w-11 h-11 rounded-full bg-white/10 text-white/80 hover:text-white hover:bg-white/20 flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-5 flex-1">
          {/* Smart Wizard Quick Launch Banner */}
          <div className="p-4 rounded-2xl bg-solar-gold-soft dark:bg-solar-gold/15 border border-solar-gold/30 dark:border-solar-gold/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-solar-gold/20 text-solar-gold-ink dark:text-solar-gold flex items-center justify-center shrink-0">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-xs sm:text-sm font-bold text-plum-deep dark:text-white">
                  {isAr ? 'المُعالج الذكي لبناء الروتين وحساب المواعيد 🧭' : 'Interactive Routine Wizard'}
                </h3>
                <p className="text-[11px] text-plum-deep/80 dark:text-zinc-300 mt-0.5">
                  {isAr
                    ? 'يسألك عن طبيعة عملك، مدة المواصلات، إعداد الطعام، والرياضة، ويقترح جدولاً متناسقاً مع الفجر!'
                    : 'Asks about work, commute, cooking, and workout, suggesting ideal wake-up time.'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsWizardOpen(true)}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-solar-gold hover:bg-solar-gold/90 active:scale-95 text-plum-deep text-xs font-bold shadow-sm transition-all cursor-pointer shrink-0"
            >
              {isAr ? 'بدء الاستبيان الذكي 🚀' : 'Start Wizard 🚀'}
            </button>
          </div>

          {/* Lifestyle Personas Selection */}
          <div className="space-y-2.5">
            <label className="text-xs font-bold uppercase text-zinc-600 dark:text-zinc-400 font-mono block">
              {isAr ? '1. أو اختر نمط حياتك الأساسي مباشرة:' : '1. Or Select Your Lifestyle Persona:'}
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {(
                [
                  'builder_exec',
                  'homemaker_family',
                  'remote_teacher_flexible',
                  'dedicated_learner',
                  'seeker_nonworking',
                  'freelancer_creator',
                  'academic_student',
                  'sharia_seeker',
                  'custom',
                ] as LifestylePersonaId[]
              ).map((pId) => {
                const persona = LIFESTYLE_PERSONAS[pId];
                const isSelected = selectedPersona === pId;

                return (
                  <button
                    key={pId}
                    type="button"
                    onClick={() => handleSelectPersona(pId)}
                    className={`p-3.5 rounded-2xl text-start transition-all cursor-pointer flex flex-col justify-between ${
                      isSelected
                        ? 'bg-plum-soft dark:bg-plum-royal/35 border border-plum-royal/45 dark:border-solar-gold/45 text-plum-deep dark:text-zinc-100 ring-2 ring-plum-royal/20 dark:ring-solar-gold/25'
                        : 'opaline-glass text-plum-deep/85 dark:text-zinc-300 hover:border-plum-royal/40 dark:hover:border-solar-gold/35'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-1 mb-1">
                        <div className="flex items-center gap-1.5 font-bold text-xs">
                          <span className="text-base">{persona.avatarEmoji}</span>
                          <span>{isAr ? persona.titleAr : persona.titleEn}</span>
                        </div>
                        {isSelected && (
                          <span className="w-5 h-5 rounded-full bg-emerald-jewel text-white flex items-center justify-center shrink-0">
                            <Check className="w-3 h-3" />
                          </span>
                        )}
                      </div>

                      <span className="inline-block px-2 py-0.5 rounded-md text-[11px] font-bold bg-white/80 dark:bg-zinc-800 text-plum-deep/80 dark:text-zinc-300 border border-plum-border/60 dark:border-white/10 mb-1.5">
                        {persona.badge}
                      </span>

                      <p className="text-[11px] text-zinc-600 dark:text-zinc-400 leading-relaxed line-clamp-2">
                        {isAr ? persona.subtitleAr : persona.subtitleEn}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Station Blueprint Preview & Custom Overrides */}
          <div className="space-y-3 pt-3 border-t border-plum-border dark:border-white/10">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div>
                <label className="text-xs font-bold uppercase text-zinc-600 dark:text-zinc-400 font-mono block">
                  {isAr ? '2. محطات يومك وفق هذا النمط (يمكنك تخصيص وتعديل أي محطة):' : '2. Your Daily Stations (Click to customize any title):'}
                </label>
                <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  {isAr ? 'اضغط على زر القلم بجانب أي محطة لتغيير اسمها بما يلائمك.' : 'Click edit to rename any station.'}
                </span>
              </div>

              {Object.keys(overrides).length > 0 && (
                <button
                  type="button"
                  onClick={handleResetOverrides}
                  className="touch-target-y flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-plum-soft dark:bg-zinc-800 text-plum-deep dark:text-zinc-300 hover:bg-plum-border/70 dark:hover:bg-zinc-700 text-[11px] font-bold cursor-pointer transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{isAr ? 'استعادة الافتراضي' : 'Reset Custom'}</span>
                </button>
              )}
            </div>

            {/* Stations List */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {PRIMARY_STATIONS.map((stId, index) => {
                const meta = resolveStationMetadata(stId, selectedPersona, overrides, isAr);
                const Icon = meta.icon;
                const isOverridden = Boolean(overrides[stId]);

                return (
                  <div
                    key={stId}
                    className={`p-3 rounded-2xl text-xs flex items-center justify-between gap-2 transition-all ${
                      isOverridden
                        ? 'bg-solar-gold-soft dark:bg-solar-gold/15 border border-solar-gold/35 dark:border-solar-gold/40'
                        : 'opaline-glass'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-plum-soft dark:bg-plum-royal/30 text-plum-royal dark:text-solar-gold flex items-center justify-center shrink-0">
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono tabular-nums text-[11px] text-zinc-500 dark:text-zinc-400 font-bold">#{index + 1}</span>
                          <span className="font-bold text-plum-deep dark:text-zinc-100 truncate">
                            {meta.titleAr}
                          </span>
                        </div>
                        <span className="text-[11px] text-zinc-500 dark:text-zinc-400 font-mono tabular-nums block truncate">
                          [{meta.shortLabelAr}] • {meta.shortTime}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleStartEditStation(stId)}
                      className="touch-target w-10 h-10 rounded-xl bg-plum-soft dark:bg-zinc-800 hover:bg-plum-border/70 dark:hover:bg-zinc-700 text-plum-deep dark:text-zinc-300 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                      title={isAr ? 'تعديل اسم المحطة' : 'Edit station name'}
                      aria-label={isAr ? 'تعديل اسم المحطة' : 'Edit station name'}
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Inline Station Edit Modal / Box */}
            {editingStation && (
              <form
                onSubmit={handleSaveStationEdit}
                className="p-4 rounded-2xl bg-solar-gold-soft/90 dark:bg-solar-gold/15 border border-solar-gold/40 dark:border-solar-gold/45 shadow-lg space-y-3 animate-fade-in"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-bold text-solar-gold-ink dark:text-solar-gold">
                    <Sliders className="w-4 h-4 text-solar-gold-ink dark:text-solar-gold" />
                    <span>{isAr ? 'تخصيص بيانات المحطة يدوياً:' : 'Customize Station Name:'}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditingStation(null)}
                    aria-label={isAr ? 'إغلاق' : 'Close'}
                    className="touch-target w-9 h-9 rounded-full flex items-center justify-center text-zinc-500 hover:text-plum-deep dark:hover:text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                  <div>
                    <label className="text-[11px] font-bold text-solar-gold-ink dark:text-solar-gold block mb-1">
                      {isAr ? 'الاسم الكامل للمحطة:' : 'Full Station Title:'}
                    </label>
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="w-full p-2.5 rounded-xl bg-white dark:bg-zinc-900 border border-plum-border dark:border-white/15 text-plum-deep dark:text-zinc-100 font-bold"
                      required
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-solar-gold-ink dark:text-solar-gold block mb-1">
                      {isAr ? 'الاسم المختصر (لشريط الموبايل):' : 'Short Mobile Label:'}
                    </label>
                    <input
                      type="text"
                      value={editShortLabel}
                      onChange={(e) => setEditShortLabel(e.target.value)}
                      className="w-full p-2.5 rounded-xl bg-white dark:bg-zinc-900 border border-plum-border dark:border-white/15 text-plum-deep dark:text-zinc-100 font-bold"
                      required
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-solar-gold-ink dark:text-solar-gold block mb-1">
                      {isAr ? 'التوقيت أو الوصف الفرعي:' : 'Subtitle / Timing:'}
                    </label>
                    <input
                      type="text"
                      value={editSubtitle}
                      onChange={(e) => setEditSubtitle(e.target.value)}
                      className="w-full p-2.5 rounded-xl bg-white dark:bg-zinc-900 border border-plum-border dark:border-white/15 text-plum-deep dark:text-zinc-100"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setEditingStation(null)}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-plum-soft dark:bg-zinc-800 text-plum-deep dark:text-zinc-300 text-xs font-bold cursor-pointer"
                  >
                    {isAr ? 'إلغاء' : 'Cancel'}
                  </button>
                  <button
                    type="submit"
                    className="min-h-[44px] px-5 py-2 rounded-xl bg-emerald-jewel hover:bg-emerald-jewel/90 text-white text-xs font-bold shadow-xs cursor-pointer"
                  >
                    {isAr ? 'تطبيق التعديل ✔' : 'Apply'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-4 sm:p-5 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-plum-border dark:border-white/10 shrink-0 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 sm:gap-2 bg-white/90 dark:bg-zinc-900/90">
          <div className="flex items-center gap-1.5 text-xs text-zinc-600 dark:text-zinc-400">
            <Sparkles className="w-4 h-4 text-emerald-jewel dark:text-solar-gold shrink-0" />
            <span className="text-[11px] sm:text-xs">{isAr ? 'تنعكس التسميات فوراً على كامل التطبيق' : 'Instantly updates your navigation'}</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 sm:flex-initial min-h-[44px] px-4 py-2 rounded-xl bg-plum-soft hover:bg-plum-border/70 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-plum-deep dark:text-zinc-200 text-xs font-bold transition-colors cursor-pointer"
            >
              {isAr ? 'إلغاء' : 'Cancel'}
            </button>
            <button
              type="button"
              onClick={handleSaveAll}
              className="flex-1 sm:flex-initial min-h-[44px] flex items-center justify-center gap-1.5 px-5 py-2 rounded-xl bg-emerald-jewel hover:bg-emerald-jewel/90 text-white text-xs font-bold shadow-md transition-all active:scale-95 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>{isAr ? 'اعتماد وحفظ النمط' : 'Apply Persona'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Interactive Smart Routine Wizard Modal */}
      <SmartRoutineWizardModal
        isOpen={isWizardOpen}
        onClose={() => setIsWizardOpen(false)}
        userState={userState}
        onRewardToast={onRewardToast}
      />
    </div>
  );
};
