import type { PiAuthEvent } from "./PiAuthEvent";
import type { PiAuthPrompt } from "./PiAuthPrompt";

export interface PiAuthInteraction
{
  notify(event: PiAuthEvent): void;
  /** Rejects when the flow is cancelled. */
  prompt(prompt: PiAuthPrompt): Promise<string>;
}
