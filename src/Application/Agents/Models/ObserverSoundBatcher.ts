import { OBSERVER_CONFIG } from "../Config/ObserverConfig";

/**
 * A batch is due every `soundEveryMs` (read at each decision); a phrase going on then gets a grace to pause, after
 * which what was said so far is cut (the rest comes in the next batch). Silence sends nothing and restarts the window;
 * a phrase is sent once: a batch takes what it sends.
 */
export class ObserverSoundBatcher
{
  private readonly everyMs: () => number;
  private readonly graceMs: number;
  private windowStart: number;
  private pending: string[] = [];
  private speaking = false;

  constructor(startedAt: number, timing: { readonly everyMs: number | (() => number); readonly graceMs: number } = { everyMs: OBSERVER_CONFIG.soundEveryMs, graceMs: OBSERVER_CONFIG.soundGraceMs })
  {
    const { everyMs } = timing;

    this.windowStart = startedAt;
    this.everyMs = typeof everyMs === "number" ? () => everyMs : everyMs;
    this.graceMs = timing.graceMs;
  }

  heard(finals: readonly string[], speaking: boolean): void
  {
    this.pending.push(...finals.map((text) => text.trim()).filter((text) => text.length > 0));
    this.speaking = speaking;
  }

  /** `cut`: the phrase runs past the grace (then `cutDone`, and send). */
  decide(now: number): "wait" | "send" | "cut"
  {
    const everyMs = this.everyMs();

    if (now < this.windowStart + everyMs) {
      return "wait";
    }

    if (this.speaking) {
      return now >= this.windowStart + everyMs + this.graceMs ? "cut" : "wait";
    }

    if (this.pending.length > 0) {
      return "send";
    }

    // A quiet stretch: the next window counts from now, so a phrase that begins later gets its full time.
    this.windowStart = now;

    return "wait";
  }

  /** What is said after the cut belongs to the next batch. */
  cutDone(text: string): void
  {
    this.heard([text], false);
  }

  /** Null when nothing was heard. The next batch counts from now. */
  take(now: number): { readonly text: string; readonly seconds: number } | null
  {
    const text = this.pending.join(" ");
    const seconds = Math.max(1, Math.round((now - this.windowStart) / 1000));

    this.pending = [];
    this.windowStart = now;

    return text.length > 0 ? { text, seconds } : null;
  }
}
