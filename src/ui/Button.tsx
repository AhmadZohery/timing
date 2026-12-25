import React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export type ButtonIntent = 'primary' | 'accent' | 'neutral' | 'ghost';
export type ButtonSize = 'sm' | 'md' | 'lg';

const INTENT_CLASSES: Record<ButtonIntent, string> = {
  primary:
    'bg-habit-green-ink text-white hover:bg-habit-green-ink-deep border border-transparent shadow-(--shadow-photometric-sm)',
  accent:
    'bg-habit-flame-ink text-white hover:bg-habit-flame-ink-deep border border-transparent shadow-(--shadow-photometric-sm)',
  neutral:
    'bg-zinc-100 text-zinc-900 border border-zinc-200/90 hover:bg-zinc-200/80 dark:bg-zinc-800 dark:text-zinc-100 dark:border-white/10 dark:hover:bg-zinc-700/90',
  ghost:
    'bg-transparent text-zinc-800 border border-transparent hover:bg-zinc-900/5 dark:text-zinc-200 dark:hover:bg-white/10',
};

const BUTTON_SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'min-h-[44px] px-3.5 py-2 text-xs gap-1.5',
  md: 'min-h-[44px] px-4 py-2.5 text-sm gap-2',
  lg: 'min-h-[52px] px-5 py-3 text-base gap-2.5',
};

const ICON_BUTTON_SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'min-w-[44px] min-h-[44px] w-11 h-11',
  md: 'min-w-[44px] min-h-[44px] w-11 h-11',
  lg: 'min-w-[48px] min-h-[48px] w-12 h-12',
};

const INTERACTIVE_BASE =
  'inline-flex items-center justify-center select-none font-semibold cursor-pointer ' +
  'transition-[transform,background-color,border-color,color,box-shadow] duration-150 ease-(--ease-signature) ' +
  'active:scale-[0.97] motion-reduce:active:scale-100 ' +
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--focus-ring) ' +
  'disabled:opacity-50 disabled:pointer-events-none';

export interface ButtonProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'color'> {
  /** Visual intent anchored to DESIGN.md §2 & §8 contrast tokens. */
  intent?: ButtonIntent;
  /** Size preset — all sizes preserve a ≥44px mobile touch target. */
  size?: ButtonSize;
  /** Optional leading icon slot. */
  leadingIcon?: React.ReactNode;
  /** Optional trailing icon slot. */
  trailingIcon?: React.ReactNode;
  /** Stretches button to fill container width. */
  fullWidth?: boolean;
  /** Ref forwarded to the underlying button element. */
  ref?: React.Ref<HTMLButtonElement>;
}

/**
 * Core tactile Button primitive (DESIGN.md §8).
 * Enforces ≥44px touch targets, WCAG AA `*-ink` contrast fills,
 * `--focus-ring` focus visibility, and `active:scale-[0.97]` press feedback.
 */
export const Button: React.FC<ButtonProps> = ({
  intent = 'neutral',
  size = 'md',
  leadingIcon,
  trailingIcon,
  fullWidth = false,
  type = 'button',
  className,
  children,
  ref,
  ...rest
}) => {
  return (
    <button
      ref={ref}
      type={type}
      className={twMerge(
        clsx(
          INTERACTIVE_BASE,
          'rounded-[14px]',
          INTENT_CLASSES[intent],
          BUTTON_SIZE_CLASSES[size],
          fullWidth && 'w-full',
          className
        )
      )}
      {...rest}
    >
      {leadingIcon && (
        <span className="shrink-0 inline-flex items-center justify-center" aria-hidden="true">
          {leadingIcon}
        </span>
      )}
      <span className="inline-flex items-center justify-center">{children}</span>
      {trailingIcon && (
        <span className="shrink-0 inline-flex items-center justify-center" aria-hidden="true">
          {trailingIcon}
        </span>
      )}
    </button>
  );
};

export interface IconButtonProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'color' | 'aria-label'> {
  /** Required accessible name for icon-only controls (DESIGN.md §7 & §8). */
  'aria-label': string;
  /** Visual intent anchored to DESIGN.md §2 & §8 contrast tokens. */
  intent?: ButtonIntent;
  /** Size preset — all sizes guarantee ≥44×44px minimum touch area. */
  size?: ButtonSize;
  /** Ref forwarded to the underlying button element. */
  ref?: React.Ref<HTMLButtonElement>;
}

/**
 * Icon-only Button primitive (DESIGN.md §8).
 * Requires `aria-label` at the type level and guarantees ≥44×44px hit targets.
 */
export const IconButton: React.FC<IconButtonProps> = ({
  intent = 'ghost',
  size = 'md',
  type = 'button',
  className,
  children,
  ref,
  ...rest
}) => {
  return (
    <button
      ref={ref}
      type={type}
      className={twMerge(
        clsx(
          INTERACTIVE_BASE,
          'rounded-full shrink-0',
          INTENT_CLASSES[intent],
          ICON_BUTTON_SIZE_CLASSES[size],
          className
        )
      )}
      {...rest}
    >
      {children}
    </button>
  );
};
