import type { CompanionPresetRecord } from "./CompanionPresetRecord";

/** A chat's binding (`chat_sessions.companion_preset_id`) and its own preset (the row under the chat's id). */
export interface CompanionPresetRepository
{
  /** The stored binding as it is: null, a built-in preset's id or `custom`. Null for an unknown chat. */
  binding(chatId: string): Promise<string | null>;
  /** Leaves the chat's `updated_at` alone: a new look does not move a chat up the list. */
  bind(chatId: string, presetId: string | null): Promise<void>;
  /** The chat's own preset, or null. */
  own(chatId: string): Promise<CompanionPresetRecord | null>;
  /** Writes the chat's own preset (`record.id` is the chat's id) and binds the chat to it, in one transaction. */
  keepOwn(record: CompanionPresetRecord): Promise<void>;
}
