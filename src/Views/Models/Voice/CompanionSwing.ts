import { COMPANION_HANDLING } from "./Config/CompanionHandlingConfig";

/**
 * The companion hanging from the hand that carries it, a pendulum about the grip: the hand's acceleration pushes it, the
 * air holds it back, and it swings back under itself. Held below its middle it is a figure held up, and leans the other
 * way. Let go of, it swings out and settles.
 */
export class CompanionSwing
{
  private angle = 0;
  private speed = 0;
  /** 1 hanging under the hand, -1 held up from below. */
  private hanging = 1;

  get settled(): boolean
  {
    return Math.abs(this.angle) < 0.002 && Math.abs(this.speed) < 0.02;
  }

  /** `grip`: 0..1 of the companion's square from the top left. */
  hold(grip: { readonly y: number }): void
  {
    this.hanging = grip.y <= COMPANION_HANDLING.middle.y ? 1 : -1;
  }

  /**
   * `hand`: what the hand does across, in orb sizes a second (`velocity`) and a second squared (`push`); zeros once let go.
   * Radians, clockwise on screen.
   */
  step(delta: number, hand: { readonly velocity: number; readonly push: number }): number
  {
    const { rate, damping, most } = COMPANION_HANDLING.swing;
    const pieces = Math.max(1, Math.ceil(delta * 240));
    const piece = delta / pieces;
    const driven = this.hanging * (COMPANION_HANDLING.pull * hand.push + COMPANION_HANDLING.air * hand.velocity);

    for (let index = 0; index < pieces; index += 1) {
      const back = -rate * rate * Math.sin(this.angle) - 2 * damping * rate * this.speed;

      this.speed += (back + driven * Math.cos(this.angle)) * piece;
      this.angle += this.speed * piece;
    }

    if (Math.abs(this.angle) > 2 * most) {
      this.angle = Math.sign(this.angle) * 2 * most;
      this.speed = 0;
    }

    return most * Math.tanh(this.angle / most);
  }
}
