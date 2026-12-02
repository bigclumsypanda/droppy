import type { PiThinkingLevel } from "@/Application/Agents/Pi/Types/PiThinkingLevel";
import type { ProviderModelRecord } from "@/Application/Persistence/Interfaces/ProviderModelRecord";
import type { ProviderKind } from "@/Application/Ports/Types/ProviderKind";

export interface ResolvedChatModel
{
  readonly profileId: string;
  readonly profileName: string;
  /** Present when listed from configured profiles. */
  readonly providerKind?: ProviderKind;
  readonly baseUrl?: string;
  readonly modelId: string;
  readonly displayName: string;
  readonly record: ProviderModelRecord;
  readonly thinkingLevels?: readonly PiThinkingLevel[];
  /** The one model new chats start with (`PiDefaultChatModel`). */
  readonly isDefault?: boolean;
}
