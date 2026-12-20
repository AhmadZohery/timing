import { describe, it, expect, vi, afterEach } from 'vitest';
import { fetchAladhanPrayerTimings, hasSavedPrayerLocation } from './onlinePrayerService';

describe('onlinePrayerService privacy & gating', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('validates saved prayer locations strictly', () => {
    expect(hasSavedPrayerLocation(undefined)).toBe(false);
    expect(hasSavedPrayerLocation(null)).toBe(false);
    expect(
      hasSavedPrayerLocation({
        city: 'dubai',
        latitude: Number.NaN,
        longitude: 55.2708,
        calculationMethod: 'umm_al_qura',
      })
    ).toBe(false);
    expect(
      hasSavedPrayerLocation({
        city: 'dubai',
        latitude: 25.2048,
        longitude: 55.2708,
        calculationMethod: 'umm_al_qura',
      })
    ).toBe(true);
  });

  it('does not call fetch when coordinates are non-finite', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const result = await fetchAladhanPrayerTimings(Number.NaN, 55.2708, 'umm_al_qura');
    expect(result).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
