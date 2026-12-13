import { describe, it, expect, vi, afterEach } from 'vitest';
import { loadWithRetry } from './lazyWithRetry';
import { shouldWarmOfflineCache } from './offlineWarmup';

describe('offline safety', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('never clears caches or reloads when a chunk fails while offline', async () => {
    const deleteSpy = vi.fn();
    const reloadSpy = vi.fn();
    vi.stubGlobal('navigator', { onLine: false });
    vi.stubGlobal('window', {
      sessionStorage: { getItem: () => null, setItem: vi.fn(), removeItem: vi.fn() },
      caches: { keys: async () => ['midmar-sanctuary-v13'], delete: deleteSpy },
      location: { reload: reloadSpy },
    });
    const failing = () => Promise.reject(new Error('Failed to fetch dynamically imported module: /assets/x.js'));
    await expect(loadWithRetry(failing as never, 'OfflineComponent')).rejects.toThrow(/Failed to fetch/);
    expect(deleteSpy).not.toHaveBeenCalled();
    expect(reloadSpy).not.toHaveBeenCalled();
  });

  it('warm-up is skipped on native, offline, save-data and 2g', () => {
    const base = { onLine: true, serviceWorker: {} } as unknown as Navigator;
    expect(shouldWarmOfflineCache(base, false)).toBe(true);
    expect(shouldWarmOfflineCache(base, true)).toBe(false);
    expect(shouldWarmOfflineCache({ ...base, onLine: false } as Navigator, false)).toBe(false);
    expect(
      shouldWarmOfflineCache({ ...base, connection: { saveData: true } } as unknown as Navigator, false)
    ).toBe(false);
    expect(
      shouldWarmOfflineCache({ ...base, connection: { effectiveType: 'slow-2g' } } as unknown as Navigator, false)
    ).toBe(false);
    expect(shouldWarmOfflineCache({ onLine: true } as Navigator, false)).toBe(false);
  });
});
