import { OPEN_CUES } from "./Config/VoiceConfig";
import type { WhiteboardCues } from "./Interfaces/WhiteboardCues";

/**
 * A turn starts closed; every `say` opens what follows it when its first sentence plays, and the whole turn opens once
 * it ended and its last speech began, or at once when cut short. Timers run on the wall clock, so a muted or suspended
 * audio output still shows the turn.
 */
export class SpeechCues
{
  private readonly onChange: (cues: WhiteboardCues) => void;
  private readonly pending = new Map<string, ReturnType<typeof setTimeout>>();
  private started: readonly string[] = [];
  private turn = 0;
  private open = true;
  private ending = false;

  constructor(onChange: (cues: WhiteboardCues) => void)
  {
    this.onChange = onChange;
  }

  begin(): void
  {
    this.cancel();
    this.turn += 1;
    this.open = false;
    this.ending = false;
    this.started = [];
    this.emit();
  }

  /** Only its first sentence counts. */
  queue(source: string, delayMs: number): void
  {
    if (this.open || this.started.includes(source) || this.pending.has(source)) {
      return;
    }

    this.pending.set(source, setTimeout(() => this.start(source), Math.max(0, delayMs)));
  }

  end(): void
  {
    this.ending = true;
    this.settle();
  }

  release(): void
  {
    this.cancel();

    if (!this.open) {
      this.open = true;
      this.emit();
    }
  }

  private start(source: string): void
  {
    this.pending.delete(source);
    this.started = [...this.started, source];

    if (this.ending && this.pending.size === 0) {
      this.open = true;
    }

    this.emit();
  }

  private settle(): void
  {
    if (this.open || this.pending.size > 0) {
      return;
    }

    this.open = true;
    this.emit();
  }

  private cancel(): void
  {
    for (const timer of this.pending.values()) {
      clearTimeout(timer);
    }

    this.pending.clear();
  }

  private emit(): void
  {
    this.onChange(this.open ? { ...OPEN_CUES, turn: this.turn } : { turn: this.turn, open: false, started: this.started });
  }
}
