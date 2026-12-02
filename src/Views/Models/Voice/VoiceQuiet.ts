/**
 * Wall clock: the end of its last word heard or, with the voice off, its last caption shown. Each sentence's end is
 * kept as it is timed, so a caption ends even while the audio clock stands still.
 */
export class VoiceQuiet
{
  /** Wall clock, ms, by sentence id. */
  private readonly ends = new Map<string, number>();
  /** The latest end seen of sentences no longer kept. */
  private until = Number.NEGATIVE_INFINITY;

  shown(id: string, endsAt: number): void
  {
    this.ends.set(id, endsAt);
  }

  /** Nothing of what was said goes past `at`; what comes next starts afresh. */
  cut(at: number): void
  {
    this.until = Math.max(this.until, Math.min(this.last(), at));
    this.ends.clear();
  }

  /** `now` itself while it still talks (`talking`: sound playing or on its way) or a caption is up. */
  since(now: number, talking: boolean): number
  {
    if (talking) {
      this.until = Math.max(this.until, now);
    }

    return Math.min(Math.max(this.until, this.last()), now);
  }

  private last(): number
  {
    return Math.max(Number.NEGATIVE_INFINITY, ...this.ends.values());
  }
}
