import type { AgentMessage } from "@earendil-works/pi-agent-core";

import type { AgentTurnReplay } from "../../Interfaces/AgentTurnReplay";
import { PI_TURN_REPLAY } from "../Config/PiTurnReplayConfig";
import type { PiTurnReplayContext } from "../Interfaces/PiTurnReplayContext";

/**
 * Providers sign reasoning over everything before it and cache by prefix, so a replayed turn must not differ by a byte.
 * A turn too large is left to its words and record.
 */
export class PiTurnReplay
{
  private static readonly ROLES = new Set(["system", "user", "assistant", "toolResult"]);

  static of(messages: readonly AgentMessage[], context: PiTurnReplayContext): AgentTurnReplay | null
  {
    const kept = messages.filter((message) => PiTurnReplay.ROLES.has(message.role));

    if (!kept.some((message) => message.role === "assistant")) {
      return null;
    }

    const serialized = JSON.stringify(kept);

    if (serialized.length > PI_TURN_REPLAY.maxChars) {
      return null;
    }

    return {
      messages: JSON.parse(serialized) as Readonly<Record<string, unknown>>[],
      ...(context.leading === null ? {} : { leading: JSON.parse(JSON.stringify(context.leading)) as Readonly<Record<string, unknown>> }),
      droppedTurns: context.droppedTurns,
    };
  }
}
