// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, it, expect, vi, beforeEach } from 'vitest';

const { sonnerMock, toasterPropsMock } = vi.hoisted(() => ({
  sonnerMock: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
  toasterPropsMock: vi.fn(),
}));

vi.mock('sonner', () => ({
  Toaster: (props: Record<string, unknown>) => {
    toasterPropsMock(props);
    return null;
  },
  toast: sonnerMock,
}));

import { AppToaster, notify } from './toast';
import { ThemeProvider } from '../context/ThemeContext';
import { LanguageProvider } from '../i18n/LanguageContext';
import { haptic } from '../services/vibrationService';

describe('notify & AppToaster (Sonner wrapper)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('calls toast.success and triggers light haptic feedback on success', () => {
    const vibrateSpy = vi.spyOn(haptic, 'vibrateLight');

    notify.success('تم الحفظ بنجاح');

    expect(vibrateSpy).toHaveBeenCalledTimes(1);
    expect(sonnerMock.success).toHaveBeenCalledWith(
      'تم الحفظ بنجاح',
      expect.objectContaining({
        className: expect.stringContaining('habit-emerald'),
      })
    );
  });

  it('calls toast.success with gold accent, icon, and light haptic on reward', () => {
    const vibrateSpy = vi.spyOn(haptic, 'vibrateLight');

    notify.reward('إنجاز جديد (+25 نقطة)');

    expect(vibrateSpy).toHaveBeenCalledTimes(1);
    expect(sonnerMock.success).toHaveBeenCalledWith(
      'إنجاز جديد (+25 نقطة)',
      expect.objectContaining({
        className: expect.stringContaining('habit-gold'),
        icon: expect.anything(),
      })
    );
  });

  it('forwards optional Undo action and duration to Sonner', () => {
    const onUndo = vi.fn();

    notify.success('تم الحذف', {
      duration: 5000,
      action: { label: 'تراجع', onClick: onUndo },
    });

    expect(sonnerMock.success).toHaveBeenCalledWith(
      'تم الحذف',
      expect.objectContaining({
        duration: 5000,
        action: { label: 'تراجع', onClick: onUndo },
      })
    );

    const passedAction = sonnerMock.success.mock.calls[0][1].action;
    passedAction.onClick();
    expect(onUndo).toHaveBeenCalledTimes(1);
  });

  it('calls toast.error and toast.info without firing success haptic', () => {
    const vibrateSpy = vi.spyOn(haptic, 'vibrateLight');

    notify.error('حدث خطأ غير متوقع');
    notify.info('معلومة سريعة', { duration: 2500 });

    expect(vibrateSpy).not.toHaveBeenCalled();
    expect(sonnerMock.error).toHaveBeenCalledWith('حدث خطأ غير متوقع', undefined);
    expect(sonnerMock.info).toHaveBeenCalledWith(
      'معلومة سريعة',
      expect.objectContaining({ duration: 2500 })
    );
  });

  it('configures AppToaster with DESIGN.md layer 110, dir from language, richColors off, and safe-area top inset', async () => {
    (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    localStorage.setItem('midmar_lang', 'ar');

    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <ThemeProvider>
          <LanguageProvider>
            <AppToaster />
          </LanguageProvider>
        </ThemeProvider>
      );
    });

    expect(toasterPropsMock).toHaveBeenCalled();
    const lastProps = toasterPropsMock.mock.calls.at(-1)?.[0] as Record<string, unknown>;
    expect(lastProps.position).toBe('top-center');
    expect(lastProps.dir).toBe('rtl');
    expect(lastProps.richColors).toBe(false);
    expect((lastProps.style as Record<string, unknown>)?.zIndex).toBe(110);
    expect(String((lastProps.mobileOffset as Record<string, unknown>)?.top)).toContain(
      'safe-area-inset-top'
    );

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });
});
