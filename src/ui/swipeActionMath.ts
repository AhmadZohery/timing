export const SWIPE_THRESHOLD_RATIO = 0.35;
export const SWIPE_VELOCITY_THRESHOLD = 450; // px/s toward inline-start
export const SWIPE_MIN_VELOCITY_OFFSET = 72; // minimum displacement (px) before a flick qualifies — completions are not undoable, so avoid tiny accidental flicks
export const SWIPE_AXIS_LOCK_DX = 10; // px horizontal displacement before locking axis
export const SWIPE_AXIS_LOCK_RATIO = 1.2; // |dx| must exceed |dy| * ratio to lock X

export interface SwipeEvaluationInput {
  offsetX: number;
  velocityX: number;
  width: number;
  isRTL: boolean;
  thresholdRatio?: number;
  velocityThreshold?: number;
  minVelocityOffset?: number;
}

export interface SwipeEvaluationResult {
  /** Non-negative displacement (px) moved toward inline-start. */
  progressPx: number;
  /** Clamped 0..1 progress relative to the distance completion threshold. */
  progressRatio: number;
  /** True when displacement reached >= width * thresholdRatio toward inline-start. */
  crossedDistance: boolean;
  /** True when flick velocity qualifies (with minimum displacement toward inline-start). */
  crossedVelocity: boolean;
  /** True if releasing now should trigger onComplete. */
  shouldComplete: boolean;
}

/**
 * Maps screen horizontal delta sign to inline-start progress.
 * - LTR (inline-start = left): swiping left (`dx < 0`) yields progress -> `-1`
 * - RTL (inline-start = right): swiping right (`dx > 0`) yields progress -> `+1`
 */
export function getCompleteDirectionSign(isRTL: boolean): 1 | -1 {
  return isRTL ? 1 : -1;
}

/** Non-negative distance moved toward inline-start (opposite direction clamps to 0). */
export function getInlineStartProgressPx(offsetX: number, isRTL: boolean): number {
  return Math.max(0, offsetX * getCompleteDirectionSign(isRTL));
}

/**
 * Returns true only once a touch/pointer drag has clearly moved horizontally
 * toward inline-start, leaving vertical scrolling and opposite-direction
 * station swipes unblocked.
 */
export function shouldLockCompleteAxis(
  dx: number,
  dy: number,
  isRTL: boolean,
  minDx: number = SWIPE_AXIS_LOCK_DX,
  ratio: number = SWIPE_AXIS_LOCK_RATIO
): boolean {
  const progress = getInlineStartProgressPx(dx, isRTL);
  return progress >= minDx && Math.abs(dx) > Math.abs(dy) * ratio;
}

/** Evaluates whether a swipe drag crossed the distance or velocity threshold to complete. */
export function evaluateSwipeAction(input: SwipeEvaluationInput): SwipeEvaluationResult {
  const {
    offsetX,
    velocityX,
    width,
    isRTL,
    thresholdRatio = SWIPE_THRESHOLD_RATIO,
    velocityThreshold = SWIPE_VELOCITY_THRESHOLD,
    minVelocityOffset = SWIPE_MIN_VELOCITY_OFFSET,
  } = input;

  const sign = getCompleteDirectionSign(isRTL);
  const progressPx = Math.max(0, offsetX * sign);
  const signedVelocity = velocityX * sign;
  const thresholdPx = width > 0 ? width * thresholdRatio : Number.POSITIVE_INFINITY;
  const progressRatio = width > 0 && thresholdPx > 0 ? Math.min(1, progressPx / thresholdPx) : 0;
  const crossedDistance = width > 0 && progressPx >= thresholdPx;
  const crossedVelocity = progressPx >= minVelocityOffset && signedVelocity >= velocityThreshold;

  return {
    progressPx,
    progressRatio,
    crossedDistance,
    crossedVelocity,
    shouldComplete: crossedDistance || crossedVelocity,
  };
}
