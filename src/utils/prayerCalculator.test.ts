import { describe, it, expect, vi, afterEach } from 'vitest';
import { Coordinates, CalculationMethod, PrayerTimes } from 'adhan';
import {
  calculatePrayerTimes,
  getNextPrayer,
  PRESET_CITIES,
  detectDefaultCityFromTimezone,
  getLocalDayKey,
  dateFromLocalDayKey,
  getOnlinePrayerSyncSessionKey,
  haversineDistanceKm,
  findNearestPresetCity,
  resolveLocationFromCoordinates,
  CURRENT_LOCATION_LABEL_AR,
} from './prayerCalculator';

describe('prayerCalculator', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('should have preset cities defined with valid coordinates', () => {
    expect(PRESET_CITIES.length).toBeGreaterThan(10);
    const cairo = PRESET_CITIES.find((c) => c.id === 'cairo');
    expect(cairo).toBeDefined();
    expect(cairo?.lat).toBeCloseTo(30.0444, 2);
    expect(cairo?.lng).toBeCloseTo(31.2357, 2);
  });

  it('should calculate valid ascending prayer times for Cairo on a fixed date', () => {
    const testDate = new Date('2026-06-15T12:00:00Z');
    const times = calculatePrayerTimes(testDate, 30.0444, 31.2357, 'egyptian');

    expect(times).toBeDefined();
    expect(times.fajr instanceof Date).toBe(true);
    expect(times.sunrise instanceof Date).toBe(true);
    expect(times.dhuhr instanceof Date).toBe(true);
    expect(times.asr instanceof Date).toBe(true);
    expect(times.maghrib instanceof Date).toBe(true);
    expect(times.isha instanceof Date).toBe(true);

    // Astronomical order verification: Fajr < Sunrise < Dhuhr < Asr < Maghrib < Isha
    expect(times.fajr.getTime()).toBeLessThan(times.sunrise.getTime());
    expect(times.sunrise.getTime()).toBeLessThan(times.dhuhr.getTime());
    expect(times.dhuhr.getTime()).toBeLessThan(times.asr.getTime());
    expect(times.asr.getTime()).toBeLessThan(times.maghrib.getTime());
    expect(times.maghrib.getTime()).toBeLessThan(times.isha.getTime());
  });

  it('should return a preset city from detectDefaultCityFromTimezone', () => {
    const city = detectDefaultCityFromTimezone();
    expect(city).toBeDefined();
    expect(city.id).toBeTypeOf('string');
    expect(city.lat).toBeTypeOf('number');
    expect(city.lng).toBeTypeOf('number');
  });

  describe('getLocalDayKey & midnight rollover helpers', () => {
    it('formats local YYYY-MM-DD with zero-padding and flips across midnight', () => {
      const janEarly = new Date(2026, 0, 5, 0, 5, 0, 0);
      expect(getLocalDayKey(janEarly)).toBe('2026-01-05');

      const beforeMidnight = new Date(2026, 11, 5, 23, 59, 59, 999);
      const atMidnight = new Date(2026, 11, 6, 0, 0, 0, 0);

      expect(getLocalDayKey(beforeMidnight)).toBe('2026-12-05');
      expect(getLocalDayKey(atMidnight)).toBe('2026-12-06');
      expect(getLocalDayKey(beforeMidnight)).not.toBe(getLocalDayKey(atMidnight));
    });

    it('recomputes prayer times and nextPrayer across month/year midnight rollover', () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date(2026, 11, 31, 23, 59, 30, 0));

      const beforeKey = getLocalDayKey(new Date());
      expect(beforeKey).toBe('2026-12-31');
      const decTimes = calculatePrayerTimes(dateFromLocalDayKey(beforeKey), 30.0444, 31.2357, 'egyptian');
      expect(decTimes.isFriday).toBe(false);
      expect(getNextPrayer(decTimes, new Date(), false).englishName).toBe('Fajr (Tomorrow)');

      // Advance past midnight into 2027-01-01 (Friday)
      vi.advanceTimersByTime(60_000);
      const afterNow = new Date();
      const afterKey = getLocalDayKey(afterNow);
      expect(afterKey).toBe('2027-01-01');

      const janTimes = calculatePrayerTimes(dateFromLocalDayKey(afterKey), 30.0444, 31.2357, 'egyptian');
      expect(getLocalDayKey(janTimes.fajr)).toBe('2027-01-01');
      expect(janTimes.isFriday).toBe(true);

      const nextAfterRollover = getNextPrayer(janTimes, afterNow, false);
      expect(nextAfterRollover.name).toBe('fajr');
      expect(nextAfterRollover.englishName).toBe('Fajr');
      expect(nextAfterRollover.minutesRemaining).toBeGreaterThan(60);
    });

    it('falls back safely when dateFromLocalDayKey receives malformed input', () => {
      const parsed = dateFromLocalDayKey('2026-06-15');
      expect(getLocalDayKey(parsed)).toBe('2026-06-15');
      expect(parsed.getHours()).toBe(12);

      const fallback = dateFromLocalDayKey('invalid');
      expect(fallback instanceof Date).toBe(true);
      expect(Number.isNaN(fallback.getTime())).toBe(false);
    });

    it('scopes online sync sessionStorage keys by dayKey, location, and method', () => {
      const day1Cairo = getOnlinePrayerSyncSessionKey('2026-12-05', 'cairo', 30.0444, 31.2357, 'egyptian');
      const day2Cairo = getOnlinePrayerSyncSessionKey('2026-12-06', 'cairo', 30.0444, 31.2357, 'egyptian');
      const day1Makkah = getOnlinePrayerSyncSessionKey('2026-12-05', 'makkah', 21.4225, 39.8262, 'umm_al_qura');
      const day1CairoMwl = getOnlinePrayerSyncSessionKey('2026-12-05', 'cairo', 30.0444, 31.2357, 'mwl');

      expect(day1Cairo).not.toBe(day2Cairo);
      expect(day1Cairo).not.toBe(day1Makkah);
      expect(day1Cairo).not.toBe(day1CairoMwl);
      expect(day1Cairo).toContain('2026-12-05');
      expect(day2Cairo).toContain('2026-12-06');
    });
  });

  describe('adhan reference comparison (±3 min)', () => {
    const testDates = [
      new Date(2026, 0, 15, 12, 0, 0), // 2026-01-15 (Winter)
      new Date(2026, 2, 20, 12, 0, 0), // 2026-03-20 (Vernal Equinox)
      new Date(2026, 5, 21, 12, 0, 0), // 2026-06-21 (Summer Solstice)
    ];
    const prayers = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'] as const;

    it('matches adhan within ±3 minutes for Cairo (30.0444, 31.2357, Egyptian) across 3 dates', () => {
      const coords = new Coordinates(30.0444, 31.2357);
      const params = CalculationMethod.Egyptian();

      for (const date of testDates) {
        const custom = calculatePrayerTimes(date, 30.0444, 31.2357, 'egyptian');
        const ref = new PrayerTimes(coords, date, params);

        for (const prayer of prayers) {
          const absDeltaMin = Math.abs(custom[prayer].getTime() - ref[prayer].getTime()) / 60000;
          expect(
            absDeltaMin,
            `Cairo ${getLocalDayKey(date)} ${prayer} delta=${absDeltaMin.toFixed(2)}m`
          ).toBeLessThanOrEqual(3);
        }
      }
    });

    it('matches adhan within ±3 minutes for Mecca (21.4225, 39.8262, Umm al-Qura) across 3 dates', () => {
      const coords = new Coordinates(21.4225, 39.8262);
      const params = CalculationMethod.UmmAlQura();

      for (const date of testDates) {
        const custom = calculatePrayerTimes(date, 21.4225, 39.8262, 'umm_al_qura');
        const ref = new PrayerTimes(coords, date, params);

        for (const prayer of prayers) {
          const absDeltaMin = Math.abs(custom[prayer].getTime() - ref[prayer].getTime()) / 60000;
          expect(
            absDeltaMin,
            `Mecca ${getLocalDayKey(date)} ${prayer} delta=${absDeltaMin.toFixed(2)}m`
          ).toBeLessThanOrEqual(3);
        }
      }
    });
  });

  describe('nearest preset city & GPS coordinate resolution', () => {
    it('computes accurate great-circle distances via haversineDistanceKm', () => {
      expect(haversineDistanceKm(30.0444, 31.2357, 30.0444, 31.2357)).toBeCloseTo(0, 6);
      const cairoToAlex = haversineDistanceKm(30.0444, 31.2357, 31.2001, 29.9187);
      expect(cairoToAlex).toBeGreaterThan(170);
      expect(cairoToAlex).toBeLessThan(190);
    });

    it('finds the nearest preset city for nearby coordinates and handles invalid inputs', () => {
      // Sharjah -> Dubai
      const nearDubai = findNearestPresetCity(25.3463, 55.4209);
      expect(nearDubai?.city.id).toBe('dubai');
      expect(nearDubai?.distanceKm).toBeLessThan(30);

      // Giza -> Cairo
      const nearCairo = findNearestPresetCity(30.0131, 31.2089);
      expect(nearCairo?.city.id).toBe('cairo');
      expect(nearCairo?.distanceKm).toBeLessThan(15);

      expect(findNearestPresetCity(NaN, 31.2)).toBeNull();
      expect(findNearestPresetCity(30.0, 31.2, [])).toBeNull();
    });

    it('resolves coordinates near a preset city to that city while preserving exact GPS coords', () => {
      const resolved = resolveLocationFromCoordinates(25.3463, 55.4209);
      expect(resolved.matchedCity?.id).toBe('dubai');
      expect(resolved.config).toEqual({
        city: 'dubai',
        latitude: 25.3463,
        longitude: 55.4209,
        calculationMethod: 'umm_al_qura',
      });
      expect(resolved.displayLabelAr).toBe('دبي، الإمارات');
    });

    it('keeps raw coordinates with "موقعي الحالي" label when far from all preset cities', () => {
      // Tokyo (far from any preset city)
      const resolved = resolveLocationFromCoordinates(35.6762, 139.6503);
      expect(resolved.matchedCity).toBeNull();
      expect(resolved.distanceKm).toBeGreaterThan(1000);
      expect(resolved.config).toEqual({
        city: CURRENT_LOCATION_LABEL_AR,
        latitude: 35.6762,
        longitude: 139.6503,
        calculationMethod: 'mwl',
      });
      expect(resolved.displayLabelAr).toBe('موقعي الحالي');
    });
  });
});
