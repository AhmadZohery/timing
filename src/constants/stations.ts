import type { StationId } from '../types';

/**
 * Canonical ordered list of Midmar stations (starting with HOME).
 * Used for URL/storage validation and prev/next station traversal.
 */
export const STATION_ORDER: readonly StationId[] = [
  'HOME',
  'COMMUTE_MORNING',
  'WORK_MICRO_SPRINT',
  'ONE_SEC_FRICTION',
  'SOCIAL_MEDIA_BREAK',
  'GYM_ANCHOR',
  'EVENING_SPRINT',
  'RETROSPECTIVE_CHECKIN',
  'GRAND_REWARD_STATE',
];
