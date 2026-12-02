import type { MutableModels } from "@earendil-works/pi-ai";

import type { ProviderRepository } from "@/Application/Persistence/Interfaces/ProviderRepository";
import type { ProviderHttpPort } from "@/Application/Ports/Interfaces/ProviderHttpPort";
import type { HeardAudioRelay } from "@/Application/Speech/Models/HeardAudioRelay";

import type { PiProviderRegistrar } from "../Models/PiProviderRegistrar";

export interface PiModelRuntimeDependencies
{
  readonly models: MutableModels;
  readonly registrar: PiProviderRegistrar;
  readonly repository: ProviderRepository;
  /** Absent in a plain browser, where `fetch` is used. */
  readonly providerHttp?: ProviderHttpPort;
  /** Adds the user's recording to the request payload (experiment). */
  readonly heardAudio?: HeardAudioRelay;
}
