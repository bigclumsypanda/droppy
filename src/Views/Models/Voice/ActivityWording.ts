import { AGENT_ACTIVITY_PACE } from "./Config/AgentActivityConfig";
import type { AgentActivityKind } from "./Types/AgentActivityKind";

/**
 * For thinking, a new word each time it comes back and now and then while it goes on, so a long think does not look
 * stuck.
 */
export class ActivityWording
{
  private kind: AgentActivityKind | null = null;
  private variant = 0;
  private since = 0;

  /** `now` in milliseconds; null when nothing is being done. */
  key(kind: AgentActivityKind | null, now: number): string | null
  {
    if (kind !== this.kind) {
      this.kind = kind;
      this.since = now;

      if (kind === "thinking") {
        this.variant = (this.variant + 1) % AGENT_ACTIVITY_PACE.thinkingWords;
      }
    } else if (kind === "thinking" && now - this.since >= AGENT_ACTIVITY_PACE.rethinkMs) {
      this.since = now;
      this.variant = (this.variant + 1) % AGENT_ACTIVITY_PACE.thinkingWords;
    }

    if (kind === null) {
      return null;
    }

    return kind === "thinking" ? `activity.thinking.${this.variant}` : `activity.${kind}`;
  }
}
