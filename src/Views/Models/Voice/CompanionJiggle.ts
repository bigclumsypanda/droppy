import type { CompanionSpringTune } from "./Interfaces/CompanionSpringTune";

/**
 * A damped spring that takes kicks: each kick adds speed, so quick kicks in a row make it bounce more instead of holding
 * it pressed. Stepped in small pieces, so a long frame cannot throw it.
 */
export class CompanionJiggle
{
  private readonly tune: CompanionSpringTune;
  private value = 0;
  private speed = 0;
  private aim = 0;

  constructor(tune: CompanionSpringTune)
  {
    this.tune = tune;
  }

  get settled(): boolean
  {
    return Math.abs(this.value - this.aim) < 0.001 && Math.abs(this.speed) < 0.01;
  }

  kick(speed: number): void
  {
    this.speed += speed;
  }

  step(delta: number, target: number): number
  {
    const { rate, damping, most } = this.tune;
    const pieces = Math.max(1, Math.ceil(delta * 240));
    const piece = delta / pieces;

    this.aim = target;

    for (let index = 0; index < pieces; index += 1) {
      this.speed += (-rate * rate * (this.value - target) - 2 * damping * rate * this.speed) * piece;
      this.value += this.speed * piece;
    }

    if (Math.abs(this.value) > 2 * most) {
      this.value = Math.sign(this.value) * 2 * most;
      this.speed = 0;
    }

    // Eased into its limit, never stopped hard at it.
    return most * Math.tanh(this.value / most);
  }
}
