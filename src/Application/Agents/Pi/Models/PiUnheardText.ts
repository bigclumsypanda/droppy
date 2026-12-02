import type { AssistantMessage } from "@earendil-works/pi-ai";

/**
 * Only `say` is heard, and with no call the run would end: a model that writes its answer as a final message (as
 * Responses-API models do) silently ended observer mode with it. While `unheard` says so the run goes on, the agent told
 * its words went unheard; a second such step in a row ends it, so it never loops.
 */
export class PiUnheardText
{
  private readonly reminder: (() => string | null) | undefined;
  private reminded = false;

  constructor(reminder: (() => string | null) | undefined)
  {
    this.reminder = reminder;
  }

  /** Null lets the run go on as it would. */
  after(message: AssistantMessage): string | null
  {
    const called = message.content.some((part) => part.type === "toolCall");

    if (called) {
      this.reminded = false;

      return null;
    }

    const written = message.content.some((part) => part.type === "text" && part.text.trim().length > 0);

    if (message.stopReason !== "stop" || !written || this.reminded) {
      return null;
    }

    const reminder = this.reminder?.() ?? null;
    this.reminded = reminder !== null;

    return reminder;
  }
}
