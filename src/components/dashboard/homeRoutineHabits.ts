import type { HomeRoutineHabitId } from '../../types';

export interface HomeRoutineHabitMeta {
  id: HomeRoutineHabitId;
  labelAr: string;
  labelEn: string;
  noteAr?: string;
  noteEn?: string;
  conditionalOnFriday?: boolean;
}

export const MIN_HOME_ROUTINE_HABITS = 3;
export const MAX_HOME_ROUTINE_HABITS = 5;

/**
 * Canonical list of the 7 Home "روتين اليوم" habits matching the existing
 * card labels in HomeDashboardView.
 */
export const HOME_ROUTINE_HABITS: readonly HomeRoutineHabitMeta[] = [
  {
    id: 'quran_wird',
    labelAr: 'الورد القرآني واستوديو الحفظ',
    labelEn: 'Daily Quran Wird & Hifz Studio',
  },
  {
    id: 'adhkar',
    labelAr: 'أذكار الصباح والمساء',
    labelEn: 'Morning & Evening Adhkar',
  },
  {
    id: 'work_sprint',
    labelAr: 'شوط التركيز والعمل العميق',
    labelEn: 'Deep Work Micro-Sprint',
  },
  {
    id: 'gym_anchor',
    labelAr: 'مرساة النشاط البدني والرياضة',
    labelEn: 'Daily Physical & Sport Anchor',
  },
  {
    id: 'surah_mulk',
    labelAr: 'سورة الملك (المنجية قبل النوم)',
    labelEn: 'Surah Al-Mulk (Night Protection)',
  },
  {
    id: 'fasting',
    labelAr: 'صيام التطوع والأيام البيض',
    labelEn: 'Sunnah Voluntary Fasting',
  },
  {
    id: 'surah_kahf',
    labelAr: 'سورة الكهف',
    labelEn: 'Surah Al-Kahf',
    noteAr: 'تظهر يوم الجمعة فقط',
    noteEn: 'Shown on Fridays only',
    conditionalOnFriday: true,
  },
] as const;

export const DEFAULT_HOME_ROUTINE_HABITS: readonly HomeRoutineHabitId[] =
  HOME_ROUTINE_HABITS.map((h) => h.id);

const VALID_HABIT_IDS = new Set<string>(DEFAULT_HOME_ROUTINE_HABITS);

/**
 * Resolves the persisted `user_state.settings.homeRoutineHabits` setting.
 * Returns all 7 habits by default when unset (or corrupted/empty) so existing
 * users never lose visible habits unexpectedly.
 */
export function resolveVisibleRoutineHabits(
  saved?: readonly HomeRoutineHabitId[] | null
): HomeRoutineHabitId[] {
  if (!Array.isArray(saved)) {
    return [...DEFAULT_HOME_ROUTINE_HABITS];
  }
  const seen = new Set<HomeRoutineHabitId>();
  for (const id of saved) {
    if (VALID_HABIT_IDS.has(id)) {
      seen.add(id);
    }
  }
  if (seen.size === 0) {
    return [...DEFAULT_HOME_ROUTINE_HABITS];
  }
  return DEFAULT_HOME_ROUTINE_HABITS.filter((id) => seen.has(id));
}

export type ToggleRoutineHabitResult =
  | { ok: true; next: HomeRoutineHabitId[] }
  | { ok: false; reason: 'min' | 'max' };

/**
 * Toggles a habit in the user's selected Home routine list while enforcing
 * min 3 / max 5. Existing users starting at the default (7) can always toggle
 * habits OFF down to 3 without being blocked by the max cap.
 */
export function toggleRoutineHabitSelection(
  current: readonly HomeRoutineHabitId[],
  habitId: HomeRoutineHabitId
): ToggleRoutineHabitResult {
  const normalized = resolveVisibleRoutineHabits(current);
  const isSelected = normalized.includes(habitId);

  if (isSelected) {
    if (normalized.length <= MIN_HOME_ROUTINE_HABITS) {
      return { ok: false, reason: 'min' };
    }
    return { ok: true, next: normalized.filter((id) => id !== habitId) };
  }

  if (normalized.length >= MAX_HOME_ROUTINE_HABITS) {
    return { ok: false, reason: 'max' };
  }

  const nextSet = new Set<HomeRoutineHabitId>(normalized);
  nextSet.add(habitId);
  return { ok: true, next: DEFAULT_HOME_ROUTINE_HABITS.filter((id) => nextSet.has(id)) };
}
