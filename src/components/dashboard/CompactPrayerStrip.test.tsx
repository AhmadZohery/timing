// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrayerLocationConfig, PrayerName, PrayerRecord } from '../../types';
import { calculatePrayerTimes, PRESET_CITIES } from '../../utils/prayerCalculator';
import { notify } from '../../ui/toast';
import { CompactPrayerStrip } from './CompactPrayerStrip';

vi.mock('../../ui/toast', () => ({
  notify: {
    info: vi.fn(),
    success: vi.fn(),
    error: vi.fn(),
    reward: vi.fn(),
  },
}));

vi.mock('../../services/soundSynthesizer', () => ({
  soundSynth: {
    playTactileClick: vi.fn(),
  },
}));

vi.mock('../../services/vibrationService', () => ({
  haptic: {
    vibrateLight: vi.fn(),
  },
}));

const CAIRO_PRESET = PRESET_CITIES.find((c) => c.id === 'cairo')!;
const SAVED_CAIRO_LOCATION: PrayerLocationConfig = {
  city: CAIRO_PRESET.id,
  latitude: CAIRO_PRESET.lat,
  longitude: CAIRO_PRESET.lng,
  calculationMethod: CAIRO_PRESET.defaultMethod,
};

/** Build a deterministic timestamp 20 minutes after Asr regardless of host runner timezone. */
function makeAsrWindowDate(): Date {
  const base = new Date(2026, 3, 15, 12, 0, 0);
  const times = calculatePrayerTimes(
    base,
    SAVED_CAIRO_LOCATION.latitude,
    SAVED_CAIRO_LOCATION.longitude,
    SAVED_CAIRO_LOCATION.calculationMethod
  );
  return new Date(times.asr.getTime() + 20 * 60_000);
}

