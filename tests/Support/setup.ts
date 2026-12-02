import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";

import { i18n, I18nInitializer } from "@/Views/Translations";

import { MissingTranslationGuard } from "./MissingTranslationGuard";

I18nInitializer.setup("en");
MissingTranslationGuard.install();

// Radix overlay primitives open and dismiss on pointer events, so tests need a PointerEvent with `button` and the
// pointer-capture methods. jsdom has PointerEvent only since v30 and still lacks pointer capture and `scrollIntoView`:
// each is stubbed only when missing.
if (typeof window !== "undefined") {
  if (window.PointerEvent === undefined) {
    class PointerEventPolyfill extends MouseEvent
    {
      readonly pointerId: number;
      readonly pointerType: string;
      readonly width: number;
      readonly height: number;
      readonly isPrimary: boolean;

      constructor(type: string, params: PointerEventInit = {})
      {
        super(type, params);
        this.pointerId = params.pointerId ?? 0;
        this.pointerType = params.pointerType ?? "mouse";
        this.width = params.width ?? 1;
        this.height = params.height ?? 1;
        this.isPrimary = params.isPrimary ?? true;
      }
    }

    window.PointerEvent = PointerEventPolyfill as unknown as typeof PointerEvent;
  }

  if (window.HTMLElement.prototype.hasPointerCapture === undefined) {
    window.HTMLElement.prototype.hasPointerCapture = function hasPointerCapture() {
      return false;
    };
  }

  if (window.HTMLElement.prototype.setPointerCapture === undefined) {
    window.HTMLElement.prototype.setPointerCapture = function setPointerCapture() {
      return undefined;
    };
  }

  if (window.HTMLElement.prototype.releasePointerCapture === undefined) {
    window.HTMLElement.prototype.releasePointerCapture = function releasePointerCapture() {
      return undefined;
    };
  }

  if (window.HTMLElement.prototype.scrollIntoView === undefined) {
    window.HTMLElement.prototype.scrollIntoView = function scrollIntoView() {
      return undefined;
    };
  }
}

// assistant-ui needs ResizeObserver, which jsdom lacks; tests that need its callbacks install their own.
if (typeof window !== "undefined" && window.ResizeObserver === undefined) {
  class ResizeObserverStub implements ResizeObserver
  {
    observe(): void
    {
      return;
    }

    unobserve(): void
    {
      return;
    }

    disconnect(): void
    {
      return;
    }
  }

  window.ResizeObserver = ResizeObserverStub;
}

// jsdom lacks `Element.scrollTo`, which assistant-ui's viewport calls.
if (typeof window !== "undefined" && window.HTMLElement.prototype.scrollTo === undefined) {
  window.HTMLElement.prototype.scrollTo = function scrollTo() {
    return undefined;
  };
}

// floating-ui (Radix popper) probes `:popover-open` / `:modal` on every
// positioning pass. jsdom's selector engine evaluates these unknown
// pseudo-classes pathologically slowly (seconds per opened menu), and nothing
// in jsdom is ever in the top layer, so answer them directly.
if (typeof window !== "undefined") {
  const topLayerSelectors = new Set([":popover-open", ":modal"]);
  const descriptor = Object.getOwnPropertyDescriptor(window.Element.prototype, "matches");
  const nativeMatches = descriptor?.value as ((this: Element, selectors: string) => boolean) | undefined;

  if (nativeMatches !== undefined) {
    Object.defineProperty(window.Element.prototype, "matches", {
      ...descriptor,
      value: function matches(this: Element, selectors: string): boolean {
        return topLayerSelectors.has(selectors) ? false : nativeMatches.call(this, selectors);
      },
    });
  }
}

// Install a fresh benign default before every test so a controllable OS
// color-scheme mock from one test cannot leak into the next one.
beforeEach(() => {
  if (typeof window !== "undefined") {
    window.matchMedia = vi.fn().mockImplementation((query: string) =>
      ({
        matches: false,
        media: query,
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(() => true),
      }) as MediaQueryList
    );
  }
});

// With `globals: false` RTL cannot register its cleanup. The i18n singleton and the theme class are global and are
// reset too.
afterEach(async () => {
  cleanup();
  MissingTranslationGuard.assertNoneMissing();
  // A fake timer left behind by one test can strand provider streams or React
  // effects in the next test. Restore the real clock at the boundary.
  vi.useRealTimers();
  await i18n.changeLanguage("en");

  if (typeof document !== "undefined") {
    document.documentElement.className = "";
    document.documentElement.lang = "en";
  }
});
