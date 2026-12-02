import type { VoiceEffect } from "@/Application/Preferences/Types/VoiceEffect";

import { VOICE_EFFECT_FADES } from "./Config/VoiceEffectFades";
import type { EffectChain } from "./Interfaces/EffectChain";
import { VoiceEffectChain } from "./VoiceEffectChain";

/**
 * Where the voice passes the chosen effect on its way out. A new choice fades over from the old one; `cut` silences a
 * tail at once (Stop), the effect staying chosen.
 */
export class VoiceEffectSlot
{
  readonly input: GainNode;
  readonly output: GainNode;
  private readonly context: AudioContext;
  private chain: EffectChain;
  private effect: VoiceEffect = "none";
  private strength = 0;

  constructor(context: AudioContext)
  {
    this.context = context;
    this.input = context.createGain();
    this.output = context.createGain();
    this.chain = this.mount(this.effect, this.strength, 1);
  }

  /** Seconds the effect keeps sounding after the voice ends. */
  get tailSeconds(): number
  {
    return this.chain.tailSeconds;
  }

  set(effect: VoiceEffect, strength: number): void
  {
    if (effect === this.effect && strength === this.strength) {
      return;
    }

    this.effect = effect;
    this.strength = strength;
    this.replace(VOICE_EFFECT_FADES.changeSeconds);
  }

  cut(): void
  {
    if (this.chain.tailSeconds > 0) {
      this.replace(VOICE_EFFECT_FADES.cutSeconds);
    }
  }

  private replace(fadeSeconds: number): void
  {
    const old = this.chain;
    const now = this.context.currentTime;

    old.output.gain.setValueAtTime(old.output.gain.value, now);
    old.output.gain.linearRampToValueAtTime(0, now + fadeSeconds);
    this.chain = this.mount(this.effect, this.strength, 0);
    this.chain.output.gain.setValueAtTime(0, now);
    this.chain.output.gain.linearRampToValueAtTime(1, now + fadeSeconds);

    setTimeout(() => {
      this.input.disconnect(old.input);
      old.dispose();
    }, (fadeSeconds + 0.05) * 1000);
  }

  private mount(effect: VoiceEffect, strength: number, level: number): EffectChain
  {
    const chain = VoiceEffectChain.build(this.context, effect, strength);
    chain.output.gain.value = level;

    this.input.connect(chain.input);
    chain.output.connect(this.output);

    return chain;
  }
}
