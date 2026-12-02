import { describe, expect, it, vi } from "vitest";

import { SlashCommands } from "@/Views/Models/Commands/SlashCommands";

const ASK = { picture: null, newChat: false };

describe("SlashCommands", () => {
  it("offers /new, /compact and Droppy's prepared prompts, then the folder's own", () => {
    const offered = SlashCommands.offered([{ name: "release-notes", description: "Write the release notes" }]);

    expect(offered.map((command) => command.name)).toEqual(["new", "compact", "init", "review", "release-notes"]);
    expect(offered.at(-1)).toMatchObject({ kind: "prompt", description: "Write the release notes", takesText: true });
  });

  it("opens the composer's commands only for a slash that opens the message", () => {
    expect(SlashCommands.typedAtStart("/re", 3)).toEqual({ query: "re", offset: 0, endOffset: 3 });
    expect(SlashCommands.typedAtStart("  /", 3)).toEqual({ query: "", offset: 2, endOffset: 3 });
    expect(SlashCommands.typedAtStart("look at /new", 12)).toBeNull();
    expect(SlashCommands.typedAtStart("src/new", 7)).toBeNull();
    expect(SlashCommands.typedAtStart("https://x.com/compact", 21)).toBeNull();
    expect(SlashCommands.typedAtStart("/review /co", 11)).toBeNull();
  });

  it("does /new from the bar, asking its words in a new chat, and sends everything else to the chat as typed", () => {
    const host = { newChat: vi.fn() };
    const bar = new SlashCommands(host);

    expect(bar.fromBar({ ...ASK, text: "/new" })).toBeNull();
    expect(host.newChat).toHaveBeenCalledTimes(1);
    expect(bar.fromBar({ ...ASK, text: "/new what is MCP?" })).toEqual({ ...ASK, text: "what is MCP?", newChat: true });

    expect(bar.fromBar({ ...ASK, text: "/compact" })).toEqual({ ...ASK, text: "/compact" });
    expect(bar.fromBar({ ...ASK, text: "/review main" })).toEqual({ ...ASK, text: "/review main" });
    expect(bar.fromBar({ ...ASK, text: "/newer" })).toEqual({ ...ASK, text: "/newer" });
  });
});
