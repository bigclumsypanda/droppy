import { useLayoutEffect, useRef, useState } from "react";

const LETTER_MS = 20;

/**
 * Typed in letter by letter only once the title model has written it while the row is on screen; a row that comes
 * with its title, a rename and reduced motion show it whole at once.
 */
export function useTypedTitle(title: string, titled: boolean): { readonly text: string; readonly typing: boolean }
{
  const letters = Array.from(title);
  const [shown, setShown] = useState(Number.POSITIVE_INFINITY);
  const wasTitled = useRef(titled);

  // Before paint, so the written title never shows whole first.
  useLayoutEffect(() => {
    const written = titled && !wasTitled.current;
    wasTitled.current = titled;

    if (!written || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setShown(Number.POSITIVE_INFINITY);

      return;
    }

    const total = Array.from(title).length;
    let count = 0;
    setShown(0);

    const timer = window.setInterval(() => {
      count += 1;
      setShown(count);

      if (count >= total) {
        window.clearInterval(timer);
      }
    }, LETTER_MS);

    return () => window.clearInterval(timer);
  }, [title, titled]);

  return { text: letters.slice(0, shown).join(""), typing: shown < letters.length };
}
