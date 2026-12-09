import '@testing-library/jest-dom/vitest';

// jsdom has no ResizeObserver, which @tanstack/react-virtual requires.
class ResizeObserverMock {
  observe() {}
  unobserve() {}
  disconnect() {}
}

if (typeof globalThis.ResizeObserver === 'undefined') {
  (globalThis as unknown as { ResizeObserver: typeof ResizeObserver }).ResizeObserver =
    ResizeObserverMock as unknown as typeof ResizeObserver;
}

// jsdom performs no layout, so every element reports zero size and the
// virtualizer would render nothing. Give the scroll container a stable
// synthetic viewport so virtualization logic has real numbers to work with.
const VIEWPORT = { width: 800, height: 400 };

if (typeof HTMLElement !== 'undefined') {
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', {
    configurable: true,
    get() {
      return this.classList?.contains?.('treeScroll')
        ? VIEWPORT.height
        : Number(this.getAttribute('data-test-height') ?? VIEWPORT.height);
    },
  });
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
    configurable: true,
    get() {
      return VIEWPORT.width;
    },
  });
  HTMLElement.prototype.getBoundingClientRect = function () {
    return {
      x: 0,
      y: 0,
      top: 0,
      left: 0,
      bottom: VIEWPORT.height,
      right: VIEWPORT.width,
      width: VIEWPORT.width,
      height: this.classList?.contains?.('treeScroll') ? VIEWPORT.height : 0,
      toJSON: () => ({}),
    };
  };
}
