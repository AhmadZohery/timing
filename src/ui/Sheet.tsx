/**
 * Bottom Sheet Primitive — DESIGN.md §8
 *
 * Built directly on the app's existing `framer-motion` runtime (`drag="y"`)
 * to avoid bundling a duplicate `motion` runtime alongside `framer-motion`.
 *
 * Exempted from the mobile force-center rule in `src/index.css` via `data-sheet="true"`.
 */

import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AnimatePresence,
  motion,
  useDragControls,
  useReducedMotion,
  type PanInfo,
} from 'framer-motion';
import { X } from 'lucide-react';
import { useOverlayBackHandler } from '../services/modalStore';
import { useTranslation } from '../i18n/LanguageContext';

export type SheetVariant = 'light' | 'obsidian';

export interface SheetProps {
  isOpen: boolean;
  onClose: () => void;
  /** Accessible dialog title (also displayed when `hideHeader` is false). */
  title: React.ReactNode;
  /** Optional subtitle shown under `title`. */
  subtitle?: React.ReactNode;
  /** Optional action slot placed beside the close button in the header. */
  headerActions?: React.ReactNode;
  /** Optional sticky footer rendered below the scrollable content area. */
  footer?: React.ReactNode;
  /** Surface variant: light (`sheet-surface`, dark-mode aware) or obsidian (`celestial-obsidian-stage`). */
  variant?: SheetVariant;
  /**
   * Optional viewport-height snap ratios in `(0, 1]`, e.g. `[0.5, 0.9]`.
   * Dragging settles onto the nearest snap point or dismisses below the lowest snap.
   */
  snapPoints?: readonly number[];
  /** Starting index into `snapPoints` (defaults to the tallest snap point). */
  initialSnap?: number;
  /** Stable id for Android Back LIFO registration via `useOverlayBackHandler`. */
  backHandlerId?: string;
  /** Accessible label for the close button. */
  closeLabel?: string;
  /** Hides the close button when another dismissal control is provided. */
  showCloseButton?: boolean;
  /** Ref receiving initial focus when the sheet opens (defaults to the sheet panel). */
  initialFocusRef?: React.RefObject<HTMLElement | null>;
  /** Extra classes applied to the sheet panel container. */
  className?: string;
  /** Extra classes applied to the scrollable body wrapper. */
  contentClassName?: string;
  children: React.ReactNode;
}

const SPRING_TRANSITION = {
  type: 'spring' as const,
  stiffness: 400,
  damping: 30,
};

const REDUCED_TRANSITION = {
  duration: 0.01,
};

const INTERACTIVE_DRAG_IGNORE_SELECTOR =
  'button, a, input, select, textarea, [role="button"], [role="slider"], [data-no-sheet-drag]';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

let openSheetLockCount = 0;
let previousBodyOverflow = '';

function lockBodyScroll(): () => void {
  if (typeof document === 'undefined') return () => {};
  if (openSheetLockCount === 0) {
    previousBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
  }
  openSheetLockCount += 1;
  return () => {
    openSheetLockCount = Math.max(0, openSheetLockCount - 1);
    if (openSheetLockCount === 0) {
      document.body.style.overflow = previousBodyOverflow;
    }
  };
}

function getViewportHeight(): number {
  if (typeof window === 'undefined') return 800;
  return window.visualViewport?.height ?? window.innerHeight ?? 800;
}

function normalizeSnapPoints(points?: readonly number[]): number[] {
  if (!points || points.length === 0) return [];
  const valid = points
    .filter((n) => Number.isFinite(n) && n > 0.1 && n <= 1)
    .map((n) => Number(n.toFixed(3)));
  return Array.from(new Set(valid)).sort((a, b) => a - b);
}

