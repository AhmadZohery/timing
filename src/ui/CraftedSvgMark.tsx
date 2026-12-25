import React, { useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

gsap.registerPlugin(DrawSVGPlugin);

export interface CraftedSvgMarkProps {
  /** Built-in Midmar sacred geometry mark. */
  variant?: 'mihrab' | 'crescent';
  size?: number;
  className?: string;
}

/**
 * GSAP DrawSVG-powered sacred mark (Mihrab arch or Crescent) that smoothly
 * draws its outline on mount. Honors `prefers-reduced-motion` and avoids
 * SplitText so cursive Arabic script is never broken.
 */
export const CraftedSvgMark: React.FC<CraftedSvgMarkProps> = ({
  variant = 'mihrab',
  size = 28,
  className = '',
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) return;

    const ctx = gsap.context(() => {
      gsap.from('.js-draw-path', {
        drawSVG: '0%',
        duration: 0.9,
        ease: 'power3.out',
        stagger: 0.1,
      });
    }, svg);

    return () => ctx.revert();
  }, [variant]);

  return (
    <svg
      ref={svgRef}
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {variant === 'mihrab' ? (
        <>
          <path
            className="js-draw-path"
            d="M7 27V16C7 10 11.5 6.5 16 4C20.5 6.5 25 10 25 16V27"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            className="js-draw-path"
            d="M11 27V17C11 13.2 13.4 10.6 16 9C18.6 10.6 21 13.2 21 17V27"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            className="js-draw-path"
            d="M5 27H27"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </>
      ) : (
        <path
          className="js-draw-path"
          d="M20.5 5.5A10.5 10.5 0 1 0 26.5 21.5A8.5 8.5 0 1 1 20.5 5.5Z"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
};
