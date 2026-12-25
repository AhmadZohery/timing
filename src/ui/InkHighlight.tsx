import React, { useEffect, useRef } from 'react';
import { annotate } from 'rough-notation';
import type { RoughAnnotation, RoughAnnotationType } from 'rough-notation/lib/model';

export interface InkHighlightProps {
  children: React.ReactNode;
  /** Annotation style drawn around/under the text. */
  type?: RoughAnnotationType;
  /** Stroke color (prefer design token colors via CSS or defaults matching Midmar). */
  color?: string;
  show?: boolean;
  strokeWidth?: number;
  animationDuration?: number;
  multiline?: boolean;
  className?: string;
}

/**
 * Hand-drawn ink annotation primitive powered by rough-notation (~3.8 KB gzip).
 * Ideal for Tadabbur verses, Arabic poetry excerpts, book quotes, and flashcards.
 * Uses generous vertical padding so Arabic tashkeel/diacritics are never clipped,
 * and disables animation when prefers-reduced-motion is enabled.
 */
export const InkHighlight: React.FC<InkHighlightProps> = ({
  children,
  type = 'underline',
  color = 'var(--color-habit-gold, #f59e0b)',
  show = true,
  strokeWidth = 2,
  animationDuration = 650,
  multiline = true,
  className = '',
}) => {
  const ref = useRef<HTMLSpanElement | null>(null);
  const annotationRef = useRef<RoughAnnotation | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const instance = annotate(el, {
      type,
      color,
      strokeWidth,
      multiline,
      padding: type === 'underline' ? [2, 2] : [4, 6],
      animate: !reducedMotion,
      animationDuration,
    });
    annotationRef.current = instance;

    if (show) {
      instance.show();
    }

    return () => {
      instance.remove();
      annotationRef.current = null;
    };
  }, [type, color, strokeWidth, multiline, animationDuration, show]);

  return (
    <span ref={ref} className={`inline ${className}`}>
      {children}
    </span>
  );
};
