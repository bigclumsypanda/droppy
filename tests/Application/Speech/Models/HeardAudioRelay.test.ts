import { describe, expect, it } from "vitest";

import { HeardAudioRelay } from "@/Application/Speech/Models/HeardAudioRelay";

describe("HeardAudioRelay", () => {
  const samples = new Float32Array([0, 0.5, -0.5, 1]);

  it("adds the recording to the user message it was transcribed into", () => {
    const relay = new HeardAudioRelay();
    relay.offer("Hello, how are you?", samples, 16_000);

    const payload = { model: "gemma", messages: [{ role: "system", content: "rules" }, { role: "user", content: "Hello, how are you?" }] };
    const attached = relay.attach(payload) as { messages: { role: string; content: unknown }[] };
    const content = attached.messages[1]?.content as { type: string; input_audio?: { data: string; format: string } }[];

    expect(content[0]).toEqual({ type: "text", text: "Hello, how are you?" });
    expect(content[2]?.type).toBe("input_audio");
    expect(content[2]?.input_audio?.format).toBe("wav");
    expect(atob(content[2]?.input_audio?.data ?? "").slice(0, 4)).toBe("RIFF");
    // 4 samples + 0.6 s of silence at 16 kHz, 2 bytes each, after a 44-byte header.
    expect(atob(content[2]?.input_audio?.data ?? "").length).toBe(44 + (4 + 9600) * 2);
    expect(payload.messages[1]?.content).toBe("Hello, how are you?");
  });

  it("keeps other payloads and other messages as they are", () => {
    const relay = new HeardAudioRelay();

    expect(relay.attach({ messages: [{ role: "user", content: "hi" }] })).toBeUndefined();

    relay.offer("hello there", samples, 16_000);
    expect(relay.attach({ messages: [{ role: "user", content: "something else" }] })).toBeUndefined();
    expect(relay.attach({ input: [] })).toBeUndefined();

    relay.clear();
    expect(relay.attach({ messages: [{ role: "user", content: "hello there" }] })).toBeUndefined();
  });

  it("finds the transcript inside a message of parts", () => {
    const relay = new HeardAudioRelay();
    relay.offer("hello there", samples, 16_000);

    const attached = relay.attach({ messages: [{ role: "user", content: [{ type: "text", text: "context\nhello there" }] }] }) as { messages: { content: unknown[] }[] };

    expect(attached.messages[0]?.content).toHaveLength(3);
  });
});
