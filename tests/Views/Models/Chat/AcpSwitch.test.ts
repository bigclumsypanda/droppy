import { describe, expect, it } from "vitest";

import type { ChatMessage } from "@/Application/Chat/Types/ChatMessage";
import { DEFAULT_SPEECH_PREFERENCE } from "@/Application/Preferences/Config/SpeechPreferenceConfig";
import type { SpeechPreference } from "@/Application/Preferences/Interfaces/SpeechPreference";
import { AcpSwitch } from "@/Views/Models/Chat/AcpSwitch";
import { AcpChatHistory } from "@/Views/Models/Chat/Runtime/AcpChatHistory";

function parts(start: () => Promise<unknown>)
{
  let settings: SpeechPreference = { ...DEFAULT_SPEECH_PREFERENCE };
  const log: string[] = [];
  const changes = new Set<() => void>();

  return {
    log,
    current: () => settings,
    /** The stored settings were read after the window opened. */
    loaded: (patch: Partial<SpeechPreference>) => {
      settings = { ...settings, ...patch };
      changes.forEach((listener) => listener());
    },
    acp: new AcpSwitch({
      host: { start: () => (log.push("start"), start()) as never, stop: () => (log.push("stop"), Promise.resolve()), state: () => "off", subscribe: () => () => undefined },
      settings: {
        current: () => settings,
        update: (patch) => {
          settings = { ...settings, ...patch };

          return Promise.resolve();
        },
        subscribe: (listener) => (changes.add(listener), () => changes.delete(listener)),
      },
    }),
  };
}

describe("AcpSwitch", () => {
  it("starts the agent when ACP mode is switched on and ends it when switched off", async () => {
    const switched = parts(() => Promise.resolve());

    await switched.acp.toggle();
    expect(switched.current().acpOn).toBe(true);
    expect(switched.acp.state()).toBe("on");

    await switched.acp.toggle();
    expect(switched.current().acpOn).toBe(false);
    expect(switched.log).toEqual(["start", "stop"]);
  });

  it("starts the agent quietly once the stored settings, read after the window opened, say ACP mode is on", () => {
    const switched = parts(() => Promise.resolve());
    const stop = switched.acp.resume();

    expect(switched.log).toEqual([]);
    switched.loaded({ acpOn: true });
    expect(switched.log).toEqual(["start"]);

    stop();
    switched.loaded({ acpOn: true });
    expect(switched.log).toEqual(["start"]);
  });

  it("turns the mode back off when the agent cannot start", async () => {
    const switched = parts(() => Promise.reject(new Error("npx not found")));

    await expect(switched.acp.toggle()).rejects.toThrow("npx not found");
    expect(switched.current().acpOn).toBe(false);
  });
});

describe("AcpChatHistory", () => {
  it("tells a new session what the user said and what Droppy said aloud before it", () => {
    const history = [
      { role: "user", text: "Hi" },
      { role: "assistant", text: "", blocks: [], tools: [{ toolName: "say", input: JSON.stringify({ lines: [{ happy: "Hello there!" }] }) }] },
      { role: "assistant", text: "Done in writing.", blocks: [{ type: "steered", id: "s1", text: "And now?", notice: false }], tools: [] },
    ] as unknown as ChatMessage[];

    expect(AcpChatHistory.recap(history)).toBe("[Earlier in this chat, before this session; go on from it]\nUser: Hi\nYou said: Hello there!\nYou wrote: Done in writing.\nUser: And now?");
    expect(AcpChatHistory.recap([])).toBeNull();
  });
});
