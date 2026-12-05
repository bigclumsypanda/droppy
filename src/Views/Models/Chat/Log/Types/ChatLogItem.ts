import type { ChatToolActivity } from "@/Application/Chat/Interfaces/ChatToolActivity";
import type { SayLine } from "@/Application/Speech/Interfaces/SayLine";

export type ChatLogItem =
  | { readonly kind: "text"; readonly id: string; readonly text: string }
  | { readonly kind: "reasoning"; readonly id: string; readonly text: string }
  | { readonly kind: "say"; readonly id: string; readonly tool: ChatToolActivity; readonly lines: readonly SayLine[] }
  | { readonly kind: "tools"; readonly id: string; readonly tools: readonly ChatToolActivity[] }
  | { readonly kind: "steered"; readonly id: string; readonly text: string; readonly notice: boolean };
