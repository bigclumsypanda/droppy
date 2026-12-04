import type { AfterToolCallContext, AfterToolCallResult } from "@earendil-works/pi-agent-core";

import { WHITEBOARD_UNSEEN } from "../../Config/AgentInstructions";
import { NEW_WHITEBOARD_TOOL, PRESENTATION_TOOL_NAMES, SAY_TOOL, SHOWING_TOOL_PREFIX } from "../../Config/PresentationToolConfig";

/**
 * A step that spoke (`say`) and only showed (`show_*`) has answered: the run ends there. A step that only shows goes on
 * so the model still speaks; any other tool means it is still working; so does a `new_whiteboard` with no `show_*` after it
 * (what it meant to show comes next), and so does a `show_*` the user did not see (`WHITEBOARD_UNSEEN`: one more step to
 * tell them what it shows). A step that only spoke goes on when `goesOn` says so.
 */
export class PiPresentationTurnEnd
{
  static ends(context: Pick<AfterToolCallContext, "assistantMessage" | "isError">): boolean
  {
    if (context.isError) {
      return false;
    }

    const calls = context.assistantMessage.content.flatMap((block) => block.type === "toolCall" ? [block] : []);
    const names = calls.map((call) => call.name);

    return !PiPresentationTurnEnd.leavesBlank(names) && names.includes("say") && names.every((name) => PRESENTATION_TOOL_NAMES.has(name));
  }

  private static unseen(context: AfterToolCallContext): boolean
  {
    return context.result.content.some((block) => block.type === "text" && block.text.includes(WHITEBOARD_UNSEEN));
  }

  private static leavesBlank(names: readonly string[]): boolean
  {
    const opened = names.lastIndexOf(NEW_WHITEBOARD_TOOL);

    return opened >= 0 && !names.slice(opened + 1).some((name) => name.startsWith(SHOWING_TOOL_PREFIX));
  }

  /** Merged with whatever the other after-call hooks decided. */
  static merge(context: AfterToolCallContext, result: AfterToolCallResult | undefined, goesOn?: (onlySaid: boolean) => string | null): AfterToolCallResult | undefined
  {
    if (!PiPresentationTurnEnd.ends(context) || PiPresentationTurnEnd.unseen(context)) {
      return result;
    }

    // The step ends only when all its calls say so: keeping its `say` going keeps the step going.
    const onlySaid = context.assistantMessage.content.every((block) => block.type !== "toolCall" || block.name === SAY_TOOL);
    const reminder = context.toolCall.name === SAY_TOOL ? goesOn?.(onlySaid) ?? null : null;

    if (reminder === null) {
      return { ...result, terminate: true };
    }

    return { ...result, content: [...(result?.content ?? context.result.content), { type: "text", text: reminder }] };
  }
}
