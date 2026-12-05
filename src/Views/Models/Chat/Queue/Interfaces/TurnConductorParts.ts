import type { TurnState } from "@/Application/Agents/Interfaces/TurnState";
import type { ToolYield } from "@/Application/Agents/Types/ToolYield";

import type { ChatQueue } from "../ChatQueue";
import type { OutgoingMessage } from "./OutgoingMessage";

export interface TurnConductorParts
{
  readonly state: () => Omit<TurnState, "toldStop">;
  /** null for a new one not yet saved. */
  readonly chatId: () => string | null;
  readonly queue: ChatQueue;
  readonly send: (message: OutgoingMessage) => Promise<void>;
  readonly yieldTools: (scope: ToolYield) => void;
  /** Resolves once the turn has ended. */
  readonly stopTurn: () => Promise<void>;
  /** Resolves once it is the chat on screen. */
  readonly openNewChat: () => Promise<void>;
  /** It comes back once the user's words are said. */
  readonly duck: () => void;
}
