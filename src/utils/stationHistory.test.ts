// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { STATION_ORDER } from '../constants/stations';
import type { StationId } from '../types';
import {
  buildStationHistoryState,
  getStationHistoryAction,
  hasPushedStationHistory,
} from './stationHistory';

const NON_HOME_STATIONS = STATION_ORDER.filter(
  (station): station is Exclude<StationId, 'HOME'> => station !== 'HOME'
);

describe('stationHistory (shallow 1-level Android Back history)', () => {
  beforeEach(() => {
    window.history.replaceState(null, '', '/');
  });

  it('returns "none" when fromStation === toStation across all stations', () => {
    expect(getStationHistoryAction('HOME', 'HOME', null)).toBe('none');
    expect(
      getStationHistoryAction('HOME', 'HOME', { station: 'HOME', pushedFromHome: false })
    ).toBe('none');

    for (const station of NON_HOME_STATIONS) {
      expect(getStationHistoryAction(station, station, null)).toBe('none');
      expect(
        getStationHistoryAction(station, station, { station, pushedFromHome: true })
      ).toBe('none');
    }
  });

  it('returns "push" for HOME -> station transitions and marks state as pushedFromHome', () => {
    for (const station of NON_HOME_STATIONS) {
      expect(getStationHistoryAction('HOME', station, null)).toBe('push');
      expect(buildStationHistoryState(station, 'push', null)).toEqual({
        station,
        pushedFromHome: true,
      });
    }
  });

  it('returns "replace" for station -> station transitions so stale stations never accumulate', () => {
    for (let i = 0; i < NON_HOME_STATIONS.length - 1; i += 1) {
      const from = NON_HOME_STATIONS[i];
      const to = NON_HOME_STATIONS[i + 1];
      const pushedState = { station: from, pushedFromHome: true };

      expect(getStationHistoryAction(from, to, pushedState)).toBe('replace');
      expect(buildStationHistoryState(to, 'replace', pushedState)).toEqual({
        station: to,
        pushedFromHome: true,
      });
    }
  });

  it('returns "back" for station -> HOME when history.state indicates we pushed from HOME', () => {
    // Explicit pushedFromHome state after HOME -> COMMUTE_MORNING -> WORK_MICRO_SPRINT
    const pushedFromHomeState = {
      station: 'WORK_MICRO_SPRINT' as const,
      pushedFromHome: true,
    };
    expect(getStationHistoryAction('WORK_MICRO_SPRINT', 'HOME', pushedFromHomeState)).toBe('back');

    // Minimal `{ station }` state shape without explicit pushedFromHome boolean
    expect(
      getStationHistoryAction('WORK_MICRO_SPRINT', 'HOME', { station: 'WORK_MICRO_SPRINT' })
    ).toBe('back');
  });

  it('returns "replace" (never "back") when cold-booted at #work_micro_sprint and returning to HOME', () => {
    // Cold boot directly into #work_micro_sprint leaves window.history.state === null
    window.history.replaceState(null, '', '#work_micro_sprint');

    expect(window.history.state).toBeNull();
    expect(getStationHistoryAction('WORK_MICRO_SPRINT', 'HOME')).toBe('replace');
    expect(getStationHistoryAction('WORK_MICRO_SPRINT', 'HOME', undefined)).toBe('replace');
    expect(getStationHistoryAction('WORK_MICRO_SPRINT', 'HOME', {})).toBe('replace');
    expect(getStationHistoryAction('WORK_MICRO_SPRINT', 'HOME', { station: 'HOME' })).toBe(
      'replace'
    );

    // Even if user switches laterally from cold-booted #work_micro_sprint -> GYM_ANCHOR first,
    // returning to HOME must still replace to #home rather than calling history.back() and exiting!
    const lateralAction = getStationHistoryAction('WORK_MICRO_SPRINT', 'GYM_ANCHOR');
    expect(lateralAction).toBe('replace');
    const lateralState = buildStationHistoryState('GYM_ANCHOR', 'replace');
    expect(lateralState).toEqual({ station: 'GYM_ANCHOR', pushedFromHome: false });
    window.history.replaceState(lateralState, '', '#gym_anchor');

    expect(getStationHistoryAction('GYM_ANCHOR', 'HOME')).toBe('replace');
    const homeState = buildStationHistoryState('HOME', 'replace');
    expect(homeState).toEqual({ station: 'HOME', pushedFromHome: false });
    window.history.replaceState(homeState, '', '#home');
    expect(window.location.hash).toBe('#home');
  });

  it('keeps history depth shallow (+1 max) across multi-station journeys starting from HOME', () => {
    const initialLength = window.history.length;

    // 1. HOME -> COMMUTE_MORNING ('push')
    expect(getStationHistoryAction('HOME', 'COMMUTE_MORNING')).toBe('push');
    window.history.pushState(
      buildStationHistoryState('COMMUTE_MORNING', 'push'),
      '',
      '#commute_morning'
    );
    expect(window.history.length).toBe(initialLength + 1);

    // 2. COMMUTE_MORNING -> WORK_MICRO_SPRINT ('replace')
    expect(getStationHistoryAction('COMMUTE_MORNING', 'WORK_MICRO_SPRINT')).toBe('replace');
    window.history.replaceState(
      buildStationHistoryState('WORK_MICRO_SPRINT', 'replace'),
      '',
      '#work_micro_sprint'
    );
    expect(window.history.length).toBe(initialLength + 1);

    // 3. WORK_MICRO_SPRINT -> EVENING_SPRINT ('replace')
    expect(getStationHistoryAction('WORK_MICRO_SPRINT', 'EVENING_SPRINT')).toBe('replace');
    window.history.replaceState(
      buildStationHistoryState('EVENING_SPRINT', 'replace'),
      '',
      '#evening_sprint'
    );
    expect(window.history.length).toBe(initialLength + 1);

    // 4. EVENING_SPRINT -> HOME ('back' pops the single pushed entry)
    expect(getStationHistoryAction('EVENING_SPRINT', 'HOME')).toBe('back');
  });

  it('rejects unknown or malformed station values in hasPushedStationHistory', () => {
    expect(hasPushedStationHistory(null)).toBe(false);
    expect(hasPushedStationHistory('WORK_MICRO_SPRINT')).toBe(false);
    expect(hasPushedStationHistory({ station: 'UNKNOWN_STATION' })).toBe(false);
    expect(hasPushedStationHistory({ station: 'HOME', pushedFromHome: true })).toBe(false);
    expect(hasPushedStationHistory({ station: 'GYM_ANCHOR', pushedFromHome: false })).toBe(false);
    expect(hasPushedStationHistory({ station: 'GYM_ANCHOR', pushedFromHome: true })).toBe(true);
  });
});
