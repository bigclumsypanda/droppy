import type { ChatAttachmentRef } from "@/Application/Chat/Interfaces/ChatAttachmentRef";
import type { ChatMessage } from "@/Application/Chat/Types/ChatMessage";
import type { ReasoningEffort } from "@/Application/Chat/Types/ReasoningEffort";

import type { DroppyAgentEventListener } from "../Types/DroppyAgentEventListener";

export interface DocumentAgentTurnRequest
{
  readonly chatId: string;
  readonly prompt: string;
  readonly profileId: string;
  readonly modelId: string;
  /** Null or absent keeps the provider default. */
  readonly reasoningEffort?: ReasoningEffort | null;
  /** Bounded normalized derivatives: never paths, never original bytes. */
  readonly images: readonly { readonly mediaType: string; readonly dataBase64: string }[];
  /** Earlier ones travel with `history`. */
  readonly attachments?: readonly ChatAttachmentRef[];
  readonly history: readonly ChatMessage[];
  readonly signal: AbortSignal;
  readonly onEvent: DroppyAgentEventListener;
}
