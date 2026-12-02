import type { PiAgentRunEvent } from "./PiAgentRunEvent";
import type { PiAgentRunRequest } from "./PiAgentRunRequest";

/** Usable without React, Tauri or any native bridge. One `run` call is one active turn. */
export interface PiAgentEngine
{
  run(request: PiAgentRunRequest): AsyncIterable<PiAgentRunEvent>;
}
