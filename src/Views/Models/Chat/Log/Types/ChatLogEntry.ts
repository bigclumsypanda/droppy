import type { ChatAssistantMessage } from "@/Application/Chat/Interfaces/ChatAssistantMessage";
import type { ChatUserMessage } from "@/Application/Chat/Interfaces/ChatUserMessage";

import type { ChatLogItem } from "./ChatLogItem";

export type ChatLogEntry = { readonly kind: "user"; readonly message: ChatUserMessage } | {
  readonly kind: "assistant";
  readonly message: ChatAssistantMessage;
  readonly items: readonly ChatLogItem[];
};
