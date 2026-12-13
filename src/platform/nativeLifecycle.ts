import { getAppPlugin, getSplashScreen, getStatusBar, isNative, platform } from './native';
import { nativeNotifications } from './nativeNotifications';

export interface NativeLifecycleOptions {
  /**
   * Attempts to close the top-most open overlay/modal/sheet.
   * Should return true if an overlay was closed.
   */
  closeTopOverlay: () => boolean;
}

const VISIBILITY_DEDUP_MS = 250;

/**
 * Syncs native StatusBar style and overlay behavior with the active Midmar surface theme.
 * Dark / Obsidian surfaces use light status bar text (`Style.Dark`); light surfaces use dark text (`Style.Light`).
 */
export async function syncNativeStatusBar(isDarkSurface: boolean): Promise<void> {
  if (!isNative()) return;
  try {
    const mod = await getStatusBar();
    if (!mod) return;
    const { StatusBar, Style } = mod;

    await StatusBar.setOverlaysWebView({ overlay: true });
    await StatusBar.setStyle({ style: isDarkSurface ? Style.Dark : Style.Light });

    if (platform() === 'android') {
      await StatusBar.setBackgroundColor({
        color: isDarkSurface ? '#141517' : '#f7f7f7',
      });
    }
  } catch (err) {
    console.warn('[NativeLifecycle] StatusBar sync notice:', err);
  }
}

/**
 * Initializes native Capacitor lifecycle listeners (App resume -> visibilitychange refresh,
 * Android hardware backButton -> top-most overlay / history / minimizeApp, SplashScreen hide,
 * and LocalNotifications action listeners).
 * No-ops cleanly on web.
 */
export function initNativeLifecycle(options: NativeLifecycleOptions): () => void {
  if (!isNative()) {
    return () => {};
  }

  let disposed = false;
  let lastNativeVisibilityAt = 0;
  const removers: Array<() => Promise<void>> = [];

  const trackVisibility = () => {
    if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
      lastNativeVisibilityAt = Date.now();
    }
  };

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', trackVisibility);
  }

  void (async () => {
    try {
      const splashMod = await getSplashScreen();
      if (splashMod && !disposed) {
        await splashMod.SplashScreen.hide().catch(() => {});
      }
    } catch {}

    try {
      await nativeNotifications.ensureInitialized();
    } catch {}

    try {
      const appMod = await getAppPlugin();
      if (!appMod || disposed) return;
      const { App } = appMod;

      const resumeHandle = await App.addListener('resume', () => {
        if (typeof document === 'undefined' || document.visibilityState !== 'visible') return;
        // Android WebView usually emits visibilitychange on resume; skip if it fired moments ago
        if (Date.now() - lastNativeVisibilityAt < VISIBILITY_DEDUP_MS) return;
        try {
          document.dispatchEvent(new Event('visibilitychange'));
        } catch {}
      });

      const backHandle = await App.addListener('backButton', ({ canGoBack }) => {
        if (options.closeTopOverlay()) {
          return;
        }
        const hasHistoryBack =
          typeof canGoBack === 'boolean'
            ? canGoBack
            : typeof window !== 'undefined' && window.history.length > 1;

        if (hasHistoryBack && typeof window !== 'undefined') {
          window.history.back();
        } else {
          void App.minimizeApp().catch(() => {});
        }
      });

      if (disposed) {
        await resumeHandle.remove().catch(() => {});
        await backHandle.remove().catch(() => {});
      } else {
        removers.push(() => resumeHandle.remove(), () => backHandle.remove());
      }
    } catch (err) {
      console.warn('[NativeLifecycle] init notice:', err);
    }
  })();

  return () => {
    disposed = true;
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', trackVisibility);
    }
    for (const remove of removers) {
      void remove().catch(() => {});
    }
  };
}
