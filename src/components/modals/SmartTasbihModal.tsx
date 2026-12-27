import React, { useState, useEffect } from 'react';
import {
  X,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
  Vibrate,
  ScrollText,
  Zap,
  Plus,
  Hand,
  Globe,
  Lock,
  Trash2,
  ShieldCheck,
} from 'lucide-react';
import { soundSynth } from '../../services/soundSynthesizer';
import { haptic } from '../../services/vibrationService';
import { useTranslation } from '../../i18n/LanguageContext';
import { PageScreen } from '../../ui/PageScreen';
import {
  TASBIH_PRESETS,
  type TasbihPresetId,
  type TasbihCategory,
  checkIsFridaySalawatWindow,
  updateDailyTasbihProgress,
  recordTasbihTap,
  getActiveTasbihSession,
  resetTasbihSession,
  getAllTasbihPresets,
  saveCustomDhikr,
  deleteCustomDhikr,
  getCommunityPendingDhikrs,
  approveCommunityDhikr,
  rejectCommunityDhikr,
  getYesterdayTasbihSummary,
} from '../../utils/tasbihEngine';
import { authService } from '../../services/authService';
import type { UserState, CustomDhikrItem } from '../../types';

export type TasbihMode = TasbihPresetId | string;

interface SmartTasbihModalProps {
  isOpen: boolean;
  onClose: () => void;
  onRewardToast?: (message: string) => void;
  defaultMode?: TasbihPresetId;
  userState?: UserState;
}

