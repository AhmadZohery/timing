import React from 'react';
import { DotLottieReact } from '@lottiefiles/dotlottie-react';

export interface MilestoneLottieProps {
  /** Path or URL to a .lottie or Lottie JSON asset. */
  src: string;
  loop?: boolean;
  autoplay?: boolean;
  size?: number;
  className?: string;
}

/**
 * Lazy-loadable dotLottie animation wrapper (~50 KB WASM core) reserved for
 * meaningful milestones (5/5 prayers, 30-day streak, Quran Khatm).
 * Always import this component via `lazyWithRetry` so initial HOME startup
 * does not pull the WASM runtime.
 */
export const MilestoneLottie: React.FC<MilestoneLottieProps> = ({
  src,
  loop = false,
  autoplay = true,
  size = 120,
  className = '',
}) => {
  const reducedMotion =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (reducedMotion) return null;

  return (
    <div
      className={`inline-flex items-center justify-center ${className}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <DotLottieReact src={src} loop={loop} autoplay={autoplay} />
    </div>
  );
};