export const Sheet: React.FC<SheetProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  headerActions,
  footer,
  variant = 'light',
  snapPoints,
  initialSnap,
  backHandlerId,
  closeLabel,
  showCloseButton = true,
  initialFocusRef,
  className = '',
  contentClassName = '',
  children,
}) => {
  const reactId = useId();
  const titleId = `sheet-title-${reactId}`;
  const overlayId = backHandlerId || `sheet-${reactId}`;
  const { language } = useTranslation();
  const isAr = language === 'ar';
  const prefersReducedMotion = Boolean(useReducedMotion());
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  });

  // Register with Android hardware Back LIFO stack while open
  useOverlayBackHandler(overlayId, isOpen, onClose);

  const sortedSnaps = useMemo(() => normalizeSnapPoints(snapPoints), [snapPoints]);
  const resolvedInitialSnap = useMemo(() => {
    if (sortedSnaps.length === 0) return 0;
    if (typeof initialSnap === 'number' && initialSnap >= 0 && initialSnap < sortedSnaps.length) {
      return initialSnap;
    }
    return sortedSnaps.length - 1;
  }, [initialSnap, sortedSnaps.length]);

  const resolvedCloseLabel = closeLabel ?? (isAr ? 'إغلاق' : 'Close');

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <SheetBody
          key={overlayId}
          titleId={titleId}
          title={title}
          subtitle={subtitle}
          headerActions={headerActions}
          footer={footer}
          variant={variant}
          sortedSnaps={sortedSnaps}
          initialSnapIndex={resolvedInitialSnap}
          closeLabel={resolvedCloseLabel}
          showCloseButton={showCloseButton}
          initialFocusRef={initialFocusRef}
          className={className}
          contentClassName={contentClassName}
          prefersReducedMotion={prefersReducedMotion}
          onCloseRef={onCloseRef}
          onClose={onClose}
        >
          {children}
        </SheetBody>
      )}
    </AnimatePresence>,
    document.body
  );
};

interface SheetBodyProps {
  titleId: string;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  headerActions?: React.ReactNode;
  footer?: React.ReactNode;
  variant: SheetVariant;
  sortedSnaps: number[];
  initialSnapIndex: number;
  closeLabel: string;
  showCloseButton: boolean;
  initialFocusRef?: React.RefObject<HTMLElement | null>;
  className: string;
  contentClassName: string;
  prefersReducedMotion: boolean;
  onCloseRef: React.RefObject<() => void>;
  onClose: () => void;
  children: React.ReactNode;
}

