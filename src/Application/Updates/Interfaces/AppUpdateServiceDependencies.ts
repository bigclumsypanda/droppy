import type { AppUpdatePort } from "@/Application/Ports/Interfaces/AppUpdatePort";
import type { PreferencesService } from "@/Application/Preferences/Interfaces/PreferencesService";

export interface AppUpdateServiceDependencies
{
  readonly port: AppUpdatePort;
  readonly preferences: PreferencesService;
  /** False without a release signing key: no checks run, the state stays `notConfigured`. */
  readonly configured: boolean;
  /** Epoch ms; injectable for tests. */
  readonly now?: () => number;
}
