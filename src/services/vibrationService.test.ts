// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';

const { state, hapticsMock } = vi.hoisted(() => ({
  state: { isNative: true },
  hapticsMock: {
    impact: vi.fn(async () => {}),
    notification: vi.fn(async () => {}),
    selectionChanged: vi.fn(async () => {}),
  },
}));

vi.mock('../platform/native', () => ({
  isNative: () => state.isNative,
  platform: () => (state.isNative ? 'android' : 'web'),
  getHaptics: async () =>
    state.isNative
      ? {
          Haptics: hapticsMock,
          ImpactStyle: { Heavy: 'HEAVY', Medium: 'MEDIUM', Light: 'LIGHT' },
          NotificationType: { Success: 'SUCCESS', Warning: 'WARNING', Error: 'ERROR' },
        }
      : null,
}));

import { haptic } from './vibrationService';

describe('vibrationService (native Haptics + web navigator.vibrate)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.isNative = true;
  });

  it('routes haptic methods to @capacitor/haptics when native', async () => {
    haptic.vibrateLight();
    haptic.vibrateMedium();
    haptic.vibrateWorkDone();
    haptic.vibrateWarning();
    haptic.vibrateChronographClick();

    // Wait microtasks for lazy dynamic promise
    await Promise.resolve();
    await Promise.resolve();

    expect(hapticsMock.impact).toHaveBeenCalledWith({ style: 'LIGHT' });
    expect(hapticsMock.impact).toHaveBeenCalledWith({ style: 'MEDIUM' });
    expect(hapticsMock.notification).toHaveBeenCalledWith({ type: 'SUCCESS' });
    expect(hapticsMock.notification).toHaveBeenCalledWith({ type: 'WARNING' });
    expect(hapticsMock.selectionChanged).toHaveBeenCalledTimes(1);
  });

  it('falls back to navigator.vibrate on web without invoking native Haptics', () => {
    state.isNative = false;
    const vibrateSpy = vi.fn(() => true);
    Object.defineProperty(navigator, 'vibrate', {
      value: vibrateSpy,
      configurable: true,
      writable: true,
    });

    haptic.vibrateLight();
    haptic.vibrateWorkDone();

    expect(vibrateSpy).toHaveBeenNthCalledWith(1, 25);
    expect(vibrateSpy).toHaveBeenNthCalledWith(2, [100, 60, 100]);
    expect(hapticsMock.impact).not.toHaveBeenCalled();
    expect(hapticsMock.notification).not.toHaveBeenCalled();
  });
});
