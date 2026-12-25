import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { measureElement as defaultMeasureElement, useVirtualizer, type Rect } from '@tanstack/react-virtual';

export interface VirtualizedListProps<T> {
  items: readonly T[];
  scrollElementRef: React.RefObject<HTMLElement | null>;
  getItemKey: (item: T, index: number) => string | number;
  renderItem: (item: T, index: number) => React.ReactNode;
  /**
   * Estimated row height in px, or a per-index estimator. Accurate estimates (e.g. by row type)
   * keep the total height stable before rows are measured, which prevents scroll jumps.
   */
  estimateSize: number | ((index: number, item: T) => number);
  gap?: number;
  overscan?: number;
  initialRect?: Rect;
  className?: string;
  measureKey?: string | number | boolean;
  /** Optional item key to scroll into view using `virtualizer.scrollToIndex`. */
  scrollToKey?: string | number | null;
  scrollToAlign?: 'auto' | 'start' | 'center' | 'end';
  ariaLabel?: string;
}

const DEFAULT_INITIAL_RECT: Rect = { width: 390, height: 640 };

/**
 * Reusable vertical virtualized list built on @tanstack/react-virtual.
 *
 * - Attaches to the caller's existing scroll container via `scrollElementRef`.
 * - Uses `measureElement` for dynamic item heights and `useFlushSync: false`
 *   to avoid synchronous layout thrashing and React 19 flushSync warnings.
 * - Automatically tracks `scrollMargin` when sibling content (e.g. a hero deck
 *   or sticky filter strip) precedes the list inside the same scroll container.
 * - Positions rows with `insetInlineStart: 0` so RTL and LTR render identically.
 */
export function VirtualizedList<T>({
  items,
  scrollElementRef,
  getItemKey,
  renderItem,
  estimateSize,
  gap = 0,
  overscan = 4,
  initialRect = DEFAULT_INITIAL_RECT,
  className,
  measureKey,
  scrollToKey,
  scrollToAlign = 'auto',
  ariaLabel,
}: VirtualizedListProps<T>) {
  const listContainerRef = useRef<HTMLDivElement | null>(null);
  const [scrollMargin, setScrollMargin] = useState(0);

  const computeScrollMargin = useCallback(() => {
    const scrollEl = scrollElementRef.current;
    const listEl = listContainerRef.current;
    if (!scrollEl || !listEl) return;

    const scrollRect = scrollEl.getBoundingClientRect();
    const listRect = listEl.getBoundingClientRect();
    const nextMargin = Math.max(
      0,
      Math.round(listRect.top - scrollRect.top + scrollEl.scrollTop - scrollEl.clientTop)
    );
    setScrollMargin((prev) => (prev === nextMargin ? prev : nextMargin));
  }, [scrollElementRef]);

  useLayoutEffect(() => {
    computeScrollMargin();
  }, [computeScrollMargin, measureKey, items.length]);

  useEffect(() => {
    const scrollEl = scrollElementRef.current;
    const listEl = listContainerRef.current;
    if (!scrollEl || !listEl || typeof ResizeObserver === 'undefined') return;

    const ro = new ResizeObserver(() => {
      computeScrollMargin();
    });

    ro.observe(scrollEl);

    // Observe preceding siblings inside the scroll container so dynamic headers
    // (story orbs, mood compass, banners) update scrollMargin automatically.
    let node: Element | null = listEl.parentElement;
    while (node && node !== scrollEl) {
      let prev = node.previousElementSibling;
      while (prev) {
        ro.observe(prev);
        prev = prev.previousElementSibling;
      }
      node = node.parentElement;
    }
    let directPrev = listEl.previousElementSibling;
    while (directPrev) {
      ro.observe(directPrev);
      directPrev = directPrev.previousElementSibling;
    }

    return () => ro.disconnect();
  }, [scrollElementRef, computeScrollMargin, measureKey]);

  // Keep caller callbacks in refs so inline lambdas from the parent do not churn the virtualizer's
  // measurement memo on every render. Keys are only re-resolved when `items` itself changes.
  const getItemKeyRef = useRef(getItemKey);
  const estimateSizeRef = useRef(estimateSize);
  useLayoutEffect(() => {
    getItemKeyRef.current = getItemKey;
    estimateSizeRef.current = estimateSize;
  });
  const estimateItemSize = useCallback(
    (index: number) => {
      const est = estimateSizeRef.current;
      if (typeof est === 'number') return est;
      const item = items[index];
      return item !== undefined ? est(index, item) : 0;
    },
    [items]
  );
  const resolveItemKey = useCallback(
    (index: number) => {
      const item = items[index];
      return item !== undefined ? getItemKeyRef.current(item, index) : index;
    },
    [items]
  );

  // TanStack Virtual returns non-memoizable helper functions; React Compiler skips this component safely.
  // oxlint-disable-next-line react/incompatible-library
  const virtualizer = useVirtualizer({
    count: items.length,
    getScrollElement: () => scrollElementRef.current,
    estimateSize: estimateItemSize,
    getItemKey: resolveItemKey,
    measureElement: (el, entry, instance) => {
      const size = defaultMeasureElement(el, entry, instance);
      return size > 0 ? size : instance.options.estimateSize(instance.indexFromElement(el));
    },
    overscan,
    gap,
    scrollMargin,
    initialRect,
    useFlushSync: false,
  });

  useEffect(() => {
    // Parent-owned scrollElementRef is populated after child layout effects on initial mount
    // (especially with React callback refs). Re-sync virtualizer and scrollMargin once mounted.
    // Private API in @tanstack/virtual-core: call defensively so a future rename cannot crash the view.
    (virtualizer as unknown as { _willUpdate?: () => void })._willUpdate?.();
    computeScrollMargin();
  }, [virtualizer, scrollElementRef, computeScrollMargin, measureKey, items.length]);

  useEffect(() => {
    if (scrollToKey === null || scrollToKey === undefined) return;
    // Private API in @tanstack/virtual-core: call defensively so a future rename cannot crash the view.
    (virtualizer as unknown as { _willUpdate?: () => void })._willUpdate?.();
    const targetIdx = items.findIndex((item, idx) => getItemKey(item, idx) === scrollToKey);
    if (targetIdx >= 0) {
      virtualizer.scrollToIndex(targetIdx, { align: scrollToAlign });
    }
  }, [scrollToKey, scrollToAlign, items, getItemKey, virtualizer]);

  const virtualItems = virtualizer.getVirtualItems();
  const totalSize = virtualizer.getTotalSize();

  return (
    <div
      ref={listContainerRef}
      className={className}
      aria-label={ariaLabel}
      style={{
        height: `${totalSize}px`,
        width: '100%',
        position: 'relative',
      }}
    >
      {virtualItems.map((virtualRow) => {
        const item = items[virtualRow.index];
        if (item === undefined) return null;

        return (
          <div
            key={virtualRow.key}
            data-index={virtualRow.index}
            ref={virtualizer.measureElement}
            style={{
              position: 'absolute',
              top: 0,
              insetInlineStart: 0,
              width: '100%',
              transform: `translateY(${virtualRow.start - virtualizer.options.scrollMargin}px)`,
            }}
          >
            {renderItem(item, virtualRow.index)}
          </div>
        );
      })}
    </div>
  );
}
