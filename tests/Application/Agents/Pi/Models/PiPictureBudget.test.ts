import type { AgentMessage } from "@earendil-works/pi-agent-core";
import { describe, expect, it } from "vitest";

import { PI_PICTURES } from "@/Application/Agents/Pi/Config/PiPictureConfig";
import { PiPictureBudget } from "@/Application/Agents/Pi/Models/PiPictureBudget";

const shot = (id: string, toolName = "screen_shot"): AgentMessage => ({
  role: "toolResult",
  toolCallId: id,
  toolName,
  content: [{ type: "text", text: `Picture ${id}.` }, { type: "image", data: id, mimeType: "image/jpeg" }],
  isError: false,
  timestamp: 0,
});

const pictures = (messages: readonly AgentMessage[]): string[] =>
  messages.flatMap((message) => ("role" in message && message.role === "toolResult" ? message.content : []).map((block) => (block.type === "image" ? block.data : block.text)));

describe("PiPictureBudget", () => {
  it("leaves the oldest pictures tools returned out a few at a time, and says they were there", () => {
    const user = { role: "user", content: [{ type: "image", data: "attached", mimeType: "image/png" }], timestamp: 0 } as AgentMessage;
    const shots = ["1", "2", "3", "4", "5", "6"].map((id) => shot(id));

    // Two whole, two at a time: four pictures are within a step of the two kept, five leave out the oldest two.
    expect(PiPictureBudget.trim([user, ...shots.slice(0, 3)], 2, 2)).toEqual([user, ...shots.slice(0, 3)]);

    const trimmed = PiPictureBudget.trim([user, ...shots.slice(0, 5)], 2, 2);

    expect(pictures(trimmed)).toEqual(["Picture 1.", PI_PICTURES.note, "Picture 2.", PI_PICTURES.note, "Picture 3.", "3", "Picture 4.", "4", "Picture 5.", "5"]);
    // The user's own picture, and the conversation itself, stay as they were.
    expect(trimmed[0]).toBe(user);
    expect(pictures(shots)).toContain("1");
    // A sixth picture changes nothing earlier: the beginning a provider cached stays the same.
    expect(PiPictureBudget.trim([user, ...shots], 2, 2).slice(0, 3)).toEqual(trimmed.slice(0, 3));
  });

  it("keeps only the last picture of clicks in a row, and the stale ones stay left out as the turn goes on", () => {
    const look = shot("look");
    const clicks = ["c1", "c2", "c3"].map((id) => shot(id, "screen_act"));
    const frames = shot("frames", "screen_frames");
    const trimmed = PiPictureBudget.trim([look, clicks[0]!, frames, clicks[1]!, clicks[2]!]);

    expect(pictures(trimmed)).toEqual([
      "Picture look.",
      PI_PICTURES.staleNote,
      "Picture c1.",
      PI_PICTURES.staleNote,
      "Picture frames.",
      "frames",
      "Picture c2.",
      PI_PICTURES.staleNote,
      "Picture c3.",
      "c3",
    ]);

    // Once the budget reaches them they keep the same line: the cached beginning does not change for them.
    const longer = PiPictureBudget.trim([look, clicks[0]!, frames, clicks[1]!, clicks[2]!, ...["c4", "c5", "c6"].map((id) => shot(id, "screen_act"))], 2, 2);

    expect(pictures(longer).slice(0, 4)).toEqual(["Picture look.", PI_PICTURES.staleNote, "Picture c1.", PI_PICTURES.staleNote]);
    expect(pictures(longer).at(-1)).toBe("c6");
  });
});
