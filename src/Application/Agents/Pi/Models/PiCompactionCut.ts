import type { Message } from "@earendil-works/pi-ai";
import { estimateMessageTokens } from "@earendil-works/pi-ai/utils/estimate";

/**
 * The cut falls before a user or assistant message, never before a tool result, so a call and its result stay together
 * (after pi's `findCutPoint`).
 */
export class PiCompactionCut
{
  /** 0 when all of them fit `keep`. */
  static find(messages: readonly Message[], keep: number): number
  {
    let start = messages.length;
    let kept = 0;

    while (start > 0 && kept < keep) {
      start -= 1;
      kept += estimateMessageTokens(messages[start]!);
    }

    if (kept < keep) {
      return 0;
    }

    for (let cut = start; cut < messages.length; cut += 1) {
      const role = messages[cut]!.role;

      if (cut > 0 && (role === "user" || role === "assistant")) {
        return cut;
      }
    }

    // The newest message alone outgrows `keep`: everything before it is summarized.
    for (let cut = messages.length - 1; cut > 0; cut -= 1) {
      const role = messages[cut]!.role;

      if (role === "user" || role === "assistant") {
        return cut;
      }
    }

    return 0;
  }
}
