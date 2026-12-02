import { COMPANION_HOP } from "./Config/CompanionHopConfig";
import type { CompanionHopFrame } from "./Interfaces/CompanionHopFrame";

/**
 * A hop under way always finishes, so the body never snaps back to the floor; with no energy it asks for no random
 * number.
 */
export class CompanionHop
{
  private waitFor: number | null = null;
  private hopFor: number | null = null;
  private height = 0;

  /** `energy` is 0 while the companion is busy. */
  step(delta: number, energy: number, random: () => number): CompanionHopFrame
  {
    if (this.hopFor !== null) {
      this.hopFor += delta;

      if (this.hopFor < COMPANION_HOP.lasts) {
        return this.shape(this.hopFor / COMPANION_HOP.lasts);
      }

      this.hopFor = null;
      this.waitFor = energy > 0 && random() < COMPANION_HOP.again * energy ? COMPANION_HOP.againIn : null;
    }

    if (energy <= 0) {
      this.waitFor = null;

      return { lift: 0, stretch: 0 };
    }

    this.waitFor = (this.waitFor ?? (COMPANION_HOP.every[0] + random() * (COMPANION_HOP.every[1] - COMPANION_HOP.every[0])) / energy) - delta;

    if (this.waitFor <= 0) {
      this.waitFor = null;
      this.hopFor = 0;
      this.height = COMPANION_HOP.height + COMPANION_HOP.heightGain * energy;
    }

    return { lift: 0, stretch: 0 };
  }

  private shape(part: number): CompanionHopFrame
  {
    const { crouch, flight, squash } = COMPANION_HOP;
    let stretch: number;
    let height = 0;

    if (part < crouch) {
      stretch = -squash * Math.sin((part / crouch) * Math.PI * 0.5);
    } else if (part < crouch + flight) {
      const flown = (part - crouch) / flight;

      // Stretched on the way up and down, its own height at the top: the jump's height is all the room above it takes.
      stretch = squash * (0.6 * Math.sin(flown * Math.PI * 2) ** 2 - (1 - Math.sin(flown * Math.PI)));
      height = this.height * 4 * flown * (1 - flown);
    } else {
      const landed = (part - crouch - flight) / (1 - crouch - flight);

      stretch = -squash * Math.cos(landed * Math.PI * 3) * (1 - landed) ** 2;
    }

    // A squashed body is shorter about its middle: it comes down by as much, so it stays on the floor.
    return { lift: height + Math.min(0, stretch), stretch };
  }
}
