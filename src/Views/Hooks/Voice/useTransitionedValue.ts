import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";

/**
 * A page runs one view transition at a time, and starting another skips the one in flight (its change then lands with
 * no motion). So values that change together go through one call (an object, compared with `same`), and a change
 * that comes while a transition runs waits for it to end. A change `instant` names is applied with no transition.
 */
export function useTransitionedValue<T>(value: T, same: (first: T, second: T) => boolean = Object.is, instant?: (from: T, to: T) => boolean): T
{
  const [shown, setShown] = useState(value);
  const [settled, setSettled] = useState(0);
  const moving = useRef(false);

  useEffect(() => {
    if (moving.current || same(shown, value)) {
      return;
    }

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reduced || typeof document.startViewTransition !== "function" || instant?.(shown, value) === true) {
      queueMicrotask(() => setShown(value));

      return;
    }

    moving.current = true;

    const transition = document.startViewTransition(() => flushSync(() => setShown(value)));

    const settle = (): void => {
      moving.current = false;
      // What changed meanwhile moves next, from here.
      setSettled((count) => count + 1);
    };

    transition.ready.catch(() => undefined);
    transition.updateCallbackDone.catch(() => undefined);
    transition.finished.then(settle, settle);
  }, [instant, same, settled, shown, value]);

  return shown;
}
