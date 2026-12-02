import type { AgentMessage } from "@earendil-works/pi-agent-core";

import type { AgentTurnReplay } from "../../Interfaces/AgentTurnReplay";
import { PI_TURN_REPLAY } from "../Config/PiTurnReplayConfig";
import type { PiTurnReplayContext } from "../Interfaces/PiTurnReplayContext";

/**
 * Providers sign reasoning over everything before it and cache by prefix, so a replayed turn must not differ by a byte.
 * Only a turn that ended normally is kept: a last reply that stopped, or a last step whose calls all have results (a
 * stopped turn may hold a call without one, which providers refuse). A turn too large is left to its words and record.
 */
export class PiTurnReplay
{
  private static readonly ROLES = new Set(["system", "user", "assistant", "toolResult"]);

  static of(messages: readonly AgentMessage[], context: PiTurnReplayContext): AgentTurnReplay | null
  {
    const kept = messages.filter((message) => PiTurnReplay.ROLES.has(message.role));

    if (!PiTurnReplay.endedCleanly(kept)) {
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

  private static endedCleanly(kept: readonly AgentMessage[]): boolean
  {
    const last = kept.at(-1);

    if (last?.role === "assistant") {
      return last.stopReason === "stop";
    }

    if (last?.role !== "toolResult") {
      return false;
    }

    const stepIndex = kept.map((message) => message.role).lastIndexOf("assistant");
    const step = kept[stepIndex];

    if (step?.role !== "assistant" || step.stopReason !== "toolUse") {
      return false;
    }

    const answered = new Set(kept.slice(stepIndex + 1).flatMap((message) => message.role === "toolResult" ? [message.toolCallId] : []));

    return step.content.every((part) => part.type !== "toolCall" || answered.has(part.id));
  }
}
