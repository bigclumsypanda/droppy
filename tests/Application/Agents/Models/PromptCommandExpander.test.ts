import { describe, expect, it } from "vitest";

import { BUILT_IN_PROMPT_COMMANDS } from "@/Application/Agents/Config/PromptCommands";
import type { PromptCommand } from "@/Application/Agents/Interfaces/PromptCommand";
import { PromptCommandExpander } from "@/Application/Agents/Models/PromptCommandExpander";

const own = (name: string, template: string): PromptCommand => ({ name, description: "", template, source: "project" });
const options = { folder: "C:/site", shell: null };

describe("PromptCommandExpander", () => {
  it("turns /review into Droppy's review prompt with the user's words and the folder in it", async () => {
    const prompt = await PromptCommandExpander.expand("/review main", BUILT_IN_PROMPT_COMMANDS, options);

    expect(prompt).toContain("Review code changes in `C:/site`");
    expect(prompt).toContain("What to review: main");
    expect(prompt).not.toContain("$ARGUMENTS");
  });

  it("fills the words in their places, the last place taking the rest, and adds words a template has no place for", () => {
    expect(PromptCommandExpander.fill("Translate $1 into $2.", 'hello "New York" today')).toBe("Translate hello into New York today.");
    expect(PromptCommandExpander.fill("Fix the bug.", "in the parser")).toBe("Fix the bug.\n\nin the parser");
    expect(PromptCommandExpander.fill("Explain $ARGUMENTS simply.", "$& money")).toBe("Explain $& money simply.");
  });

  it("puts what a !`command` prints in its place, and says when it was not run", async () => {
    const commands = [own("status", "Changes:\n!`git status --short`\nSummarize them.")];

    await expect(PromptCommandExpander.expand("/status", commands, { folder: "C:/site", shell: () => Promise.resolve(" M a.ts\n") })).resolves.toBe("Changes:\n M a.ts\nSummarize them.");
    await expect(PromptCommandExpander.expand("/status", commands, options)).resolves.toContain("(not run: git status --short)");
  });

  it("leaves any other message alone", async () => {
    await expect(PromptCommandExpander.expand("/usr/bin/env", BUILT_IN_PROMPT_COMMANDS, options)).resolves.toBeNull();
    await expect(PromptCommandExpander.expand("please /review it", BUILT_IN_PROMPT_COMMANDS, options)).resolves.toBeNull();
    await expect(PromptCommandExpander.expand("/unknown", BUILT_IN_PROMPT_COMMANDS, options)).resolves.toBeNull();
  });
});
