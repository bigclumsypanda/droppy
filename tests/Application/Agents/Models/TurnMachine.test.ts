import { describe, expect, it } from "vitest";

import type { TurnState } from "@/Application/Agents/Interfaces/TurnState";
import { TurnMachine } from "@/Application/Agents/Models/TurnMachine";
import type { TurnEffect } from "@/Application/Agents/Types/TurnEffect";
import type { TurnSignal } from "@/Application/Agents/Types/TurnSignal";

const IDLE: TurnState = { running: false, controlling: false, speaking: false, toldStop: false };
const SPEAKING: TurnState = { running: false, controlling: false, speaking: true, toldStop: false };
const WORKING: TurnState = { running: true, controlling: false, speaking: false, toldStop: false };
const CONTROLLING: TurnState = { running: true, controlling: true, speaking: false, toldStop: false };
const ANSWERING_STOP: TurnState = { ...WORKING, toldStop: true };

const RULES: readonly (readonly [string, TurnSignal, TurnState, readonly TurnEffect[]])[] = [
  ["a message to a resting Droppy starts a turn", { kind: "message", from: "composer" }, IDLE, ["send"]],
  ["a message while Droppy still says its last answer waits until it is done", { kind: "message", from: "voice" }, SPEAKING, ["queue"]],
  ["written while it works, a message waits for the calls and ends a wait", { kind: "message", from: "composer" }, WORKING, ["queue", "yield-waiting"]],
  ["the launcher's message waits for the calls and stops work on the mouse and keys", { kind: "message", from: "launcher" }, WORKING, ["queue", "yield-control", "yield-waiting"]],
  ["said while it works the computer, the words stop that work", { kind: "message", from: "voice" }, CONTROLLING, ["queue", "yield-control", "yield-waiting"]],
  ["said while it works elsewhere, the words only wait", { kind: "message", from: "voice" }, WORKING, ["queue", "yield-waiting"]],
  ["news of background work waits like a message", { kind: "message", from: "news" }, WORKING, ["queue", "yield-waiting"]],
  ["news to a resting Droppy starts a turn", { kind: "message", from: "news" }, IDLE, ["send"]],
  ["speaking over Droppy lowers its voice", { kind: "voice-began" }, WORKING, ["duck"]],
  ["speaking over Droppy at the computer also stops that work", { kind: "voice-began" }, CONTROLLING, ["duck", "yield-control"]],
  ["send now makes every call give way", { kind: "send-now" }, WORKING, ["yield-any"]],
  ["a new chat stops the work first", { kind: "new-chat" }, WORKING, ["stop-turn", "open-new-chat", "send"]],
  ["a new chat from rest opens at once", { kind: "new-chat" }, IDLE, ["open-new-chat", "send"]],
  ["Esc stops the turn and tells the agent at once that the user took control", { kind: "stop" }, WORKING, ["stop-turn", "tell-stopped"]],
  ["Esc at the computer stops it and tells it the same", { kind: "stop" }, CONTROLLING, ["stop-turn", "tell-stopped"]],
  ["Esc while it answers that news only stops it", { kind: "stop" }, ANSWERING_STOP, ["stop-turn"]],
  ["Esc at rest does nothing", { kind: "stop" }, IDLE, []],
];

describe("TurnMachine", () => {
  it.each(RULES)("%s", (_rule, signal, state, effects) => {
    expect(TurnMachine.decide(signal, state)).toEqual(effects);
  });
});
