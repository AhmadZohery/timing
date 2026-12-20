import { describe, expect, it } from 'vitest';
import {
  SWIPE_MIN_VELOCITY_OFFSET,
  SWIPE_THRESHOLD_RATIO,
  SWIPE_VELOCITY_THRESHOLD,
  evaluateSwipeAction,
  getCompleteDirectionSign,
  getInlineStartProgressPx,
  shouldLockCompleteAxis,
} from './swipeActionMath';

describe('swipeActionMath', () => {
  describe('direction helpers (RTL vs LTR)', () => {
    it('maps inline-start direction to +1 (right) in RTL and -1 (left) in LTR', () => {
      expect(getCompleteDirectionSign(true)).toBe(1);
      expect(getCompleteDirectionSign(false)).toBe(-1);
    });

    it('measures positive progress only toward inline-start and clamps the opposite direction to 0', () => {
      // RTL: right (+dx) is toward inline-start; left (-dx) is ignored
      expect(getInlineStartProgressPx(80, true)).toBe(80);
      expect(getInlineStartProgressPx(-80, true)).toBe(0);

      // LTR: left (-dx) is toward inline-start; right (+dx) is ignored
      expect(getInlineStartProgressPx(-80, false)).toBe(80);
      expect(getInlineStartProgressPx(80, false)).toBe(0);
    });
  });

  describe('shouldLockCompleteAxis', () => {
    it('locks only on clear horizontal motion toward inline-start', () => {
      // RTL right swipe locks
      expect(shouldLockCompleteAxis(20, 4, true)).toBe(true);
      // RTL left swipe (opposite / station back) never locks
      expect(shouldLockCompleteAxis(-40, 0, true)).toBe(false);

      // LTR left swipe locks
      expect(shouldLockCompleteAxis(-20, 4, false)).toBe(true);
      // LTR right swipe (opposite / station back) never locks
      expect(shouldLockCompleteAxis(40, 0, false)).toBe(false);
    });

    it('does not lock vertical scrolls or small jitter', () => {
      expect(shouldLockCompleteAxis(18, 25, true)).toBe(false);
      expect(shouldLockCompleteAxis(-18, 25, false)).toBe(false);
      expect(shouldLockCompleteAxis(6, 0, true)).toBe(false);
      expect(shouldLockCompleteAxis(-6, 0, false)).toBe(false);
    });
  });

  describe('evaluateSwipeAction', () => {
    const width = 320;
    const thresholdPx = width * SWIPE_THRESHOLD_RATIO; // 112px

    it('completes when crossing the 35% width threshold toward inline-start', () => {
      const rtlResult = evaluateSwipeAction({
        offsetX: thresholdPx,
        velocityX: 0,
        width,
        isRTL: true,
      });
      expect(rtlResult.crossedDistance).toBe(true);
      expect(rtlResult.crossedVelocity).toBe(false);
      expect(rtlResult.shouldComplete).toBe(true);
      expect(rtlResult.progressRatio).toBe(1);

      const ltrResult = evaluateSwipeAction({
        offsetX: -thresholdPx,
        velocityX: 0,
        width,
        isRTL: false,
      });
      expect(ltrResult.crossedDistance).toBe(true);
      expect(ltrResult.shouldComplete).toBe(true);
      expect(ltrResult.progressRatio).toBe(1);
    });

    it('does not complete below threshold with slow velocity', () => {
      const result = evaluateSwipeAction({
        offsetX: thresholdPx - 1,
        velocityX: 120,
        width,
        isRTL: true,
      });
      expect(result.crossedDistance).toBe(false);
      expect(result.crossedVelocity).toBe(false);
      expect(result.shouldComplete).toBe(false);
      expect(result.progressRatio).toBeCloseTo((thresholdPx - 1) / thresholdPx, 5);
    });

    it('never completes when swiped toward inline-end (opposite direction), even fast', () => {
      const rtlOpposite = evaluateSwipeAction({
        offsetX: -200,
        velocityX: -900,
        width,
        isRTL: true,
      });
      expect(rtlOpposite.progressPx).toBe(0);
      expect(rtlOpposite.shouldComplete).toBe(false);

      const ltrOpposite = evaluateSwipeAction({
        offsetX: 200,
        velocityX: 900,
        width,
        isRTL: false,
      });
      expect(ltrOpposite.progressPx).toBe(0);
      expect(ltrOpposite.shouldComplete).toBe(false);
    });

    it('completes on a fast flick toward inline-start once past minimum offset', () => {
      const rtlFlick = evaluateSwipeAction({
        offsetX: SWIPE_MIN_VELOCITY_OFFSET,
        velocityX: SWIPE_VELOCITY_THRESHOLD,
        width,
        isRTL: true,
      });
      expect(rtlFlick.crossedDistance).toBe(false);
      expect(rtlFlick.crossedVelocity).toBe(true);
      expect(rtlFlick.shouldComplete).toBe(true);

      const ltrFlick = evaluateSwipeAction({
        offsetX: -SWIPE_MIN_VELOCITY_OFFSET,
        velocityX: -SWIPE_VELOCITY_THRESHOLD,
        width,
        isRTL: false,
      });
      expect(ltrFlick.crossedVelocity).toBe(true);
      expect(ltrFlick.shouldComplete).toBe(true);
    });

    it('ignores velocity flicks below minimum displacement', () => {
      const result = evaluateSwipeAction({
        offsetX: SWIPE_MIN_VELOCITY_OFFSET - 1,
        velocityX: SWIPE_VELOCITY_THRESHOLD + 300,
        width,
        isRTL: true,
      });
      expect(result.crossedVelocity).toBe(false);
      expect(result.shouldComplete).toBe(false);
    });

    it('handles zero width without NaN or accidental distance completion', () => {
      const result = evaluateSwipeAction({
        offsetX: 10,
        velocityX: 0,
        width: 0,
        isRTL: false,
      });
      expect(result.progressRatio).toBe(0);
      expect(result.crossedDistance).toBe(false);
      expect(result.shouldComplete).toBe(false);
    });
  });
});
