import { isNative } from '../platform/native';

/**
 * Offline warm-up for the web PWA.
 *
 * Lazy-loaded chunks are only cached by the Service Worker after they are fetched once.
 * Without this, a user who opens only HOME online and later goes offline cannot open other
 * stations/modals. After the first online load (when the device is idle), we fetch every built
 * asset listed in `asset-manifest.json` so the SW runtime cache holds them all.
 *
 * Skipped on: native (assets are bundled in the APK), Save-Data / 2G connections, offline,
 * no Service Worker, and once per build (keyed by the manifest content).
 */
const WARMED_KEY = 'midmar_offline_warmed_build';

type NavigatorWithConnection = Navigator & {
  connection?: { saveData?: boolean; effectiveType?: string };
};

export function shouldWarmOfflineCache(nav: NavigatorWithConnection, native: boolean): boolean {
  if (native) return false;
  if (nav.onLine === false) return false;
  if (!('serviceWorker' in nav)) return false;
  const conn = nav.connection;
  if (conn?.saveData) return false;
  if (conn?.effectiveType && /(^|-)2g$/.test(conn.effectiveType)) return false;
  return true;
}

async function warm(): Promise<void> {
  try {
    const res = await fetch('./asset-manifest.json', { cache: 'no-cache' });
    if (!res.ok) return;
    const text = await res.text();
    const buildKey = String(text.length) + ':' + text.slice(-64);
    if (localStorage.getItem(WARMED_KEY) === buildKey) return;
    const { assets } = JSON.parse(text) as { assets?: string[] };
    if (!Array.isArray(assets)) return;

    // Wait until a Service Worker controls the page, otherwise fetches won't be cached.
    if (!navigator.serviceWorker.controller) {
      await new Promise<void>((resolve) => {
        const done = () => resolve();
        navigator.serviceWorker.addEventListener('controllerchange', done, { once: true });
        setTimeout(done, 10000);
      });
      if (!navigator.serviceWorker.controller) return;
    }

    // Small concurrency so we never compete with user interactions.
    const queue = assets.slice();
    const worker = async () => {
      while (queue.length) {
        if (navigator.onLine === false) return;
        const file = queue.shift();
        if (!file) return;
        try {
          await fetch(`./${file}`, { credentials: 'same-origin' });
        } catch {
          /* ignore individual failures */
        }
      }
    };
    await Promise.all([worker(), worker()]);
    if (navigator.onLine !== false) localStorage.setItem(WARMED_KEY, buildKey);
  } catch {
    /* non-critical */
  }
}

export function scheduleOfflineWarmup(): void {
  if (typeof window === 'undefined') return;
  if (!shouldWarmOfflineCache(navigator as NavigatorWithConnection, isNative())) return;
  const run = () => {
    const idle = (window as Window & { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number })
      .requestIdleCallback;
    if (idle) idle(() => void warm(), { timeout: 15000 });
    else setTimeout(() => void warm(), 8000);
  };
  // Start well after first paint/interaction settles.
  if (document.readyState === 'complete') setTimeout(run, 6000);
  else window.addEventListener('load', () => setTimeout(run, 6000), { once: true });
}
