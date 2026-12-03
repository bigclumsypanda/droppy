import { WordTimeline } from "@/Application/Speech/Models/WordTimeline";

export { WordTimeline };

/** Without a voice, captions run at reading pace, as the app's do with speaking off. Characters a second. */
const READING_PACE = 16;

export function readingTime(text: string): number
{
  return Math.max(1.2, text.length / READING_PACE);
}

/**
 * Splits an element's text into word spans once (the full sentence stays in the DOM, so a reader without script or with
 * reduced motion reads it whole) and returns them.
 */
export function wordsOf(element: HTMLElement): HTMLElement[]
{
  const existing = element.querySelectorAll<HTMLElement>(".word");

  if (existing.length > 0) {
    return [...existing];
  }

  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const texts: Text[] = [];

  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    texts.push(node as Text);
  }

  for (const text of texts) {
    const parts = (text.textContent ?? "").split(/(\s+)/);
    const fragment = document.createDocumentFragment();

    for (const part of parts) {
      if (part.length === 0) {
        continue;
      }

      if (/^\s+$/.test(part)) {
        fragment.append(part);
      } else {
        const span = document.createElement("span");

        span.className = "word";
        span.textContent = part;
        fragment.append(span);
      }
    }

    text.replaceWith(fragment);
  }

  return [...element.querySelectorAll<HTMLElement>(".word")];
}

export interface Saying
{
  /** Resolves when the last word is shown (or at once with reduced motion). */
  readonly done: Promise<void>;
  cancel(): void;
}

/**
 * Shows an element's words at the moments the app's `WordTimeline` gives them over `duration` seconds (reading pace by
 * default), starting `lead` seconds from now. `clock` lets real audio drive it.
 */
export function say(element: HTMLElement, options: { duration?: number; clock?: () => number; still?: boolean } = {}): Saying
{
  const words = wordsOf(element);
  const text = words.map((word) => word.textContent ?? "").join(" ");
  const duration = options.duration ?? readingTime(text);
  const timeline = WordTimeline.of(text, duration);

  if (options.still === true) {
    words.forEach((word) => word.setAttribute("data-shown", ""));
    element.removeAttribute("data-speaking");

    return { done: Promise.resolve(), cancel: () => undefined };
  }

  words.forEach((word) => word.removeAttribute("data-shown"));
  element.setAttribute("data-speaking", "");

  const started = performance.now();
  const clock = options.clock ?? ((): number => (performance.now() - started) / 1000);
  let frame = 0;
  let finish: () => void = () => undefined;
  const done = new Promise<void>((resolve) => {
    finish = resolve;
  });

  const tick = (): void => {
    const now = clock();
    let all = true;

    words.forEach((word, index) => {
      if ((timeline[index]?.start ?? 0) <= now) {
        word.setAttribute("data-shown", "");
      } else {
        all = false;
      }
    });

    if (all) {
      finish();

      return;
    }

    frame = requestAnimationFrame(tick);
  };

  frame = requestAnimationFrame(tick);

  return {
    done,
    cancel: () => {
      cancelAnimationFrame(frame);
      words.forEach((word) => word.setAttribute("data-shown", ""));
      finish();
    },
  };
}

/** A speaking mouth without a voice: a soft syllable rhythm, 0..1. */
export function murmur(): () => number
{
  const start = performance.now();

  return () => {
    const t = (performance.now() - start) / 1000;

    return 0.18 + 0.16 * Math.max(0, Math.sin(t * 11.3)) * (0.6 + 0.4 * Math.sin(t * 2.7));
  };
}
