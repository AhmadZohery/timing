/**
 * SwipeAction — RTL-aware swipe-to-complete row wrapper (DESIGN.md §5 & §6).
 *
 * - Swipe toward inline-start (right in RTL, left in LTR) reveals a `habit-green-ink` check.
 * - Uses framer-motion `drag="x"` with `dragDirectionLock`.
 * - Never applies `data-no-swipe`; only calls `stopPropagation()` on touch events
 *   once horizontal drag locks in the complete direction, preserving vertical scrolling
 *   and opposite-direction station swipes.
 * - Keeps the row's normal inner tap button intact for keyboard and screen reader users.
 */

import React, { useRef, useState } from 'react';
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
  type PanInfo,
} from 'framer-motion';
import { Check } from 'lucide-react';
import { haptic } from '../services/vibrationService';
import { useTranslation } from '../i18n/LanguageContext';
import {
  SWIPE_THRESHOLD_RATIO,
  evaluateSwipeAction,
  getCompleteDirectionSign,
  shouldLockCompleteAxis,
} from './swipeActionMath';

export interface SwipeActionProps {
  onComplete: () => void;
  /** Disable swiping (e.g. when the item is already completed). */
  disabled?: boolean;
  /** Optional localized label shown beside the green check icon while revealing. */
  actionLabel?: string;
  /** Fraction of row width required to arm/complete (defaults to 0.35). */
  thresholdRatio?: number;
  /** Optional wrapper classes (use for grid spans, border radius matching the inner card). */
  className?: string;
  children: React.ReactNode;
}

const SNAP_SPRING = {
  type: 'spring' as const,
  stiffness: 400,
  damping: 30,
};

