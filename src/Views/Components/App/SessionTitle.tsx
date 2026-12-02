import { useLayoutEffect, useRef } from "react";

const WORD_MS = 110;

/** A chat that has just got its name writes it in word by word; opening another chat shows its name at once. */
export function SessionTitle({ chatId, title }: { readonly chatId: string | null; readonly title: string })
{
  const rootRef = useRef<HTMLSpanElement>(null);
  const lastRef = useRef<{ readonly chatId: string | null; readonly title: string } | null>(null);

  useLayoutEffect(() => {
    const previous = lastRef.current;
    lastRef.current = { chatId, title };

    const words = [...(rootRef.current?.querySelectorAll<HTMLElement>("[data-word]") ?? [])];
    const named = previous !== null && previous.title !== title && (previous.chatId === chatId || previous.chatId === null);
    const still = !named || window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (still) {
      for (const word of words) {
        word.dataset["shown"] = "true";
      }

      return;
    }

    const timers = words.map((word, index) =>
      window.setTimeout(() => {
        word.dataset["shown"] = "true";
      }, index * WORD_MS)
    );

    return () => {
      for (const timer of timers) {
        window.clearTimeout(timer);
      }

      for (const word of words) {
        word.dataset["shown"] = "true";
      }
    };
  }, [chatId, title]);

  if (title.length === 0) {
    return null;
  }

  return (
    <span ref={rootRef} className="block truncate text-sm font-medium text-foreground/90" data-testid="session-title" title={title}>
      {title.split(/(\s+)/u).map((part, index) =>
        /^\s+$/u.test(part) ? part : (
          <span key={`${chatId ?? "new"}-${title}-${index}`} className="droppy-caption-word" data-word="">
            {part}
          </span>
        )
      )}
    </span>
  );
}
