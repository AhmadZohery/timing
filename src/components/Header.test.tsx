// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '../i18n/LanguageContext';
import { ThemeProvider } from '../context/ThemeContext';
import { modalStore } from '../services/modalStore';
import { Header } from './Header';

vi.mock('../ui/toast', () => ({
  notify: {
    info: vi.fn(),
    success: vi.fn(),
    error: vi.fn(),
    reward: vi.fn(),
  },
}));

describe('Header (52px Mobile Header + Desktop Preservation)', () => {
  let container: HTMLDivElement;

  beforeEach(() => {
    (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    localStorage.setItem('midmar_lang', 'ar');
    modalStore.clearOverlayStack();
    vi.clearAllMocks();
    window.scrollTo = vi.fn();

    container = document.createElement('div');
    document.body.appendChild(container);
  });

  afterEach(() => {
    modalStore.clearOverlayStack();
    document.body.style.overflow = '';
    container.remove();
  });

  const renderHeader = async (extraProps: Partial<React.ComponentProps<typeof Header>> = {}) => {
    const props: React.ComponentProps<typeof Header> = {
      userState: {
        streakDays: 12,
        streakShields: 2,
        totalPoints: 450,
        survivalMode: false,
      } as React.ComponentProps<typeof Header>['userState'],
      onToggleSurvivalMode: vi.fn(),
      onOpenPanicModal: vi.fn(),
      onOpenBufferModal: vi.fn(),
      onOpenGoalsModal: vi.fn(),
      onOpenBatteryGuide: vi.fn(),
      onOpenSettingsModal: vi.fn(),
      onGoHome: vi.fn(),
      activeProfileName: 'أحمد',
      pendingBufferCount: 0,
      ...extraProps,
    };

    const root = createRoot(container);
    await act(async () => {
      root.render(
        <ThemeProvider>
          <LanguageProvider>
            <Header {...props} />
          </LanguageProvider>
        </ThemeProvider>
      );
    });
    return { root, props };
  };

  it('renders clean 52px mobile header with standalone 44px avatar, greeting, and max 2 end controls without nested buttons', async () => {
    const onOpenCommandPalette = vi.fn();
    const { root } = await renderHeader({ onOpenCommandPalette });

    const header = container.querySelector('header');
    expect(header).not.toBeNull();

    // Verify ZERO nested buttons anywhere in header
    expect(header!.querySelector('button button')).toBeNull();

    const mobileBar = header!.firstElementChild as HTMLElement;
    expect(mobileBar.className).toContain('md:hidden');
    expect(mobileBar.className).toContain('min-h-[52px]');
    expect(mobileBar.textContent).toContain('طاب يومك');

    // Start side: standalone 44x44 avatar button + greeting button
    const startGroup = mobileBar.children[0] as HTMLElement;
    const avatarBtn = startGroup.querySelector<HTMLButtonElement>('button');
    expect(avatarBtn?.className).toContain('min-w-[44px]');
    expect(avatarBtn?.className).toContain('min-h-[44px]');

    // End side: max 2 controls (Streak pill + Search button)
    const endGroup = mobileBar.children[1] as HTMLElement;
    const endButtons = Array.from(endGroup.querySelectorAll<HTMLButtonElement>('button'));
    expect(endButtons).toHaveLength(2);
    expect(endButtons[0].className).toContain('min-h-[44px]');
    expect(endButtons[1].className).toContain('min-w-[44px]');
    expect(endButtons[1].className).toContain('min-h-[44px]');

    // Tapping Search invokes onOpenCommandPalette
    await act(async () => {
      endButtons[1].click();
    });
    expect(onOpenCommandPalette).toHaveBeenCalledTimes(1);

    // Tapping Profile Avatar opens Control Center Sheet
    await act(async () => {
      avatarBtn!.click();
    });
    expect(modalStore.getOverlayStackIds()).toContain('header-control-center');

    await act(async () => {
      root.unmount();
    });
  });

  it('falls back to opening Control Center Sheet when mobile Search is tapped without onOpenCommandPalette', async () => {
    const { root } = await renderHeader({ onOpenCommandPalette: undefined });

    const mobileBar = container.querySelector('header')!.firstElementChild as HTMLElement;
    const endButtons = Array.from(mobileBar.children[1].querySelectorAll<HTMLButtonElement>('button'));
    expect(endButtons).toHaveLength(2);

    await act(async () => {
      endButtons[1].click();
    });
    expect(modalStore.getOverlayStackIds()).toContain('header-control-center');

    await act(async () => {
      root.unmount();
    });
  });
});
