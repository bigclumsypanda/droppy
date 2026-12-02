import { type CSSProperties, useEffect, useRef } from "react";

import type { CompanionBubble } from "@/Application/Preferences/Types/CompanionBubble";
import { cn } from "@/Views/Lib/Cn/cn";

/**
 * The reveal runs on this window's own animation frames (the main window, away, sends frames seldom) and flips
 * `data-shown` on word spans: nothing re-renders while the sentence is said.
 */
export function FloatingCaption({ words, look, opacity = 1 }: {
  /** `Date.now()` milliseconds. */
  readonly words: readonly { readonly text: string; readonly at: number }[];
  readonly look: CompanionBubble;
  readonly opacity?: number;
})
{
  const root = useRef<HTMLSpanElement | null>(null);
  const times = useRef(words.map((word) => word.at));

  times.current = words.map((word) => word.at);

  useEffect(() => {
    let frame = 0;

    const reveal = (): void => {
      const spans = root.current?.querySelectorAll<HTMLElement>("[data-word]") ?? [];
      const now = Date.now();
      let pending = false;

      spans.forEach((span, index) => {
        const shown = (times.current[index] ?? 0) <= now;

        pending ||= !shown;

        if ((span.dataset["shown"] === "true") !== shown) {
          span.dataset["shown"] = String(shown);
        }
      });

      if (pending) {
        frame = requestAnimationFrame(reveal);
      }
    };

    reveal();

    return () => cancelAnimationFrame(frame);
  }, [words]);

  return (
    <p className={cn("droppy-caption-box", `droppy-caption-${look}`)} style={{ "--caption-opacity": opacity } as CSSProperties} data-testid="floating-caption">
      {/* The clamp on the words, inside the padding, so no part of a seventh line shows. */}
      <span ref={root} className="line-clamp-6">
        {words.map((word, index) => <span key={index} data-word="" data-shown="false" className="droppy-caption-word">{`${word.text} `}</span>)}
      </span>
    </p>
  );
}
