import type { PiModelRuntime } from "@/Application/Agents/Pi/Interfaces/PiModelRuntime";
import type { HeardAudioRelay } from "@/Application/Speech/Models/HeardAudioRelay";
import type { PiAuthPort } from "./PiAuthPort";
import type { PiProviderRegistry } from "./PiProviderRegistry";

/** Implemented by the composition root; UI code never imports the Infrastructure implementation. */
export interface PiAppRuntime
{
  readonly modelRuntime: PiModelRuntime;
  readonly providerRegistry: PiProviderRegistry;
  readonly authPort: PiAuthPort;
  /** Experiment: the user's recording added to the request of the message it was transcribed into. */
  readonly heardAudio: HeardAudioRelay;
}
