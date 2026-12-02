import type { AgentTurnSignal } from "@/Application/Agents/Types/AgentTurnSignal";

/**
 * A new chat has no id until its first message is sent, so a turn starting while the screen's chat has none is its
 * own. After `leave` the turn left says nothing more, though its end still settles the voice.
 */
export class FollowedTurn
{
  private chatId: string | null = null;
  private left = false;

  pass(signal: AgentTurnSignal, onScreen: string | null, hear: (signal: AgentTurnSignal) => void): void
  {
    if (this.admits(signal, onScreen)) {
      hear(signal);
    }
  }

  leave(): void
  {
    this.left = true;
  }

  admits(signal: AgentTurnSignal, onScreen: string | null): boolean
  {
    if (signal.kind === "started") {
      if (onScreen !== null && signal.chatId !== onScreen) {
        return false;
      }

      this.chatId = signal.chatId;
      this.left = false;

      return true;
    }

    if (signal.chatId !== this.chatId) {
      return false;
    }

    if (signal.kind === "ended") {
      this.chatId = null;

      return true;
    }

    return !this.left;
  }
}
