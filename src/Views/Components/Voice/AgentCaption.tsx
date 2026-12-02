import { useEffect, useRef, useState } from "react";

import { cn } from "@/Views/Lib/Cn/cn";
import { CaptionWindow } from "@/Views/Models/Voice/CaptionWindow";
import type { SpokenSentence } from "@/Views/Models/Voice/Interfaces/SpokenSentence";

/** Milliseconds; words closer together than this show together. */
const CAPTION_STEP_MS = 15;

/**
 * The sentence in view is the one being heard, not the newest: synthesis runs well ahead of playback. The reveal
 * flips `data-shown` on word spans, so nothing re-renders while a sentence is spoken. A timer at the next word's
 * moment wakes it, not animation frames: a covered or background window gets no frames. Screen readers get each
 * sentence whole from a polite live region.
 */
export function AgentCaption({ sentences, now, placeholder }: {
  readonly sentences: readonly SpokenSentence[];
  /** Seconds. */
  readonly now: () => number;
  readonly placeholder: string;
})
{
  const rootRef = useRef<HTMLDivElement | null>(null);
  const sentencesRef = useRef(sentences);
  const nowRef = useRef(now);
  const currentRef = useRef<string | null>(null);
  const [currentId, setCurrentId] = useState<string | null>(null);

  const wakeRef = useRef<() => void>(() => undefined);

  useEffect(() => {
    sentencesRef.current = sentences;
    nowRef.current = now;
    wakeRef.current();
  }, [now, sentences]);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let timer: number | undefined;

    const reveal = (): number | null => {
      const root = rootRef.current;
      let next: number | null = null;

      const due = (seconds: number): void => {
        next = next === null ? seconds : Math.min(next, seconds);
      };

      if (root === null) {
        return null;
      }

      const clock = nowRef.current();
      const current = CaptionWindow.current(sentencesRef.current, clock)?.id ?? null;

      if (current !== currentRef.current) {
        currentRef.current = current;
        setCurrentId(current);
      }

      for (const element of root.querySelectorAll<HTMLElement>("[data-sentence]")) {
        const sentence = sentencesRef.current.find((candidate) => candidate.id === element.dataset["sentence"]);

        if (sentence === undefined) {
          continue;
        }

        const elapsed = clock - sentence.startsAt;
        const words = element.querySelectorAll<HTMLElement>("[data-word]");

        words.forEach((word, index) => {
          const start = sentence.words[index]?.start ?? 0;
          const shown = reduced || elapsed >= start;

          if ((word.dataset["shown"] === "true") !== shown) {
            word.dataset["shown"] = String(shown);
          }

          if (!shown) {
            due(start - elapsed);
          }
        });

        element.dataset["spoken"] = String(reduced || elapsed >= sentence.duration);

        if (!reduced && elapsed < sentence.duration) {
          due(sentence.duration - elapsed);
        }
      }

      for (const sentence of sentencesRef.current) {
        if (sentence.startsAt > clock) {
          due(sentence.startsAt - clock);
        }
      }

      return next;
    };

    const tick = (): void => {
      window.clearTimeout(timer);
      timer = undefined;
      const next = reveal();

      if (next !== null) {
        timer = window.setTimeout(tick, Math.max(CAPTION_STEP_MS, Math.ceil(next * 1000)));
      }
    };

    wakeRef.current = tick;
    tick();

    // Covered or in the background, a timer may still be held back: shown again, the caption catches up at once.
    const onShown = (): void => tick();

    document.addEventListener("visibilitychange", onShown);
    window.addEventListener("focus", onShown);

    return () => {
      wakeRef.current = () => undefined;
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onShown);
      window.removeEventListener("focus", onShown);
    };
  }, []);

  const visible = CaptionWindow.visible(sentences, currentId);
  const latest = visible.at(-1);

  return (
    <div ref={rootRef} className="relative min-h-12 text-pretty" data-testid="agent-caption">
      {visible.length === 0 && <p className="text-[15px] text-muted-foreground/70 duration-500 animate-in fade-in-0">{placeholder}</p>}
      {visible.map((sentence, index) => (
        <p
          key={sentence.id}
          data-sentence={sentence.id}
          aria-hidden="true"
          className={cn(
            "inline text-base leading-relaxed transition-colors duration-700",
            index < visible.length - 1 ? "text-foreground/45" : "text-foreground",
            sentence.startsAt < 0 && "droppy-caption-still",
          )}
        >
          {sentence.words.map((word, wordIndex) => (
            <span key={wordIndex} data-word="" data-shown="false" className="droppy-caption-word">
              {word.text}
              {" "}
            </span>
          ))}
        </p>
      ))}
      <p className="sr-only" aria-live="polite">{latest?.text ?? ""}</p>
    </div>
  );
}
