import { WAVE } from "./Config/WaveConfig";
import type { WaveFrame } from "./Interfaces/WaveFrame";
import type { WaveInput } from "./Interfaces/WaveInput";

/**
 * The water rises and drains on a spring, so turning voice input on or off is one pour that can reverse at any moment.
 * With reduced motion (`still`) it is simply there or not.
 */
export class WaveMotion
{
  private readonly still: boolean;
  private time = 0;
  private presence = 0;
  private speed = 0;
  private level = 0;
  private tone = 0;
  private reach = 0;
  private reachAt = 0.5;

  constructor(options: { readonly still: boolean })
  {
    this.still = options.still;
  }

  get flowing(): boolean
  {
    return this.presence > WAVE.gone || Math.abs(this.speed) > WAVE.gone || this.reach > WAVE.gone;
  }

  step(seconds: number, input: WaveInput): WaveFrame
  {
    const delta = Math.min(WAVE.longestStep, Math.max(0, seconds));
    const target = input.active ? 1 : 0;

    if (this.still) {
      this.presence = target;
      this.speed = 0;
    } else {
      // Semi-implicit Euler: stable at the frame rates a webview keeps.
      this.speed += ((target - this.presence) * WAVE.stiffness - this.speed * WAVE.damping) * delta;
      this.presence = Math.max(0, this.presence + this.speed * delta);
    }

    const heard = input.active ? Math.min(1, Math.max(0, input.level)) : 0;

    this.time += this.still ? 0 : delta;
    this.level += (heard - this.level) * (1 - Math.exp(-delta * (heard > this.level ? WAVE.attack : WAVE.release)));
    this.tone += ((input.agent ? 1 : 0) - this.tone) * (1 - Math.exp(-delta * WAVE.toneRate));
    this.follow(delta, input.active ? input.pointer : null);

    return { time: this.time, presence: this.presence, speed: this.speed, level: this.still ? 0 : this.level, tone: this.tone, reach: this.reach, reachAt: this.reachAt };
  }

  private follow(delta: number, pointer: number | null): void
  {
    if (this.still) {
      this.reach = 0;

      return;
    }

    // Coming from nowhere, the swell rises where the pointer is instead of sliding in from the middle.
    if (pointer !== null && this.reach <= WAVE.gone) {
      this.reachAt = pointer;
    }

    this.reach += ((pointer === null ? 0 : 1) - this.reach) * (1 - Math.exp(-delta * WAVE.reachRate));
    this.reachAt += ((pointer ?? this.reachAt) - this.reachAt) * (1 - Math.exp(-delta * WAVE.reachFollow));
  }
}
