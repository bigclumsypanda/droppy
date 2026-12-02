import { OBSERVER_CONFIG, OBSERVER_TUNING_DEFAULT } from "../Config/ObserverConfig";
import type { ObserverHearing } from "../Interfaces/ObserverHearing";
import type { ObserverTuning } from "../Interfaces/ObserverTuning";
import type { PiImageAttachment } from "../Pi/Types/PiImageAttachment";
import type { ObserverFrames } from "../Types/ObserverFrames";
import { ObserverAnnouncement } from "./ObserverAnnouncement";
import { ObserverSound } from "./ObserverSound";

/**
 * One per app. Ends when the user switches it off or stops the agent, when the agent ends it (`stop`) or its turn, or
 * when another chat is opened. A watching turn the user cut into by voice does not end it: their words start the next
 * turn, which goes on watching.
 */
export class Observer
{
  private readonly hold: (on: boolean) => void;
  private chatId: string | null = null;
  private grace: ReturnType<typeof setTimeout> | null = null;
  private readonly listeners = new Set<() => void>();
  private quiet: () => Promise<void> = () => Promise.resolve();
  private silentSince: () => number = () => 0;
  private continueWith: ((chatId: string) => void) | null = null;
  /** A turn that ends after a newer one began (the user's words cut it short) no longer decides anything. */
  private turns = 0;
  /** For the user's next turn. */
  private spoken: { readonly picture: PiImageAttachment; readonly at: number } | null = null;
  private seconds: () => number = () => 10;
  /** Read at each use. */
  tuning: () => ObserverTuning = () => OBSERVER_TUNING_DEFAULT;
  seen: { readonly print: readonly number[]; readonly front: string | null; readonly at: number } | null = null;
  frames: ObserverFrames = { kind: "single" };
  /** Null: the user's setting. */
  every: number | null = null;
  /** Looks do not wait for quiet and bring every frame that changed. */
  private recorded = false;
  readonly announcement = new ObserverAnnouncement();
  private sound: ObserverSound | null = null;
  private hearing: ObserverHearing | null = null;

  constructor(hold: (on: boolean) => void)
  {
    this.hold = hold;
  }

  get on(): boolean
  {
    return this.chatId !== null;
  }

  activeIn(chatId: string | null): boolean
  {
    return chatId !== null && this.chatId === chatId;
  }

  /** `silentSince` is in `Date.now()` terms; `seconds` is the user's look interval. */
  useVoice(voice: { readonly quiet: () => Promise<void>; readonly silentSince: () => number; readonly seconds: () => number; readonly tuning?: () => ObserverTuning }): void
  {
    this.quiet = voice.quiet;
    this.silentSince = voice.silentSince;
    this.seconds = voice.seconds;
    this.tuning = voice.tuning ?? this.tuning;
  }

  useHearing(hearing: ObserverHearing): void
  {
    this.hearing = hearing;
  }

  get hearsSound(): boolean
  {
    return this.sound !== null && this.sound.ended === null;
  }

  /** Answers why it cannot hear, or null. */
  async hearSound(on: boolean): Promise<string | null>
  {
    if (!on || (this.sound !== null && this.sound.ended !== null)) {
      this.sound?.stop();
      this.sound = null;
    }

    if (!on || this.sound !== null) {
      return null;
    }

    const opened = await ObserverSound.open(this.hearing);
    this.sound = typeof opened === "string" ? null : opened;

    return typeof opened === "string" ? opened : null;
  }

  /** Or why hearing ended by itself; null otherwise. */
  async soundDue(): Promise<{ readonly text: string; readonly seconds: number } | { readonly ended: string } | null>
  {
    const sound = this.sound;

    if (sound === null) {
      return null;
    }

    if (sound.ended !== null) {
      this.sound = null;

      return { ended: sound.ended };
    }

    return sound.due();
  }

  /** Milliseconds. */
  quietFor(): number
  {
    // Recording, no look waits for a pause: the frames were taken meanwhile anyway.
    return this.recorded ? Number.POSITIVE_INFINITY : Date.now() - this.silentSince();
  }

  onContinue(continueWith: (chatId: string) => void): void
  {
    this.continueWith = continueWith;
  }

  /** A glance is never taken over Droppy's own words. */
  waitForQuiet(): Promise<void>
  {
    return this.recorded ? Promise.resolve() : this.quiet();
  }

  get recording(): boolean
  {
    return this.recorded;
  }

  record(on: boolean): void
  {
    this.recorded = on;
    this.notify();
  }

  /** Milliseconds. */
  interval(): number
  {
    return (this.every ?? this.seconds()) * 1000;
  }

  heardUser(picture: PiImageAttachment): void
  {
    if (this.on) {
      this.spoken = { picture, at: Date.now() };
    }
  }

  /** Taken once; null when none was kept or it is too old to be about their words. */
  takeSpokenScreen(): PiImageAttachment | null
  {
    const spoken = this.spoken;

    this.spoken = null;

    return spoken !== null && Date.now() - spoken.at <= OBSERVER_CONFIG.spokenScreenMs ? spoken.picture : null;
  }

  /** The first time begins observer mode and answers true. */
  watched(chatId: string): boolean
  {
    if (this.chatId === chatId) {
      return false;
    }

    this.chatId = chatId;
    this.seen = null;
    this.hold(true);
    this.notify();

    return true;
  }

  stop(): void
  {
    this.clearGrace();

    if (this.chatId === null) {
      return;
    }

    this.chatId = null;
    this.seen = null;
    this.spoken = null;
    this.frames = { kind: "single" };
    this.every = null;
    this.recorded = false;
    this.sound?.stop();
    this.sound = null;
    this.announcement.reset();
    this.hold(false);
    this.notify();
  }

  /** The agent only spoke: it is reminded to go on watching instead of ending its turn. */
  goesOn(chatId: string): boolean
  {
    return this.activeIn(chatId);
  }

  /** A turn of another chat ends observer mode. Returns the turn's number, which its end is told with. */
  turnStarted(chatId: string): number
  {
    this.turns += 1;
    this.clearGrace();

    if (this.on && !this.activeIn(chatId)) {
      this.stop();
    }

    return this.turns;
  }

  /**
   * `watching`: still watching when it ended. Returns whether a new turn should go on watching. A turn cut short by the
   * user's words often ends after their turn began: then the newer turn decides.
   */
  turnEnded(chatId: string, turn: number, how: { readonly watching: boolean; readonly outOfSteps: boolean; readonly cancelled: boolean; readonly stopped?: boolean }): boolean
  {
    if (!this.activeIn(chatId) || turn !== this.turns) {
      return false;
    }

    if (how.outOfSteps && how.watching) {
      this.continueWith?.(chatId);

      return true;
    }

    // Cut short, the user's next words may go on with it; stopped by the user, it ends at once.
    if (how.cancelled && how.stopped !== true) {
      this.clearGrace();
      this.grace = setTimeout(() => this.stop(), OBSERVER_CONFIG.graceMs);

      return false;
    }

    this.stop();

    return false;
  }

  subscribe(listener: () => void): () => void
  {
    this.listeners.add(listener);

    return () => this.listeners.delete(listener);
  }

  private clearGrace(): void
  {
    if (this.grace !== null) {
      clearTimeout(this.grace);
      this.grace = null;
    }
  }

  private notify(): void
  {
    for (const listener of [...this.listeners]) {
      listener();
    }
  }
}
