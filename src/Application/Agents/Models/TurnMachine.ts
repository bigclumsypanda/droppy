import type { TurnState } from "../Interfaces/TurnState";
import type { TurnEffect } from "../Types/TurnEffect";
import type { TurnSignal } from "../Types/TurnSignal";

/**
 * Pure: the chat's conductor carries the effects out, in the order given. A message waits in the chat's queue and
 * reaches the agent right after its calls, none overtaking another; any message ends a wait. A launcher message, or the
 * voice while the agent works the mouse or keys, stops that work between steps. A message that comes while Droppy still
 * says its last answer waits until it is done (a new turn would cut it).
 */
export class TurnMachine
{
  static decide(signal: TurnSignal, state: TurnState): readonly TurnEffect[]
  {
    switch (signal.kind) {
      case "message":
        return TurnMachine.message(signal.from, state);

      case "voice-began":
        return state.running && state.controlling ? ["duck", "yield-control"] : ["duck"];

      case "send-now":
        return state.running ? ["yield-any"] : [];

      case "new-chat":
        return state.running ? ["stop-turn", "open-new-chat", "send"] : ["open-new-chat", "send"];

      case "stop":
        if (!state.running) {
          return [];
        }

        return state.toldStop ? ["stop-turn"] : ["stop-turn", "tell-stopped"];
    }
  }

  private static message(from: "composer" | "launcher" | "voice" | "news", state: TurnState): readonly TurnEffect[]
  {
    if (!state.running) {
      return state.speaking ? ["queue"] : ["send"];
    }

    // The launcher takes the keyboard and the front, so screen work cannot go on under it; a voice cuts into it only while
    // the agent works the mouse or keys.
    const handsOff = from === "launcher" || (from === "voice" && state.controlling);

    return handsOff ? ["queue", "yield-control", "yield-waiting"] : ["queue", "yield-waiting"];
  }
}
