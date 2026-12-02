import type { ContentBlock } from "@agentclientprotocol/sdk/unstable";
import { describe, expect, it } from "vitest";

import { AcpSteering } from "@/Application/Agents/Acp/Models/AcpSteering";
import type { SteeredMessage } from "@/Application/Agents/Interfaces/SteeredMessage";
import type { TurnInbox } from "@/Application/Agents/Interfaces/TurnInbox";
import { ToolLane } from "@/Application/Agents/Models/ToolLane";

function inbox(): TurnInbox & { readonly waiting: SteeredMessage[]; put(text: string): void }
{
  const waiting: SteeredMessage[] = [];
  const listeners = new Set<() => void>();

  return {
    waiting,
    put: (text) => {
      waiting.push({ id: `acp-${text}`, prompt: text, text, images: [{ mediaType: "image/png", dataBase64: "AAAA" }], notice: false });
      listeners.forEach((listener) => listener());
    },
    pending: () => waiting.length > 0,
    take: () => waiting.splice(0),
    restore: (messages) => waiting.unshift(...messages),
    subscribe: (listener) => {
      listeners.add(listener);

      return () => listeners.delete(listener);
    },
  };
}

const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

describe("AcpSteering", () => {
  it("puts a message into the agent's turn once its call has ended, not while it runs", async () => {
    const waiting = inbox();
    const sent: (readonly ContentBlock[])[] = [];
    const steered: string[] = [];

    const steering = new AcpSteering({
      inbox: waiting,
      lane: new ToolLane(),
      steer: (prompt) => Promise.resolve(sent.push(prompt) > 0),
      steered: (messages) => steered.push(...messages.map((message) => message.text)),
    });

    steering.heard({ sessionUpdate: "tool_call", toolCallId: "bash-1", title: "Bash", status: "in_progress" });
    waiting.put("and check the logs");
    await settle();
    expect(sent).toHaveLength(0);

    steering.heard({ sessionUpdate: "tool_call_update", toolCallId: "bash-1", status: "completed" });
    await settle();

    expect(sent[0]).toEqual([{ type: "text", text: "and check the logs" }, { type: "image", data: "AAAA", mimeType: "image/png" }]);
    expect(steered).toEqual(["and check the logs"]);
    expect(waiting.waiting).toEqual([]);
  });

  it("gives back what the agent did not take, and sends a message asked for now at once", async () => {
    const waiting = inbox();
    const steering = new AcpSteering({ inbox: waiting, lane: new ToolLane(), steer: () => Promise.resolve(false), steered: () => undefined });

    steering.heard({ sessionUpdate: "tool_call", toolCallId: "read-1", title: "Read", status: "pending" });
    waiting.put("now please");
    steering.hurry();
    await settle();

    expect(waiting.waiting.map((message) => message.text)).toEqual(["now please"]);
  });

  it("takes nothing once its turn ended", async () => {
    const waiting = inbox();
    const sent: unknown[] = [];
    const steering = new AcpSteering({ inbox: waiting, lane: new ToolLane(), steer: (prompt) => Promise.resolve(sent.push(prompt) > 0), steered: () => undefined });

    steering.end();
    waiting.put("too late");
    steering.heard({ sessionUpdate: "tool_call_update", toolCallId: "x", status: "completed" });
    await settle();

    expect(sent).toEqual([]);
    expect(waiting.waiting).toHaveLength(1);
  });
});
