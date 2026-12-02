import { COMPANION_HANDLING } from "./Config/CompanionHandlingConfig";
import type { CompanionVector } from "./Interfaces/CompanionVector";

/**
 * The hand that carries the companion, as the drag tells it, in orb sizes a second: its velocity smoothed (a hand moves
 * in jumps), its acceleration across, and its sharp turns back at speed, which make a shake.
 */
export class CompanionHand
{
  private clock = 0;
  private told: CompanionVector = { x: 0, y: 0 };
  private toldAt = Number.NEGATIVE_INFINITY;
  private felt: CompanionVector = { x: 0, y: 0 };
  private push = 0;
  private heading: CompanionVector | null = null;
  private turns: number[] = [];

  get velocity(): CompanionVector
  {
    return this.felt;
  }

  get speed(): number
  {
    return Math.hypot(this.felt.x, this.felt.y);
  }

  /** Its acceleration across, orb sizes a second squared. */
  get across(): number
  {
    return this.push;
  }

  /** Sharp turns back within the last `shakeWithin` seconds. */
  get turnsBack(): number
  {
    return this.turns.length;
  }

  /** Seconds since its last turn back. */
  get calmFor(): number
  {
    return this.clock - (this.turns.at(-1) ?? Number.NEGATIVE_INFINITY);
  }

  /** A new carry: nothing of the last one is kept. */
  take(): void
  {
    this.told = { x: 0, y: 0 };
    this.toldAt = Number.NEGATIVE_INFINITY;
    this.felt = { x: 0, y: 0 };
    this.push = 0;
    this.heading = null;
    this.turns = [];
  }

  tell(velocity: CompanionVector): void
  {
    this.told = velocity;
    this.toldAt = this.clock;
  }

  /** Whether it turned back at speed in this step; nothing told for a moment is standing still. */
  step(delta: number): boolean
  {
    const { staleAfter, velocityRate, shakeSpeed, shakeWithin } = COMPANION_HANDLING;
    const told = this.clock + delta - this.toldAt > staleAfter ? { x: 0, y: 0 } : this.told;
    const ease = 1 - Math.exp(-delta * velocityRate);
    const before = this.felt.x;

    this.clock += delta;
    this.felt = { x: this.felt.x + (told.x - this.felt.x) * ease, y: this.felt.y + (told.y - this.felt.y) * ease };
    this.push = delta > 0 ? (this.felt.x - before) / delta : 0;
    this.turns = this.turns.filter((at) => this.clock - at <= shakeWithin);

    const speed = this.speed;

    if (speed <= shakeSpeed) {
      return false;
    }

    const way = { x: this.felt.x / speed, y: this.felt.y / speed };
    const back = this.heading !== null && way.x * this.heading.x + way.y * this.heading.y < -0.5;

    this.heading = way;

    if (back) {
      this.turns.push(this.clock);
    }

    return back;
  }
}
