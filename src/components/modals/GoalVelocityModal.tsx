import React, { useState } from 'react';
import {
  X,
  Target,
  CheckCircle,
  Zap,
  TrendingUp,
  ChevronDown,
  ChevronUp,
  Plus,
  Trash2,
} from 'lucide-react';
import type { Goal, GoalCategory, MicroStep } from '../../types';
import { db } from '../../db/db';
import { soundSynth } from '../../services/soundSynthesizer';
import { haptic } from '../../services/vibrationService';
import { useTranslation } from '../../i18n/LanguageContext';

interface GoalVelocityModalProps {
  isOpen: boolean;
  onClose: () => void;
  goals: Goal[];
  selectedAnchorId?: string;
  onSelectTodayAnchor: (microStepId: string) => void;
}

export const GoalVelocityModal: React.FC<GoalVelocityModalProps> = ({
  isOpen,
  onClose,
  goals,
  selectedAnchorId,
  onSelectTodayAnchor,
}) => {
  const { t, language } = useTranslation();
  const [expandedGoalId, setExpandedGoalId] = useState<string | null>(goals[0]?.id || null);

  // New Goal Form
  const [showAddGoal, setShowAddGoal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState<GoalCategory>('career');
  const [newTarget, setNewTarget] = useState('');
  const [newUnit, setNewUnit] = useState('');

  // New Micro-Step state for active goal
  const [newMicroTitle, setNewMicroTitle] = useState('');
  const [addingMicroForGoalId, setAddingMicroForGoalId] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleToggleMilestone = async (goalId: string, milestoneId: string) => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    const goal = await db.goals.get(goalId);
    if (!goal) return;

    const updatedMilestones = goal.milestones.map((m) =>
      m.id === milestoneId ? { ...m, completed: !m.completed } : m
    );

    await db.goals.update(goalId, { milestones: updatedMilestones });
  };

  const handleToggleMicroStep = async (goalId: string, microStepId: string) => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    const goal = await db.goals.get(goalId);
    if (!goal) return;

    const updatedMicro = goal.microSteps.map((s) =>
      s.id === microStepId ? { ...s, completed: !s.completed } : s
    );

    await db.goals.update(goalId, { microSteps: updatedMicro });
  };

  const handleIncrementGoalProgress = async (goalId: string, amount: number = 1) => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    const goal = await db.goals.get(goalId);
    if (!goal) return;

    const newVal = Math.min(goal.targetValue, goal.currentValue + amount);
    await db.goals.update(goalId, { currentValue: newVal });
  };

  const handleSelectAnchor = (stepId: string) => {
    soundSynth.playTactileClick();
    haptic.vibrateLight();
    onSelectTodayAnchor(stepId);
  };

  const handleAddGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newTarget || !newUnit.trim()) return;

    soundSynth.playCompletionChime();
    haptic.vibrateLight();

    const targetVal = parseFloat(newTarget) || 10;
    const newGoal: Goal = {
      id: `goal-${Date.now()}`,
      title: newTitle.trim(),
      category: newCategory,
      targetValue: targetVal,
      currentValue: 0,
      unit: newUnit.trim(),
      startDate: new Date().toISOString().split('T')[0],
      etaDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      milestones: [
        { id: `m1-${Date.now()}`, title: `${Math.round(targetVal * 0.5)} ${newUnit.trim()}`, completed: false },
        { id: `m2-${Date.now()}`, title: `${targetVal} ${newUnit.trim()}`, completed: false },
      ],
      microSteps: [
        { id: `s1-${Date.now()}`, title: `${newTitle.trim()} (جلسة تركيز 20 دقيقة)`, durationMin: 20, completed: false },
      ],
    };

    await db.goals.add(newGoal);
    setExpandedGoalId(newGoal.id);
    setNewTitle('');
    setNewTarget('');
    setNewUnit('');
    setShowAddGoal(false);
  };

  const handleAddMicroStep = async (goalId: string) => {
    if (!newMicroTitle.trim()) return;
    soundSynth.playTactileClick();
    haptic.vibrateLight();

    const goal = await db.goals.get(goalId);
    if (!goal) return;

    const newStep: MicroStep = {
      id: `step-${Date.now()}`,
      title: newMicroTitle.trim(),
      durationMin: 20,
      completed: false,
    };

    await db.goals.update(goalId, {
      microSteps: [...goal.microSteps, newStep],
    });

    setNewMicroTitle('');
    setAddingMicroForGoalId(null);
  };

  const handleDeleteGoal = async (goalId: string) => {
    if (confirm(language === 'ar' ? 'هل أنت متأكد من رغبتك في حذف هذا الهدف؟' : 'Are you sure you want to delete this goal?')) {
      await db.goals.delete(goalId);
    }
  };

  const calculateVelocityEta = (goal: Goal) => {
    const remaining = Math.max(0, goal.targetValue - goal.currentValue);
    if (remaining === 0) return language === 'ar' ? 'تم تحقيق الهدف بالكامل! 🎉' : 'Goal fully completed! 🎉';

    const projectedDate = new Date();
    const daysElapsed = goal.startDate
      ? Math.max(1, Math.ceil((projectedDate.getTime() - new Date(goal.startDate).getTime()) / 86400000))
      : 7;
    const ratePerDay =
      goal.currentValue > 0
        ? Math.max(0.2, Number((goal.currentValue / daysElapsed).toFixed(2)))
        : 1.0;
    const daysNeeded = Math.ceil(remaining / ratePerDay);

    projectedDate.setDate(projectedDate.getDate() + daysNeeded);

    const locale = language === 'ar' ? 'ar-EG' : 'en-US';
    const options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: 'numeric' };
    const dateFormatted = projectedDate.toLocaleDateString(locale, options);

    if (language === 'ar') {
      return `بمعدلك الحالي، متوقع الإنجاز في: ${dateFormatted} (${daysNeeded} يوماً)`;
    } else {
      return `At your current velocity, estimated completion: ${dateFormatted} (${daysNeeded} days)`;
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 animate-fade-in transition-colors duration-200">
      {/* Backdrop - Click outside to close */}
      <div
        className="fixed inset-0 bg-slate-900/60 dark:bg-black/80 backdrop-blur-sm cursor-pointer"
        onClick={() => {
          soundSynth.playTactileClick();
          haptic.vibrateLight();
          onClose();
        }}
      />
      <div className="relative z-10 w-full max-w-4xl xl:max-w-5xl rounded-3xl modal-surface border border-plum-border dark:border-white/10 max-h-[92dvh] overflow-hidden flex flex-col">
        {/* Modal Header */}
        <div className="p-4 sm:p-6 plum-cockpit border-b border-white/10 flex items-center justify-between text-white shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-xl bg-emerald-jewel/25 text-emerald-mist border border-emerald-jewel/40 shrink-0 shadow-inner">
              <Target className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-bold text-white">
                {t('goals_modal_title')}
              </h3>
              <p className="text-xs text-emerald-mist/90">
                {t('goals_modal_sub')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowAddGoal(!showAddGoal)}
              className="min-h-[44px] px-3 py-1.5 rounded-xl bg-emerald-jewel/25 hover:bg-emerald-jewel/35 text-emerald-mist text-xs font-bold flex items-center gap-1 border border-emerald-jewel/40 cursor-pointer shadow-inner transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t('add_goal_btn')}</span>
            </button>

            <button
              onClick={onClose}
              className="touch-target w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full bg-white/10 text-white/80 hover:text-white hover:bg-white/20 transition-colors cursor-pointer"
              aria-label={t('close')}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-4 sm:p-6 md:p-8 space-y-6 overflow-y-auto flex-1 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          {/* Add Goal Form */}
          {showAddGoal && (
            <form
              onSubmit={handleAddGoal}
              className="p-4 rounded-xl bg-emerald-mist border border-emerald-jewel/15 dark:bg-emerald-jewel/15 dark:border-emerald-jewel/30 space-y-3 animate-fade-in"
            >
              <h4 className="text-xs font-bold text-plum-deep dark:text-zinc-200">
                {t('add_goal_btn')}
              </h4>

              <input
                type="text"
                placeholder={t('goal_title_placeholder')}
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-white dark:bg-plum-deep border border-plum-border dark:border-white/15 text-xs text-plum-deep dark:text-zinc-100 focus:outline-none focus:border-emerald-jewel shadow-2xs"
                required
              />

              <div className="grid grid-cols-3 gap-2">
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value as GoalCategory)}
                  className="px-2 py-2 rounded-lg bg-white dark:bg-plum-deep border border-plum-border dark:border-white/15 text-xs text-plum-deep dark:text-zinc-300 focus:outline-none focus:border-emerald-jewel shadow-2xs"
                >
                  <option value="career">{language === 'ar' ? 'مهني وتقني' : 'Career'}</option>
                  <option value="learning">{language === 'ar' ? 'تعلم ومعرفة' : 'Learning'}</option>
                  <option value="spiritual">{language === 'ar' ? 'روحي وقرآني' : 'Spiritual'}</option>
                  <option value="fitness">{language === 'ar' ? 'لياقة وصحة' : 'Fitness'}</option>
                  <option value="general">{language === 'ar' ? 'عام' : 'General'}</option>
                </select>

                <input
                  type="number"
                  placeholder={t('goal_target_placeholder')}
                  value={newTarget}
                  onChange={(e) => setNewTarget(e.target.value)}
                  className="px-2.5 py-2 rounded-lg bg-white dark:bg-plum-deep border border-plum-border dark:border-white/15 text-xs text-plum-deep dark:text-zinc-100 focus:outline-none focus:border-emerald-jewel shadow-2xs"
                  required
                />

                <input
                  type="text"
                  placeholder={t('goal_unit_placeholder')}
                  value={newUnit}
                  onChange={(e) => setNewUnit(e.target.value)}
                  className="px-2.5 py-2 rounded-lg bg-white dark:bg-plum-deep border border-plum-border dark:border-white/15 text-xs text-plum-deep dark:text-zinc-100 focus:outline-none focus:border-emerald-jewel shadow-2xs"
                  required
                />
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowAddGoal(false)}
                  className="min-h-[44px] px-3 py-1 text-xs text-zinc-600 hover:text-plum-deep dark:text-zinc-400 dark:hover:text-zinc-200 cursor-pointer"
                >
                  {t('cancel')}
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] px-4 py-1.5 rounded-lg bg-emerald-jewel hover:bg-emerald-jewel/90 text-white text-xs font-bold shadow-xs cursor-pointer"
                >
                  {t('save_lead')}
                </button>
              </div>
            </form>
          )}

          {/* Daily Anchor Selection Directive */}
          <div className="p-3.5 rounded-xl bg-emerald-mist border border-emerald-jewel/15 dark:bg-emerald-jewel/15 dark:border-emerald-jewel/30 text-xs text-plum-deep dark:text-zinc-200 space-y-1.5 leading-relaxed">
            <span className="font-bold text-emerald-jewel dark:text-emerald-mist flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 fill-emerald-jewel dark:fill-emerald-mist" />
              <span>{t('morning_anchor_title')}</span>
            </span>
            <p className="text-zinc-700 dark:text-zinc-300">
              {t('morning_anchor_desc')}
            </p>
          </div>

          {/* Goals List */}
          <div className="space-y-3">
            {goals.map((goal) => {
              const isExpanded = expandedGoalId === goal.id;
              const percent = Math.min(100, Math.round((goal.currentValue / goal.targetValue) * 100));

              return (
                <div
                  key={goal.id}
                  className="p-4 rounded-2xl opaline-glass space-y-3 transition-all"
                >
                {/* Goal Title & Progress Bar */}
                <div
                  role="button"
                  tabIndex={0}
                  aria-expanded={isExpanded}
                  onClick={() => setExpandedGoalId(isExpanded ? null : goal.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setExpandedGoalId(isExpanded ? null : goal.id);
                    }
                  }}
                  className="flex items-center justify-between cursor-pointer select-none min-h-[44px]"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="text-sm font-bold text-plum-deep dark:text-zinc-100">{goal.title}</h4>
                      <span className="text-[11px] px-1.5 py-0.5 rounded bg-plum-soft dark:bg-plum-royal/30 text-plum-royal dark:text-plum-soft border border-plum-border dark:border-white/10 font-medium">
                        {goal.category}
                      </span>
                    </div>
                    <div className="text-[11px] text-zinc-600 dark:text-zinc-400 font-mono tabular-nums">
                      {goal.currentValue} / {goal.targetValue} {goal.unit} ({percent}%)
                    </div>
                  </div>

                  <div className="flex items-center gap-2 text-zinc-500 dark:text-zinc-400">
                    <span className="text-xs font-mono font-bold text-emerald-jewel dark:text-emerald-mist tabular-nums">{percent}%</span>
                    {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </div>
                </div>

                {/* Progress bar with Quick Progress Button */}
                <div className="space-y-1.5">
                  <div className="w-full h-2 rounded-full bg-plum-soft dark:bg-white/10 overflow-hidden">
                    <div
                      className="h-full bg-emerald-jewel transition-all duration-500 rounded-full"
                      style={{ width: `${percent}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between text-[11px]">
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleIncrementGoalProgress(goal.id, 1);
                        }}
                        className="touch-target px-2.5 py-1 rounded-lg bg-white dark:bg-plum-deep border border-plum-border dark:border-white/15 hover:border-emerald-jewel text-emerald-jewel dark:text-emerald-mist font-bold cursor-pointer shadow-2xs tabular-nums"
                      >
                        +1 {goal.unit}
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleIncrementGoalProgress(goal.id, 5);
                        }}
                        className="touch-target px-2.5 py-1 rounded-lg bg-white dark:bg-plum-deep border border-plum-border dark:border-white/15 hover:border-emerald-jewel text-emerald-jewel dark:text-emerald-mist font-bold cursor-pointer shadow-2xs tabular-nums"
                      >
                        +5
                      </button>
                    </div>

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteGoal(goal.id);
                      }}
                      className="touch-target w-9 h-9 flex items-center justify-center rounded-lg text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer transition-colors"
                      title={t('delete_goal_btn')}
                      aria-label={t('delete_goal_btn')}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Velocity ETA Projection */}
                <div className="p-2.5 rounded-lg bg-plum-soft/60 dark:bg-plum-royal/20 border border-plum-border dark:border-white/10 text-[11px] text-plum-deep dark:text-zinc-300 flex items-center gap-1.5 shadow-2xs tabular-nums">
                  <TrendingUp className="w-3.5 h-3.5 text-plum-royal dark:text-solar-gold shrink-0" />
                  <span>{calculateVelocityEta(goal)}</span>
                </div>

                {/* Expanded Details: Milestones & Micro-Steps */}
                {isExpanded && (
                  <div className="pt-3 border-t border-plum-border dark:border-white/10 grid grid-cols-1 md:grid-cols-2 gap-4 animate-fade-in">
                    {/* Milestones Column */}
                    <div className="space-y-1.5 p-3 rounded-xl bg-white/90 dark:bg-plum-deep/60 border border-plum-border/80 dark:border-white/10">
                      <span className="text-[11px] font-bold text-plum-deep dark:text-zinc-300 block pb-1 border-b border-plum-border/60 dark:border-white/10">
                        {t('milestones_label')}
                      </span>
                      {goal.milestones.map((m) => (
                        <div
                          key={m.id}
                          role="button"
                          tabIndex={0}
                          onClick={() => handleToggleMilestone(goal.id, m.id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              handleToggleMilestone(goal.id, m.id);
                            }
                          }}
                          className="flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer min-h-[44px] p-1.5 rounded-lg hover:bg-plum-soft/60 dark:hover:bg-plum-royal/25 transition-colors"
                        >
                          <div
                            className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                              m.completed
                                ? 'bg-emerald-jewel border-emerald-jewel text-white'
                                : 'border-plum-border dark:border-white/25 bg-white dark:bg-plum-deep'
                            }`}
                          >
                            {m.completed && <CheckCircle className="w-3 h-3 stroke-[3]" />}
                          </div>
                          <span className={m.completed ? 'line-through text-zinc-400 dark:text-zinc-500' : ''}>
                            {m.title}
                          </span>
                        </div>
                      ))}
                    </div>

                    {/* Micro-Steps Column */}
                    <div className="space-y-1.5 p-3 rounded-xl bg-white/90 dark:bg-plum-deep/60 border border-plum-border/80 dark:border-white/10">
                      <div className="flex items-center justify-between pb-1 border-b border-plum-border/60 dark:border-white/10">
                        <span className="text-[11px] font-bold text-plum-deep dark:text-zinc-300 block">
                          {t('micro_steps_label')}
                        </span>
                        <button
                          onClick={() => setAddingMicroForGoalId(addingMicroForGoalId === goal.id ? null : goal.id)}
                          className="touch-target text-[11px] text-emerald-jewel dark:text-emerald-mist font-bold hover:underline cursor-pointer"
                        >
                          {t('add_micro_step_btn')}
                        </button>
                      </div>

                      {addingMicroForGoalId === goal.id && (
                        <div className="flex items-center gap-2 p-2 rounded-lg bg-white dark:bg-plum-deep border border-emerald-jewel/40 shadow-2xs">
                          <input
                            type="text"
                            placeholder={t('micro_step_placeholder')}
                            value={newMicroTitle}
                            onChange={(e) => setNewMicroTitle(e.target.value)}
                            className="flex-1 px-2 py-1 text-xs bg-transparent border-0 focus:outline-none text-plum-deep dark:text-zinc-100"
                            autoFocus
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleAddMicroStep(goal.id);
                              }
                            }}
                          />
                          <button
                            onClick={() => handleAddMicroStep(goal.id)}
                            className="touch-target min-w-[36px] min-h-[36px] px-2.5 py-1 rounded bg-emerald-jewel text-white text-[11px] font-bold cursor-pointer"
                          >
                            +
                          </button>
                        </div>
                      )}

                      {goal.microSteps.map((step) => {
                        const isAnchor = selectedAnchorId === step.id;

                        return (
                          <div
                            key={step.id}
                            className={`p-2.5 rounded-lg border flex items-center justify-between gap-2 transition-all ${
                              isAnchor
                                ? 'bg-emerald-mist dark:bg-emerald-jewel/15 border-emerald-jewel/40 text-plum-deep dark:text-emerald-mist shadow-2xs'
                                : 'bg-white dark:bg-plum-deep/40 border-plum-border dark:border-white/10 text-zinc-700 dark:text-zinc-300'
                            }`}
                          >
                            <div
                              role="button"
                              tabIndex={0}
                              onClick={() => handleToggleMicroStep(goal.id, step.id)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  handleToggleMicroStep(goal.id, step.id);
                                }
                              }}
                              className="flex items-center gap-2 text-xs cursor-pointer flex-1 min-h-[36px]"
                            >
                              <div
                                className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                                  step.completed
                                    ? 'bg-emerald-jewel border-emerald-jewel text-white'
                                    : 'border-plum-border dark:border-white/25 bg-white dark:bg-plum-deep'
                                }`}
                              >
                                {step.completed && <CheckCircle className="w-3 h-3 stroke-[3]" />}
                              </div>
                              <span className={step.completed ? 'line-through text-zinc-400 dark:text-zinc-500' : ''}>
                                {step.title}
                              </span>
                              <span className="text-[11px] text-zinc-500 dark:text-zinc-400 font-mono tabular-nums">
                                ({step.durationMin}m)
                              </span>
                            </div>

                            {/* Select as Anchor Button */}
                            <button
                              onClick={() => handleSelectAnchor(step.id)}
                              className={`touch-target text-[11px] px-2.5 py-1 rounded-lg font-bold cursor-pointer transition-colors ${
                                isAnchor
                                  ? 'bg-emerald-jewel text-white'
                                  : 'bg-plum-soft hover:bg-plum-border dark:bg-plum-royal/30 dark:hover:bg-plum-royal/50 text-plum-royal dark:text-plum-soft'
                              }`}
                            >
                              {isAnchor ? t('anchor_selected_badge') : t('select_as_anchor')}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
        </div>
      </div>
    </div>
  );
};
