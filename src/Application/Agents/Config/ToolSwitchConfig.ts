import { CHAT_ATTACHMENT_TOOL_NAMES, CLIPBOARD_TOOL, DESKTOP_TOOL_NAMES, PROJECT_FILE_TOOL_NAMES, WATCH_SCREEN_TOOL, WORKSPACE_TOOL_NAMES } from "./AgentToolNames";
import { PRESENTATION_TOOL_NAMES } from "./PresentationToolConfig";

/** In the order the Security tab lists them. */
export type ToolSwitchGroupId = "files" | "shell" | "desktop" | "clipboard" | "observer" | "web" | "library" | "whiteboard";

export type ToolSwitchArea = "computer" | "internet" | "chat";

/** `say` is the only way Droppy answers. */
export const LOCKED_TOOLS: ReadonlySet<string> = new Set(["say"]);

/** A part of `watch_screen` (its `sound`) with a switch of its own. */
export const HEAR_COMPUTER_SOUND = "hear_computer_sound";

/** Parts of a tool, not tools: how the agent uses each, for a refusal to name. */
export const SWITCHED_PARTS: Readonly<Record<string, string>> = { [HEAR_COMPUTER_SOUND]: "watch_screen with sound: true" };

const SHELL_TOOLS: ReadonlySet<string> = new Set(["run_command", "job_output", "job_stop", "ping"]);
const WEB_TOOLS: ReadonlySet<string> = new Set(["web_search", "web_fetch", "download_file"]);

/** Built from the tool lists, so a new tool is switchable at once. MCP servers and skills keep their own switches. */
export const TOOL_SWITCH_GROUPS: readonly { readonly id: ToolSwitchGroupId; readonly area: ToolSwitchArea; readonly tools: readonly string[] }[] = [
  { id: "files", area: "computer", tools: WORKSPACE_TOOL_NAMES.filter((name) => !SHELL_TOOLS.has(name) && !WEB_TOOLS.has(name)) },
  { id: "shell", area: "computer", tools: WORKSPACE_TOOL_NAMES.filter((name) => SHELL_TOOLS.has(name)) },
  { id: "desktop", area: "computer", tools: [...DESKTOP_TOOL_NAMES] },
  { id: "clipboard", area: "computer", tools: [CLIPBOARD_TOOL] },
  { id: "observer", area: "computer", tools: [WATCH_SCREEN_TOOL, HEAR_COMPUTER_SOUND] },
  { id: "web", area: "internet", tools: WORKSPACE_TOOL_NAMES.filter((name) => WEB_TOOLS.has(name)) },
  { id: "library", area: "chat", tools: [...CHAT_ATTACHMENT_TOOL_NAMES, ...PROJECT_FILE_TOOL_NAMES] },
  { id: "whiteboard", area: "chat", tools: [...PRESENTATION_TOOL_NAMES].filter((name) => !LOCKED_TOOLS.has(name)) },
];

export const TOOL_SWITCH_AREAS: readonly ToolSwitchArea[] = ["computer", "internet", "chat"];

export const SWITCHED_OFF_SECTION = "switched-off-tools";
