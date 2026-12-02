import type { AcpAgentDefinition } from "@/Application/Agents/Acp/Interfaces/AcpAgentDefinition";
import type { SettingsChat } from "@/Application/Agents/Interfaces/SettingsChat";
import type { RemoteMcpSnapshot } from "@/Application/Mcp/Interfaces/RemoteMcpSnapshot";
import type { StartupSetting } from "@/Application/Ports/Interfaces/StartupSetting";
import type { SpeechPreference } from "@/Application/Preferences/Interfaces/SpeechPreference";
import type { ColorSet } from "@/Application/Preferences/Types/ColorSet";
import type { ThemeMode } from "@/Application/Preferences/Types/ThemeMode";
import type { PiProviderSummary } from "@/Application/Providers/Pi/Types/PiProviderSummary";
import type { SpeechModelInfo } from "@/Application/Speech/Interfaces/SpeechModelInfo";
import type { SpeechRuntimeChoices } from "@/Application/Speech/Interfaces/SpeechRuntimeChoices";
import type { WorkspaceSkill } from "@/Application/Workspace/Interfaces/WorkspaceSkill";
import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";

/** Read at one call. What could not be read is null (or empty), and its lines say so or are left out. */
export interface SettingsFacts
{
  readonly speech: SpeechPreference;
  readonly theme: ThemeMode | null;
  readonly colorSet: ColorSet | null;
  readonly scale: number | null;
  readonly startup: StartupSetting | null;
  readonly speechModels: readonly SpeechModelInfo[];
  readonly runtimes: SpeechRuntimeChoices | null;
  /** The system's names for the audio devices. */
  readonly devices: readonly { readonly id: string; readonly label: string }[];
  readonly providers: readonly PiProviderSummary[];
  readonly acpAgents: readonly AcpAgentDefinition[];
  readonly project: ProjectFile | null;
  /** The project is the chats with no project. */
  readonly home: boolean;
  readonly mcp: RemoteMcpSnapshot | null;
  readonly skills: readonly WorkspaceSkill[];
  readonly chat: SettingsChat;
}
