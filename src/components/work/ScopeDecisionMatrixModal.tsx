import React, { useState, useMemo } from 'react';
import {
  ShieldAlert,
  Sparkles,
  Copy,
  Check,
  Zap,
  Sliders,
  Scale,
} from 'lucide-react';
import { PageScreen } from '../../ui/PageScreen';
import { useTranslation } from '../../i18n/LanguageContext';
import { soundSynth } from '../../services/soundSynthesizer';
import { haptic } from '../../services/vibrationService';
import { db } from '../../db/db';

export interface ScopeDecisionMatrixModalProps {
  isOpen: boolean;
  onClose: () => void;
  onDeferToBuffer?: (taskTitle: string, durationMin: number) => void;
  onRewardToast?: (msg: string) => void;
  todayDate?: string;
}

export const ScopeDecisionMatrixModal: React.FC<ScopeDecisionMatrixModalProps> = ({
  isOpen,
  onClose,
  onDeferToBuffer,
  onRewardToast,
  todayDate = new Date().toISOString().split('T')[0],
}) => {
  const { language } = useTranslation();
  const isAr = language === 'ar';

  const [requestTitle, setRequestTitle] = useState('');
  const [stakeholder, setStakeholder] = useState('');

  // RICE + Barakah Parameters (1-10)
  const [impact, setImpact] = useState<number>(7);
  const [confidence, setConfidence] = useState<number>(8);
  const [effort, setEffort] = useState<number>(5); // 1 = trivial, 10 = huge architecture lift
  const [barakah, setBarakah] = useState<number>(9); // Values, Halal, ethical alignment

  const [copiedPushback, setCopiedPushback] = useState(false);

  // Compute Priority Score (0-100)
  const score = useMemo(() => {
    // Score = ((Impact * Confidence * Barakah) / (Effort * 10)) * 100 scaled
    const raw = (impact * confidence * barakah) / Math.max(1, effort);
    // Normalize to 0-100
    const normalized = Math.min(100, Math.max(5, Math.round((raw / 50.4) * 100)));
    return normalized;
  }, [impact, confidence, effort, barakah]);

  // Classification & Verdict
  const verdict = useMemo(() => {
    if (score >= 75) {
      return {
        level: 'P1',
        titleAr: '🟢 أولوية قصوى: اشحن فوراً (Must-Ship)',
        titleEn: '🟢 P1: Execute & Ship Immediately',
        descAr: 'الأثر والبركة مرتفعان جداً مقابل الجهد. هذه المبادرة تحرك المؤشر بجدارة.',
        descEn: 'High impact and alignment with reasonable lift. High leverage initiative.',
        badgeColor: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30',
        recommendation: 'accept',
      };
    }
    if (score >= 50) {
      return {
        level: 'P2',
        titleAr: '🟡 أولوية ثانية: أودعها في مخزن السبت (Buffer)',
        titleEn: '🟡 P2: Defer to Saturday Buffer',
        descAr: 'المهمة جيدة ولكن إدراجها الآن يهدد تركيز الشوط. أودعها في صمام الأمان.',
        descEn: 'Valuable but risks current sprint flow. Park in Saturday buffer safety valve.',
        badgeColor: 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30',
        recommendation: 'defer',
      };
    }
    if (score >= 30) {
      return {
        level: 'P3',
        titleAr: '🟠 أولوية متأخرة: اركن في ساحة الانتظار (Parking Lot)',
        titleEn: '🟠 P3: Park in Backlog Parking Lot',
        descAr: 'الجهد المطلوب يفوق الأثر المتوقع. اركنها لجلسة تنقيح المهام القادمة.',
        descEn: 'Effort outweighs immediate impact. Park for next sprint refinement.',
        badgeColor: 'bg-orange-500/15 text-orange-700 dark:text-orange-400 border-orange-500/30',
        recommendation: 'park',
      };
    }
    return {
      level: 'P4',
      titleAr: '🔴 تمدد نطاق خطير: ارفض بدبلوماسية (Scope Creep)',
      titleEn: '🔴 P4: High Scope Creep Risk • Pushback',
      descAr: 'مستنزف للطاقة، قليل العائد، ومخاطرة بالمسار الحرج. استخدم الرد الدبلوماسي.',
      descEn: 'Resource sink with low leverage. Deliver diplomatic pushback to protect runway.',
      badgeColor: 'bg-rose-500/15 text-rose-700 dark:text-rose-400 border-rose-500/30',
      recommendation: 'reject',
    };
  }, [score]);

  // Diplomatic Pushback Script Generator
  const pushbackMessage = useMemo(() => {
    const sName = stakeholder.trim() || (isAr ? 'أخي الفاضل' : 'Team');
    const tTitle = requestTitle.trim() || (isAr ? 'هذا المطلب الإضافي' : 'this initiative');

    if (isAr) {
      return `أهلاً بك يا ${sName}،\nشاكر لك جداً طرح مقترح "${tTitle}". بعد مراجعة مصفوفة الأولويات والطاقة الاستيعابية للشوط الحالي، تبيّن أن إدراجه الآن سيشكل تمدداً للنطاق (Scope Creep) ويهدد المسار الحرج لمخرجاتنا الأساسية.\nحرصاً على أعلى معايير الجودة، نقترح حفظ الفكرة في قائمة الانتظار للمراجعة القادمة، أو مقايضتها بمهمة أخرى موازية.\nشاكر لتفهمك وحرصك على نجاح المشروع.`;
    }
    return `Hi ${sName},\nThanks for bringing up "${tTitle}". After evaluating our sprint bandwidth and critical path commitments, taking this on right now introduces an unacceptable delivery risk.\nTo maintain our engineering and quality standards, I propose we park this in the backlog for our upcoming refinement session, or evaluate an explicit trade-off against existing deliverables.\nAppreciate your understanding in keeping our sprint runway clear!`;
  }, [stakeholder, requestTitle, isAr]);

  const handleCopyPushback = () => {
    soundSynth.playCompletionChime();
    haptic.vibrateLight();
    navigator.clipboard.writeText(pushbackMessage);
    setCopiedPushback(true);
    setTimeout(() => setCopiedPushback(false), 2500);
    if (onRewardToast) {
      onRewardToast(
        isAr ? '📋 تم نسخ صيغة الرفض الدبلوماسي بنجاح!' : '📋 Diplomatic pushback copied!'
      );
    }
  };

  const handleAddToSprint = async () => {
    if (!requestTitle.trim()) return;
    soundSynth.playCompletionChime();
    haptic.vibrateLight();

    try {
      await db.workday_tasks.add({
        id: `task_${Date.now()}`,
        date: todayDate,
        title: requestTitle.trim(),
        completed: false,
        priority: score >= 75 ? 'high' : 'medium',
        estimatedMinutes: effort * 15,
        actualMinutes: 0,
        taskRole: 'manager',
        notes: `RICE: ${score}/100 [${verdict.level}] | Stakeholder: ${stakeholder || 'Direct'}`,
      });

      if (onRewardToast) {
        onRewardToast(
          isAr
            ? `✅ تم اعتماد وإدراج "${requestTitle}" في قائمة مهام اليوم!`
            : `✅ "${requestTitle}" added to today's sprint tasks!`
        );
      }
      onClose();
    } catch {}
  };

  const handleDeferToBufferQueue = () => {
    if (!requestTitle.trim()) return;
    soundSynth.playCompletionChime();
    haptic.vibrateLight();
    if (onDeferToBuffer) {
      onDeferToBuffer(requestTitle.trim(), effort * 5);
    }
    if (onRewardToast) {
      onRewardToast(
        isAr
          ? `🛡️ تم إيداع "${requestTitle}" في مخزن السبت بنجاح!`
          : `🛡️ "${requestTitle}" safely deferred to Saturday Buffer!`
      );
    }
    onClose();
  };

  const handleClose = () => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    onClose();
  };

  return (
    <PageScreen
      isOpen={isOpen}
      onClose={handleClose}
      pageId="scope-decision-matrix"
      title={isAr ? 'مصفوفة حماية النطاق والقرارات الإدارية' : 'Scope Creep Radar & Decision Matrix'}
      subtitle="RICE + Barakah • Scope Creep Radar"
      icon={<Scale className="w-5 h-5" />}
      desktopMaxWidthClassName="max-w-2xl"
      contentClassName="p-4 sm:p-6 space-y-5"
      footer={
        <div className="flex items-center justify-between gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={handleClose}
            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-plum-soft dark:bg-zinc-800 hover:bg-plum-border/70 dark:hover:bg-zinc-700 text-plum-deep dark:text-zinc-200 font-bold text-xs transition-colors cursor-pointer"
          >
            {isAr ? 'إغلاق' : 'Close'}
          </button>

          <div className="flex items-center gap-2 flex-wrap">
            {score < 75 && (
              <button
                type="button"
                onClick={handleDeferToBufferQueue}
                className="min-h-[44px] flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-solar-gold-soft hover:bg-solar-gold/25 dark:bg-solar-gold/15 dark:hover:bg-solar-gold/25 text-solar-gold-ink dark:text-solar-gold border border-solar-gold/35 font-bold text-xs transition-all active:scale-95 cursor-pointer shadow-xs"
              >
                <span aria-hidden="true">🛡️</span>
                <span>{isAr ? 'إيداع بمخزن السبت' : 'Defer to Saturday Buffer'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleAddToSprint}
              className="min-h-[44px] flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-plum-royal hover:bg-plum-deep text-white font-bold text-xs shadow-md transition-transform active:scale-95 cursor-pointer"
            >
              <Zap className="w-4 h-4 fill-white" />
              <span>{isAr ? 'اعتماد كأولوية في الشوط' : 'Commit to Current Sprint'}</span>
            </button>
          </div>
        </div>
      }
    >
      {/* Section 1: Inputs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1 sm:col-span-2">
          <label className="text-xs font-bold text-plum-deep dark:text-zinc-200">
            {isAr ? 'عنوان المهمة أو المقترح الطارئ:' : 'Proposed Task / Request:'}
          </label>
          <input
            type="text"
            value={requestTitle}
            onChange={(e) => setRequestTitle(e.target.value)}
            placeholder={
              isAr
                ? 'مثال: إضافة زر تصدير PDF إضافي قبل تسليم الشوط...'
                : 'e.g. Add custom export to PDF before sprint release...'
            }
            className="w-full min-h-[44px] p-3 rounded-xl bg-white dark:bg-zinc-900 border border-plum-border dark:border-white/15 text-xs text-plum-deep dark:text-zinc-200 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-plum-royal/30"
          />
        </div>

        <div className="space-y-1 sm:col-span-2">
          <label className="text-xs font-bold text-plum-deep dark:text-zinc-200">
            {isAr ? 'الجهة الطالبة (أصحاب المصلحة / المدير / العميل):' : 'Requested By (Stakeholder / Client):'}
          </label>
          <input
            type="text"
            value={stakeholder}
            onChange={(e) => setStakeholder(e.target.value)}
            placeholder={isAr ? 'مثال: مدير المنتج، العميل الفلاني...' : 'e.g. Lead Client, Product Owner...'}
            className="w-full min-h-[44px] p-2.5 rounded-xl bg-white dark:bg-zinc-900 border border-plum-border dark:border-white/15 text-xs text-plum-deep dark:text-zinc-200 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-plum-royal/30"
          />
        </div>
      </div>

      {/* Section 2: The 4 Sliders */}
      <div className="p-4 rounded-2xl opaline-glass space-y-4">
        <h3 className="text-xs font-bold text-plum-deep dark:text-zinc-300 flex items-center gap-1.5">
          <Sliders className="w-3.5 h-3.5" />
          <span>{isAr ? 'معايير التقييم الذكي (وزن المؤشرات):' : 'Decision Weighting Sliders:'}</span>
        </h3>

        {/* Slider 1: Reach / Impact */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-plum-deep dark:text-zinc-200">
              {isAr ? '1. حجم الأثر والقيمة (Impact):' : '1. Impact & Leverage:'}
            </span>
            <span className="font-mono tabular-nums font-bold text-plum-royal dark:text-solar-gold"><bdi dir="ltr">{impact} / 10</bdi></span>
          </div>
          <input
            type="range"
            min="1"
            max="10"
            value={impact}
            onChange={(e) => setImpact(Number(e.target.value))}
            className="w-full accent-plum-royal cursor-pointer"
          />
        </div>

        {/* Slider 2: Confidence */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-plum-deep dark:text-zinc-200">
              {isAr ? '2. وضوح الرؤية واليقين (Confidence):' : '2. Confidence & Clarity:'}
            </span>
            <span className="font-mono tabular-nums font-bold text-emerald-jewel dark:text-emerald-mist"><bdi dir="ltr">{confidence} / 10</bdi></span>
          </div>
          <input
            type="range"
            min="1"
            max="10"
            value={confidence}
            onChange={(e) => setConfidence(Number(e.target.value))}
            className="w-full accent-emerald-jewel cursor-pointer"
          />
        </div>

        {/* Slider 3: Effort / Complexity */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-plum-deep dark:text-zinc-200">
              {isAr ? '3. الجهد والتكلفة الزمنية (Effort / Lift):' : '3. Effort / Time Cost:'}
            </span>
            <span className="font-mono tabular-nums font-bold text-rose-600 dark:text-rose-400"><bdi dir="ltr">{effort} / 10</bdi></span>
          </div>
          <input
            type="range"
            min="1"
            max="10"
            value={effort}
            onChange={(e) => setEffort(Number(e.target.value))}
            className="w-full accent-rose-600 cursor-pointer"
          />
          <span className="text-[11px] text-zinc-500 dark:text-zinc-400 block">
            {isAr ? '(1 = سهل وسريع جداً • 10 = تغيير معماري مستنزف)' : '(1 = trivial quick fix • 10 = massive refactor)'}
          </span>
        </div>

        {/* Slider 4: Barakah Multiplier */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-plum-deep dark:text-zinc-200 flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-solar-gold-ink dark:text-solar-gold" />
              <span>{isAr ? '4. معامل البركة والقيمة الأخلاقية (Barakah Index):' : '4. Barakah & Moral Value:'}</span>
            </span>
            <span className="font-mono tabular-nums font-bold text-solar-gold-ink dark:text-solar-gold"><bdi dir="ltr">{barakah} / 10</bdi></span>
          </div>
          <input
            type="range"
            min="1"
            max="10"
            value={barakah}
            onChange={(e) => setBarakah(Number(e.target.value))}
            className="w-full accent-solar-gold cursor-pointer"
          />
        </div>
      </div>

      {/* Section 3: Live Priority Score & Verdict Card */}
      <div className="p-4 sm:p-5 rounded-3xl plum-cockpit border border-solar-gold/30 text-white shadow-md space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="space-y-0.5 min-w-0">
            <span className="text-[11px] font-mono font-bold text-solar-gold">
              {isAr ? 'نتيجة التحليل التنفيذي' : 'Executive Decision Score'}
            </span>
            <h4 className="text-sm sm:text-base font-bold text-white">
              {isAr ? verdict.titleAr : verdict.titleEn}
            </h4>
          </div>

          <div className="w-16 h-16 shrink-0 rounded-2xl bg-white/10 border border-solar-gold/35 flex flex-col items-center justify-center">
            <span className="text-xl font-mono tabular-nums font-bold text-white">{score}</span>
            <span className="text-[11px] font-mono text-white/70">/ 100</span>
          </div>
        </div>

        <p className="text-xs text-white/85 leading-relaxed font-medium">
          {isAr ? verdict.descAr : verdict.descEn}
        </p>

        {/* Diplomatic Pushback Preview if score is not P1 */}
        {score < 75 && (
          <div className="pt-3 border-t border-white/15 space-y-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-[11px] font-bold text-solar-gold-soft flex items-center gap-1">
                <ShieldAlert className="w-3.5 h-3.5 text-solar-gold" />
                <span>{isAr ? 'صيغة الرفض الدبلوماسي الجاهزة للمشاركة:' : 'Diplomatic Pushback Script:'}</span>
              </span>
              <button
                type="button"
                onClick={handleCopyPushback}
                className="min-h-[44px] sm:min-h-[36px] px-2.5 flex items-center gap-1 text-[11px] font-bold text-solar-gold hover:text-solar-gold-soft cursor-pointer"
              >
                {copiedPushback ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedPushback ? (isAr ? 'تم النسخ!' : 'Copied!') : (isAr ? 'نسخ الرد' : 'Copy Script')}</span>
              </button>
            </div>
            <div className="p-3 rounded-xl bg-black/30 border border-white/15 text-xs text-white/90 font-sans leading-relaxed whitespace-pre-wrap select-all">
              {pushbackMessage}
            </div>
          </div>
        )}
      </div>
    </PageScreen>
  );
};
