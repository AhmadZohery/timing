import { STATION_ORDER } from '../constants/stations';
import type { StationId } from '../types';

export type StationHistoryAction = 'push' | 'replace' | 'back' | 'none';

export interface StationHistoryState {
  station: StationId;
  pushedFromHome: boolean;
}

function isNonHomeStation(value: unknown): value is Exclude<StationId, 'HOME'> {
  return (
    typeof value === 'string' &&
    value !== 'HOME' &&
    STATION_ORDER.includes(value as StationId)
  );
}

/**
 * Checks whether `historyState` represents a shallow 1-level station entry
 * originally pushed on top of `HOME` (rather than a cold-booted deep link).
 */
export function hasPushedStationHistory(historyState: unknown): boolean {
  if (!historyState || typeof historyState !== 'object') {
    return false;
  }
  const candidate = historyState as { station?: unknown; pushedFromHome?: unknown };
  if (typeof candidate.pushedFromHome === 'boolean') {
    return candidate.pushedFromHome && isNonHomeStation(candidate.station);
  }
  return isNonHomeStation(candidate.station);
}

/**
 * Pure shallow 1-level history planner for station switches:
 * - `from === to` -> `'none'`
 * - `HOME -> station` -> `'push'`
 * - `station -> station` -> `'replace'`
 * - `station -> HOME` -> `'back'` when `history.state?.station` indicates we pushed from `HOME`,
 *   otherwise `'replace'` to `#home` so cold-booted stations never accidentally exit the app.
 */
export function getStationHistoryAction(
  fromStation: StationId,
  toStation: StationId,
  historyState: unknown = typeof window !== 'undefined' ? window.history.state : null
): StationHistoryAction {
  if (fromStation === toStation) {
    return 'none';
  }
  if (fromStation === 'HOME') {
    return 'push';
  }
  if (toStation === 'HOME') {
    return hasPushedStationHistory(historyState) ? 'back' : 'replace';
  }
  return 'replace';
}

/**
 * Builds the `History.state` object for `'push'` and `'replace'` transitions,
 * preserving whether the active shallow station entry originated from `HOME`.
 */
export function buildStationHistoryState(
  toStation: StationId,
  action: 'push' | 'replace',
  currentHistoryState: unknown = typeof window !== 'undefined' ? window.history.state : null
): StationHistoryState {
  if (toStation === 'HOME') {
    return { station: 'HOME', pushedFromHome: false };
  }
  if (action === 'push') {
    return { station: toStation, pushedFromHome: true };
  }
  return {
    station: toStation,
    pushedFromHome: hasPushedStationHistory(currentHistoryState),
  };
}
