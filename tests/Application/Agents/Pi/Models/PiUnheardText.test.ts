import type { AssistantMessage } from "@earendil-works/pi-ai";
import { describe, expect, it } from "vitest";

import { PiUnheardText } from "@/Application/Agents/Pi/Models/PiUnheardText";

function message(content: AssistantMessage["content"], stopReason: AssistantMessage["stopReason"] = "stop"): AssistantMessage
{
  return { role: "assistant", content, stopReason } as AssistantMessage;
}

const written = message([{ type: "text", text: "Here is my answer, did you hear it?" }]);
const calling = message([{ type: "text", text: "Looking." }, { type: "toolCall", id: "1", name: "watch_screen", arguments: {} }], "toolUse");

describe("PiUnheardText", () => {
  it("keeps the run going after a step that only wrote, once in a row", () => {
    const unheard = new PiUnheardText(() => "[unheard]");

    expect(unheard.after(written)).toBe("[unheard]");
    expect(unheard.after(written)).toBeNull();

    expect(unheard.after(calling)).toBeNull();
    expect(unheard.after(written)).toBe("[unheard]");
  });

  it("lets the run end when the turn's keeper does not ask for it", () => {
    expect(new PiUnheardText(() => null).after(written)).toBeNull();
    expect(new PiUnheardText(undefined).after(written)).toBeNull();
  });

  it("leaves an empty step, a cut-off one and a failed one alone", () => {
    const unheard = new PiUnheardText(() => "[unheard]");

    expect(unheard.after(message([{ type: "text", text: "  " }]))).toBeNull();
    expect(unheard.after(message([{ type: "text", text: "partial" }], "length"))).toBeNull();
    expect(unheard.after(message([{ type: "text", text: "partial" }], "error"))).toBeNull();
  });
});
