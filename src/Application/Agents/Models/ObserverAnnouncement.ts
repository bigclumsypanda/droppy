/**
 * Entering observer mode (and starting to hear the sound) is told to the user in words, so the agent is reminded until
 * it has. A `say` in the same step as the `watch_screen` counts. After two reminders watching goes on anyway.
 */
export class ObserverAnnouncement
{
  private static readonly REMINDERS = 2;
  private nextWithSay = false;
  private due: { readonly sound: boolean; readonly fresh: boolean } | null = null;
  private reminders = 0;

  /** `withSay`: a `say` came in the same step. */
  requested(withSay: boolean): void
  {
    this.nextWithSay = withSay;
  }

  spoke(): void
  {
    this.due = null;
  }

  began(sound: boolean, fresh: boolean): void
  {
    this.due = this.nextWithSay ? null : { sound, fresh };
    this.reminders = 0;
  }

  /** Null once it was said. */
  get pending(): { readonly sound: boolean; readonly fresh: boolean } | null
  {
    return this.due;
  }

  remind(): void
  {
    this.reminders += 1;

    if (this.reminders > ObserverAnnouncement.REMINDERS) {
      this.due = null;
    }
  }

  reset(): void
  {
    this.due = null;
    this.nextWithSay = false;
    this.reminders = 0;
  }
}
