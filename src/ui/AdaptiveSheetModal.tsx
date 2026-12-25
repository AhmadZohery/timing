/**
 * AdaptiveSheetModal Primitive — DESIGN.md §7 & §8
 *
 * Renders the bottom `Sheet` primitive on mobile viewports (<768px) or native
 * Capacitor runtimes (`isNative()`), and a centered accessible dialog on desktop
 * (>=768px web). Honors `prefers-reduced-motion`, Esc, pointerdown backdrop
 * dismissal, focus trap + restoration, body scroll-lock, and Android Back LIFO.
 */

import React, { useEffect, useId, useRef, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { X } from 'lucide-react';
import { Sheet, type SheetProps } from './Sheet';
import { isNative } from '../platform/native';
import { useOverlayBackHandler } from '../services/modalStore';
import { useTranslation } from '../i18n/LanguageContext';

export interface AdaptiveSheetModalProps extends SheetProps {
  /** Max-width utility applied to the centered desktop dialog (defaults to `max-w-xl`). */
  maxWidthClassName?: string;
}

const MOBILE_MEDIA_QUERY = '(max-width: 767px)';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

const DESKTOP_TRANSITION = {
  type: 'spring' as const,
  stiffness: 400,
  damping: 30,
};

const REDUCED_TRANSITION = {
  duration: 0.01,
};

let openDesktopModalLockCount = 0;
let previousDesktopBodyOverflow = '';

function lockDesktopBodyScroll(): () => void {
  if (typeof document === 'undefined') return () => {};
  if (openDesktopModalLockCount === 0) {
    previousDesktopBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
  }
  openDesktopModalLockCount += 1;
  return () => {
    openDesktopModalLockCount = Math.max(0, openDesktopModalLockCount - 1);
    if (openDesktopModalLockCount === 0) {
      document.body.style.overflow = previousDesktopBodyOverflow;
    }
  };
}

function subscribeMobileViewport(onStoreChange: () => void): () => void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return () => {};
  }
  const mql = window.matchMedia(MOBILE_MEDIA_QUERY);
  if (typeof mql.addEventListener === 'function') {
    mql.addEventListener('change', onStoreChange);
    return () => mql.removeEventListener('change', onStoreChange);
  }
  mql.addListener(onStoreChange);
  return () => mql.removeListener(onStoreChange);
}

function getMobileViewportSnapshot(): boolean {
  if (typeof window === 'undefined') return false;
  if (typeof window.matchMedia === 'function') {
    return window.matchMedia(MOBILE_MEDIA_QUERY).matches;
  }
  return window.innerWidth < 768;
}

function getMobileViewportServerSnapshot(): boolean {
  return false;
}

function useAdaptiveSheetMode(): boolean {
  const isMobileViewport = useSyncExternalStore(
    subscribeMobileViewport,
    getMobileViewportSnapshot,
    getMobileViewportServerSnapshot
  );
  return isNative() || isMobileViewport;
}

export const AdaptiveSheetModal: React.FC<AdaptiveSheetModalProps> = ({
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
  maxWidthClassName = 'max-w-xl',
  children,
}) => {
  const useSheet = useAdaptiveSheetMode();
  const reactId = useId();
  const titleId = `adaptive-modal-title-${reactId}`;
  const overlayId = backHandlerId || `adaptive-modal-${reactId}`;
  const { language } = useTranslation();
  const isAr = language === 'ar';
  const prefersReducedMotion = Boolean(useReducedMotion());
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  });

  // Register back handler only when rendering the desktop modal; `Sheet` handles its own.
  useOverlayBackHandler(overlayId, isOpen && !useSheet, onClose);

  if (useSheet) {
    return (
      <Sheet
        isOpen={isOpen}
        onClose={onClose}
        title={title}
        subtitle={subtitle}
        headerActions={headerActions}
        footer={footer}
        variant={variant}
        snapPoints={snapPoints}
        initialSnap={initialSnap}
        backHandlerId={overlayId}
        closeLabel={closeLabel}
        showCloseButton={showCloseButton}
        initialFocusRef={initialFocusRef}
        className={className}
        contentClassName={contentClassName}
      >
        {children}
      </Sheet>
    );
  }

  if (typeof document === 'undefined') return null;

  const resolvedCloseLabel = closeLabel ?? (isAr ? 'إغلاق' : 'Close');

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <DesktopDialogBody
          key={overlayId}
          titleId={titleId}
          title={title}
          subtitle={subtitle}
          headerActions={headerActions}
          footer={footer}
          variant={variant}
          closeLabel={resolvedCloseLabel}
          showCloseButton={showCloseButton}
          initialFocusRef={initialFocusRef}
          maxWidthClassName={maxWidthClassName}
          className={className}
          contentClassName={contentClassName}
          prefersReducedMotion={prefersReducedMotion}
          onCloseRef={onCloseRef}
          onClose={onClose}
        >
          {children}
        </DesktopDialogBody>
      )}
    </AnimatePresence>,
    document.body
  );
};

