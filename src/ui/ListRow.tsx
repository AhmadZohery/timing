import React from 'react';
import { ChevronRight } from 'lucide-react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export interface ListRowProps {
  /** Optional leading icon or avatar slot. */
  leading?: React.ReactNode;
  /** Primary row title. */
  title: React.ReactNode;
  /** Optional secondary description or metadata line. */
  meta?: React.ReactNode;
  /** Optional trailing content (badge, toggle, value). */
  trailing?: React.ReactNode;
  /**
   * Renders an auto-flipping RTL chevron at the inline end.
   * Defaults to `true` when `onClick` is provided and `trailing` is omitted.
   */
  showChevron?: boolean;
  /** When provided, the row renders as an accessible `<button type="button">`. */
  onClick?: React.MouseEventHandler<HTMLButtonElement>;
  disabled?: boolean;
  'aria-label'?: string;
  id?: string;
  className?: string;
}

/**
 * Thumb-friendly 44–56px ListRow primitive (DESIGN.md §8).
 * Uses logical CSS properties and automatically flips directional chevrons in RTL.
 */
export const ListRow: React.FC<ListRowProps> = ({
  leading,
  title,
  meta,
  trailing,
  showChevron,
  onClick,
  disabled = false,
  'aria-label': ariaLabel,
  id,
  className,
}) => {
  const shouldShowChevron = showChevron ?? (Boolean(onClick) && trailing == null);

  const sharedClasses = twMerge(
    clsx(
      'w-full min-h-[48px] px-3.5 py-2.5 rounded-[14px] flex items-center gap-3 text-start',
      'text-zinc-900 dark:text-zinc-100',
      onClick &&
        'cursor-pointer select-none transition-[transform,background-color] duration-150 ease-(--ease-signature) ' +
          'hover:bg-zinc-900/5 dark:hover:bg-white/5 active:scale-[0.97] motion-reduce:active:scale-100 ' +
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--focus-ring) ' +
          'disabled:opacity-50 disabled:pointer-events-none',
      className
    )
  );

  const content = (
    <>
      {leading && (
        <span
          className="shrink-0 w-9 h-9 rounded-xl bg-zinc-100 dark:bg-zinc-800/90 text-zinc-700 dark:text-zinc-200 flex items-center justify-center"
          aria-hidden="true"
        >
          {leading}
        </span>
      )}

      <span className="min-w-0 flex-1 flex flex-col justify-center">
        <span className="text-sm font-semibold leading-snug text-zinc-900 dark:text-zinc-100 truncate">
          {title}
        </span>
        {meta != null && (
          <span className="text-xs leading-normal text-zinc-600 dark:text-zinc-400 mt-0.5 truncate">
            {meta}
          </span>
        )}
      </span>

      {(trailing != null || shouldShowChevron) && (
        <span className="shrink-0 flex items-center gap-2 text-zinc-500 dark:text-zinc-400">
          {trailing}
          {shouldShowChevron && (
            <ChevronRight
              className="w-4 h-4 shrink-0 rtl:-scale-x-100"
              aria-hidden="true"
            />
          )}
        </span>
      )}
    </>
  );

  if (onClick) {
    return (
      <button
        id={id}
        type="button"
        onClick={onClick}
        disabled={disabled}
        aria-label={ariaLabel}
        className={sharedClasses}
      >
        {content}
      </button>
    );
  }

  return (
    <div id={id} aria-label={ariaLabel} className={sharedClasses}>
      {content}
    </div>
  );
};
