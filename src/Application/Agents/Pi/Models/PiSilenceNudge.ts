import type { AfterToolCallContext, AfterToolCallResult } from "@earendil-works/pi-agent-core";

import { PRESENTATION_TOOL_NAMES } from "../../Config/PresentationToolConfig";
import { SILENCE_NUDGE } from "../Config/SilenceNudgeConfig";

/**
 * The user hears Droppy, not its tool calls, so a long quiet stretch feels like it went away. Quiet is counted from
 * Droppy's last word heard (or caption shown, voice off), not from the `say` call, which answers before its words are
 * said. A random wait each time, so reminders do not tick; saying anything or a reminder restarts it.
 */
export class PiSilenceNudge
{
  private readonly now: () => number;
  private readonly random: () => number;
  /** Now while it still speaks. */
  private readonly spoken: () => number;
  private quietSince: number;
  private wait: number;
  private told = 0;

  constructor(now: () => number, random: () => number = Math.random, spoken: () => number = () => Number.NEGATIVE_INFINITY)
  {
    this.now = now;
    this.random = random;
    this.spoken = spoken;
    this.quietSince = now();
    this.wait = this.nextWait();
  }

  add(context: Pick<AfterToolCallContext, "toolCall" | "result">, result: AfterToolCallResult | undefined): AfterToolCallResult | undefined
  {
    const name = context.toolCall.name;
    const at = this.now();

    if (name === "say") {
      this.quietSince = at;
      this.wait = this.nextWait();

      return result;
    }

    if (PRESENTATION_TOOL_NAMES.has(name)) {
      return result;
    }

    const quiet = at - Math.max(this.quietSince, this.spoken());

    if (quiet < this.wait) {
      return result;
    }

    const seconds = Math.round(quiet / 1000);
    const line = SILENCE_NUDGE.lines[this.told % SILENCE_NUDGE.lines.length] ?? SILENCE_NUDGE.lines[0];

    this.told += 1;
    this.quietSince = at;
    this.wait = this.nextWait();

    return { ...result, content: [...(result?.content ?? context.result.content), { type: "text", text: line.replace("{seconds}", String(seconds)) }] };
  }

  private nextWait(): number
  {
    return SILENCE_NUDGE.minMs + this.random() * (SILENCE_NUDGE.maxMs - SILENCE_NUDGE.minMs);
  }
}