export const SmartTasbihModal: React.FC<SmartTasbihModalProps> = ({
  isOpen,
  onClose,
  onRewardToast,
  defaultMode = 'tahlil_100',
  userState,
}) => {
  const { language } = useTranslation();
  const isAr = language === 'ar';

  const [allPresets, setAllPresets] = useState(() => getAllTasbihPresets());
  const [activeCategory, setActiveCategory] = useState<TasbihCategory>('daily_core');
  const [activeMode, setActiveMode] = useState<string>(defaultMode);
  const [useAlternativeFormula, setUseAlternativeFormula] = useState(false);
  const [customTarget, setCustomTarget] = useState<number | null>(null);
  const [stageIndex, setStageIndex] = useState(0);
  const [count, setCount] = useState(0);
  const [totalCompletedCycles, setTotalCompletedCycles] = useState(() => {
    return Number(localStorage.getItem('midmar_tasbih_cycles') || '0');
  });
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [hapticEnabled, setHapticEnabled] = useState(true);
  const [isPressing, setIsPressing] = useState(false);

  // Blind Full-Screen Tap Mode
  const [isBlindTapMode, setIsBlindTapMode] = useState(false);

  // Custom Dhikr Builder Modal State
  const [isAddCustomOpen, setIsAddCustomOpen] = useState(false);
  const [newDhikrText, setNewDhikrText] = useState('');
  const [newDhikrTarget, setNewDhikrTarget] = useState<number>(100);
  const [newDhikrIsPublic, setNewDhikrIsPublic] = useState(false);

  // Admin Community Moderation State
  const [pendingCommunityList, setPendingCommunityList] = useState<CustomDhikrItem[]>(() =>
    getCommunityPendingDhikrs()
  );
  const session = authService.getSession();
  const isAdmin = Boolean(session?.isOwner);

  // In-progress session continuation prompt & Yesterday achievements banner
  const [inProgressPrompt, setInProgressPrompt] = useState<{ count: number; stageIndex: number } | null>(null);
  const [yesterdaySummary, setYesterdaySummary] = useState<string | null>(null);

  // Check Friday Salawat window
  const prayerLoc = userState?.settings?.prayerLocation;
  const fridayStatus = checkIsFridaySalawatWindow(new Date(), prayerLoc);

  // Synchronize and restore active count when opened
  useEffect(() => {
    if (isOpen) {
      getYesterdayTasbihSummary().then((res) => {
        if (res.hasData) setYesterdaySummary(res.summaryTextAr);
      });

      const merged = getAllTasbihPresets();
      setAllPresets(merged);
      const mode = defaultMode || (fridayStatus.isWindow ? 'salawat_ibrahimiyyah' : 'tahlil_100');
      setActiveMode(mode);
      setActiveCategory(merged[mode]?.category || 'daily_core');
      setCustomTarget(null);
      setUseAlternativeFormula(false);

      // Restore active saved session for this mode: prompt user to continue or restart!
      getActiveTasbihSession(mode).then((saved) => {
        if (saved && !saved.completed && saved.count > 0) {
          setCount(saved.count);
          setStageIndex(saved.stageIndex);
          setInProgressPrompt({ count: saved.count, stageIndex: saved.stageIndex });
        } else {
          setCount(0);
          setStageIndex(0);
          setInProgressPrompt(null);
        }
      });
    }
  }, [isOpen, defaultMode]);

  const fallbackStage = { id: 'default', text: 'سبحان الله وبحمده', target: 33, virtueAr: '' };
  const currentPreset = allPresets[activeMode] || allPresets.tahlil_100 || TASBIH_PRESETS.tahlil_100;
  const stages = Array.isArray(currentPreset?.stages) && currentPreset.stages.length > 0 ? currentPreset.stages : [fallbackStage];
  const currentStage = stages[stageIndex] || stages[0] || fallbackStage;
  const target = customTarget !== null ? customTarget : (currentStage.target ?? 33);
  const isTargetMode = target > 0;
  const progressPercent = isTargetMode ? Math.min(100, Math.round((count / target) * 100)) : 100;

  // Active Dhikr Display Text (support formula toggle e.g. for Salawat)
  const displayedText =
    activeMode === 'salawat_ibrahimiyyah' && useAlternativeFormula && currentPreset.alternativeText
      ? currentPreset.alternativeText
      : currentStage.text;

  // Haptic & Sound Trigger on Tap
  const handleTap = async () => {
    setIsPressing(true);
    setTimeout(() => setIsPressing(false), 120);

    if (soundEnabled) {
      soundSynth.playTactileClick();
    }
    if (hapticEnabled) {
      haptic.vibrateLight();
    }

    const nextCount = count + 1;
    const isMultiStage = stages.length > 1;

    // 1. Multi-stage Presets (e.g. Khitam Salah: 33 SubhanAllah -> 33 Alhamdulillah -> 33 Allahu Akbar)
    if (isMultiStage) {
      // If current stage was already completed (e.g. count >= target) and user taps again:
      if (count >= target) {
        if (stageIndex < stages.length - 1) {
          // Advance to next stage smoothly with 1
          const nextStage = stageIndex + 1;
          setStageIndex(nextStage);
          setCount(1);
          soundSynth.playStreakMilestoneChime();
          haptic.vibrateLight();
          recordTasbihTap(activeMode, nextStage, 1, stages[nextStage]?.target || 33);
        } else {
          // Completed all stages in multi-stage preset!
          soundSynth.playCompletionChime();
          haptic.vibrateSprintCelebration();
          const nextCycles = totalCompletedCycles + 1;
          setTotalCompletedCycles(nextCycles);
          localStorage.setItem('midmar_tasbih_cycles', String(nextCycles));
          const res = await updateDailyTasbihProgress(activeMode, target * stages.length, target);
          if (onRewardToast) {
            onRewardToast(
              res.message ||
                (isAr
                  ? `✨ تقبل الله طاعتك! أتممت ذكر ${currentPreset.titleAr} (+${currentPreset.pointsReward} XP)`
                  : `✨ Dhikr completed: ${currentPreset.titleEn} (+${currentPreset.pointsReward} XP)`)
            );
          }
          setStageIndex(0);
          setCount(0);
          recordTasbihTap(activeMode, 0, 0, target);
        }
        return;
      }

      // Counting up towards target within current stage
      setCount(nextCount);
      recordTasbihTap(activeMode, stageIndex, nextCount, target);

      if (nextCount === target) {
        // Reached target (e.g. 33)! Display 33 proudly with milestone celebration
        soundSynth.playStreakMilestoneChime();
        haptic.vibrateWorkDone();
      }
      return;
    }

    // 2. Single-Stage & Free Presets:
    // When user hits target exactly (e.g. 33)
    if (isTargetMode && nextCount === target) {
      setCount(target);
      soundSynth.playCompletionChime();
      haptic.vibrateSprintCelebration();
      const nextCycles = totalCompletedCycles + 1;
      setTotalCompletedCycles(nextCycles);
      localStorage.setItem('midmar_tasbih_cycles', String(nextCycles));

      const res = await updateDailyTasbihProgress(activeMode, nextCount, target);
      recordTasbihTap(activeMode, 0, target, target);

      if (onRewardToast) {
        onRewardToast(
          res.message ||
            (isAr
              ? `✨ أتممت هدف الـ ${target}! يمكنك الاستمرار بالزيادة أو بدء دورة جديدة (+${currentPreset.pointsReward} XP)`
              : `✨ Reached goal of ${target}! You can keep going or start a new cycle.`)
        );
      }
      return;
    }

    // User is continuing beyond target (زيادة: 34, 35, 36...) OR counting before target
    setCount(nextCount);
    recordTasbihTap(activeMode, stageIndex, nextCount, target);

    // If counting beyond target, celebrate every multiple (e.g. 66, 99)
    if (isTargetMode && nextCount > target && nextCount % target === 0) {
      soundSynth.playStreakMilestoneChime();
      haptic.vibrateWorkDone();
      const nextCycles = totalCompletedCycles + 1;
      setTotalCompletedCycles(nextCycles);
      localStorage.setItem('midmar_tasbih_cycles', String(nextCycles));
    }
  };

  const handleReset = async () => {
    if (soundEnabled) soundSynth.playTactileClick();
    if (hapticEnabled) haptic.vibrateLight();
    setCount(0);
    setStageIndex(0);
    await resetTasbihSession(activeMode);
  };

  const handleSwitchMode = (mode: string) => {
    if (soundEnabled) soundSynth.playTactileClick();
    setActiveMode(mode);
    setActiveCategory(allPresets[mode]?.category || 'daily_core');
    setCustomTarget(null);
    setUseAlternativeFormula(false);
    getActiveTasbihSession(mode).then((saved) => {
      if (saved && !saved.completed && saved.count > 0) {
        setCount(saved.count);
        setStageIndex(saved.stageIndex);
        setInProgressPrompt({ count: saved.count, stageIndex: saved.stageIndex });
      } else {
        setCount(0);
        setStageIndex(0);
        setInProgressPrompt(null);
      }
    });
  };

  const handleCreateCustomDhikr = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDhikrText.trim()) return;

    soundSynth.playCompletionChime();
    haptic.vibrateSprintCelebration();

    const created = saveCustomDhikr({
      titleAr: newDhikrText.trim(),
      targetCount: Number(newDhikrTarget) || 100,
      category: 'custom',
      isPublicProposal: newDhikrIsPublic,
      authorName: session?.displayName || session?.username || 'أحمد',
    });

    const updated = getAllTasbihPresets();
    setAllPresets(updated);
    setActiveCategory('custom');
    setActiveMode(created.id);
    setIsAddCustomOpen(false);
    setNewDhikrText('');
    setNewDhikrTarget(100);

    if (newDhikrIsPublic) {
      setPendingCommunityList(getCommunityPendingDhikrs());
      onRewardToast?.(
        isAr
          ? '✨ تم حفظ الورد، ورُفع كطلب مجتمعي لمراجعته واعتماده للجميع!'
          : 'Custom dhikr saved and submitted for global review!'
      );
    } else {
      onRewardToast?.(
        isAr ? '🌸 تم حفظ وردك الشخصي بنجاح!' : 'Personal dhikr saved successfully!'
      );
    }
  };

  const handleDeleteCustom = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    deleteCustomDhikr(id);
    const updated = getAllTasbihPresets();
    setAllPresets(updated);
    setActiveMode('tahlil_100');
    setActiveCategory('daily_core');
  };

  const handleApprove = (id: string) => {
    approveCommunityDhikr(id);
    setPendingCommunityList(getCommunityPendingDhikrs());
    setAllPresets(getAllTasbihPresets());
    soundSynth.playCompletionChime();
    haptic.vibrateSprintCelebration();
    onRewardToast?.(isAr ? '✅ تم اعتماد الذكر ونشره لجميع المستخدمين!' : 'Approved globally!');
  };

  const handleReject = (id: string) => {
    rejectCommunityDhikr(id);
    setPendingCommunityList(getCommunityPendingDhikrs());
    setAllPresets(getAllTasbihPresets());
    soundSynth.playWarningSound();
    haptic.vibrateWarning();
    onRewardToast?.(isAr ? '❌ تم رفض المقترح واقتصاره على صاحبه فقط.' : 'Proposal rejected.');
  };

  // Keyboard Space / Enter support
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && (e.target as HTMLElement)?.tagName !== 'INPUT') {
        e.preventDefault();
        handleTap();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, count, stageIndex, activeMode, soundEnabled, hapticEnabled]);

  if (!isOpen) return null;

  // SVG Circle Progress Math
  const radius = 105;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = isTargetMode
    ? circumference - (progressPercent / 100) * circumference
    : 0;

  // Filter presets by active category
  const categoryPresets = Object.keys(allPresets).filter(
    (key) => allPresets[key]?.category === activeCategory
  );

  return (
    <PageScreen
      isOpen={isOpen}
      onClose={onClose}
      pageId="smart-tasbih"
      tone="sanctuary"
      title={isAr ? currentPreset.titleAr : currentPreset.titleEn}
      subtitle={
        stages.length > 1
          ? isAr
            ? `المرحلة ${stageIndex + 1} من ${stages.length}`
            : `Stage ${stageIndex + 1} of ${stages.length}`
          : currentPreset.badgeAr
      }
      icon={currentPreset.icon}
      desktopMaxWidthClassName="max-w-xl"
      contentClassName="p-0"
      headerActions={
        <button
          type="button"
          onClick={() => {
            soundSynth.playTactileClick();
            haptic.vibrateLight();
            setIsBlindTapMode(true);
          }}
          aria-label="نمط النقرة العمياء للشاشة بالكامل"
          title="نمط النقرة العمياء للشاشة بالكامل"
          className="w-11 h-11 rounded-full bg-white/10 hover:bg-white/18 border border-white/15 text-solar-gold-soft flex items-center justify-center transition-colors cursor-pointer"
        >
          <Hand className="w-4 h-4" />
        </button>
      }
      footer={
        <div className="space-y-2.5">
          <div className="flex items-center justify-between text-xs text-white/80">
            <div className="flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-solar-gold" />
              <span>
                {isAr ? 'دورات اليوم:' : 'Today cycles:'}{' '}
                <strong className="text-white font-mono tabular-nums">
                  {totalCompletedCycles}
                </strong>
              </span>
            </div>

            {stages.length > 1 && (
              <div className="flex items-center gap-1">
                {stages.map((_, idx) => (
                  <div
                    key={idx}
                    className={`h-2 rounded-full transition-all ${
                      idx === stageIndex
                        ? 'w-5 bg-solar-gold'
                        : idx < stageIndex
                        ? 'w-2 bg-emerald-400'
                        : 'w-2 bg-white/20'
                    }`}
                  />
                ))}
              </div>
            )}

            <span className="font-mono font-bold tabular-nums text-emerald-mist">
              {isTargetMode ? `${count} / ${target}` : `${count}`}
            </span>
          </div>

          <button
            type="button"
            onClick={handleTap}
            className="w-full min-h-[56px] px-4 py-3 rounded-2xl bg-emerald-jewel hover:bg-emerald-jewel/90 active:scale-[0.98] text-white font-bold text-base flex items-center justify-center gap-2 cursor-pointer transition-all shadow-md select-none touch-manipulation"
          >
            <span>{isAr ? '+1 تسبيحة' : '+1 Tasbih'}</span>
            {isTargetMode && (
              <span className="font-mono text-sm tabular-nums text-emerald-mist">
                ({count}/{target})
              </span>
            )}
          </button>
        </div>
      }
    >
      <div
        className="relative overflow-x-clip p-3.5 sm:p-5 flex flex-col justify-between gap-2.5"
        style={{
          backgroundImage:
            'radial-gradient(65% 42% at 50% 48%, rgba(18, 110, 85, 0.24) 0%, rgba(212, 155, 53, 0.06) 46%, transparent 74%)',
        }}
      >
        {/* Quick Audio / Haptic / Reset Controls Strip */}
        <div className="w-full flex items-center justify-between gap-2 z-10 shrink-0">
          <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-emerald-jewel/30 text-emerald-mist border border-emerald-400/30 truncate">
            {currentPreset.badgeAr}
          </span>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* Sound Toggle */}
            <button
              type="button"
              onClick={() => setSoundEnabled((prev) => !prev)}
              aria-label={soundEnabled ? 'كتم الصوت' : 'تشغيل الصوت'}
              className={`min-w-11 min-h-11 flex items-center justify-center p-2 rounded-xl border transition-all cursor-pointer ${
                soundEnabled
                  ? 'bg-plum-royal/70 text-emerald-mist border-emerald-400/40'
                  : 'bg-plum-royal/30 text-white/60 border-white/10'
              }`}
              title={soundEnabled ? 'كتم الصوت' : 'تشغيل الصوت'}
            >
              {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>

            {/* Haptic Toggle */}
            <button
              type="button"
              onClick={() => setHapticEnabled((prev) => !prev)}
              aria-label={hapticEnabled ? 'تعطيل الاهتزاز' : 'تفعيل الاهتزاز'}
              className={`min-w-11 min-h-11 flex items-center justify-center p-2 rounded-xl border transition-all cursor-pointer ${
                hapticEnabled
                  ? 'bg-plum-royal/70 text-solar-gold border-solar-gold/40'
                  : 'bg-plum-royal/30 text-white/60 border-white/10'
              }`}
              title={hapticEnabled ? 'تعطيل الاهتزاز' : 'تفعيل الاهتزاز'}
            >
              <Vibrate className="w-4 h-4" />
            </button>

            {/* Reset Button */}
            <button
              type="button"
              onClick={handleReset}
              aria-label="تصفير العداد"
              className="min-w-11 min-h-11 flex items-center justify-center p-2 rounded-xl bg-plum-royal/70 hover:bg-plum-royal text-white/85 border border-white/10 transition-all cursor-pointer"
              title="تصفير العداد"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Admin Community Dhikr Moderation Card (For Ahmad) */}
        {isAdmin && pendingCommunityList.length > 0 && (
          <div className="w-full p-2.5 rounded-2xl bg-plum-royal/50 border border-solar-gold/40 space-y-2 z-10 animate-fade-in shadow-md">
            <div className="flex items-center justify-between text-xs font-bold text-solar-gold-soft">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-solar-gold" />
                <span>طلبات الأوراد المجتمعية قيد المراجعة ({pendingCommunityList.length})</span>
              </span>
              <span className="text-[11px] text-solar-gold font-mono">لوحة تحكم المدير</span>
            </div>
            <div className="space-y-1.5 max-h-40 overflow-y-auto">
              {pendingCommunityList.map((item) => (
                <div
                  key={item.id}
                  className="p-2 rounded-xl bg-plum-night/90 border border-white/10 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-white truncate">{item.titleAr}</p>
                    <p className="text-[11px] text-white/70">
                      بواسطة: {item.authorName} • الهدف: {item.targetCount}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleApprove(item.id)}
                      className="min-h-11 px-3 py-1.5 rounded-xl bg-emerald-jewel hover:bg-emerald-jewel/90 text-white font-bold text-[11px] cursor-pointer"
                    >
                      اعتماد للجميع ✅
                    </button>
                    <button
                      type="button"
                      onClick={() => handleReject(item.id)}
                      className="min-h-11 px-3 py-1.5 rounded-xl bg-plum-royal/60 hover:bg-rose-950 text-white/80 hover:text-rose-200 border border-white/10 font-bold text-[11px] cursor-pointer inline-flex items-center gap-1"
                    >
                      <span>رفض</span>
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Friday Salawat Season Celebration Banner */}
        {fridayStatus.isWindow && (
          <div className="w-full mt-1 p-2.5 rounded-2xl bg-plum-royal/60 border border-solar-gold/40 flex items-center justify-between gap-2 z-10 animate-fade-in shadow-lg">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-lg">🕌</span>
              <div className="min-w-0">
                <span className="text-xs font-bold text-solar-gold-soft block truncate">
                  {fridayStatus.titleAr}
                </span>
                <span className="text-[11px] text-white/75 block truncate">
                  {fridayStatus.descriptionAr}
                </span>
              </div>
            </div>
            {activeMode !== 'salawat_ibrahimiyyah' && (
              <button
                type="button"
                onClick={() => handleSwitchMode('salawat_ibrahimiyyah')}
                className="min-h-11 px-3 py-1.5 rounded-xl bg-solar-gold hover:bg-solar-gold/90 text-plum-deep text-[11px] font-bold shrink-0 transition-transform active:scale-95 cursor-pointer shadow-sm"
              >
                {isAr ? 'الورد الإبراهيمي 🌸' : 'Salawat'}
              </button>
            )}
          </div>
        )}

        {/* Yesterday Achievements Banner */}
        {yesterdaySummary && (
          <div className="w-full p-2.5 rounded-2xl bg-plum-royal/55 border border-white/15 text-white text-xs flex items-center justify-between gap-2 z-10 animate-fade-in shadow-sm">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-base shrink-0">🌟</span>
              <span className="text-[11px] font-medium truncate">
                {yesterdaySummary} • <span className="font-bold text-solar-gold-soft">{isAr ? 'مسجل في إنجازاتك' : 'Saved in history'}</span>
              </span>
            </div>
            <button
              type="button"
              onClick={() => setYesterdaySummary(null)}
              aria-label={isAr ? 'إغلاق' : 'Close'}
              className="min-w-11 min-h-11 shrink-0 flex items-center justify-center rounded-xl text-white/70 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* In-Progress Session Continuation vs Restart Prompt Banner */}
        {inProgressPrompt && (
          <div className="w-full p-2.5 rounded-2xl bg-plum-royal/65 border border-solar-gold/40 flex items-center justify-between gap-2 flex-wrap z-10 animate-fade-in shadow-md">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-base shrink-0">⏸️</span>
              <span className="text-[11px] font-bold text-solar-gold-soft truncate">
                {isAr
                  ? `جلسة متوقفة عند (${inProgressPrompt.count}) تسبيحة:`
                  : `Paused at (${inProgressPrompt.count}) taps:`}
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  soundSynth.playTactileClick();
                  haptic.vibrateLight();
                  setInProgressPrompt(null);
                }}
                className="min-h-11 px-3 py-1.5 rounded-xl bg-emerald-jewel hover:bg-emerald-jewel/90 text-white font-bold text-[11px] flex items-center gap-1 cursor-pointer active:scale-95 shadow-xs"
              >
                <span>{isAr ? `استمرار من ${inProgressPrompt.count} ⏩` : 'Continue'}</span>
              </button>
              <button
                type="button"
                onClick={async () => {
                  soundSynth.playTactileClick();
                  haptic.vibrateLight();
                  setCount(0);
                  setStageIndex(0);
                  setInProgressPrompt(null);
                  await resetTasbihSession(activeMode);
                }}
                className="min-h-11 px-3 py-1.5 rounded-xl bg-plum-night/80 hover:bg-plum-royal text-white/85 border border-white/10 font-bold text-[11px] cursor-pointer"
              >
                <span>{isAr ? 'إعادة من 0 🔄' : 'Reset'}</span>
              </button>
            </div>
          </div>
        )}

        {/* Category Tabs: Daily Core / Prayer / Treasures / Custom */}
        <div className="w-full flex items-center justify-center gap-1 p-1 bg-plum-night/75 rounded-2xl border border-white/10 z-10 mt-1 shrink-0 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => setActiveCategory('daily_core')}
            className={`flex-1 min-h-11 py-2 px-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer text-center whitespace-nowrap ${
              activeCategory === 'daily_core'
                ? 'bg-emerald-jewel text-white shadow-sm'
                : 'text-white/70 hover:text-white'
            }`}
          >
            🌟 {isAr ? 'أوراد اليوم' : 'Daily'}
          </button>
          <button
            type="button"
            onClick={() => setActiveCategory('prayer_adhkar')}
            className={`flex-1 min-h-11 py-2 px-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer text-center whitespace-nowrap ${
              activeCategory === 'prayer_adhkar'
                ? 'bg-emerald-jewel text-white shadow-sm'
                : 'text-white/70 hover:text-white'
            }`}
          >
            🕌 {isAr ? 'الصلوات' : 'Prayer'}
          </button>
          <button
            type="button"
            onClick={() => setActiveCategory('treasures')}
            className={`flex-1 min-h-11 py-2 px-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer text-center whitespace-nowrap ${
              activeCategory === 'treasures'
                ? 'bg-emerald-jewel text-white shadow-sm'
                : 'text-white/70 hover:text-white'
            }`}
          >
            📿 {isAr ? 'الكنوز' : 'Treasures'}
          </button>
          <button
            type="button"
            onClick={() => setActiveCategory('custom')}
            className={`flex-1 min-h-11 py-2 px-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer text-center whitespace-nowrap ${
              activeCategory === 'custom'
                ? 'bg-solar-gold text-plum-deep shadow-sm'
                : 'text-white/70 hover:text-white'
            }`}
          >
            🌸 {isAr ? 'أوراد خاصة' : 'Custom'}
          </button>
        </div>

        {/* Preset Selector Pill Strip */}
        <div className="w-full overflow-x-auto py-1 flex items-center gap-1.5 no-scrollbar z-10 shrink-0">
          {categoryPresets.map((modeKey) => {
            const preset = allPresets[modeKey];
            if (!preset) return null;
            const isActive = activeMode === modeKey;
            const isCustomItem = modeKey.startsWith('custom_dhikr_');
            return (
              <div key={modeKey} className="flex items-center gap-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => handleSwitchMode(modeKey)}
                  className={`min-h-11 px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all flex items-center gap-1.5 cursor-pointer border ${
                    isActive
                      ? 'bg-emerald-jewel/35 text-emerald-mist border-emerald-400/60 shadow-xs'
                      : 'bg-plum-royal/40 text-white/75 border-white/10 hover:border-white/25 hover:text-white'
                  }`}
                >
                  <span>{preset.icon}</span>
                  <span>{isAr ? preset.titleAr : preset.titleEn}</span>
                </button>
                {isCustomItem && (
                  <button
                    type="button"
                    onClick={(e) => handleDeleteCustom(modeKey, e)}
                    className="min-w-11 min-h-11 flex items-center justify-center text-white/65 hover:text-rose-300 rounded-full cursor-pointer"
                    title="حذف هذا الورد"
                    aria-label="حذف هذا الورد"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            );
          })}

          {/* Add Custom Dhikr Button */}
          <button
            type="button"
            onClick={() => {
              soundSynth.playTactileClick();
              haptic.vibrateLight();
              setIsAddCustomOpen(true);
            }}
            className="min-h-11 px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all flex items-center gap-1 cursor-pointer border border-solar-gold/50 bg-solar-gold/15 text-solar-gold-soft hover:bg-solar-gold/25 shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isAr ? 'إضافة ورد خاص' : 'Add Custom'}</span>
          </button>
        </div>

        {/* Active Dhikr Text & Virtue Card */}
        <div className="w-full text-center space-y-2 px-1 z-10 my-auto">
          <div className="mihrab-emerald-arch p-3 sm:p-4 rounded-t-[40px] rounded-b-[20px] space-y-2">
            <h2
              dir="rtl"
              lang="ar"
              className="text-base sm:text-xl md:text-2xl font-bold font-serif text-solar-gold-soft tashkeel-text leading-[2.2] select-none"
            >
              {displayedText}
            </h2>

            {/* Salawat Formula Switcher Button (Full vs Concise) */}
            {activeMode === 'salawat_ibrahimiyyah' && (
              <div className="flex items-center justify-center gap-2 pt-1.5 border-t border-white/10 flex-wrap">
                <button
                  type="button"
                  onClick={() => setUseAlternativeFormula(false)}
                  className={`min-h-11 flex items-center gap-1 px-3 py-1.5 rounded-xl text-[11px] font-bold transition-all cursor-pointer ${
                    !useAlternativeFormula
                      ? 'bg-solar-gold/25 text-solar-gold-soft border border-solar-gold/50'
                      : 'text-white/75 hover:text-white'
                  }`}
                >
                  <ScrollText className="w-3.5 h-3.5" />
                  <span>الصيغة الإبراهيمية التامة</span>
                </button>
                <button
                  type="button"
                  onClick={() => setUseAlternativeFormula(true)}
                  className={`min-h-11 flex items-center gap-1 px-3 py-1.5 rounded-xl text-[11px] font-bold transition-all cursor-pointer ${
                    useAlternativeFormula
                      ? 'bg-solar-gold/25 text-solar-gold-soft border border-solar-gold/50'
                      : 'text-white/75 hover:text-white'
                  }`}
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>الصيغة الموجزة</span>
                </button>
              </div>
            )}

            {/* Dynamic Target Picker Pills (Single Stage or Free Dhikr) */}
            {(stages.length === 1 || activeMode === 'free') && (
              <div className="flex items-center justify-center gap-1.5 pt-2 border-t border-white/10 flex-wrap">
                <span className="text-[11px] text-white/75 font-medium">
                  {isAr ? 'الهدف:' : 'Goal:'}
                </span>
                {[33, 100, 300, 1000, 0].map((tVal) => (
                  <button
                    key={tVal}
                    type="button"
                    onClick={() => {
                      if (soundEnabled) soundSynth.playTactileClick();
                      if (hapticEnabled) haptic.vibrateLight();
                      setCustomTarget(tVal);
                      if (tVal > 0 && count >= tVal) {
                        setCount(0);
                      }
                    }}
                    className={`min-h-11 min-w-11 px-3 py-1.5 rounded-xl text-[11px] font-mono font-bold tabular-nums transition-all cursor-pointer ${
                      target === tVal
                        ? 'bg-solar-gold text-plum-deep shadow-xs'
                        : 'bg-plum-night/60 text-white/80 hover:text-white border border-white/15'
                    }`}
                  >
                    {tVal === 0 ? (isAr ? 'حر ♾️' : 'Free ♾️') : tVal}
                  </button>
                ))}
              </div>
            )}

            {currentStage.virtueAr && (
              <p className="text-[11px] sm:text-xs text-emerald-mist font-sans tashkeel-text">
                💫 {currentStage.virtueAr}
              </p>
            )}
          </div>
        </div>

        {/* Central Giant Tactile Haptic Bead Button */}
        <div className="relative my-2 sm:my-3 z-10 flex items-center justify-center shrink-0">
          <svg className="w-44 h-44 sm:w-56 sm:h-56 -rotate-90 transform overflow-visible" viewBox="0 0 240 240">
            {/* Outer Track */}
            <circle
              cx="120"
              cy="120"
              r={radius}
              stroke="currentColor"
              strokeWidth="10"
              strokeDasharray="0.1 11"
              strokeLinecap="round"
              className="text-solar-gold/40"
              fill="transparent"
            />
            {/* Dynamic Progress Ring */}
            <circle
              cx="120"
              cy="120"
              r={radius}
              stroke="url(#tasbih-emerald-gradient)"
              strokeWidth="10"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="round"
              className="ring-glow-emerald transition-all duration-150 ease-out"
              fill="transparent"
            />
            <defs>
              <linearGradient id="tasbih-emerald-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="var(--color-emerald-jewel)" />
                <stop offset="50%" stopColor="var(--color-emerald-mist)" />
                <stop offset="100%" stopColor="var(--color-solar-gold)" />
              </linearGradient>
            </defs>
          </svg>

          {/* Interactive Tap Area with Touch-manipulation & Ripple feedback */}
          <button
            type="button"
            onClick={handleTap}
            className={`absolute w-32 h-32 sm:w-40 sm:h-40 rounded-full bg-plum-royal border-2 border-solar-gold/55 shadow-[0_0_24px_rgba(18,110,85,0.38)] flex flex-col items-center justify-center transition-all duration-75 active:scale-92 cursor-pointer select-none touch-manipulation ${
              isPressing
                ? 'scale-90 ring-4 ring-emerald-400/60'
                : 'hover:border-emerald-400/70'
            }`}
          >
            {/* Ripple Wave on Tap */}
            {isPressing && (
              <span className="absolute inset-0 rounded-full border-2 border-emerald-400/50 animate-ping pointer-events-none opacity-60" />
            )}

            <span className="text-3xl sm:text-4xl font-mono font-bold tabular-nums text-white">
              {count}
            </span>
            {isTargetMode ? (
              <span className="text-xs font-mono font-bold tabular-nums mt-1">
                {count > target ? (
                  <span className="text-solar-gold-soft">
                    ✓ {target} + {count - target} {isAr ? 'زيادة' : 'extra'}
                  </span>
                ) : count === target ? (
                  <span className="text-emerald-mist animate-pulse">
                    ✓ {isAr ? `أتممت ${target} كاملة` : `Target ${target} hit!`}
                  </span>
                ) : (
                  <span className="text-emerald-mist">
                    {isAr ? 'من أصل' : 'of'} {target}
                  </span>
                )}
              </span>
            ) : (
              <span className="text-[11px] font-mono text-solar-gold-soft font-bold mt-1">{isAr ? 'تسبيح حر' : 'Free Dhikr'}</span>
            )}
            <span className="mt-1 text-[11px] text-white/70 font-medium flex items-center gap-1">
              <span>انقر أو اضغط مسافة</span>
            </span>
          </button>
        </div>
      </div>

      {/* 1. Blind Full-Screen Tap Mode Overlay */}
      {isBlindTapMode && (
        <div
          onClick={handleTap}
          className="absolute inset-0 z-40 bg-plum-night flex flex-col items-center justify-between p-6 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] cursor-pointer select-none animate-fade-in"
        >
            {/* Top Indicator */}
            <div className="w-full flex items-center justify-between text-xs text-white/75">
              <span className="flex items-center gap-1.5 text-solar-gold-soft font-bold">
                <Hand className="w-4 h-4 text-solar-gold animate-bounce" />
                <span>{isAr ? 'نمط النقرة العمياء (المس أي مكان بالشاشة)' : 'Blind Tap Mode Active'}</span>
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  soundSynth.playTactileClick();
                  haptic.vibrateLight();
                  setIsBlindTapMode(false);
                }}
                className="min-h-11 px-3 py-1.5 rounded-xl bg-plum-royal/70 hover:bg-plum-royal text-white border border-white/15 font-bold text-xs cursor-pointer shadow-sm inline-flex items-center gap-1.5"
              >
                <span>{isAr ? 'خروج' : 'Exit'}</span>
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>

            {/* Giant Center Display */}
            <div className="flex flex-col items-center text-center space-y-4 my-auto">
              <p
                dir="rtl"
                lang="ar"
                className="text-xl sm:text-2xl font-bold font-serif text-solar-gold-soft tashkeel-text max-w-md px-4 leading-[2.2]"
              >
                {displayedText}
              </p>
              <div className="text-8xl sm:text-9xl font-mono font-bold tabular-nums text-white my-4">
                {count}
              </div>
              {isTargetMode && (
                <div className="space-y-1">
                  <p className="text-sm font-mono tabular-nums text-emerald-mist font-bold">
                    من أصل {target} ({progressPercent}%)
                  </p>
                  <div className="w-48 bg-plum-royal/60 h-2 rounded-full overflow-hidden mx-auto border border-white/15">
                    <div
                      className="bg-emerald-jewel h-full rounded-full transition-all duration-150"
                      style={{ width: `${progressPercent}%` }}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Bottom Hint */}
            <p className="text-xs text-white/70 animate-pulse">
              {isAr ? 'اضغط بأي إصبع في أي موضع للتسبيح باللمس' : 'Tap anywhere with any finger to increment'}
            </p>
          </div>
        )}

        {/* 2. Add Custom Dhikr Modal Dialog */}
        {isAddCustomOpen && (
          <div className="absolute inset-0 z-40 bg-plum-night/95 flex items-center justify-center p-4 animate-fade-in">
            <div className="w-full max-w-md bg-plum-deep border border-solar-gold/35 rounded-3xl p-5 shadow-2xl space-y-4 text-white">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <div className="flex items-center gap-2">
                  <div className="w-9 h-9 rounded-xl bg-solar-gold/20 text-solar-gold flex items-center justify-center font-bold">
                    <Plus className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-white">
                      {isAr ? 'صانع الأوراد والأذكار المخصصة' : 'Custom Dhikr Builder'}
                    </h4>
                    <p className="text-[11px] text-white/70">
                      {isAr ? 'أضف ذكرك المفضل وحدد عدد تكراراتك' : 'Create personal or community dhikr'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsAddCustomOpen(false)}
                  aria-label={isAr ? 'إغلاق' : 'Close'}
                  className="min-w-11 min-h-11 rounded-full bg-plum-royal/70 hover:bg-plum-royal text-white/80 flex items-center justify-center cursor-pointer border border-white/10"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleCreateCustomDhikr} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-bold text-white/85 mb-1">
                    {isAr ? 'نص الذكر أو الدعاء:' : 'Dhikr / Dua Text:'}
                  </label>
                  <textarea
                    required
                    value={newDhikrText}
                    onChange={(e) => setNewDhikrText(e.target.value)}
                    placeholder={
                      isAr
                        ? 'مثال: سبحان الله وبحمده عدد خلقه ورضا نفسه وزنة عرشه ومداد كلماته...'
                        : 'Enter dhikr or prayer text...'
                    }
                    className="w-full h-20 px-3 py-2 bg-plum-night/80 border border-white/15 rounded-xl text-xs text-white placeholder-white/45 focus:border-solar-gold leading-relaxed"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-white/85 mb-1">
                    {isAr ? 'العدد المستهدف للتكرار:' : 'Target Count:'}
                  </label>
                  <div className="flex items-center gap-2">
                    {[33, 70, 100, 500, 1000].map((num) => (
                      <button
                        key={num}
                        type="button"
                        onClick={() => setNewDhikrTarget(num)}
                        className={`flex-1 min-h-11 py-1.5 rounded-xl text-xs font-mono font-bold tabular-nums border transition-colors cursor-pointer ${
                          newDhikrTarget === num
                            ? 'bg-solar-gold text-plum-deep border-solar-gold'
                            : 'bg-plum-royal/40 text-white/80 border-white/10'
                        }`}
                      >
                        {num}
                      </button>
                    ))}
                  </div>
                  <input
                    type="number"
                    min="1"
                    max="10000"
                    value={newDhikrTarget}
                    onChange={(e) => setNewDhikrTarget(Number(e.target.value) || 100)}
                    className="w-full min-h-11 mt-2 px-3 py-1.5 bg-plum-night/80 border border-white/15 rounded-xl text-xs text-white font-mono tabular-nums text-center"
                    placeholder="أو اكتب رقماً مخصصاً..."
                  />
                </div>

                {/* Privacy & Governance Selection */}
                <div className="p-3 rounded-2xl bg-plum-royal/40 border border-white/10 space-y-2">
                  <span className="text-[11px] font-bold text-white/85 block">
                    {isAr ? 'نطاق المشاركة والخصوصية:' : 'Sharing & Privacy:'}
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setNewDhikrIsPublic(false)}
                      className={`min-h-11 p-2 rounded-xl border text-center transition-all cursor-pointer ${
                        !newDhikrIsPublic
                          ? 'border-emerald-400/60 bg-emerald-jewel/35 text-emerald-mist'
                          : 'border-white/10 bg-plum-night/60 text-white/70'
                      }`}
                    >
                      <Lock className="w-3.5 h-3.5 mx-auto mb-1" />
                      <span className="text-[11px] font-bold block">
                        {isAr ? '🔒 خاص بي فقط' : 'Private'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setNewDhikrIsPublic(true)}
                      className={`min-h-11 p-2 rounded-xl border text-center transition-all cursor-pointer ${
                        newDhikrIsPublic
                          ? 'border-solar-gold/60 bg-solar-gold/20 text-solar-gold-soft'
                          : 'border-white/10 bg-plum-night/60 text-white/70'
                      }`}
                    >
                      <Globe className="w-3.5 h-3.5 mx-auto mb-1" />
                      <span className="text-[11px] font-bold block">
                        {isAr ? '🌐 اقتراح للنشر العام' : 'Community Proposal'}
                      </span>
                    </button>
                  </div>
                  {newDhikrIsPublic && (
                    <p className="text-[11px] text-solar-gold-soft leading-normal">
                      💡 سيُحفظ الورد لك فوراً، وسيُرفع كطلب مجتمعي للمدير (أحمد) للمراجعة وتعميمه على كافة المستخدمين.
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 pt-2">
                  <button
                    type="submit"
                    className="flex-1 min-h-11 py-2 rounded-xl bg-solar-gold hover:bg-solar-gold/90 text-plum-deep font-bold text-xs cursor-pointer shadow-md transition-transform active:scale-95"
                  >
                    {isAr ? '✨ حفظ الورد والبدء' : 'Save & Start'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsAddCustomOpen(false)}
                    className="min-h-11 px-4 py-2 rounded-xl bg-plum-royal/60 text-white/85 hover:bg-plum-royal border border-white/10 text-xs font-bold cursor-pointer"
                  >
                    {isAr ? 'إلغاء' : 'Cancel'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
    </PageScreen>
  );
};
