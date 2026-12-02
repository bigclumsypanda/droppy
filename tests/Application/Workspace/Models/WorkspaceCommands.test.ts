import { describe, expect, it } from "vitest";

import { WorkspaceCommands } from "@/Application/Workspace/Models/WorkspaceCommands";

describe("WorkspaceCommands", () => {
  it("reads a command file's description and its prompt, and skips one with no prompt", () => {
    const text = "---\ndescription: Write the release notes\n---\n\nWrite release notes for $ARGUMENTS.\n";

    expect(WorkspaceCommands.parse(text, "release-notes", "project", "/site/.agents/commands/release-notes.md")).toEqual({
      name: "release-notes",
      description: "Write the release notes",
      template: "Write release notes for $ARGUMENTS.",
      source: "project",
      path: "/site/.agents/commands/release-notes.md",
    });

    expect(WorkspaceCommands.parse("Just a prompt", "plain", "global", "/home/.claude/commands/plain.md")?.description).toBe("");
    expect(WorkspaceCommands.parse("---\ndescription: Empty\n---\n", "empty", "global", "/home/x.md")).toBeNull();
  });
});
