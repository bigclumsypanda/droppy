import { VOICE_CONFIG } from "./Config/VoiceConfig";

/** Droppy thinking or speaking is the conversation going on, so the quiet counts from when it last had the floor too. */
export class ListeningTimeout
{
  private readonly minutes: () => number;
  private readonly expired: () => void;
  private timer: ReturnType<typeof setInterval> | null = null;
  private heardAt: () => number = () => Date.now();
  private activeAt = 0;
  private busy = false;

  constructor(minutes: () => number, expired: () => void)
  {
    this.minutes = minutes;
    this.expired = expired;
  }

  start(heardAt: () => number): void
  {
    this.stop();
    this.heardAt = heardAt;
    this.activeAt = Date.now();
    this.timer = setInterval(() => this.check(), VOICE_CONFIG.listenTimeoutCheckMs);
  }

  follow(busy: boolean): void
  {
    this.busy = busy;
    this.activeAt = Date.now();
  }

  stop(): void
  {
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  private check(): void
  {
    const limit = this.minutes() * 60_000;

    if (this.busy || limit <= 0) {
      return;
    }

    const quiet = Date.now() - Math.max(this.activeAt, this.heardAt());

    if (quiet < limit) {
      return;
    }

    this.stop();
    this.expired();
  }
}
