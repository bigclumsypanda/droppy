import { WATCH_SCREEN_TOOL } from "./AgentToolNames";

/**
 * A launcher message, or the user's voice while the agent works on their computer, stops one of these between its
 * steps: the user means to say something now.
 */
export const CONTROL_TOOL_NAMES: ReadonlySet<string> = new Set(["screen_act", "screen_keys", "screen_point", "screen_window", "open_app"]);

/** Any message ends these waits at once: what they wait for is news, and the message is news too. */
export const WAITING_TOOL_NAMES: ReadonlySet<string> = new Set([WATCH_SCREEN_TOOL, "screen_wait", "screen_frames", "job_output"]);

export const GAVE_WAY = "Stopped here for the user's message, which follows.";
