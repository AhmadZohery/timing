/**
 * PageScreen — full-screen standalone page primitive (DESIGN.md §8, Edition 3).
 *
 * Mobile (< 768px) and native Android/iOS: a real full-screen page with a sticky plum app bar,
 * an RTL-aware back chevron, safe-area padding, and a subtle directional push transition.
 * Desktop: a centered dialog using the same header, with a close (X) button.
 *
 * Back behaviour is unified through `usePageHistory` (Capacitor hardware Back + browser/PWA back).
 */

import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ChevronRight, X } from 'lucide-react';
import { useTranslation } from '../i18n/LanguageContext';
import { isNative } from '../platform/native';
import { lockBodyScroll } from './scrollLock';
import { usePageHistory } from './usePageHistory';

const COMPACT_QUERY = '(max-width: 767px)';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

const PAGE_SPRING = { type: 'spring' as const, stiffness: 420, damping: 38, mass: 0.9 };
const REDUCED_TRANSITION = { duration: 0.01 };

function readCompact(): boolean {
  if (typeof window === 'undefined') return true;
  if (isNative()) return true;
  return typeof window.matchMedia === 'function' ? window.matchMedia(COMPACT_QUERY).matches : false;
}

function useCompactPresentation(): boolean {
  const [compact, setCompact] = useState<boolean>(readCompact);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function' || isNative()) return;
    const mql = window.matchMedia(COMPACT_QUERY);
    const update = () => setCompact(mql.matches);
    mql.addEventListener?.('change', update);
    return () => mql.removeEventListener?.('change', update);
  }, []);

  return compact;
}

export type PageScreenTone = 'light' | 'sanctuary';

export interface PageScreenProps {
  isOpen: boolean;
  onClose: () => void;
  /** Page title shown in the app bar. */
  title: React.ReactNode;
  /** Optional one-line context under the title. */
  subtitle?: React.ReactNode;
  /** Optional leading glyph (emoji or icon) beside the title. */
  icon?: React.ReactNode;
  /** Optional actions rendered at the inline-end of the app bar. */
  headerActions?: React.ReactNode;
  /** Optional sticky footer (primary actions) rendered under the scroll area. */
  footer?: React.ReactNode;
  /** Stable id for Back handling; defaults to a React id. */
  pageId?: string;
  /** Accessible name when `title` is not plain text. */
  ariaLabel?: string;
  /** Desktop dialog width (Tailwind max-w-* class). */
  desktopMaxWidthClassName?: string;
  /** Scroll body padding/spacing override. */
  contentClassName?: string;
  /** Optional ref to the scrolling body (for virtualized lists). */
  bodyRef?: React.Ref<HTMLDivElement>;
  /**
   * Surface tone. `light` (default) = opaline canvas; `sanctuary` = deep plum night surface for
   * immersive pages (sleep, tasbih, chess, dark reader) so body, sticky rows and footer never seam.
   */
  tone?: PageScreenTone;
  children: React.ReactNode;
}

export const PageScreen: React.FC<PageScreenProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  icon,
  headerActions,
  footer,
  pageId,
  ariaLabel,
  desktopMaxWidthClassName = 'max-w-3xl',
  contentClassName = 'p-4 sm:p-6 space-y-4',
  bodyRef,
  tone = 'light',
  children,
}) => {
  const reactId = useId();
  const resolvedPageId = pageId || `page-${reactId}`;
  const titleId = `page-title-${reactId}`;
  const { language, isRTL } = useTranslation();
  const isAr = language === 'ar';
  const compact = useCompactPresentation();
  const prefersReducedMotion = Boolean(useReducedMotion());

  usePageHistory(resolvedPageId, isOpen, onClose);

  if (typeof document === 'undefined') return null;

  const pushOffset = (isRTL ? -1 : 1) * 32;
  const transition = prefersReducedMotion ? REDUCED_TRANSITION : PAGE_SPRING;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <PageScreenBody
          key={resolvedPageId}
          compact={compact}
          onClose={onClose}
          title={title}
          subtitle={subtitle}
          icon={icon}
          headerActions={headerActions}
          footer={footer}
          ariaLabel={ariaLabel}
          titleId={titleId}
          isAr={isAr}
          isRTL={isRTL}
          pushOffset={pushOffset}
          transition={transition}
          desktopMaxWidthClassName={desktopMaxWidthClassName}
          contentClassName={contentClassName}
          bodyRef={bodyRef}
          tone={tone}
        >
          {children}
        </PageScreenBody>
      )}
    </AnimatePresence>,
    document.body
  );
};

interface PageScreenBodyProps {
  compact: boolean;
  onClose: () => void;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  icon?: React.ReactNode;
  headerActions?: React.ReactNode;
  footer?: React.ReactNode;
  ariaLabel?: string;
  titleId: string;
  isAr: boolean;
  isRTL: boolean;
  pushOffset: number;
  transition: typeof PAGE_SPRING | typeof REDUCED_TRANSITION;
  desktopMaxWidthClassName: string;
  contentClassName: string;
  bodyRef?: React.Ref<HTMLDivElement>;
  tone: PageScreenTone;
  children: React.ReactNode;
}

