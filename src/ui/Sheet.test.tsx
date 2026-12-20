// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '../i18n/LanguageContext';
import { modalStore } from '../services/modalStore';
import { Sheet } from './Sheet';

describe('Sheet primitive', () => {
  let container: HTMLDivElement;
  let triggerBtn: HTMLButtonElement;

  beforeEach(() => {
    (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    localStorage.setItem('midmar_lang', 'ar');
    modalStore.clearOverlayStack();

    container = document.createElement('div');
    triggerBtn = document.createElement('button');
    triggerBtn.textContent = 'Open';
    container.appendChild(triggerBtn);
    document.body.appendChild(container);
    triggerBtn.focus();
  });

  afterEach(() => {
    modalStore.clearOverlayStack();
    document.body.style.overflow = '';
    container.remove();
  });

  it('portals a labelled dialog exempted from mobile force-center rule and supports Esc, backdrop pointerdown, and Android Back', async () => {
    const onClose = vi.fn();
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <LanguageProvider>
          <Sheet
            isOpen
            onClose={onClose}
            backHandlerId="test-sheet"
            title="مركز التحكم"
            variant="obsidian"
          >
            <button type="button">Action</button>
          </Sheet>
        </LanguageProvider>
      );
    });

    const dialog = document.body.querySelector('[role="dialog"]') as HTMLElement | null;
    expect(dialog).not.toBeNull();
    expect(dialog?.getAttribute('aria-modal')).toBe('true');
    expect(dialog?.getAttribute('data-sheet')).toBe('true');
    expect(dialog?.className).toContain('celestial-obsidian-stage');
    expect(dialog?.className).toContain('rounded-t-[28px]');

    const labelledBy = dialog?.getAttribute('aria-labelledby');
    expect(labelledBy).toBeTruthy();
    expect(document.getElementById(labelledBy!)?.textContent).toBe('مركز التحكم');

    // Registered with Android Back LIFO stack
    expect(modalStore.getOverlayStackIds()).toContain('test-sheet');
    expect(modalStore.closeTopOverlay()).toBe(true);
    expect(onClose).toHaveBeenCalledTimes(1);

    // Clicking inside the dialog must NOT dismiss
    await act(async () => {
      dialog?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(onClose).toHaveBeenCalledTimes(1);

    // Dismiss on backdrop pointerdown start
    const backdrop = document.body.querySelector('[aria-hidden="true"].fixed.inset-0') as HTMLElement | null;
    expect(backdrop).not.toBeNull();
    await act(async () => {
      backdrop?.dispatchEvent(
        new Event('pointerdown', { bubbles: true, cancelable: true })
      );
    });
    expect(onClose).toHaveBeenCalledTimes(2);

    // Escape closes
    await act(async () => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    expect(onClose).toHaveBeenCalledTimes(3);

    // Body scroll lock applied while open and cleared on unmount
    expect(document.body.style.overflow).toBe('hidden');
    await act(async () => {
      root.unmount();
    });
    expect(document.body.style.overflow).toBe('');
    expect(modalStore.getOverlayStackIds()).not.toContain('test-sheet');
  });

  it('uses sheet-surface for the default light variant and exposes a 44px close button', async () => {
    const onClose = vi.fn();
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <LanguageProvider>
          <Sheet isOpen onClose={onClose} title="Title" closeLabel="إغلاق النافذة">
            <p>Body</p>
          </Sheet>
        </LanguageProvider>
      );
    });

    const dialog = document.body.querySelector('[role="dialog"]') as HTMLElement | null;
    expect(dialog?.className).toContain('sheet-surface');

    const closeBtn = dialog?.querySelector('button[aria-label="إغلاق النافذة"]') as HTMLButtonElement | null;
    expect(closeBtn).not.toBeNull();
    expect(closeBtn?.className).toContain('min-w-[44px]');
    expect(closeBtn?.className).toContain('min-h-[44px]');

    await act(async () => {
      closeBtn?.click();
    });
    expect(onClose).toHaveBeenCalledTimes(1);

    await act(async () => {
      root.unmount();
    });
  });
});
