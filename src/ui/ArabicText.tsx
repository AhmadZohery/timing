import React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export type ArabicTextVariant = 'body' | 'ayah' | 'poetry';
/** Arabic typography weight is strictly capped at 700 (DESIGN.md §3.2). */
export type ArabicFontWeight = 400 | 500 | 600 | 700;
export type ArabicTextElement = 'p' | 'span' | 'div' | 'blockquote' | 'h1' | 'h2' | 'h3' | 'h4';

const VARIANT_CLASSES: Record<ArabicTextVariant, string> = {
  body: 'font-sans leading-[1.8]',
  ayah: 'font-quran quranic-text tashkeel-text leading-[2.2] overflow-visible',
  poetry: 'font-quran poetic-calligraphy leading-[2.5] overflow-visible',
};

const BODY_WEIGHT_CLASSES: Record<ArabicFontWeight, string> = {
  400: 'font-normal',
  500: 'font-medium',
  600: 'font-semibold',
  700: 'font-bold',
};

/**
 * Amiri ships only in 400 and 700 (DESIGN.md §3.2) — snap intermediate weights
 * to real face weights to avoid synthetic faux-bold on Qur'anic & poetic text.
 */
const AMIRI_WEIGHT_CLASSES: Record<ArabicFontWeight, string> = {
  400: 'font-normal',
  500: 'font-normal',
  600: 'font-bold',
  700: 'font-bold',
};

const TASHKEEL_UNSAFE_TOKEN_RE =
  /^(?:truncate|line-clamp-\S+|leading-(?:none|tight|snug)|overflow-hidden|tracking-\S+)$/;

function sanitizeVocalizedClasses(className?: string): string | undefined {
  if (!className) return undefined;
  return className
    .split(/\s+/)
    .filter((token) => token.length > 0 && !TASHKEEL_UNSAFE_TOKEN_RE.test(token))
    .join(' ');
}

export interface ArabicTextProps
  extends Omit<React.HTMLAttributes<HTMLElement>, 'dir' | 'lang'> {
  /** Typography treatment: `body` (1.8), `ayah` (Amiri 2.2), or `poetry` (Amiri 2.5). */
  variant?: ArabicTextVariant;
  /** Font weight strictly capped at ≤700 to keep Arabic letter eyelets open. */
  weight?: ArabicFontWeight;
  /** Semantic HTML element to render (defaults to `'p'`). */
  as?: ArabicTextElement;
  /** Text direction (defaults to `'rtl'`). */
  dir?: 'rtl' | 'ltr' | 'auto';
  /** Language tag (defaults to `'ar'`). */
  lang?: string;
}

/**
 * Arabic Typography Primitive (DESIGN.md §3.2 & §8).
 * Protects cursive joining (`tracking-normal`), caps font weight at ≤700,
 * and guarantees unclipped vertical breathing room for vocalized tashkeel.
 */
export const ArabicText: React.FC<ArabicTextProps> = ({
  variant = 'body',
  weight = 400,
  as: Component = 'p',
  dir = 'rtl',
  lang = 'ar',
  className,
  children,
  ...rest
}) => {
  const isVocalized = variant === 'ayah' || variant === 'poetry';
  const weightClass = isVocalized
    ? AMIRI_WEIGHT_CLASSES[weight]
    : BODY_WEIGHT_CLASSES[weight];
  const safeCallerClasses = isVocalized ? sanitizeVocalizedClasses(className) : className;

  return (
    <Component
      dir={dir}
      lang={lang}
      className={twMerge(
        clsx(
          'tracking-normal select-text',
          VARIANT_CLASSES[variant],
          weightClass,
          safeCallerClasses
        )
      )}
      {...rest}
    >
      {children}
    </Component>
  );
};