const PageScreenBody: React.FC<PageScreenBodyProps> = ({
  compact,
  onClose,
  title,
  subtitle,
  icon,
  headerActions,
  footer,
  ariaLabel,
  titleId,
  isAr,
  isRTL,
  pushOffset,
  transition,
  desktopMaxWidthClassName,
  contentClassName,
  bodyRef,
  tone,
  children,
}) => {
  const panelRef = useRef<HTMLDivElement>(null);
  const backButtonRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  });

  // Scroll lock, initial focus, Esc, focus trap, focus restoration.
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const previousFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const unlockScroll = lockBodyScroll();
    const rafId = window.requestAnimationFrame(() => {
      (backButtonRef.current ?? panelRef.current)?.focus({ preventScroll: true });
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
        if (current === first || !panelRef.current.contains(current)) {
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
      const active = document.activeElement as HTMLElement | null;
      const focusMovedToOtherDialog =
        !!active && !!active.closest?.('[role="dialog"]') && !panelAtMount?.contains(active);
      if (previousFocus && previousFocus.isConnected && !focusMovedToOtherDialog) {
        previousFocus.focus({ preventScroll: true });
      }
    };
  }, []);

  const closeLabel = compact ? (isAr ? 'رجوع' : 'Back') : isAr ? 'إغلاق' : 'Close';
  const isSanctuary = tone === 'sanctuary';
  const surfaceClass = isSanctuary
    ? 'bg-plum-deep text-white'
    : 'bg-opaline-canvas dark:bg-plum-night text-zinc-900 dark:text-zinc-100';
  const footerSurfaceClass = isSanctuary
    ? 'bg-plum-deep border-white/10 text-white'
    : 'bg-white dark:bg-plum-night border-plum-border/80 dark:border-white/10';

  const header = (
    <header
      className={`plum-cockpit shrink-0 border-0 border-b border-solar-gold/20 text-white ${
        compact ? 'rounded-none pt-[env(safe-area-inset-top)]' : 'rounded-t-[28px]'
      }`}
    >
      <div className="relative z-10 min-h-[60px] px-2 sm:px-3 flex items-center gap-2">
        <button
          ref={backButtonRef}
          type="button"
          onClick={() => onCloseRef.current()}
          aria-label={closeLabel}
          title={closeLabel}
          data-testid="page-screen-back"
          className="w-11 h-11 shrink-0 rounded-full bg-white/10 hover:bg-white/18 border border-white/15 text-white flex items-center justify-center transition-colors cursor-pointer active:scale-95 motion-reduce:active:scale-100"
        >
          {compact ? (
            <ChevronRight className={`w-5 h-5 ${isRTL ? '' : 'rotate-180'}`} aria-hidden="true" />
          ) : (
            <X className="w-5 h-5" aria-hidden="true" />
          )}
        </button>

        <div className="flex-1 min-w-0 flex items-center gap-2.5">
          {icon && (
            <span
              className={`w-9 h-9 shrink-0 rounded-xl bg-solar-gold/20 border border-solar-gold/30 text-solar-gold-soft items-center justify-center text-base ${
                compact && headerActions ? 'hidden min-[400px]:flex' : 'flex'
              }`}
              aria-hidden="true"
            >
              {icon}
            </span>
          )}
          <div className="min-w-0">
            <h2 id={titleId} className="text-base sm:text-lg font-bold text-white leading-snug truncate">
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs text-white/75 leading-snug truncate">{subtitle}</p>
            )}
          </div>
        </div>

        {headerActions && <div className="shrink-0 flex items-center gap-1.5">{headerActions}</div>}
      </div>
    </header>
  );

  const body = (
    <div
      ref={bodyRef}
      className={`flex-1 min-h-0 overflow-y-auto overscroll-contain ${contentClassName} ${
        compact && !footer ? 'pb-[calc(env(safe-area-inset-bottom)+1.5rem)]' : ''
      }`}
    >
      {children}
    </div>
  );

  const footerNode = footer ? (
    <div
      className={`shrink-0 border-t ${footerSurfaceClass} px-4 pt-3 ${
        compact ? 'pb-[calc(env(safe-area-inset-bottom)+0.75rem)]' : 'pb-3'
      }`}
    >
      {footer}
    </div>
  ) : null;

  if (compact) {
    return (
      <motion.div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={ariaLabel ? undefined : titleId}
        aria-label={ariaLabel}
        tabIndex={-1}
        data-page-screen="true"
        data-no-swipe="true"
        data-testid="page-screen"
        data-page-tone={tone}
        className={`fixed inset-0 z-50 flex flex-col ${surfaceClass} outline-none`}
        initial={{ opacity: 0, x: pushOffset }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: pushOffset }}
        transition={transition}
      >
        {header}
        {body}
        {footerNode}
      </motion.div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6" data-page-screen="true">
      <motion.div
        className="absolute inset-0 bg-plum-deep/55 backdrop-blur-sm"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.18 }}
        onPointerDown={(e) => {
          if (e.target !== e.currentTarget) return;
          if (e.pointerType === 'mouse' && e.button !== 0) return;
          onCloseRef.current();
        }}
        aria-hidden="true"
      />
      <motion.div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={ariaLabel ? undefined : titleId}
        aria-label={ariaLabel}
        tabIndex={-1}
        data-page-screen="true"
        data-no-swipe="true"
        data-testid="page-screen"
        data-page-tone={tone}
        className={`relative w-full ${desktopMaxWidthClassName} max-h-[90vh] flex flex-col rounded-[28px] overflow-hidden ${
          isSanctuary ? 'bg-plum-deep text-white border border-white/10' : 'modal-surface border border-plum-border/80 dark:border-white/10 text-zinc-900 dark:text-zinc-100'
        } shadow-[0_28px_80px_-16px_rgba(42,22,51,0.45)] outline-none`}
        initial={{ opacity: 0, y: 16, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 12, scale: 0.985 }}
        transition={transition}
      >
        {header}
        {body}
        {footerNode}
      </motion.div>
    </div>
  );
};
