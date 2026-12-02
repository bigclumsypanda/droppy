import { type CSSProperties, useEffect, useRef, useState } from "react";

import type { CompanionBubble } from "@/Application/Preferences/Types/CompanionBubble";
import { cn } from "@/Views/Lib/Cn/cn";
import { AGENT_ACTIVITY_PACE } from "@/Views/Models/Voice/Config/AgentActivityConfig";

/** The bubble keeps the size of its whole words while they are typed, so it does not grow under them. */
export function ActivityBubble({ words, look, side = "right", opacity = 1, className }: {
  readonly words: string | null;
  readonly look: CompanionBubble;
  readonly side?: "left" | "right";
  readonly opacity?: number;
  readonly className?: string;
})
{
  const [shown, setShown] = useState<string | null>(words);
  const [typed, setTyped] = useState(0);
  const [leaving, setLeaving] = useState<"swap" | "away" | null>(null);
  const reduced = useRef(typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true);

  useEffect(() => {
    if (words === shown) {
      setLeaving(null);

      return;
    }

    if (shown === null) {
      setShown(words);
      setTyped(0);

      return;
    }

    // Other words dissolve into the next; no words at all, it is lowered away.
    const away = words === null;
    const takes = away ? AGENT_ACTIVITY_PACE.lowerMs : AGENT_ACTIVITY_PACE.dissolveMs;

    setLeaving(away ? "away" : "swap");

    const timer = window.setTimeout(() => {
      setShown(words);
      setTyped(0);
      setLeaving(null);
    }, reduced.current ? 0 : takes);

    return () => window.clearTimeout(timer);
  }, [shown, words]);

  useEffect(() => {
    if (shown === null || typed >= shown.length) {
      return;
    }

    if (reduced.current) {
      setTyped(shown.length);

      return;
    }

    const timer = window.setTimeout(() => setTyped((count) => count + 1), AGENT_ACTIVITY_PACE.letterMs);

    return () => window.clearTimeout(timer);
  }, [shown, typed]);

  if (shown === null) {
    return null;
  }

  const typing = typed < shown.length;

  return (
    <div
      className={cn("droppy-bubble", `droppy-bubble-${look}`, className)}
      data-leaving={leaving ?? undefined}
      data-side={side}
      style={{ "--bubble-opacity": opacity } as CSSProperties}
      data-testid="activity-bubble"
      role="status"
      aria-live="polite"
    >
      <span className="sr-only">{shown}</span>
      <span aria-hidden="true" className="relative whitespace-nowrap">
        {shown.slice(0, typed)}
        <span className="invisible">{shown.slice(typed)}</span>
        {typing && <span className="droppy-bubble-caret" />}
      </span>
    </div>
  );
}
