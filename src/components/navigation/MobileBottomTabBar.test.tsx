// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '../../i18n/LanguageContext';
import { modalStore } from '../../services/modalStore';
import { MobileBottomTabBar, type MobileBottomTabBarProps } from './MobileBottomTabBar';

let mockIsPlayingAudio = false;

vi.mock('../../services/gymFaithAudioService', () => ({
  useAudioState: <T,>(selector: (state: { isPlaying: boolean }) => T): T =>
    selector({ isPlaying: mockIsPlayingAudio }),
}));

describe('MobileBottomTabBar (4-Tab Obsidian Dock)', () => {
  let container: HTMLDivElement;
  let activeRoots: Root[];

  beforeEach(() => {
    (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    localStorage.setItem('midmar_lang', 'ar');
    mockIsPlayingAudio = false;
    activeRoots = [];
    modalStore.clearOverlayStack();
    vi.clearAllMocks();
    window.scrollTo = vi.fn();

    container = document.createElement('div');
    document.body.appendChild(container);
  });

  afterEach(async () => {
    for (const root of activeRoots) {
      await act(async () => {
        root.unmount();
      });
    }
    modalStore.clearOverlayStack();
    document.body.style.overflow = '';
    container.remove();
  });

  const renderDock = async (overrides: Partial<MobileBottomTabBarProps> = {}) => {
    const props: MobileBottomTabBarProps = {
      currentStation: 'HOME',
      completedStations: ['COMMUTE_MORNING'],
      onSelectStation: vi.fn(),
      onOpenLifestyleModal: vi.fn(),
      onOpenEvaluationModal: vi.fn(),
      onOpenCompanionHub: vi.fn(),
      onOpenWirdModal: vi.fn(),
      onOpenAdhkarModal: vi.fn(),
      onOpenTadabburModal: vi.fn(),
      onOpenSmartTasbih: vi.fn(),
      onOpenPrayerLocation: vi.fn(),
      onOpenFaithAudio: vi.fn(),
      ...overrides,
    };

    const root = createRoot(container);
    activeRoots.push(root);
    await act(async () => {
      root.render(
        <LanguageProvider>
          <MobileBottomTabBar {...props} />
        </LanguageProvider>
      );
    });
    return { root, props };
  };

  it('renders 4 Obsidian tabs with 50px+ height, crisp bg-habit-obsidian/97, no backdrop-blur-2xl, and audio dot only when playing', async () => {
    const { root } = await renderDock();

    const nav = container.querySelector('nav');
    expect(nav).not.toBeNull();
    expect(nav?.className).toContain('z-40');

    const shell = nav?.firstElementChild as HTMLElement | null;
    expect(shell?.className).toContain('bg-habit-obsidian/97');
    expect(shell?.className).not.toContain('backdrop-blur-2xl');

    const buttons = Array.from(nav!.querySelectorAll<HTMLButtonElement>('button'));
    expect(buttons).toHaveLength(4);
    expect(buttons.map((b) => b.textContent?.trim())).toEqual(['اليوم', 'المحراب', 'العمل', 'المزيد']);
    for (const btn of buttons) {
      expect(btn.className).toContain('min-h-[50px]');
      expect(btn.className).toContain('min-w-[44px]');
    }
    expect(buttons[1].querySelector('.bg-habit-emerald')).toBeNull();

    await act(async () => {
      root.unmount();
    });
    activeRoots = [];

    // When audio is playing, tiny emerald dot renders beside the Mihrab text label (not over icon)
    mockIsPlayingAudio = true;
    await renderDock();
    const mihrabBtn = container.querySelectorAll<HTMLButtonElement>('nav button')[1];
    const dot = mihrabBtn.querySelector('.bg-habit-emerald');
    expect(dot).not.toBeNull();
    expect(dot?.parentElement?.tagName.toLowerCase()).toBe('span');
    expect(dot?.parentElement?.textContent).toContain('المحراب');
  });

  it('opens MihrabHubSheet (obsidian), switches mutually exclusively to MoreHubSheet, and wires all callbacks', async () => {
    const { props } = await renderDock();
    const dockButtons = Array.from(container.querySelectorAll<HTMLButtonElement>('nav button'));

    // Open Mihrab sheet
    await act(async () => {
      dockButtons[1].click();
    });
    expect(dockButtons[1].getAttribute('aria-expanded')).toBe('true');
    expect(dockButtons[3].getAttribute('aria-expanded')).toBe('false');
    expect(modalStore.getOverlayStackIds()).toEqual(['mobile-mihrab-sheet']);

    const mihrabDialog = Array.from(document.body.querySelectorAll<HTMLElement>('[role="dialog"]')).at(-1);
    expect(mihrabDialog?.className).toContain('celestial-obsidian-stage');

    // Click Atheer Audio inside Mihrab sheet
    const audioCard = Array.from(mihrabDialog!.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.textContent?.includes('استوديو الأثير')
    );
    expect(audioCard).toBeDefined();
    await act(async () => {
      audioCard!.click();
    });
    expect(props.onOpenFaithAudio).toHaveBeenCalledTimes(1);
    expect(modalStore.getOverlayStackIds()).toEqual([]);

    // Open Mihrab again, then switch directly to More -> mutually exclusive state
    await act(async () => {
      dockButtons[1].click();
    });
    expect(modalStore.getOverlayStackIds()).toEqual(['mobile-mihrab-sheet']);

    await act(async () => {
      dockButtons[3].click();
    });
    expect(dockButtons[1].getAttribute('aria-expanded')).toBe('false');
    expect(dockButtons[3].getAttribute('aria-expanded')).toBe('true');
    expect(modalStore.getOverlayStackIds()).toEqual(['mobile-more-sheet']);

    const moreDialog = Array.from(document.body.querySelectorAll<HTMLElement>('[role="dialog"]')).at(-1);
    expect(moreDialog?.className).toContain('sheet-surface');

    // Click Executive Radar row in MoreHubSheet
    const radarRow = Array.from(moreDialog!.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.textContent?.includes('الرادار التنفيذي')
    );
    expect(radarRow).toBeDefined();
    await act(async () => {
      radarRow!.click();
    });
    expect(props.onOpenCompanionHub).toHaveBeenCalledTimes(1);

    // Reopen More and verify Escape closes it cleanly
    await act(async () => {
      dockButtons[3].click();
    });
    expect(modalStore.getOverlayStackIds()).toEqual(['mobile-more-sheet']);
    await act(async () => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    expect(modalStore.getOverlayStackIds()).toEqual([]);
  });

  it('Work tab enters WORK_MICRO_SPRINT from HOME and opens 3-bucket 8-station switcher when already in Work', async () => {
    const { root, props } = await renderDock({ currentStation: 'HOME' });
    const workBtn = container.querySelectorAll<HTMLButtonElement>('nav button')[2];

    await act(async () => {
      workBtn.click();
    });
    expect(props.onSelectStation).toHaveBeenCalledWith('WORK_MICRO_SPRINT');

    await act(async () => {
      root.unmount();
    });
    activeRoots = [];

    // When already on a non-HOME station, tapping Work opens the compact station switcher sheet
    const { props: props2 } = await renderDock({ currentStation: 'WORK_MICRO_SPRINT' });
    const workBtn2 = container.querySelectorAll<HTMLButtonElement>('nav button')[2];
    expect(workBtn2.getAttribute('aria-current')).toBe('page');

    await act(async () => {
      workBtn2.click();
    });
    const dialog = Array.from(document.body.querySelectorAll<HTMLElement>('[role="dialog"]')).at(-1);
    expect(dialog).not.toBeUndefined();
    expect(modalStore.getOverlayStackIds()).toEqual(['mobile-work-sheet']);
    expect(dialog?.textContent).toContain('تنفيذ');
    expect(dialog?.textContent).toContain('درع التشتت');
    expect(dialog?.textContent).toContain('الحصاد');

    // All 8 non-HOME stations are rendered as ListRow buttons inside the 3 bucket sections
    const stationRows = dialog!.querySelectorAll<HTMLButtonElement>('section button');
    expect(stationRows).toHaveLength(8);

    await act(async () => {
      stationRows[4].click();
    });
    expect(props2.onSelectStation).toHaveBeenCalledWith('ONE_SEC_FRICTION');
  });
});
