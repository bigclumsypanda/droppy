import type { SpeechPort } from "@/Application/Ports/Interfaces/SpeechPort";
import type { SpeechModelLoad } from "@/Application/Speech/Interfaces/SpeechModelLoad";

import { MODEL_LOAD } from "./Config/ModelLoadConfig";
import type { ShownModelLoad } from "./Interfaces/ShownModelLoad";

/**
 * A model on the GPU takes seconds to load, and without a word Droppy looks stuck. The native loads are heard
 * while anyone listens (a component that remounts, as under React's strict mode, hears them again).
 */
export class SpeechModelLoads
{
  private state: { readonly voice: ShownModelLoad | null; readonly recognizer: ShownModelLoad | null } = { voice: null, recognizer: null };
  private readonly listeners = new Set<() => void>();
  private readonly timers = new Map<SpeechModelLoad["kind"], ReturnType<typeof setTimeout>>();
  private readonly speech: SpeechPort;
  private hearing: Promise<() => void> | null = null;

  constructor(speech: SpeechPort)
  {
    this.speech = speech;
  }

  get current(): { readonly voice: ShownModelLoad | null; readonly recognizer: ShownModelLoad | null }
  {
    return this.state;
  }

  subscribe(listener: () => void): () => void
  {
    this.listeners.add(listener);
    this.hearing ??= this.speech.onModelLoad((load) => this.hear(load)).catch(() => () => undefined);

    return () => {
      this.listeners.delete(listener);

      if (this.listeners.size === 0) {
        this.dispose();
      }
    };
  }

  /** 0..1: what its engine said, or its time against the last load's; null when neither is known. */
  static share(shown: ShownModelLoad, now: number): number | null
  {
    const { load } = shown;

    if (load.state === "ready") {
      return 1;
    }

    const timed = load.expectedMs !== null && load.expectedMs > 0 ? Math.min(MODEL_LOAD.timedCap, (now - shown.startedAt) / load.expectedMs) : null;

    if (timed === null) {
      return load.share;
    }

    return Math.max(timed, load.share ?? 0);
  }

  private dispose(): void
  {
    void this.hearing?.then((stop) => stop());
    this.hearing = null;

    for (const timer of this.timers.values()) {
      clearTimeout(timer);
    }

    this.timers.clear();
  }

  private hear(load: SpeechModelLoad): void
  {
    const kind = load.kind;
    const before = this.state[kind];
    // The same load keeps its start; a new one starts where the native side says it did.
    const startedAt = before !== null && before.load.id === load.id && before.load.state === "loading" ? before.startedAt : performance.now() - load.elapsedMs;
    const waiting = this.timers.get(kind);

    if (waiting !== undefined) {
      clearTimeout(waiting);
      this.timers.delete(kind);
    }

    if (load.state === "loading") {
      this.set(kind, { load, startedAt });

      return;
    }

    // A load too quick to have been shown is not shown at its end either; a failure always is.
    const seen = before !== null && performance.now() - before.startedAt >= MODEL_LOAD.showAfterMs;

    if (load.state === "ready" && !seen) {
      this.set(kind, null);

      return;
    }

    this.set(kind, { load, startedAt });

    this.timers.set(
      kind,
      setTimeout(() => {
        this.timers.delete(kind);
        this.set(kind, null);
      }, load.state === "ready" ? MODEL_LOAD.readyHoldMs : MODEL_LOAD.failedHoldMs),
    );
  }

  private set(kind: SpeechModelLoad["kind"], shown: ShownModelLoad | null): void
  {
    this.state = { ...this.state, [kind]: shown };

    for (const listener of [...this.listeners]) {
      listener();
    }
  }
}
