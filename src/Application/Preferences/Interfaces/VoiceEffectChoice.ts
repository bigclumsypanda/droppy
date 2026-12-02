import type { VoiceEffect } from "../Types/VoiceEffect";

export interface VoiceEffectChoice
{
  readonly id: VoiceEffect;
  /** 0..1 of the effect's strongest. */
  readonly strength: number;
}
