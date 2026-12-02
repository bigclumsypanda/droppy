import { type RefObject, useEffect, useRef } from "react";

/**
 * Never on the first render. Played through the Web Animations API (no style attribute, which the release CSP
 * refuses), skipped for reduced motion.
 */
export function useSwapMotion(ref: RefObject<HTMLElement | null>, key: string | null, direction: 1 | -1): void
{
  const previous = useRef(key);

  useEffect(() => {
    const before = previous.current;

    previous.current = key;

    const element = ref.current;

    if (before === null || key === null || before === key || element === null || typeof element.animate !== "function") {
      return;
    }

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    const animation = element.animate([
      // Grown from its side, never moved past its edge (which would show scroll bars for a moment).
      { opacity: 0, transform: "scale(0.985)", transformOrigin: direction > 0 ? "right center" : "left center", filter: "blur(3px)" },
      { opacity: 1, transform: "scale(1)", transformOrigin: direction > 0 ? "right center" : "left center", filter: "blur(0)" },
    ], { duration: 320, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });

    return () => animation.cancel();
  }, [direction, key, ref]);
}
