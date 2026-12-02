import type { DroppyToolResultCategory } from "@/Application/Agents/Types/DroppyToolResultCategory";
import type { ChatToolStatus } from "@/Application/Chat/Types/ChatToolStatus";

export const DOCUMENT_CHAT_TOOL_STATUS_BY_CATEGORY = {
  read: "succeeded",
  mutation: "succeeded",
  "validation-error": "failed",
  conflict: "conflict",
  cancelled: "cancelled",
  error: "failed",
} satisfies Record<DroppyToolResultCategory, ChatToolStatus>;
