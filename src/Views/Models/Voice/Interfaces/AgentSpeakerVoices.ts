import type { SpeakRequest } from "@/Application/Speech/Interfaces/SpeakRequest";
import type { SpokenPart } from "@/Application/Speech/Interfaces/SpokenPart";

export interface AgentSpeakerVoices
{
  /** `onPart` hears its audio as it is made, the last part marked. */
  readonly speak: (request: SpeakRequest, onPart: (part: SpokenPart) => void) => Promise<void>;
  /** Settles once the voice was told. */
  readonly stop: () => Promise<void>;
  readonly voice: () => string;
  readonly speed: () => number;
  /** The voice effect's (`VoiceEffectPitch`). */
  readonly pitch: () => number;
}
