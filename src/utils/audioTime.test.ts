import { describe, expect, it } from 'vitest';
import {
  formatAudioClock,
  formatAudioProgressLabel,
  isLiveMediaDuration,
  normalizeMediaDuration,
} from './audioTime';

describe('formatAudioClock', () => {
  it('formats minutes and hours', () => {
    expect(formatAudioClock(2)).toBe('00:02');
    expect(formatAudioClock(125.9)).toBe('02:05');
    expect(formatAudioClock(3725)).toBe('1:02:05');
  });

  it('never renders Infinity or NaN', () => {
    expect(formatAudioClock(Number.POSITIVE_INFINITY)).toBe('00:00');
    expect(formatAudioClock(Number.NaN)).toBe('00:00');
    expect(formatAudioClock(-5)).toBe('00:00');
    expect(formatAudioClock(undefined)).toBe('00:00');
    expect(formatAudioClock(null)).toBe('00:00');
  });
});

describe('duration helpers', () => {
  it('detects live streams', () => {
    expect(isLiveMediaDuration(Number.POSITIVE_INFINITY)).toBe(true);
    expect(isLiveMediaDuration(Number.NaN)).toBe(false);
    expect(isLiveMediaDuration(300)).toBe(false);
  });

  it('normalises to finite whole seconds', () => {
    expect(normalizeMediaDuration(Number.POSITIVE_INFINITY)).toBe(0);
    expect(normalizeMediaDuration(Number.NaN)).toBe(0);
    expect(normalizeMediaDuration(301.7)).toBe(301);
  });
});

describe('formatAudioProgressLabel', () => {
  it('shows the live label for radio streams instead of Infinity:NaN:NaN', () => {
    expect(formatAudioProgressLabel(2, Number.POSITIVE_INFINITY, false)).toBe('مباشر');
    expect(formatAudioProgressLabel(2, 0, true)).toBe('مباشر');
    expect(formatAudioProgressLabel(2, 0, true, false)).toBe('Live');
  });

  it('returns null when duration is unknown', () => {
    expect(formatAudioProgressLabel(2, 0, false)).toBeNull();
    expect(formatAudioProgressLabel(2, Number.NaN, false)).toBeNull();
  });

  it('formats on-demand progress', () => {
    expect(formatAudioProgressLabel(65, 3725, false)).toBe('01:05 / 1:02:05');
  });
});
