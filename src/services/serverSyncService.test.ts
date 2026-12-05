import { describe, it, expect, beforeEach, vi } from 'vitest';
import { getOrCreateDeviceId, ServerSyncService } from './serverSyncService';

// Ensure localStorage mock is available in Node test runner
const store: Record<string, string> = {};
const mockLocalStorage = {
  getItem: (key: string) => store[key] || null,
  setItem: (key: string, val: string) => {
    store[key] = val;
  },
  removeItem: (key: string) => {
    delete store[key];
  },
  clear: () => {
    for (const k of Object.keys(store)) {
      delete store[k];
    }
  },
};

if (typeof globalThis.localStorage === 'undefined') {
  Object.defineProperty(globalThis, 'localStorage', {
    value: mockLocalStorage,
    writable: true,
  });
}

describe('ServerSyncService & Delta Sync (OPP-0101)', () => {
  beforeEach(() => {
    globalThis.localStorage.clear();
    vi.restoreAllMocks();
  });

  it('generates and persists a stable client device ID', () => {
    const deviceId1 = getOrCreateDeviceId();
    expect(deviceId1).toBeDefined();
    expect(deviceId1).toMatch(/^dev_[a-z0-9]+_\d+$/);

    // Calling again returns the exact same ID from localStorage
    const deviceId2 = getOrCreateDeviceId();
    expect(deviceId2).toBe(deviceId1);
  });

  it('initializes with default offline status when server is unreachable', () => {
    const service = new ServerSyncService();
    const status = service.getStatus();
    expect(status.pendingSync).toBe(false);
    expect(status.aiConfigured).toBe(false);
    service.destroy();
  });

  it('correctly handles delta sync when server is unreachable gracefully', async () => {
    const service = new ServerSyncService();
    // checkServerAvailability fails
    vi.spyOn(service, 'checkServerAvailability').mockResolvedValue(false);

    const result = await service.syncDelta();
    expect(result.success).toBe(false);
    expect(result.message).toContain('السيرفر غير متصل');
    service.destroy();
  });

  it('treats unauthenticated { status: "ok" } as not available and authenticated { ok: true } as available', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      json: async () => ({}),
    });
    vi.stubGlobal('fetch', fetchMock);

    const service = new ServerSyncService();

    // 1. Unauthenticated production /api/status payload: server reachable but sync NOT usable without a token
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({ status: 'ok', version: '0.0.0' }),
    });
    const unauthAvailable = await service.checkServerAvailability();
    expect(unauthAvailable).toBe(false);
    expect(service.getStatus().isServerAvailable).toBe(false);
    expect(service.getStatus().aiConfigured).toBe(false);

    // 2. Authenticated payload with token
    globalThis.localStorage.setItem('midmar_server_sync_token', 'test-secret');
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({ ok: true, status: 'online', version: '0.0.0', aiConfigured: true }),
    });
    const authAvailable = await service.checkServerAvailability();
    expect(authAvailable).toBe(true);
    expect(service.getStatus().isServerAvailable).toBe(true);
    expect(service.getStatus().aiConfigured).toBe(true);
    expect(fetchMock).toHaveBeenLastCalledWith(
      '/api/status',
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: 'Bearer test-secret' }),
      })
    );

    // 3. Vite dev fallback ({ ok: false, localOnly: true })
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({ ok: false, localOnly: true, uptimeSeconds: 0, aiConfigured: false }),
    });
    const devFallbackAvailable = await service.checkServerAvailability();
    expect(devFallbackAvailable).toBe(false);
    expect(service.getStatus().isServerAvailable).toBe(false);

    service.destroy();
    vi.unstubAllGlobals();
  });
});
