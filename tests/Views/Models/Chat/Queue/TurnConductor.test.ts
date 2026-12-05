import { describe, expect, it, vi } from "vitest";

import { TURN_STOPPED_NOTE } from "@/Application/Agents/Config/TurnStopConfig";
import type { TurnState } from "@/Application/Agents/Interfaces/TurnState";
import { ChatQueue } from "@/Views/Models/Chat/Queue/ChatQueue";
import type { OutgoingMessage } from "@/Views/Models/Chat/Queue/Interfaces/OutgoingMessage";
import { TurnConductor } from "@/Views/Models/Chat/Queue/TurnConductor";

function conductor(chatId: string)
{
  let state: Omit<TurnState, "toldStop"> = { running: true, controlling: false, speaking: false };
  const sent: OutgoingMessage[] = [];
  const queue = new ChatQueue();

  const stopTurn = vi.fn(() => {
    state = { ...state, running: false };

    return Promise.resolve();
  });

  const turns = new TurnConductor({
    state: () => state,
    chatId: () => chatId,
    queue,
    send: (message) => {
      sent.push(message);
      state = { ...state, running: true };

      return Promise.resolve();
    },
    yieldTools: vi.fn(),
    stopTurn,
    openNewChat: () => Promise.resolve(),
    duck: vi.fn(),
  });

  return { turns, sent, queue, stopTurn };
}

describe("TurnConductor", () => {
  it("stops the turn and at once tells the agent the user took control, as news", async () => {
    const { turns, sent, stopTurn } = conductor("conductor-stop");

    await turns.signal({ kind: "stop" });

    expect(stopTurn).toHaveBeenCalledTimes(1);
    expect(sent).toEqual([{ text: TURN_STOPPED_NOTE, attachments: [], notice: true }]);
  });

  it("only stops the turn that answers that news, so stopping never loops", async () => {
    const { turns, sent, stopTurn } = conductor("conductor-stop-twice");

    await turns.signal({ kind: "stop" });
    await turns.signal({ kind: "stop" });

    expect(stopTurn).toHaveBeenCalledTimes(2);
    expect(sent).toHaveLength(1);
  });

  it("tells the next stop again once the user has written", async () => {
    const { turns, sent } = conductor("conductor-stop-again");

    await turns.signal({ kind: "stop" });
    await turns.signal({ kind: "stop" });
    await turns.signal({ kind: "message", from: "composer" }, { text: "go on", attachments: [] });
    await turns.signal({ kind: "stop" });

    expect(sent.map((message) => message.text)).toEqual([TURN_STOPPED_NOTE, "go on", TURN_STOPPED_NOTE]);
  });

  it("tells the next stop again when the user wrote while the agent answered the last one", async () => {
    const { turns, sent } = conductor("conductor-stop-written-meanwhile");

    await turns.signal({ kind: "stop" });
    await turns.signal({ kind: "message", from: "composer" }, { text: "now go on", attachments: [] });
    await turns.signal({ kind: "stop" });

    expect(sent.map((message) => message.text)).toEqual([TURN_STOPPED_NOTE, TURN_STOPPED_NOTE]);
  });

  it("keeps quiet on a second stop when only news came meanwhile", async () => {
    const { turns, sent } = conductor("conductor-stop-news-meanwhile");

    await turns.signal({ kind: "stop" });
    await turns.signal({ kind: "message", from: "news" }, { text: "[job ended]", attachments: [], notice: true });
    await turns.signal({ kind: "stop" });

    expect(sent.map((message) => message.text)).toEqual([TURN_STOPPED_NOTE]);
  });

  it("keeps the user's waiting words out of the turn that hears of the stop", async () => {
    const { turns, queue } = conductor("conductor-held");

    queue.add("conductor-held", "written while it worked", []);
    await turns.signal({ kind: "stop" });
    queue.began("conductor-held");

    expect(queue.takeAll("conductor-held")).toEqual([]);
    expect(queue.shown("conductor-held").map((message) => message.text)).toEqual(["written while it worked"]);
  });
});
