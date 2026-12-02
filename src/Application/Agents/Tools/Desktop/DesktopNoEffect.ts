/**
 * A model tends to repeat an action that changed nothing (a drawn field that did not open, a covered button, an ignored
 * key): the third try is told to change approach instead of being refused.
 */
export class DesktopNoEffect
{
  private last: string | null = null;
  private times = 0;

  /** A hint once it did nothing twice. */
  note(key: string, changedNothing: boolean): string | null
  {
    if (!changedNothing) {
      this.last = null;
      this.times = 0;

      return null;
    }

    this.times = key === this.last ? this.times + 1 : 1;
    this.last = key;

    if (this.times < 2) {
      return null;
    }

    return "This did nothing twice. Do not repeat it: try another way (do: double to open a drawn field, keys enter, a clean close-up and an uncovered part of the target, or screen_look to see what is there).";
  }
}
