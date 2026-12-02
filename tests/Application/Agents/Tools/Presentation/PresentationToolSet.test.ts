import { describe, expect, it } from "vitest";

import { WHITEBOARD_UNSEEN } from "@/Application/Agents/Config/AgentInstructions";
import { ConversationNotes } from "@/Application/Agents/Models/ConversationNotes";
import { PresentationToolSet } from "@/Application/Agents/Tools/Presentation/PresentationToolSet";

const context = { isCurrent: () => true } as never;

async function summary(name: string, input: Record<string, unknown>, floatingOver: boolean): Promise<string | undefined>
{
  const tool = PresentationToolSet.create(new ConversationNotes(() => Promise.resolve(true), () => Promise.resolve(floatingOver))).find((candidate) => candidate.name === name);
  const outcome = await tool?.handle(input, context);

  return outcome?.ok === true ? outcome.summary : undefined;
}

describe("PresentationToolSet", () => {
  it("tells a show_* that the user does not see the whiteboard while Droppy floats over their other windows", async () => {
    expect(await summary("show_markdown", { markdown: "Notes" }, true)).toContain(WHITEBOARD_UNSEEN);
    expect(await summary("show_markdown", { markdown: "Notes" }, false)).not.toContain(WHITEBOARD_UNSEEN);
  });

  it("leaves every call that shows nothing as it was", async () => {
    expect(await summary("new_whiteboard", {}, true)).not.toContain(WHITEBOARD_UNSEEN);
  });
});
