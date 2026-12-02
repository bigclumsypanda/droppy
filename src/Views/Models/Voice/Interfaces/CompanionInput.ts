import type { SayEmotion } from "@/Application/Agents/Types/SayEmotion";

import type { CompanionTouch } from "./CompanionTouch";
import type { VoicePhase } from "./VoiceSnapshot";

export interface CompanionInput
{
  readonly phase: VoicePhase;
  /** `neutral` when none is named. */
  readonly emotion: SayEmotion;
  /** 0..1. */
  readonly level: number;
  /** From the companion's centre, -1..1 each way (y up); null while it is away. */
  readonly pointer: { readonly x: number; readonly y: number } | null;
  /** 0..1; it never hops when left out. */
  readonly energy?: number;
  /** It watches the pointer whatever the phase, and bustles. */
  readonly busy?: boolean;
  /** What the user's hands do to it (`CompanionHandling`), laid over the rest. */
  readonly touch?: CompanionTouch;
}
