import type { StreamFn } from "@earendil-works/pi-agent-core";

import type { PiCompactionMemory } from "../Models/PiCompactionMemory";

export interface PiAgentEngineDependencies
{
  /** Injected, so the engine has no provider or network knowledge (`fauxProvider()` models in tests). */
  readonly streamFn: StreamFn;
  /** Pi's `beforeToolCall` guard: unknown tool calls are blocked here as defense in depth. */
  readonly allowedToolNames?: ReadonlySet<string>;
  /** When the run request omits `maxSteps`. */
  readonly maxSteps?: number;
  readonly now?: () => number;
  /** Without it a request is never compacted. */
  readonly compactions?: PiCompactionMemory;
}