export const SwipeAction: React.FC<SwipeActionProps> = ({
  onComplete,
  disabled = false,
  actionLabel,
  thresholdRatio = SWIPE_THRESHOLD_RATIO,
  className = '',
  children,
}) => {
  const { isRTL, language } = useTranslation();
  const isAr = language === 'ar';
  const prefersReducedMotion = Boolean(useReducedMotion());

  const containerRef = useRef<HTMLDivElement>(null);
  const crossedThresholdRef = useRef(false);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const axisLockedCompleteRef = useRef(false);
  const lastDragEndTimeRef = useRef(0);
  const isDraggingCompleteRef = useRef(false);

  const [isArmed, setIsArmed] = useState(false);
  const [measuredWidth, setMeasuredWidth] = useState(320);

  const x = useMotionValue(0);
  const sign = getCompleteDirectionSign(isRTL);

  const bgOpacity = useTransform(x, (latest) => {
    const progress = Math.max(0, latest * sign);
    return Math.min(1, progress / 36);
  });

  const checkScale = useTransform(x, (latest) => {
    if (prefersReducedMotion) return 1;
    const progress = Math.max(0, latest * sign);
    const ratio = Math.min(1, progress / Math.max(88, measuredWidth * thresholdRatio));
    return 0.65 + ratio * 0.4;
  });

  const maxDrag = Math.max(140, Math.round(measuredWidth * 0.55));
  const dragConstraints = isRTL ? { left: 0, right: maxDrag } : { left: -maxDrag, right: 0 };
  const dragElastic = isRTL ? { left: 0, right: 0.2 } : { left: 0.2, right: 0 };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (disabled || e.touches.length !== 1) {
      touchStartRef.current = null;
      axisLockedCompleteRef.current = false;
      return;
    }
    const touch = e.touches[0];
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
    axisLockedCompleteRef.current = false;
    const width = containerRef.current?.offsetWidth ?? 0;
    if (width > 0) setMeasuredWidth(width);
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (disabled || !touchStartRef.current || e.touches.length !== 1) return;
    const touch = e.touches[0];
    const dx = touch.clientX - touchStartRef.current.x;
    const dy = touch.clientY - touchStartRef.current.y;

    if (!axisLockedCompleteRef.current && shouldLockCompleteAxis(dx, dy, isRTL)) {
      axisLockedCompleteRef.current = true;
    }
    if (axisLockedCompleteRef.current) {
      e.stopPropagation();
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (axisLockedCompleteRef.current) {
      e.stopPropagation();
    }
    touchStartRef.current = null;
    axisLockedCompleteRef.current = false;
  };

  const handleDragStart = () => {
    crossedThresholdRef.current = false;
    isDraggingCompleteRef.current = false;
    const width = containerRef.current?.offsetWidth ?? 0;
    if (width > 0) setMeasuredWidth(width);
  };

  const handleDrag = (_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    const width = containerRef.current?.offsetWidth ?? measuredWidth;
    const evaluation = evaluateSwipeAction({
      offsetX: info.offset.x,
      velocityX: info.velocity.x,
      width,
      isRTL,
      thresholdRatio,
    });

    if (evaluation.progressPx > 8) {
      isDraggingCompleteRef.current = true;
    }

    if (evaluation.crossedDistance && !crossedThresholdRef.current) {
      crossedThresholdRef.current = true;
      setIsArmed(true);
      haptic.vibrateLight();
    } else if (!evaluation.crossedDistance && crossedThresholdRef.current) {
      crossedThresholdRef.current = false;
      setIsArmed(false);
    }
  };

  const handleDragEnd = (_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    const width = containerRef.current?.offsetWidth ?? measuredWidth;
    const evaluation = evaluateSwipeAction({
      offsetX: info.offset.x,
      velocityX: info.velocity.x,
      width,
      isRTL,
      thresholdRatio,
    });

    if (isDraggingCompleteRef.current || evaluation.progressPx > 8) {
      lastDragEndTimeRef.current = Date.now();
    }

    crossedThresholdRef.current = false;
    isDraggingCompleteRef.current = false;
    setIsArmed(false);

    if (evaluation.shouldComplete) {
      haptic.vibrateWorkDone();
      onComplete();
    }
  };

  const handleClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
    // framer-motion delivers onDragEnd on its next frame, so the synthetic click can arrive BEFORE
    // handleDragEnd runs. Suppress while a drag is still in progress as well as shortly after it.
    if (isDraggingCompleteRef.current || Date.now() - lastDragEndTimeRef.current < 350) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  const resolvedLabel = actionLabel ?? (isAr ? 'إتمام' : 'Done');

  if (disabled) {
    return (
      // Keep click suppression: right after a swipe completes, `disabled` flips to true and the
      // trailing synthetic click must not open the card underneath.
      <div ref={containerRef} onClickCapture={handleClickCapture} className={`relative rounded-[22px] ${className}`}>
        {children}
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
      className={`relative overflow-hidden rounded-[22px] ${className}`}
    >
      {/* Revealed green-ink completion layer aligned to inline-end (exposed by swiping toward inline-start) */}
      <motion.div
        aria-hidden="true"
        style={{ opacity: bgOpacity }}
        className="absolute inset-0 bg-habit-green-ink text-white flex items-center justify-end px-5 pointer-events-none select-none"
      >
        <motion.div
          style={{ scale: checkScale }}
          className={`flex items-center gap-2 transition-transform ${
            isArmed && !prefersReducedMotion ? 'scale-110' : 'scale-100'
          }`}
        >
          <span className="text-xs font-bold whitespace-nowrap">{resolvedLabel}</span>
          <span className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center">
            <Check className="w-4 h-4 stroke-[2.8]" />
          </span>
        </motion.div>
      </motion.div>

      {/* Foreground draggable row */}
      <motion.div
        drag="x"
        dragDirectionLock
        dragConstraints={dragConstraints}
        dragElastic={dragElastic}
        dragSnapToOrigin
        dragTransition={
          prefersReducedMotion
            ? { bounceStiffness: 900, bounceDamping: 80 }
            : { bounceStiffness: SNAP_SPRING.stiffness, bounceDamping: SNAP_SPRING.damping }
        }
        style={{ x, touchAction: 'pan-y' }}
        onDragStart={handleDragStart}
        onDrag={handleDrag}
        onDragEnd={handleDragEnd}
        onClickCapture={handleClickCapture}
        className="relative z-10 w-full"
      >
        {children}
      </motion.div>
    </div>
  );
};
