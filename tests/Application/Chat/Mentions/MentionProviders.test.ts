import { describe, expect, it } from "vitest";

import { FileMentionProvider } from "@/Application/Chat/Mentions/Models/FileMentionProvider";
import { MentionProviderRegistry } from "@/Application/Chat/Mentions/Models/MentionProviderRegistry";

const CONTEXT = { projectId: "project-1" };

describe("entity mention providers", () => {
  it("scopes files to the current project", () => {
    const provider = new FileMentionProvider([
      { id: "file-1", projectId: "project-1", name: "bike.png", kind: "image" },
      { id: "file-2", projectId: "project-2", name: "other.png", kind: "image" },
    ]);

    expect(provider.list(CONTEXT)).toEqual([expect.objectContaining({ id: "file-1", type: "file", label: "bike.png" })]);
    expect(provider.resolve("file-2", CONTEXT)?.inScope).toBe(false);
  });

  it("aggregates providers through one registry extension point", () => {
    const registry = new MentionProviderRegistry([
      new FileMentionProvider([{ id: "file-1", projectId: "project-1", name: "style.png", kind: "image" }]),
    ]);

    expect(registry.supports("file")).toBe(true);
    expect(registry.resolve("file", "file-1", CONTEXT)).toMatchObject({ inScope: true, item: { label: "style.png" } });
  });
});
