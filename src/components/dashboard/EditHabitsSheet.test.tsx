// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '../../i18n/LanguageContext';
import { modalStore } from '../../services/modalStore';
import { notify } from '../../ui/toast';
import { DEFAULT_HOME_ROUTINE_HABITS } from './homeRoutineHabits';
import { EditHabitsSheet } from './EditHabitsSheet';

vi.mock('../../ui/toast', () => ({
  notify: {
    info: vi.fn(),
    success: vi.fn(),
    error: vi.fn(),
    reward: vi.fn(),
  },
}));

describe('EditHabitsSheet', () => {
  let container: HTMLDivElement;

  beforeEach(() => {
    (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    localStorage.setItem('midmar_lang', 'ar');
    modalStore.clearOverlayStack();
    vi.clearAllMocks();
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  afterEach(() => {
    modalStore.clearOverlayStack();
    document.body.style.overflow = '';
    container.remove();
  });

  const renderSheet = async (
    selectedHabits: typeof DEFAULT_HOME_ROUTINE_HABITS[number][],
    onChange = vi.fn(),
    onClose = vi.fn()
  ) => {
    const root = createRoot(container);
    await act(async () => {
      root.render(
        <LanguageProvider>
          <EditHabitsSheet
            isOpen
            onClose={onClose}
            isAr
            selectedHabits={selectedHabits}
            onChange={onChange}
          />
        </LanguageProvider>
      );
    });
    return { root, onChange, onClose };
  };

  it('renders all 7 habit toggle rows with Arabic labels, 44px+ height, and Friday note', async () => {
    const { root } = await renderSheet([...DEFAULT_HOME_ROUTINE_HABITS]);
    const dialog = document.body.querySelector('[role="dialog"]');
    expect(dialog).not.toBeNull();

    const switches = Array.from(dialog!.querySelectorAll<HTMLButtonElement>('[role="switch"]'));
    expect(switches).toHaveLength(7);
    for (const sw of switches) {
      expect(sw.className).toContain('min-h-[52px]');
      expect(sw.getAttribute('aria-checked')).toBe('true');
    }
    expect(dialog!.textContent).toContain('تظهر يوم الجمعة فقط');

    await act(async () => {
      root.unmount();
    });
  });

  it('notifies gently when trying to go below 3 or above 5 habits', async () => {
    const onChange = vi.fn();
    const { root } = await renderSheet(['quran_wird', 'adhkar', 'work_sprint'], onChange);
    const switches = Array.from(document.body.querySelectorAll<HTMLButtonElement>('[role="switch"]'));

    // Try turning off one of 3 active habits -> min guard
    await act(async () => {
      switches[0].click();
    });
    expect(onChange).not.toHaveBeenCalled();
    expect(notify.info).toHaveBeenCalledTimes(1);

    // Turning on a 4th works
    await act(async () => {
      switches[3].click();
    });
    expect(onChange).toHaveBeenCalledWith(['quran_wird', 'adhkar', 'work_sprint', 'gym_anchor']);

    await act(async () => {
      root.unmount();
    });

    // At 5 active habits, turning on a 6th triggers max guard
    vi.clearAllMocks();
    const onChangeMax = vi.fn();
    const { root: rootMax } = await renderSheet(
      ['quran_wird', 'adhkar', 'work_sprint', 'gym_anchor', 'surah_mulk'],
      onChangeMax
    );
    const switchesMax = Array.from(document.body.querySelectorAll<HTMLButtonElement>('[role="switch"]'));
    await act(async () => {
      switchesMax[5].click();
    });
    expect(onChangeMax).not.toHaveBeenCalled();
    expect(notify.info).toHaveBeenCalledTimes(1);

    await act(async () => {
      rootMax.unmount();
    });
  });
});
