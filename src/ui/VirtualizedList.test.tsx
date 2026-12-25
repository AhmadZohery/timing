// @vitest-environment jsdom
import { act, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { VirtualizedList } from './VirtualizedList';
import { VirtualizedHeatmapGrid } from '../components/modals/HistoryArchiveModal';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

interface MockItem {
  id: string;
  label: string;
}

const makeItems = (count: number): MockItem[] =>
  Array.from({ length: count }, (_, i) => ({
    id: `item_${i}`,
    label: `Track #${i}`,
  }));

const makeDays = (count: number) =>
  Array.from({ length: count }, (_, i) => ({
    dateStr: `2026-01-${String((i % 28) + 1).padStart(2, '0')}-${i}`,
    points: i % 100,
    stationsCount: i % 6,
    focusMin: i % 90,
  }));

function mockElementBox(el: HTMLElement, width: number, height: number) {
  Object.defineProperty(el, 'clientWidth', { configurable: true, get: () => width });
  Object.defineProperty(el, 'clientHeight', { configurable: true, get: () => height });
  el.getBoundingClientRect = () =>
    ({
      width,
      height,
      top: 0,
      left: 0,
      right: width,
      bottom: height,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    }) as DOMRect;
}

describe('VirtualizedList', () => {
  let container: HTMLDivElement;
  let root: ReturnType<typeof createRoot>;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it('renders far fewer than 40 DOM rows for 239 Atheer-scale items and updates on scroll', async () => {
    const items = makeItems(239);
    let scrollEl: HTMLDivElement | null = null;

    const Harness = () => {
      const scrollRef = useRef<HTMLDivElement | null>(null);
      return (
        <div
          ref={(node) => {
            scrollRef.current = node;
            scrollEl = node;
            if (node) mockElementBox(node, 390, 640);
          }}
          style={{ height: '640px', width: '390px', overflowY: 'auto' }}
        >
          <VirtualizedList
            items={items}
            scrollElementRef={scrollRef}
            getItemKey={(item) => item.id}
            estimateSize={168}
            gap={10}
            overscan={4}
            initialRect={{ width: 390, height: 640 }}
            renderItem={(item) => <div data-testid="row">{item.label}</div>}
          />
        </div>
      );
    };

    await act(async () => {
      root.render(<Harness />);
    });

    const initialRows = container.querySelectorAll('[data-index]');
    expect(initialRows.length).toBeGreaterThan(0);
    expect(initialRows.length).toBeLessThan(40);
    expect(initialRows[0].getAttribute('data-index')).toBe('0');
    // RTL-safe start anchoring
    expect(['0', '0px']).toContain((initialRows[0] as HTMLElement).style.insetInlineStart);

    // Total virtual height covers all 239 items + 238 gaps
    const listWrapper = initialRows[0].parentElement as HTMLElement;
    expect(listWrapper.style.height).toBe(`${239 * 168 + 238 * 10}px`);
    console.log('[MEASURE] 239-item Atheer list initial DOM rows:', initialRows.length);

    // Simulate scrolling halfway down (~item 120)
    await act(async () => {
      if (!scrollEl) throw new Error('scrollEl missing');
      Object.defineProperty(scrollEl, 'scrollHeight', { configurable: true, get: () => 239 * 178 });
      Object.defineProperty(scrollEl, 'scrollTop', {
        configurable: true,
        writable: true,
        value: 120 * 178,
      });
      scrollEl.dispatchEvent(new Event('scroll'));
      await new Promise((r) => setTimeout(r, 20));
    });

    const scrolledRows = container.querySelectorAll('[data-index]');
    expect(scrolledRows.length).toBeGreaterThan(0);
    expect(scrolledRows.length).toBeLessThan(40);
    const firstVisibleIndex = Number(scrolledRows[0].getAttribute('data-index'));
    expect(firstVisibleIndex).toBeGreaterThan(100);
    console.log('[MEASURE] 239-item Atheer list scrolled DOM rows:', scrolledRows.length, 'first index:', firstVisibleIndex);
  });

  it('supports scrollToKey via virtualizer.scrollToIndex', async () => {
    const items = makeItems(239);
    let scrollEl: HTMLDivElement | null = null;
    const scrollPositions: number[] = [];

    const Harness = ({ target }: { target: string | null }) => {
      const scrollRef = useRef<HTMLDivElement | null>(null);
      return (
        <div
          ref={(node) => {
            scrollRef.current = node;
            if (node) {
              scrollEl = node;
              mockElementBox(node, 390, 640);
              Object.defineProperty(node, 'scrollHeight', {
                configurable: true,
                get: () => 239 * 178,
              });
              node.scrollTo = ((arg?: ScrollToOptions | number) => {
                const top = typeof arg === 'number' ? arg : (arg?.top ?? 0);
                scrollPositions.push(top);
                Object.defineProperty(node, 'scrollTop', {
                  configurable: true,
                  writable: true,
                  value: top,
                });
              }) as typeof node.scrollTo;
            }
          }}
        >
          <VirtualizedList
            items={items}
            scrollElementRef={scrollRef}
            getItemKey={(item) => item.id}
            estimateSize={168}
            gap={10}
            overscan={4}
            initialRect={{ width: 390, height: 640 }}
            scrollToKey={target}
            scrollToAlign="start"
            renderItem={(item) => <div>{item.label}</div>}
          />
        </div>
      );
    };

    await act(async () => {
      root.render(<Harness target={null} />);
    });
    await act(async () => {
      root.render(<Harness target="item_150" />);
      await new Promise((r) => setTimeout(r, 20));
    });

    expect(scrollEl).not.toBeNull();
    expect(scrollPositions.length).toBeGreaterThan(0);
    expect(scrollPositions[scrollPositions.length - 1]).toBe(150 * 178);
  });

  it('accepts a per-item estimateSize so the total height matches mixed row types', async () => {
    const items = makeItems(20).map((item, i) => ({ ...item, label: i % 2 === 0 ? 'radio' : 'lecture' }));

    const Harness = () => {
      const scrollRef = useRef<HTMLDivElement | null>(null);
      return (
        <div
          ref={(node) => {
            scrollRef.current = node;
            if (node) mockElementBox(node, 390, 640);
          }}
        >
          <VirtualizedList
            items={items}
            scrollElementRef={scrollRef}
            getItemKey={(item) => item.id}
            estimateSize={(_index, item) => (item.label === 'radio' ? 82 : 156)}
            gap={10}
            overscan={2}
            initialRect={{ width: 390, height: 640 }}
            renderItem={(item) => <div>{item.label}</div>}
          />
        </div>
      );
    };

    await act(async () => {
      root.render(<Harness />);
    });

    const firstRow = container.querySelector('[data-index]') as HTMLElement;
    const listWrapper = firstRow.parentElement as HTMLElement;
    expect(listWrapper.style.height).toBe(`${10 * 82 + 10 * 156 + 19 * 10}px`);
  });

  it('renders far fewer than 109 DOM rows for the Vocabulary Vault container', async () => {
    const vocab = makeItems(109);

    const Harness = () => {
      const scrollRef = useRef<HTMLDivElement | null>(null);
      return (
        <div
          ref={(node) => {
            scrollRef.current = node;
            if (node) mockElementBox(node, 360, 288);
          }}
        >
          <VirtualizedList
            items={vocab}
            scrollElementRef={scrollRef}
            getItemKey={(item) => item.id}
            estimateSize={86}
            gap={8}
            overscan={4}
            initialRect={{ width: 360, height: 288 }}
            renderItem={(item) => <div>{item.label}</div>}
          />
        </div>
      );
    };

    await act(async () => {
      root.render(<Harness />);
    });

    const rows = container.querySelectorAll('[data-index]');
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.length).toBeLessThan(20);
    console.log('[MEASURE] 109-item Vocab Vault DOM rows:', rows.length);
  });

  it('virtualizes the 365-day heatmap horizontally with RTL-safe transforms', async () => {
    const origClientWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth');
    const origClientHeight = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientHeight');
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
      configurable: true,
      get() {
        return this.classList?.contains('overflow-x-auto') ? 360 : (origClientWidth?.get?.call(this) ?? 0);
      },
    });
    Object.defineProperty(HTMLElement.prototype, 'clientHeight', {
      configurable: true,
      get() {
        return this.classList?.contains('overflow-x-auto') ? 140 : (origClientHeight?.get?.call(this) ?? 0);
      },
    });

    try {
      const days = makeDays(365);

      await act(async () => {
        root.render(
          <VirtualizedHeatmapGrid
            yearlyDays={days}
            isAr={true}
            isRTL={true}
            getHeatmapColor={() => 'bg-emerald-500'}
            onSelectDay={() => {}}
          />
        );
      });

      const buttons = container.querySelectorAll('button');
      const columns = container.querySelectorAll('[data-index]');
      expect(buttons.length).toBeGreaterThan(0);
      expect(buttons.length).toBeLessThan(220);
      expect(columns.length).toBeGreaterThan(0);
      expect(columns.length).toBeLessThan(32);
      // Second column in RTL translates negatively along X
      expect((columns[1] as HTMLElement).style.transform).toContain('translateX(-');
      console.log('[MEASURE] 365-day heatmap DOM columns:', columns.length, 'buttons:', buttons.length);
    } finally {
      if (origClientWidth) Object.defineProperty(HTMLElement.prototype, 'clientWidth', origClientWidth);
      if (origClientHeight) Object.defineProperty(HTMLElement.prototype, 'clientHeight', origClientHeight);
    }
  });
});
