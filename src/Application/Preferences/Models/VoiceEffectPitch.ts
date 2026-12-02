import { VOICE_EFFECT_PITCH } from "../Config/VoiceEffectConfig";
import type { VoiceEffect } from "../Types/VoiceEffect";

/** The synthesizer lowers or raises the voice for these effects; the rest are heard on the way out. */
export class VoiceEffectPitch
{
  /** 1 leaves the voice's own. */
  static of(effect: VoiceEffect, strength: number): number
  {
    const full = VOICE_EFFECT_PITCH[effect] ?? 1;

    return 1 + (full - 1) * Math.max(0, Math.min(1, strength));
  }
}
