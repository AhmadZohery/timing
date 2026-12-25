// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BookOpen, X } from 'lucide-react';
import { LanguageProvider } from '../i18n/LanguageContext';
import { ThemeProvider } from '../context/ThemeContext';
import { modalStore } from '../services/modalStore';
import { Button, IconButton } from './Button';
import { ArabicText } from './ArabicText';
import { ListRow } from './ListRow';
import { AdaptiveSheetModal } from './AdaptiveSheetModal';
import { CircadianAuroraBackground } from '../components/interactive/CircadianAuroraBackground';

function mockMatchMedia(mobile: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: vi.fn((query: string) => ({
      matches: query.includes('max-width: 767px') ? mobile : false,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
}

describe('Core DESIGN.md §8 UI primitives', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    localStorage.setItem('midmar_lang', 'ar');
    modalStore.clearOverlayStack();

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    modalStore.clearOverlayStack();
    document.body.style.overflow = '';
    container.remove();
  });

  it('Button enforces 44px+ hit targets, WCAG AA intent fills, focus-ring, and active scale', async () => {
    const onPrimaryClick = vi.fn();

    await act(async () => {
      root.render(
        <div>
          <Button intent="primary" size="sm" onClick={onPrimaryClick}>
            حفظ
          </Button>
          <Button intent="accent" size="md">
            انطلق
          </Button>
          <Button intent="neutral" size="lg">
            إلغاء
          </Button>
          <Button intent="ghost" size="sm" disabled>
            خيار
          </Button>
        </div>
      );
    });

    const buttons = Array.from(container.querySelectorAll('button'));
    expect(buttons).toHaveLength(4);

    // Primary intent (habit-green-ink) + sm still >= 44px
    expect(buttons[0].type).toBe('button');
    expect(buttons[0].className).toContain('bg-habit-green-ink');
    expect(buttons[0].className).toContain('text-white');
    expect(buttons[0].className).toContain('min-h-[44px]');
    expect(buttons[0].className).toContain('active:scale-[0.97]');
    expect(buttons[0].className).toContain('focus-visible:outline-(--focus-ring)');

    // Accent intent (habit-flame-ink)
    expect(buttons[1].className).toContain('bg-habit-flame-ink');
    expect(buttons[1].className).toContain('min-h-[44px]');

    // Neutral lg
    expect(buttons[2].className).toContain('min-h-[52px]');

    // Ghost disabled
    expect(buttons[3].disabled).toBe(true);

    await act(async () => {
      buttons[0].click();
    });
    expect(onPrimaryClick).toHaveBeenCalledTimes(1);
  });

  it('IconButton requires aria-label and guarantees 44x44px minimum touch area across sizes', async () => {
    const onClose = vi.fn();

    await act(async () => {
      root.render(
        <div>
          <IconButton aria-label="إغلاق" size="sm" intent="neutral" onClick={onClose}>
            <X className="w-4 h-4" aria-hidden="true" />
          </IconButton>
          <IconButton aria-label="فتح" size="lg" intent="primary">
            <BookOpen className="w-4 h-4" aria-hidden="true" />
          </IconButton>
        </div>
      );
    });

    const closeBtn = container.querySelector('button[aria-label="إغلاق"]') as HTMLButtonElement | null;
    expect(closeBtn).not.toBeNull();
    expect(closeBtn?.className).toContain('min-w-[44px]');
    expect(closeBtn?.className).toContain('min-h-[44px]');
    expect(closeBtn?.className).toContain('active:scale-[0.97]');
    expect(closeBtn?.className).toContain('focus-visible:outline-(--focus-ring)');

    const openBtn = container.querySelector('button[aria-label="فتح"]') as HTMLButtonElement | null;
    expect(openBtn?.className).toContain('min-w-[48px]');
    expect(openBtn?.className).toContain('min-h-[48px]');

    await act(async () => {
      closeBtn?.click();
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('ArabicText applies tashkeel-safe line heights, caps weights <=700, and strips clipping classes on ayah/poetry', async () => {
    await act(async () => {
      root.render(
        <div>
          <ArabicText variant="body" weight={600} data-testid="body">
            مرحباً بك في مضمار
          </ArabicText>
          <ArabicText
            variant="ayah"
            weight={700}
            className="truncate line-clamp-2 leading-tight tracking-wide"
            data-testid="ayah"
          >
            بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
          </ArabicText>
          <ArabicText
            variant="poetry"
            weight={400}
            className="truncate overflow-hidden"
            data-testid="poetry"
          >
            وَمَن يَتَهَيَّب صُعودَ الجِبالِ
          </ArabicText>
        </div>
      );
    });

    const body = container.querySelector('[data-testid="body"]') as HTMLElement;
    expect(body.getAttribute('dir')).toBe('rtl');
    expect(body.getAttribute('lang')).toBe('ar');
    expect(body.className).toContain('leading-[1.8]');
    expect(body.className).toContain('font-semibold');

    const ayah = container.querySelector('[data-testid="ayah"]') as HTMLElement;
    expect(ayah.className).toContain('font-quran');
    expect(ayah.className).toContain('tashkeel-text');
    expect(ayah.className).toContain('leading-[2.2]');
    expect(ayah.className).toContain('font-bold');
    expect(ayah.className).not.toContain('truncate');
    expect(ayah.className).not.toContain('line-clamp-2');
    expect(ayah.className).not.toContain('leading-tight');
    expect(ayah.className).not.toContain('tracking-wide');

    const poetry = container.querySelector('[data-testid="poetry"]') as HTMLElement;
    expect(poetry.className).toContain('font-quran');
    expect(poetry.className).toContain('poetic-calligraphy');
    expect(poetry.className).toContain('leading-[2.5]');
    expect(poetry.className).not.toContain('truncate');
    expect(poetry.className).not.toContain('overflow-hidden');
  });

  it('ListRow renders thumb-friendly row with leading icon, title, meta, and RTL-flipping chevron', async () => {
    const onSelect = vi.fn();

    await act(async () => {
      root.render(
        <div>
          <ListRow
            leading={<BookOpen className="w-4 h-4" />}
            title="ورد القرآن اليومي"
            meta="سورة الملك · 30 آية"
            onClick={onSelect}
          />
          <ListRow
            title="حالة المزامنة"
            trailing={<span data-testid="status-pill">متصل</span>}
          />
        </div>
      );
    });

    const interactiveRow = container.querySelector('button') as HTMLButtonElement | null;
    expect(interactiveRow).not.toBeNull();
    expect(interactiveRow?.className).toContain('min-h-[48px]');
    expect(interactiveRow?.textContent).toContain('ورد القرآن اليومي');
    expect(interactiveRow?.textContent).toContain('سورة الملك · 30 آية');

    const chevron = interactiveRow?.querySelector('svg.rtl\\:-scale-x-100');
    expect(chevron).not.toBeNull();

    await act(async () => {
      interactiveRow?.click();
    });
    expect(onSelect).toHaveBeenCalledTimes(1);

    expect(container.querySelector('[data-testid="status-pill"]')?.textContent).toBe('متصل');
  });

  it('AdaptiveSheetModal renders bottom Sheet on mobile (<768px) and centered dialog on desktop (>=768px)', async () => {
    const onMobileClose = vi.fn();
    mockMatchMedia(true);

    await act(async () => {
      root.render(
        <LanguageProvider>
          <AdaptiveSheetModal
            isOpen
            onClose={onMobileClose}
            backHandlerId="adaptive-mobile-test"
            title="إعدادات الجوال"
          >
            <p>محتوى الجوال</p>
          </AdaptiveSheetModal>
        </LanguageProvider>
      );
    });

    const mobileDialog = document.body.querySelector('[role="dialog"]') as HTMLElement | null;
    expect(mobileDialog).not.toBeNull();
    expect(mobileDialog?.getAttribute('data-sheet')).toBe('true');

    // Switch to desktop (>=768px)
    const onDesktopClose = vi.fn();
    mockMatchMedia(false);

    await act(async () => {
      root.unmount();
    });
    root = createRoot(container);

    await act(async () => {
      root.render(
        <LanguageProvider>
          <AdaptiveSheetModal
            isOpen
            onClose={onDesktopClose}
            backHandlerId="adaptive-desktop-test"
            title="إعدادات سطح المكتب"
          >
            <p>محتوى سطح المكتب</p>
          </AdaptiveSheetModal>
        </LanguageProvider>
      );
    });

    const desktopDialog = document.body.querySelector('[role="dialog"]') as HTMLElement | null;
    expect(desktopDialog).not.toBeNull();
    expect(desktopDialog?.getAttribute('data-sheet')).toBeNull();
    expect(desktopDialog?.getAttribute('aria-modal')).toBe('true');
    expect(desktopDialog?.className).toContain('modal-surface');

    // Back handler LIFO registered on desktop too
    expect(modalStore.getOverlayStackIds()).toContain('adaptive-desktop-test');
    expect(modalStore.closeTopOverlay()).toBe(true);
    expect(onDesktopClose).toHaveBeenCalledTimes(1);

    // Backdrop pointerdown dismiss
    const backdrop = document.body.querySelector('[aria-hidden="true"].fixed.inset-0') as HTMLElement | null;
    expect(backdrop).not.toBeNull();
    await act(async () => {
      backdrop?.dispatchEvent(new Event('pointerdown', { bubbles: true, cancelable: true }));
    });
    expect(onDesktopClose).toHaveBeenCalledTimes(2);

    // Esc dismiss
    await act(async () => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    expect(onDesktopClose).toHaveBeenCalledTimes(3);
  });

  it('CircadianAuroraBackground renders zero-blur static radial-gradient on mobile (<768px)', async () => {
    mockMatchMedia(true);

    await act(async () => {
      root.render(
        <ThemeProvider>
          <CircadianAuroraBackground />
        </ThemeProvider>
      );
    });

    const aurora = container.querySelector('[data-aurora-mode="static"]') as HTMLElement | null;
    expect(aurora).not.toBeNull();
    expect(aurora?.style.backgroundImage).toContain('radial-gradient');
    expect(container.innerHTML).not.toContain('blur-2xl');
    expect(container.innerHTML).not.toContain('blur-3xl');
    expect(container.innerHTML).not.toContain('animate-pulse');
  });
});
