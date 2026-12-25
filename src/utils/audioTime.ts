/**
 * Shared audio clock helpers for the Atheer studio, mini-player and capsule.
 *
 * Live radio streams report `HTMLMediaElement.duration === Infinity`. Naively
 * formatting that yields "Infinity:NaN:NaN", so every clock goes through these
 * guards instead.
 */

/** True when a raw media duration denotes an unbounded live stream. */
export const isLiveMediaDuration = (rawDuration: number | null | undefined): boolean =>
  rawDuration === Number.POSITIVE_INFINITY;

/** Normalise a raw media duration to a finite whole number of seconds (0 when unknown/live). */
export const normalizeMediaDuration = (rawDuration: number | null | undefined): number => {
  if (typeof rawDuration !== 'number' || !Number.isFinite(rawDuration) || rawDuration <= 0) return 0;
  return Math.floor(rawDuration);
};

/** Format seconds as `mm:ss` or `h:mm:ss`. Non-finite, NaN or negative input renders `00:00`. */
export const formatAudioClock = (sec: number | null | undefined): string => {
  if (typeof sec !== 'number' || !Number.isFinite(sec) || sec <= 0) return '00:00';
  const total = Math.floor(sec);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

export const LIVE_LABEL_AR = 'مباشر';
export const LIVE_LABEL_EN = 'Live';

/**
 * `current / duration` label, or the localized "Live" label for live streams.
 * Returns `null` when there is nothing meaningful to show (unknown duration, not live).
 */
export const formatAudioProgressLabel = (
  currentTime: number,
  duration: number,
  isLive: boolean,
  isAr = true
): string | null => {
  if (isLive || isLiveMediaDuration(duration)) return isAr ? LIVE_LABEL_AR : LIVE_LABEL_EN;
  const dur = normalizeMediaDuration(duration);
  if (dur <= 0) return null;
  return `${formatAudioClock(currentTime)} / ${formatAudioClock(dur)}`;
};
