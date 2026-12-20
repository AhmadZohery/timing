import { describe, expect, it } from 'vitest';
import {
  DEFAULT_HOME_ROUTINE_HABITS,
  resolveVisibleRoutineHabits,
  toggleRoutineHabitSelection,
} from './homeRoutineHabits';

describe('homeRoutineHabits', () => {
  it('defaults to all 7 habits when unset or invalid/empty', () => {
    expect(resolveVisibleRoutineHabits(undefined)).toEqual(DEFAULT_HOME_ROUTINE_HABITS);
    expect(resolveVisibleRoutineHabits(null)).toEqual(DEFAULT_HOME_ROUTINE_HABITS);
    expect(resolveVisibleRoutineHabits([])).toEqual(DEFAULT_HOME_ROUTINE_HABITS);
    expect(resolveVisibleRoutineHabits(['unknown' as never])).toEqual(DEFAULT_HOME_ROUTINE_HABITS);
  });

  it('deduplicates, removes unknown ids, and preserves canonical order', () => {
    expect(
      resolveVisibleRoutineHabits([
        'fasting',
        'adhkar',
        'fasting',
        'bogus' as never,
        'quran_wird',
      ])
    ).toEqual(['quran_wird', 'adhkar', 'fasting']);
  });

  it('allows existing users starting at 7 to toggle off down to 3', () => {
    let current = [...DEFAULT_HOME_ROUTINE_HABITS];
    const r1 = toggleRoutineHabitSelection(current, 'surah_kahf');
    expect(r1.ok).toBe(true);
    if (!r1.ok) return;
    current = r1.next;
    expect(current).toHaveLength(6);

    const r2 = toggleRoutineHabitSelection(current, 'fasting');
    expect(r2.ok).toBe(true);
    if (!r2.ok) return;
    current = r2.next;
    expect(current).toHaveLength(5);

    const r3 = toggleRoutineHabitSelection(current, 'surah_mulk');
    expect(r3.ok).toBe(true);
    if (!r3.ok) return;
    current = r3.next;
    expect(current).toHaveLength(4);

    const r4 = toggleRoutineHabitSelection(current, 'gym_anchor');
    expect(r4.ok).toBe(true);
    if (!r4.ok) return;
    current = r4.next;
    expect(current).toEqual(['quran_wird', 'adhkar', 'work_sprint']);

    // Cannot go below 3
    const r5 = toggleRoutineHabitSelection(current, 'work_sprint');
    expect(r5).toEqual({ ok: false, reason: 'min' });
  });

  it('enforces max 5 when adding habits', () => {
    const four = resolveVisibleRoutineHabits(['quran_wird', 'adhkar', 'work_sprint', 'gym_anchor']);
    const added = toggleRoutineHabitSelection(four, 'surah_mulk');
    expect(added.ok).toBe(true);
    if (!added.ok) return;
    expect(added.next).toHaveLength(5);

    const overflow = toggleRoutineHabitSelection(added.next, 'fasting');
    expect(overflow).toEqual({ ok: false, reason: 'max' });
  });
});