const SheetBody: React.FC<SheetBodyProps> = ({
  titleId,
  title,
  subtitle,
  headerActions,
  footer,
  variant,
  sortedSnaps,
  initialSnapIndex,
  closeLabel,
  showCloseButton,
  initialFocusRef,
  className,
  contentClassName,
  prefersReducedMotion,
  onCloseRef,
  onClose,
  children,
}) => {
  const dragControls = useDragControls();
  const panelRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  const hasSnaps = sortedSnaps.length > 0;
  const maxSnapRatio = hasSnaps ? sortedSnaps[sortedSnaps.length - 1] : 0;

  const [viewportHeight, setViewportHeight] = useState<number>(getViewportHeight);
  const [snapIndex, setSnapIndex] = useState<number>(initialSnapIndex);

  useEffect(() => {
    if (!hasSnaps || typeof window === 'undefined') return;
    const handleResize = () => setViewportHeight(getViewportHeight());
    window.addEventListener('resize', handleResize);
    window.visualViewport?.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      window.visualViewport?.removeEventListener('resize', handleResize);
    };
  }, [hasSnaps]);

  const snapOffsets = useMemo(() => {
    if (!hasSnaps) return [];
    const maxPx = Math.round(viewportHeight * maxSnapRatio);
    return sortedSnaps.map((ratio) => Math.max(0, maxPx - Math.round(viewportHeight * ratio)));
  }, [hasSnaps, maxSnapRatio, sortedSnaps, viewportHeight]);

  const activeSnapOffset = hasSnaps ? (snapOffsets[snapIndex] ?? 0) : 0;
  const lowestSnapOffset = hasSnaps ? (snapOffsets[0] ?? 0) : 0;

  // Body scroll lock, initial focus, focus trap, Esc, and focus restoration
  useEffect(() => {
    if (typeof document === 'undefined') return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const unlockScroll = lockBodyScroll();

    const rafId = window.requestAnimationFrame(() => {
      const target = initialFocusRef?.current ?? panelRef.current;
      target?.focus({ preventScroll: true });
    });

    // Only the top-most dialog handles keys: if a modal was opened from inside this sheet (or is
    // mounting while the sheet exits), let that dialog own Escape/Tab.
    const isTopmostDialog = () => {
      const panel = panelRef.current;
      if (!panel) return false;
      const dialogs = Array.from(document.querySelectorAll<HTMLElement>('[role="dialog"]'));
      const top = dialogs[dialogs.length - 1];
      return !top || top === panel || panel.contains(top);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isTopmostDialog()) return;
      if (e.key === 'Escape') {
        if (e.defaultPrevented) return;
        e.preventDefault();
        e.stopPropagation();
        onCloseRef.current();
        return;
      }

      if (e.key !== 'Tab' || !panelRef.current) return;
      const focusable = Array.from(
        panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
      ).filter((el) => el.offsetParent !== null || el === document.activeElement);

      if (focusable.length === 0) {
        e.preventDefault();
        panelRef.current.focus();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const current = document.activeElement;

      if (e.shiftKey) {
        if (current === first || current === panelRef.current || !panelRef.current.contains(current)) {
          e.preventDefault();
          last.focus();
        }
      } else if (current === last || !panelRef.current.contains(current)) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown, true);
    const panelAtMount = panelRef.current;

    return () => {
      window.cancelAnimationFrame(rafId);
      document.removeEventListener('keydown', handleKeyDown, true);
      unlockScroll();
      const prev = previousFocusRef.current;
      previousFocusRef.current = null;
      // Don't steal focus from a dialog that was just opened from this sheet.
      const active = document.activeElement as HTMLElement | null;
      const focusMovedToOtherDialog =
        !!active && !!active.closest?.('[role="dialog"]') && !panelAtMount?.contains(active);
      if (prev && prev.isConnected && !focusMovedToOtherDialog) {
        prev.focus({ preventScroll: true });
      }
    };
  }, [initialFocusRef, onCloseRef]);

  const handleBackdropPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    onClose();
  };

  const handleDragHandlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest(INTERACTIVE_DRAG_IGNORE_SELECTOR)) return;
    dragControls.start(e);
  };

  const handleDragEnd = (_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    const panelHeight = panelRef.current?.offsetHeight ?? Math.round(viewportHeight * 0.6);

    if (hasSnaps) {
      const currentY = activeSnapOffset + info.offset.y;
      const projectedY = currentY + info.velocity.y * 0.12;
      const lowestHeight = Math.round(viewportHeight * sortedSnaps[0]);
      const dismissThresholdY = lowestSnapOffset + Math.max(96, lowestHeight * 0.3);

      if (projectedY > dismissThresholdY || (info.velocity.y > 600 && info.offset.y > 32)) {
        onClose();
        return;
      }

      let nearestIdx = 0;
      let nearestDist = Number.POSITIVE_INFINITY;
      for (let i = 0; i < snapOffsets.length; i += 1) {
        const dist = Math.abs(projectedY - snapOffsets[i]);
        if (dist < nearestDist) {
          nearestDist = dist;
          nearestIdx = i;
        }
      }
      setSnapIndex(nearestIdx);
      return;
    }

    const dismissOffset = Math.min(140, Math.max(88, panelHeight * 0.28));
    if (info.offset.y > dismissOffset || (info.velocity.y > 500 && info.offset.y > 24)) {
      onClose();
    }
  };

  const isObsidian = variant === 'obsidian';
  const surfaceClass = isObsidian
    ? 'celestial-obsidian-stage border-t border-x border-white/15 text-white'
    : 'sheet-surface border-t border-x border-zinc-200/80 dark:border-white/10 text-zinc-900 dark:text-zinc-100';

  const closeBtnClass = isObsidian
    ? 'bg-white/10 hover:bg-white/20 text-zinc-100 border border-white/15'
    : 'bg-white/90 dark:bg-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200 border border-zinc-200/80 dark:border-white/10';

  const handleBarClass = isObsidian ? 'bg-white/30' : 'bg-zinc-300 dark:bg-zinc-600';
  const subtitleClass = isObsidian ? 'text-zinc-300' : 'text-zinc-600 dark:text-zinc-400';
  const dividerClass = isObsidian ? 'border-white/10' : 'border-zinc-200/70 dark:border-white/10';

  const panelHeightStyle = hasSnaps
    ? { height: `${Math.round(viewportHeight * maxSnapRatio)}px`, maxHeight: '92dvh' }
    : undefined;

  const transition = prefersReducedMotion ? REDUCED_TRANSITION : SPRING_TRANSITION;

  return (
    <div
      data-sheet="true"
      className="fixed inset-0 z-[100] flex items-end justify-center"
    >
      {/* Backdrop — dismiss immediately on pointerdown start */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={prefersReducedMotion ? REDUCED_TRANSITION : { duration: 0.2 }}
        onPointerDown={handleBackdropPointerDown}
        className="fixed inset-0 bg-black/60 dark:bg-black/75 backdrop-blur-xs cursor-pointer"
        aria-hidden="true"
      />

      {/* Bottom Sheet Panel */}
      <motion.div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        data-sheet="true"
        tabIndex={-1}
        style={panelHeightStyle}
        initial={prefersReducedMotion ? { opacity: 0, y: 0 } : { y: '100%' }}
        animate={
          prefersReducedMotion
            ? { opacity: 1, y: activeSnapOffset }
            : { y: activeSnapOffset }
        }
        exit={prefersReducedMotion ? { opacity: 0, y: 0 } : { y: '100%' }}
        transition={transition}
        drag={prefersReducedMotion ? false : 'y'}
        dragControls={dragControls}
        dragListener={false}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0.06, bottom: 0.9 }}
        dragMomentum={false}
        onDragEnd={handleDragEnd}
        onClick={(e) => e.stopPropagation()}
        className={`relative z-10 w-full max-w-lg max-h-[90dvh] rounded-t-[28px] shadow-(--shadow-photometric-lg) flex flex-col overflow-hidden pb-[max(0.5rem,env(safe-area-inset-bottom,0px))] focus:outline-none focus-visible:ring-2 focus-visible:ring-(--focus-ring) ${surfaceClass} ${className}`}
      >
        {/* Drag Handle + Header (Y-only drag surface) */}
        <div
          data-sheet-drag-handle="true"
          onPointerDown={handleDragHandlePointerDown}
          className={`shrink-0 border-b ${dividerClass} touch-none select-none cursor-grab active:cursor-grabbing`}
        >
          <div className="flex justify-center pt-2.5 pb-1.5">
            <span
              aria-hidden="true"
              className={`w-10 h-1 rounded-full ${handleBarClass}`}
            />
          </div>

          <div className="flex items-center justify-between gap-3 px-4 pb-3 pt-0.5">
            <div className="min-w-0 flex-1">
              <h2
                id={titleId}
                className="text-base font-bold leading-snug truncate"
              >
                {title}
              </h2>
              {subtitle && (
                <p className={`text-xs mt-0.5 truncate ${subtitleClass}`}>
                  {subtitle}
                </p>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {headerActions}
              {showCloseButton && (
                <button
                  type="button"
                  onClick={onClose}
                  aria-label={closeLabel}
                  className={`min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center cursor-pointer transition-transform active:scale-[0.97] ${closeBtnClass}`}
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Scrollable Content */}
        <div
          className={`flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 py-3 ${contentClassName}`}
        >
          {children}
        </div>

        {/* Optional Sticky Footer */}
        {footer && (
          <div
            className={`shrink-0 border-t px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom,0px))] ${dividerClass}`}
          >
            {footer}
          </div>
        )}
      </motion.div>
    </div>
  );
};