interface DesktopDialogBodyProps {
  titleId: string;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  headerActions?: React.ReactNode;
  footer?: React.ReactNode;
  variant: 'light' | 'obsidian';
  closeLabel: string;
  showCloseButton: boolean;
  initialFocusRef?: React.RefObject<HTMLElement | null>;
  maxWidthClassName: string;
  className: string;
  contentClassName: string;
  prefersReducedMotion: boolean;
  onCloseRef: React.RefObject<() => void>;
  onClose: () => void;
  children: React.ReactNode;
}

const DesktopDialogBody: React.FC<DesktopDialogBodyProps> = ({
  titleId,
  title,
  subtitle,
  headerActions,
  footer,
  variant,
  closeLabel,
  showCloseButton,
  initialFocusRef,
  maxWidthClassName,
  className,
  contentClassName,
  prefersReducedMotion,
  onCloseRef,
  onClose,
  children,
}) => {
  const panelRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (typeof document === 'undefined') return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const unlockScroll = lockDesktopBodyScroll();

    const rafId = window.requestAnimationFrame(() => {
      const target = initialFocusRef?.current ?? panelRef.current;
      target?.focus({ preventScroll: true });
    });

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

  const isObsidian = variant === 'obsidian';
  const surfaceClass = isObsidian
    ? 'celestial-obsidian-stage border border-white/15 text-white'
    : 'modal-surface border border-zinc-200/80 dark:border-white/10 text-zinc-900 dark:text-zinc-100';

  const closeBtnClass = isObsidian
    ? 'bg-white/10 hover:bg-white/20 text-zinc-100 border border-white/15'
    : 'bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200/80 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200 border border-zinc-200/80 dark:border-white/10';

  const subtitleClass = isObsidian ? 'text-zinc-300' : 'text-zinc-600 dark:text-zinc-400';
  const dividerClass = isObsidian ? 'border-white/10' : 'border-zinc-200/70 dark:border-white/10';

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6">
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

      {/* Centered Desktop Dialog Panel */}
      <motion.div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 8 }}
        animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
        exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 8 }}
        transition={prefersReducedMotion ? REDUCED_TRANSITION : DESKTOP_TRANSITION}
        onClick={(e) => e.stopPropagation()}
        className={`relative z-10 w-full ${maxWidthClassName} max-h-[88dvh] rounded-[28px] shadow-(--shadow-photometric-lg) flex flex-col overflow-hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--focus-ring) ${surfaceClass} ${className}`}
      >
        {/* Header */}
        <div className={`shrink-0 border-b px-5 py-4 flex items-center justify-between gap-3 ${dividerClass}`}>
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="text-base sm:text-lg font-bold leading-snug truncate">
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
                className={`min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center cursor-pointer transition-transform duration-150 active:scale-[0.97] motion-reduce:active:scale-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--focus-ring) ${closeBtnClass}`}
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Scrollable Content */}
        <div className={`flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 py-4 ${contentClassName}`}>
          {children}
        </div>

        {/* Optional Sticky Footer */}
        {footer && (
          <div className={`shrink-0 border-t px-5 py-3.5 ${dividerClass}`}>
            {footer}
          </div>
        )}
      </motion.div>
    </div>
  );
};
