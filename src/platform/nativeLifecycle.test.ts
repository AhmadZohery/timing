// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';

const { state, appListeners, appMock, statusBarMock, splashScreenMock, nativeNotifInitMock } = vi.hoisted(() => {
  const listeners = new Map<string, Array<(payload?: any) => void>>();
  return {
    state: { isNative: true, platform: 'android' as 'android' | 'ios' | 'web' },
    appListeners: listeners,
    appMock: {
      addListener: vi.fn(async (eventName: string, cb: (payload?: any) => void) => {
        const list = listeners.get(eventName) ?? [];
        list.push(cb);
        listeners.set(eventName, list);
        return {
          remove: async () => {
            listeners.set(
              eventName,
              (listeners.get(eventName) ?? []).filter((fn) => fn !== cb)
            );
          },
        };
      }),
      minimizeApp: vi.fn(async () => {}),
    },
    statusBarMock: {
      setOverlaysWebView: vi.fn(async () => {}),
      setStyle: vi.fn(async () => {}),
      setBackgroundColor: vi.fn(async () => {}),
    },
    splashScreenMock: {
      hide: vi.fn(async () => {}),
    },
    nativeNotifInitMock: vi.fn(async () => {}),
  };
});

vi.mock('./native', () => ({
  isNative: () => state.isNative,
  platform: () => state.platform,
  getAppPlugin: async () => (state.isNative ? { App: appMock } : null),
  getStatusBar: async () =>
    state.isNative
      ? {
          StatusBar: statusBarMock,
          Style: { Dark: 'DARK', Light: 'LIGHT', Default: 'DEFAULT' },
        }
      : null,
  getSplashScreen: async () => (state.isNative ? { SplashScreen: splashScreenMock } : null),
}));

vi.mock('./nativeNotifications', () => ({
  nativeNotifications: {
    ensureInitialized: nativeNotifInitMock,
  },
}));

import { initNativeLifecycle, syncNativeStatusBar } from './nativeLifecycle';
import { modalStore } from '../services/modalStore';

describe('nativeLifecycle & modalStore overlay stack', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.isNative = true;
    state.platform = 'android';
    appListeners.clear();
    modalStore.clearOverlayStack();
    modalStore.close();
  });

  it('closes top-most overlay on backButton before falling back to history.back() or minimizeApp()', async () => {
    const closeFirst = vi.fn();
    const closeSecond = vi.fn();
    modalStore.registerOverlay('settings', closeFirst);
    modalStore.registerOverlay('batteryGuide', closeSecond);

    const historyBackSpy = vi.spyOn(window.history, 'back').mockImplementation(() => {});

    const dispose = initNativeLifecycle({
      closeTopOverlay: () => modalStore.closeTopOverlay(),
    });

    await new Promise((r) => setTimeout(r, 0));

    expect(splashScreenMock.hide).toHaveBeenCalledTimes(1);
    expect(nativeNotifInitMock).toHaveBeenCalledTimes(1);

    const backHandlers = appListeners.get('backButton') ?? [];
    expect(backHandlers).toHaveLength(1);

    // 1st Back press closes top-most overlay ('batteryGuide')
    backHandlers[0]({ canGoBack: true });
    expect(closeSecond).toHaveBeenCalledTimes(1);
    expect(closeFirst).not.toHaveBeenCalled();
    expect(historyBackSpy).not.toHaveBeenCalled();
    expect(appMock.minimizeApp).not.toHaveBeenCalled();

    // 2nd Back press closes 'settings'
    backHandlers[0]({ canGoBack: true });
    expect(closeFirst).toHaveBeenCalledTimes(1);
    expect(historyBackSpy).not.toHaveBeenCalled();

    // 3rd Back press with canGoBack=true navigates history back
    backHandlers[0]({ canGoBack: true });
    expect(historyBackSpy).toHaveBeenCalledTimes(1);
    expect(appMock.minimizeApp).not.toHaveBeenCalled();

    // 4th Back press with canGoBack=false minimizes app
    backHandlers[0]({ canGoBack: false });
    expect(appMock.minimizeApp).toHaveBeenCalledTimes(1);

    historyBackSpy.mockRestore();
    dispose();
  });

  it('dispatches visibilitychange on native App resume when document is visible', async () => {
    const dispose = initNativeLifecycle({
      closeTopOverlay: () => false,
    });

    await new Promise((r) => setTimeout(r, 0));

    const visibilitySpy = vi.fn();
    document.addEventListener('visibilitychange', visibilitySpy);

    const resumeHandlers = appListeners.get('resume') ?? [];
    expect(resumeHandlers).toHaveLength(1);
    resumeHandlers[0]();

    expect(visibilitySpy).toHaveBeenCalledTimes(1);
    document.removeEventListener('visibilitychange', visibilitySpy);
    dispose();
  });

  it('syncs StatusBar style and overlay for dark obsidian vs light surface', async () => {
    await syncNativeStatusBar(true);
    expect(statusBarMock.setOverlaysWebView).toHaveBeenCalledWith({ overlay: true });
    expect(statusBarMock.setStyle).toHaveBeenCalledWith({ style: 'DARK' });
    expect(statusBarMock.setBackgroundColor).toHaveBeenCalledWith({ color: '#141517' });

    await syncNativeStatusBar(false);
    expect(statusBarMock.setStyle).toHaveBeenCalledWith({ style: 'LIGHT' });
    expect(statusBarMock.setBackgroundColor).toHaveBeenCalledWith({ color: '#f7f7f7' });
  });

  it('no-ops cleanly on web', async () => {
    state.isNative = false;
    state.platform = 'web';

    const dispose = initNativeLifecycle({ closeTopOverlay: () => false });
    await syncNativeStatusBar(true);

    expect(appMock.addListener).not.toHaveBeenCalled();
    expect(statusBarMock.setStyle).not.toHaveBeenCalled();
    dispose();
  });
});
