import type { VoiceEffect } from "../Types/VoiceEffect";

export const VOICE_EFFECTS: readonly VoiceEffect[] = ["none", "robot", "alien", "radio", "echo", "hall", "chorus", "underwater", "deep", "chipmunk"];

/** 0..1 of each effect's strongest, which was the strongest still understood as well as the plain voice. */
export const VOICE_EFFECT_STRENGTH = { min: 0.1, max: 1, step: 0.05, default: 0.5 } as const;

/** Pitch at full strength, of the voice's own; `stretch::raised` keeps the length, so captions hold. */
export const VOICE_EFFECT_PITCH: Readonly<Partial<Record<VoiceEffect, number>>> = { deep: 0.72, chipmunk: 1.6 };
