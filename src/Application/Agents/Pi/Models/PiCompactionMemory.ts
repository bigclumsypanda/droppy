import { PI_COMPACTION } from "../Config/PiCompactionConfig";
import type { PiCompaction } from "../Interfaces/PiCompaction";

/**
 * A summary stands for the same older messages until they change (the replayed history is byte-identical), so it is
 * written once and its requests begin with the same bytes the prompt cache covers. Kept for the app's run.
 */
export class PiCompactionMemory
{
  private readonly kept = new Map<string, PiCompaction>();

  get(chat: string): PiCompaction | null
  {
    const compaction = this.kept.get(chat) ?? null;

    if (compaction !== null) {
      this.kept.delete(chat);
      this.kept.set(chat, compaction);
    }

    return compaction;
  }

  set(chat: string, compaction: PiCompaction): void
  {
    this.kept.delete(chat);
    this.kept.set(chat, compaction);

    for (const oldest of this.kept.keys()) {
      if (this.kept.size <= PI_COMPACTION.rememberedChats) {
        break;
      }

      this.kept.delete(oldest);
    }
  }

  /** Length plus an FNV-1a hash of the JSON. */
  static fingerprint(messages: readonly unknown[]): string
  {
    const text = JSON.stringify(messages);
    let hash = 0x811c9dc5;

    for (let index = 0; index < text.length; index += 1) {
      hash ^= text.charCodeAt(index);
      hash = Math.imul(hash, 0x01000193) >>> 0;
    }

    return `${text.length}:${hash.toString(16)}`;
  }
}
