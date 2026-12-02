import type { AcpAgentHost } from "@/Application/Agents/Acp/Models/AcpAgentHost";
import type { SpeechPreference } from "@/Application/Preferences/Interfaces/SpeechPreference";

export interface AcpSwitchParts
{
  readonly host: Pick<AcpAgentHost, "start" | "stop" | "state" | "subscribe">;
  readonly settings: {
    readonly current: () => SpeechPreference;
    readonly update: (patch: Partial<SpeechPreference>) => Promise<void>;
    readonly subscribe: (listener: () => void) => () => void;
  };
}
