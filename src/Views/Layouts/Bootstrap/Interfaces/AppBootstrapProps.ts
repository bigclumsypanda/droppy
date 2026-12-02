import type { McpServices } from "@/Application/Mcp/Interfaces/McpServices";
import type { DatabaseService } from "@/Application/Persistence/Interfaces/DatabaseService";
import type { NativeBridge } from "@/Application/Ports/Interfaces/NativeBridge";
import type { PreferencesService } from "@/Application/Preferences/Interfaces/PreferencesService";
import type { ColorSet } from "@/Application/Preferences/Types/ColorSet";
import type { ThemeMode } from "@/Application/Preferences/Types/ThemeMode";
import type { PiAppRuntime } from "@/Application/Providers/Pi/Interfaces/PiAppRuntime";
import type { WebAccess } from "@/Application/Workspace/Interfaces/WebAccess";

export interface AppBootstrapProps
{
  readonly env: Readonly<Record<string, string | undefined>>;
  readonly bridge: NativeBridge;
  readonly persistence: DatabaseService;
  readonly preferences: PreferencesService;
  readonly piRuntime: PiAppRuntime;
  readonly mcpServices: McpServices;
  readonly web: WebAccess;
  readonly initialThemeMode: ThemeMode;
  readonly initialColorSet?: ColorSet;
  readonly initialInterfaceScale: number;
}
