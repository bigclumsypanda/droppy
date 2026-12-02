import type { AppHealth } from "@/Application/Ports/Interfaces/AppHealth";
import type { AppMetadata } from "@/Application/Ports/Interfaces/AppMetadata";
import type { ExternalOpenEvent } from "@/Application/Ports/Interfaces/ExternalOpenEvent";
import type { PickedPath } from "@/Application/Ports/Interfaces/PickedPath";

import type { MockProviderConfig } from "./MockProviderConfig";
import type { MockScopes } from "./MockScopes";

export interface MockNativeBridgeOptions
{
  metadata?: AppMetadata;
  health?: AppHealth;
  /** Authorized path -> file content. */
  files?: Readonly<Record<string, string>>;
  scopes?: MockScopes;
  provider?: MockProviderConfig;
  /** null = user cancels. */
  nextOpenPick?: PickedPath | null;
  /** null = user cancels. */
  nextSavePick?: PickedPath | null;
  /** Received before the application listener starts. */
  initialExternalOpenEvents?: readonly ExternalOpenEvent[];
}
