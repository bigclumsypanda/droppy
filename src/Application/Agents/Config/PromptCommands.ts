import type { PromptCommand } from "../Interfaces/PromptCommand";
import init from "./Commands/init.md?raw";
import review from "./Commands/review.md?raw";

/** Done by the app: nothing is sent. */
export const NEW_COMMAND = "new";

/** Summarizes the conversation before it now, whatever its size (`PiAgentRunRequest.compactNow`). */
export const COMPACT_COMMAND = "compact";

export const COMPACT_NOTE =
  "The user's message is the command /compact: the conversation before it has just been summarized to free the context (a chat with nothing before it had nothing to summarize). Say in one short sentence that it is done, and do nothing else.";

/** After opencode's `/init` and `/review`; a folder's command of the same name does not replace them. */
export const BUILT_IN_PROMPT_COMMANDS: readonly PromptCommand[] = [
  { name: "init", description: "", template: init, source: "built-in" },
  { name: "review", description: "", template: review, source: "built-in" },
];

export const RESERVED_COMMAND_NAMES: ReadonlySet<string> = new Set([NEW_COMMAND, COMPACT_COMMAND, ...BUILT_IN_PROMPT_COMMANDS.map((command) => command.name)]);
