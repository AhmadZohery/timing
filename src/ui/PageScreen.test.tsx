// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '../i18n/LanguageContext';
import { modalStore } from '../services/modalStore';
import { PageScreen } from './PageScreen';

function mockViewport(compact: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: (query: string) => ({
      matches: compact && query.includes('max-width'),
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }),
  });
}

const flushMicrotasks = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

describe('PageScreen primitive', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    localStorage.setItem('midmar_lang', 'ar');
    modalStore.clearOverlayStack();
    window.history.replaceState({}, '');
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

  it('renders a full-screen page on mobile with RTL back chevron, scroll lock, and force-center exemption', async () => {
    mockViewport(true);
    const onClose = vi.fn();

    await act(async () => {
      root.render(
        <LanguageProvider>
          <PageScreen isOpen onClose={onClose} pageId="quran" title="متابعة القرآن" subtitle="الورد اليومي">
            <p>محتوى الصفحة</p>
          </PageScreen>
        </LanguageProvider>
      );
      await flushMicrotasks();
    });

    const page = document.body.querySelector('[data-testid="page-screen"]') as HTMLElement | null;
    expect(page).not.toBeNull();
    expect(page?.getAttribute('role')).toBe('dialog');
    expect(page?.getAttribute('aria-modal')).toBe('true');
    expect(page?.getAttribute('data-page-screen')).toBe('true');
    expect(page?.className).toContain('fixed inset-0');
    expect(page?.className).toContain('bg-opaline-canvas');
    expect(page?.getAttribute('data-page-tone')).toBe('light');
    expect(page?.className).not.toContain('rounded-[28px]');
    expect(document.body.style.overflow).toBe('hidden');

    const titleId = page?.getAttribute('aria-labelledby');
    expect(titleId && document.getElementById(titleId)?.textContent).toBe('متابعة القرآن');

    const back = document.body.querySelector('[data-testid="page-screen-back"]') as HTMLButtonElement;
    expect(back.getAttribute('aria-label')).toBe('رجوع');
    expect(back.className).toContain('w-11 h-11');

    await act(async () => {
      back.click();
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('registers with Android hardware Back and pushes one history entry that browser back closes', async () => {
    mockViewport(true);
    const onClose = vi.fn();

    await act(async () => {
      root.render(
        <LanguageProvider>
          <PageScreen isOpen onClose={onClose} pageId="adhkar" title="الأذكار">
            <p>ذكر</p>
          </PageScreen>
        </LanguageProvider>
      );
      await flushMicrotasks();
    });

    expect(modalStore.getOverlayStackIds()).toContain('adhkar');
    expect((window.history.state as { midmarPage?: string }).midmarPage).toMatch(/^adhkar:/);

    // Simulate browser / PWA back: state no longer carries our marker.
    await act(async () => {
      window.history.replaceState({}, '');
      window.dispatchEvent(new PopStateEvent('popstate', { state: {} }));
    });
    expect(onClose).toHaveBeenCalledTimes(1);

    // Android hardware back path goes through the LIFO overlay stack.
    onClose.mockClear();
    await act(async () => {
      modalStore.closeTopOverlay();
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('renders a centered desktop dialog with a close (X) button and closes on Escape', async () => {
    mockViewport(false);
    const onClose = vi.fn();

    await act(async () => {
      root.render(
        <LanguageProvider>
          <PageScreen isOpen onClose={onClose} pageId="settings" title="الإعدادات">
            <p>إعدادات</p>
          </PageScreen>
        </LanguageProvider>
      );
      await flushMicrotasks();
    });

    const page = document.body.querySelector('[data-testid="page-screen"]') as HTMLElement | null;
    expect(page?.className).toContain('rounded-[28px]');
    const back = document.body.querySelector('[data-testid="page-screen-back"]') as HTMLButtonElement;
    expect(back.getAttribute('aria-label')).toBe('إغلاق');

    await act(async () => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('renders the sanctuary tone as one seamless plum night surface (body + footer)', async () => {
    mockViewport(true);

    await act(async () => {
      root.render(
        <LanguageProvider>
          <PageScreen
            isOpen
            onClose={() => {}}
            pageId="tasbih"
            title="السبحة"
            tone="sanctuary"
            footer={<button type="button">+1</button>}
          >
            <p>سبحان الله</p>
          </PageScreen>
        </LanguageProvider>
      );
      await flushMicrotasks();
    });

    const page = document.body.querySelector('[data-testid="page-screen"]') as HTMLElement | null;
    expect(page?.getAttribute('data-page-tone')).toBe('sanctuary');
    expect(page?.className).toContain('bg-plum-deep');
    const footerBtn = Array.from(document.body.querySelectorAll('button')).find((b) => b.textContent === '+1');
    expect(footerBtn?.parentElement?.className).toContain('bg-plum-deep');
    expect(footerBtn?.parentElement?.className).not.toContain('bg-white');
  });

  it('renders nothing and touches no history when closed', async () => {
    mockViewport(true);
    const lengthBefore = window.history.length;

    await act(async () => {
      root.render(
        <LanguageProvider>
          <PageScreen isOpen={false} onClose={() => {}} pageId="closed" title="مغلق">
            <p>x</p>
          </PageScreen>
        </LanguageProvider>
      );
      await flushMicrotasks();
    });

    expect(document.body.querySelector('[data-testid="page-screen"]')).toBeNull();
    expect(window.history.length).toBe(lengthBefore);
    expect(modalStore.getOverlayStackIds()).not.toContain('closed');
  });
});
