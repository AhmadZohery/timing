import { useEffect, useRef } from 'react';
import { modalStore } from '../services/modalStore';

interface PageHistoryState {
  midmarPage?: string;
}

function readPageMarker(): string | undefined {
  if (typeof window === 'undefined') return undefined;
  const state = window.history.state as PageHistoryState | null;
  return state && typeof state === 'object' ? state.midmarPage : undefined;
}

/**
 * Makes a full-screen page behave like a real screen:
 * - Android hardware Back (Capacitor) closes it via the modalStore LIFO overlay stack.
 * - Browser / PWA back gesture closes it via a dedicated history entry (same URL + hash,
 *   so the App-level station router ignores it).
 * - Closing from the UI pops that history entry so Back never "does nothing".
 *
 * The history push is deferred to a microtask so React StrictMode's mount → unmount → mount
 * dev cycle never leaves a dangling entry or closes the page by accident.
 */
export function usePageHistory(pageId: string, isOpen: boolean, onClose: () => void): void {
  const closeRef = useRef(onClose);

  useEffect(() => {
    closeRef.current = onClose;
  });

  useEffect(() => {
    if (!isOpen) return;

    const unregisterOverlay = modalStore.registerOverlay(pageId, () => closeRef.current());

    if (typeof window === 'undefined' || typeof window.history?.pushState !== 'function') {
      return unregisterOverlay;
    }

    const marker = `${pageId}:${Math.random().toString(36).slice(2, 10)}`;
    let pushed = false;
    let cancelled = false;
    let closedByHistory = false;

    const handlePopState = () => {
      if (!pushed) return;
      if (readPageMarker() !== marker) {
        pushed = false;
        closedByHistory = true;
        closeRef.current();
      }
    };

    queueMicrotask(() => {
      if (cancelled) return;
      try {
        const current = window.history.state;
        const base = current && typeof current === 'object' ? current : {};
        window.history.pushState({ ...base, midmarPage: marker }, '');
        pushed = true;
        window.addEventListener('popstate', handlePopState);
      } catch {
        // History API unavailable (sandboxed iframe, etc.) — Back still works natively.
      }
    });

    return () => {
      cancelled = true;
      window.removeEventListener('popstate', handlePopState);
      unregisterOverlay();
      if (pushed && !closedByHistory && readPageMarker() === marker) {
        try {
          window.history.back();
        } catch {}
      }
    };
  }, [pageId, isOpen]);
}
