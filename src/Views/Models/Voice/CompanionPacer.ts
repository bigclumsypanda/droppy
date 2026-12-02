import { COMPANION_PACE } from "./Config/CompanionPaceConfig";
import type { CompanionPaceKind } from "./Types/CompanionPaceKind";

/**
 * Every drawn frame ray-marches the whole canvas, so frames nobody needs are skipped. Visibility is asked only now and
 * then: asking the page costs more than skipping a frame.
 */
export class CompanionPacer
{
  private readonly seen: () => boolean;
  private visible = true;
  private askedAt = Number.NEGATIVE_INFINITY;
  private dueAt = Number.NEGATIVE_INFINITY;

  constructor(seen: () => boolean)
  {
    this.seen = seen;
  }

  /**
   * A minimised or fully covered window is hidden; the canvas under a page lying over the chat takes no room. Keyboard
   * focus says nothing: a window beside the user's is seen without it.
   */
  static shown(page: { readonly hidden: boolean; readonly focused: boolean }, canvas: { readonly wide: number; readonly rendered: boolean }): boolean
  {
    return !page.hidden && canvas.rendered && canvas.wide > 0;
  }

  /**
   * An `owed` frame (a canvas's first, or after its size or look changed) is drawn whatever the pace or visibility, so a
   * canvas is never left blank or stale.
   */
  due(now: number, kind: CompanionPaceKind, owed = false): boolean
  {
    if (owed) {
      this.dueAt = now + 1000 / COMPANION_PACE.rates[kind];

      return true;
    }

    if (now - this.askedAt >= COMPANION_PACE.lookEvery) {
      this.askedAt = now;
      this.visible = this.seen();
    }

    // Frames come a little early or late: one that is nearly due is drawn. The next is due one interval after this
    // one was, not after it was drawn, so the rate holds on a screen whose frames do not divide into it.
    if (!this.visible || now < this.dueAt - COMPANION_PACE.early) {
      return false;
    }

    this.dueAt = Math.max(this.dueAt + 1000 / COMPANION_PACE.rates[kind], now);

    return true;
  }
}
