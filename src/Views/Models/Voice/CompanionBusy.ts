import { COMPANION_BUSY } from "./Config/CompanionBusyConfig";
import type { CompanionBusyFrame } from "./Interfaces/CompanionBusyFrame";

export class CompanionBusy
{
  private amount = 0;
  private time = 0;
  private peekIn: number | null = null;
  private peekLeft = 0;

  step(delta: number, busy: boolean, random: () => number): CompanionBusyFrame
  {
    this.amount += ((busy ? 1 : 0) - this.amount) * (1 - Math.exp(-delta * COMPANION_BUSY.rate));

    if (this.amount < 0.001 && !busy) {
      this.amount = 0;
      this.peekIn = null;

      return { lift: 0, roll: 0, pitch: 0, watching: false };
    }

    this.time += delta;
    this.peekLeft = Math.max(0, this.peekLeft - delta);
    this.peekIn = (this.peekIn ?? COMPANION_BUSY.peekEvery[0] + random() * (COMPANION_BUSY.peekEvery[1] - COMPANION_BUSY.peekEvery[0])) - delta;

    if (this.peekIn <= 0) {
      this.peekIn = null;
      this.peekLeft = COMPANION_BUSY.peekFor;
    }

    const peeking = this.peekLeft > 0;

    return {
      lift: this.amount * COMPANION_BUSY.bob * Math.abs(Math.sin(this.time * COMPANION_BUSY.bobRate)),
      roll: this.amount * COMPANION_BUSY.rock * Math.sin(this.time * COMPANION_BUSY.rockRate),
      pitch: peeking ? 0 : this.amount * COMPANION_BUSY.down,
      watching: busy && !peeking,
    };
  }
}
