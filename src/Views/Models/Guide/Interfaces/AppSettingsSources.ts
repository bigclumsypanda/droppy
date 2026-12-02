import type { AcpAgentDefinition } from "@/Application/Agents/Acp/Interfaces/AcpAgentDefinition";
import type { RemoteMcpSnapshot } from "@/Application/Mcp/Interfaces/RemoteMcpSnapshot";
import type { SpeechPort } from "@/Application/Ports/Interfaces/SpeechPort";
import type { StartupPort } from "@/Application/Ports/Interfaces/StartupPort";
import type { PreferencesService } from "@/Application/Preferences/Interfaces/PreferencesService";
import type { SpeechPreference } from "@/Application/Preferences/Interfaces/SpeechPreference";
import type { PiProviderRegistry } from "@/Application/Providers/Pi/Interfaces/PiProviderRegistry";
import type { WorkspaceSkill } from "@/Application/Workspace/Interfaces/WorkspaceSkill";
import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";

/** Where each setting is read from at the call; none holds a secret. */
export interface AppSettingsSources
{
  readonly speech: () => SpeechPreference;
  /** Null: theme, colors and scale cannot be read. */
  readonly preferences: PreferencesService | null;
  readonly startup: StartupPort;
  readonly speechModels: Pick<SpeechPort, "speechCatalog" | "speechRuntimes">;
  readonly providers: Pick<PiProviderRegistry, "listProviders">;
  /** May wait for the ACP registry: asked only for the AI page. */
  readonly acpAgents: { list(): Promise<readonly AcpAgentDefinition[]> };
  readonly project: () => ProjectFile | null;
  readonly isHome: (projectId: string) => boolean;
  readonly mcp: () => RemoteMcpSnapshot | null;
  readonly skills: () => readonly WorkspaceSkill[];
  readonly devices: () => Promise<readonly { readonly id: string; readonly label: string }[]>;
}
