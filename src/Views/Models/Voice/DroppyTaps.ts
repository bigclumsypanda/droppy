import { DROPPY_TAP_GAP } from "./Config/DroppyNoticeTimes";

/** Counts quick clicks on Droppy; from the third on they are a poke, not a click. */
export class DroppyTaps
{
  private count = 0;
  private last = Number.NEGATIVE_INFINITY;

  /** The click's place in its series, from 1. */
  tap(now: number = Date.now()): number
  {
    this.count = now - this.last <= DROPPY_TAP_GAP ? this.count + 1 : 1;
    this.last = now;

    return this.count;
  }
}
