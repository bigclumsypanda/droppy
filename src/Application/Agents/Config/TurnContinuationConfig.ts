import { CHAT_INQUIRY_TOOL_NAMES } from "./AgentToolNames";
import { PRESENTATION_TOOL_NAMES } from "./PresentationToolConfig";

/** Calling them is answering, not working (`WorkTurn`). */
export const TALKING_TOOL_NAMES: ReadonlySet<string> = new Set([...PRESENTATION_TOOL_NAMES, ...CHAT_INQUIRY_TOOL_NAMES]);

export const WORK_NUDGE = "You have spoken. If the task still needs an action, call the tool for it now without another acknowledgment. If the answer is complete, finish without another say or text.";

export const WORK_UNHEARD =
  "[The user did not hear that: only say is heard, plain text stays unspoken in the chat. Say what they should hear with say. If the task goes on, make your next move now; if it is done and said, reply with nothing at all.]";