describe('CompactPrayerStrip', () => {
  let container: HTMLDivElement;

  beforeEach(() => {
    (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
      true;
    vi.clearAllMocks();
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  afterEach(() => {
    container.remove();
  });

  it('renders all 5 obligatory prayers with Western tabular-nums dir="ltr" times and min-h-[56px] buttons', async () => {
    // Wednesday 16:00 local time (Asr window active, Maghrib & Isha in future)
    const sampleNow = makeAsrWindowDate();
    const onSelectPrayer = vi.fn();
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <CompactPrayerStrip
          isAr
          now={sampleNow}
          prayerLocation={SAVED_CAIRO_LOCATION}
          prayers={{}}
          onSelectPrayer={onSelectPrayer}
        />
      );
    });

    const strip = container.querySelector('[data-testid="compact-prayer-strip"]');
    expect(strip).not.toBeNull();
    expect(strip!.className).toContain('rounded-[24px]');

    const expectedLabels = ['الفجر', 'الظهر', 'العصر', 'المغرب', 'العشاء'];
    const keys = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const;

    for (let i = 0; i < keys.length; i++) {
      const btn = container.querySelector<HTMLButtonElement>(
        `[data-testid="compact-prayer-${keys[i]}"]`
      );
      expect(btn).not.toBeNull();
      expect(btn!.className).toContain('min-h-[56px]');
      expect(btn!.textContent).toContain(expectedLabels[i]);

      const timeEl = btn!.querySelector('bdi[dir="ltr"]');
      expect(timeEl).not.toBeNull();
      expect(timeEl!.className).toContain('tabular-nums');
      expect(timeEl!.textContent).toMatch(/^\d{1,2}:\d{2}$/);
    }

    await act(async () => {
      root.unmount();
    });
  });

  it('renders green-ink checkmark when logged and soft mint ring for the current unlogged prayer', async () => {
    const sampleNow = makeAsrWindowDate();
    const prayers: Partial<Record<PrayerName, PrayerRecord>> = {
      fajr: { status: 'in_group' },
      dhuhr: { status: 'on_time' },
    };
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <CompactPrayerStrip
          isAr
          now={sampleNow}
          prayerLocation={SAVED_CAIRO_LOCATION}
          prayers={prayers}
          onSelectPrayer={vi.fn()}
        />
      );
    });

    const fajrBtn = container.querySelector<HTMLButtonElement>('[data-testid="compact-prayer-fajr"]')!;
    const dhuhrBtn = container.querySelector<HTMLButtonElement>('[data-testid="compact-prayer-dhuhr"]')!;
    const asrBtn = container.querySelector<HTMLButtonElement>('[data-testid="compact-prayer-asr"]')!;

    expect(fajrBtn.getAttribute('data-prayer-state')).toBe('logged');
    expect(fajrBtn.querySelector('svg')).not.toBeNull();
    expect(fajrBtn.innerHTML).toContain('emerald-jewel');

    expect(dhuhrBtn.getAttribute('data-prayer-state')).toBe('logged');
    expect(dhuhrBtn.querySelector('svg')).not.toBeNull();

    // Asr is the active window and unlogged -> Royal Plum jewel highlight with Solar Gold ring
    expect(asrBtn.getAttribute('data-prayer-state')).toBe('current');
    expect(asrBtn.className).toContain('bg-plum-royal');
    expect(asrBtn.innerHTML).toContain('solar-gold');
    expect(container.textContent).toContain('2/5');

    await act(async () => {
      root.unmount();
    });
  });

  it('safely labels future prayers, prevents premature logging on future tap, and invokes callback on due/current tap', async () => {
    const sampleNow = makeAsrWindowDate();
    const onSelectPrayer = vi.fn();
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <CompactPrayerStrip
          isAr
          now={sampleNow}
          prayerLocation={SAVED_CAIRO_LOCATION}
          prayers={{ fajr: { status: 'on_time' } }}
          onSelectPrayer={onSelectPrayer}
        />
      );
    });

    const ishaBtn = container.querySelector<HTMLButtonElement>('[data-testid="compact-prayer-isha"]')!;
    expect(ishaBtn.getAttribute('data-prayer-state')).toBe('future');
    expect(ishaBtn.getAttribute('aria-disabled')).toBe('true');
    expect(ishaBtn.getAttribute('aria-label')).toContain('لم يحن وقتها بعد');

    // Tapping a future prayer shows gentle info toast without calling onSelectPrayer
    await act(async () => {
      ishaBtn.click();
    });
    expect(onSelectPrayer).not.toHaveBeenCalled();
    expect(notify.info).toHaveBeenCalledTimes(1);

    // Tapping the current/due prayer invokes onSelectPrayer with its exact key
    const asrBtn = container.querySelector<HTMLButtonElement>('[data-testid="compact-prayer-asr"]')!;
    await act(async () => {
      asrBtn.click();
    });
    expect(onSelectPrayer).toHaveBeenCalledTimes(1);
    expect(onSelectPrayer).toHaveBeenCalledWith('asr');

    // Tapping an earlier unlogged due prayer (dhuhr) also invokes onSelectPrayer
    const dhuhrBtn = container.querySelector<HTMLButtonElement>('[data-testid="compact-prayer-dhuhr"]')!;
    expect(dhuhrBtn.getAttribute('data-prayer-state')).toBe('due');
    await act(async () => {
      dhuhrBtn.click();
    });
    expect(onSelectPrayer).toHaveBeenCalledWith('dhuhr');

    await act(async () => {
      root.unmount();
    });
  });

  it('opens location modal when no saved prayerLocation exists and falls back to timezone in memory', async () => {
    const sampleNow = makeAsrWindowDate();
    const onSelectPrayer = vi.fn();
    const onOpenLocationModal = vi.fn();
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <CompactPrayerStrip
          isAr
          now={sampleNow}
          prayerLocation={null}
          prayers={{}}
          onSelectPrayer={onSelectPrayer}
          onOpenLocationModal={onOpenLocationModal}
        />
      );
    });

    const asrBtn = container.querySelector<HTMLButtonElement>('[data-testid="compact-prayer-asr"]')!;
    expect(asrBtn.getAttribute('aria-label')).toContain('اضغط لتحديد موقعك');

    await act(async () => {
      asrBtn.click();
    });
    expect(onOpenLocationModal).toHaveBeenCalledTimes(1);
    expect(onSelectPrayer).not.toHaveBeenCalled();

    await act(async () => {
      root.unmount();
    });
  });
});
