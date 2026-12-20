import React from 'react';
import {
  BookOpen,
  Briefcase,
  CalendarHeart,
  Check,
  Dumbbell,
  Moon,
  Sparkles,
  Sun,
} from 'lucide-react';
import type { HomeRoutineHabitId } from '../../types';
import { Sheet } from '../../ui/Sheet';
import { notify } from '../../ui/toast';
import { haptic } from '../../services/vibrationService';
import { soundSynth } from '../../services/soundSynthesizer';
import {
  HOME_ROUTINE_HABITS,
  MAX_HOME_ROUTINE_HABITS,
  MIN_HOME_ROUTINE_HABITS,
  toggleRoutineHabitSelection,
} from './homeRoutineHabits';

export interface EditHabitsSheetProps {
  isOpen: boolean;
  onClose: () => void;
  isAr: boolean;
  selectedHabits: HomeRoutineHabitId[];
  onChange: (nextHabits: HomeRoutineHabitId[]) => void | Promise<void>;
}

const HABIT_ICONS: Record<HomeRoutineHabitId, React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>> = {
  quran_wird: BookOpen,
  adhkar: Sun,
  work_sprint: Briefcase,
  gym_anchor: Dumbbell,
  surah_mulk: Moon,
  fasting: CalendarHeart,
  surah_kahf: Sparkles,
};

export const EditHabitsSheet: React.FC<EditHabitsSheetProps> = ({
  isOpen,
  onClose,
  isAr,
  selectedHabits,
  onChange,
}) => {
  const selectedSet = new Set(selectedHabits);
  const count = selectedHabits.length;

  const handleToggle = (habitId: HomeRoutineHabitId) => {
    const result = toggleRoutineHabitSelection(selectedHabits, habitId);
    if (!result.ok) {
      if (result.reason === 'min') {
        notify.info(
          isAr
            ? `الحد الأدنى ${MIN_HOME_ROUTINE_HABITS} عادات لتبقى صفحتك الرئيسية متوازنة`
            : `Keep at least ${MIN_HOME_ROUTINE_HABITS} habits visible`
        );
      } else {
        notify.info(
          isAr
            ? `الحد الأقصى ${MAX_HOME_ROUTINE_HABITS} عادات للتركيز — ألغِ اختيار عادة أولاً`
            : `Maximum ${MAX_HOME_ROUTINE_HABITS} habits for focus — turn one off first`
        );
      }
      return;
    }

    soundSynth.playTactileClick();
    haptic.vibrateLight();
    void onChange(result.next);
  };

  const countMessage =
    count > MAX_HOME_ROUTINE_HABITS
      ? isAr
        ? `المعروض حالياً: ${count} — يُنصح باختيار ${MIN_HOME_ROUTINE_HABITS} إلى ${MAX_HOME_ROUTINE_HABITS} عادات للتركيز`
        : `Currently showing ${count} — pick ${MIN_HOME_ROUTINE_HABITS}–${MAX_HOME_ROUTINE_HABITS} for focus`
      : isAr
      ? `المختار: ${count} من ${MAX_HOME_ROUTINE_HABITS}`
      : `Selected: ${count} of ${MAX_HOME_ROUTINE_HABITS}`;

  return (
    <Sheet
      isOpen={isOpen}
      onClose={onClose}
      backHandlerId="edit-home-habits"
      title={isAr ? 'عاداتي' : 'My Habits'}
      subtitle={
        isAr
          ? `اختر ${MIN_HOME_ROUTINE_HABITS}–${MAX_HOME_ROUTINE_HABITS} عادات لتظهر في روتين اليوم`
          : `Choose ${MIN_HOME_ROUTINE_HABITS}–${MAX_HOME_ROUTINE_HABITS} habits to show in today's routine`
      }
      footer={
        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[44px] px-4 py-2.5 rounded-[14px] bg-habit-green-ink hover:bg-habit-green-ink-deep text-white text-sm font-semibold cursor-pointer transition-transform active:scale-[0.97]"
        >
          {isAr ? 'تم' : 'Done'}
        </button>
      }
    >
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2 px-1">
          <p className="text-xs font-medium text-zinc-600 dark:text-zinc-300 tabular-nums">
            {countMessage}
          </p>
        </div>

        <div className="space-y-2" role="group" aria-label={isAr ? 'قائمة العادات' : 'Habits list'}>
          {HOME_ROUTINE_HABITS.map((habit) => {
            const Icon = HABIT_ICONS[habit.id];
            const isSelected = selectedSet.has(habit.id);
            return (
              <button
                key={habit.id}
                type="button"
                role="switch"
                aria-checked={isSelected}
                onClick={() => handleToggle(habit.id)}
                className={`w-full min-h-[52px] px-3.5 py-2.5 rounded-[14px] border flex items-center justify-between gap-3 text-start cursor-pointer transition-colors active:scale-[0.99] ${
                  isSelected
                    ? 'bg-habit-mint-soft/70 dark:bg-emerald-950/35 border-habit-green-ink/35 dark:border-habit-emerald/40 text-zinc-900 dark:text-zinc-100'
                    : 'bg-zinc-50 dark:bg-zinc-850 border-zinc-200 dark:border-zinc-700/80 text-zinc-700 dark:text-zinc-300'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0 flex-1">
                  <span
                    className={`w-9 h-9 rounded-[14px] flex items-center justify-center shrink-0 ${
                      isSelected
                        ? 'bg-habit-green-ink text-white'
                        : 'bg-zinc-200/80 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    <Icon className="w-4 h-4" aria-hidden={true} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold leading-snug">
                      {isAr ? habit.labelAr : habit.labelEn}
                    </span>
                    {(habit.noteAr || habit.noteEn) && (
                      <span className="block text-xs text-zinc-600 dark:text-zinc-400 mt-0.5 leading-snug">
                        {isAr ? habit.noteAr : habit.noteEn}
                      </span>
                    )}
                  </span>
                </span>

                <span
                  aria-hidden="true"
                  className={`w-6 h-6 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                    isSelected
                      ? 'bg-habit-green-ink border-habit-green-ink text-white'
                      : 'bg-white dark:bg-zinc-900 border-zinc-300 dark:border-zinc-600'
                  }`}
                >
                  {isSelected && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </Sheet>
  );
};
