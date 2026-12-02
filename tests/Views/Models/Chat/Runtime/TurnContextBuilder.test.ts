import { describe, expect, it } from "vitest";

import type { ProjectRunContext } from "@/Application/Agents/Interfaces/ProjectRunContext";
import type { ResolvedRunMentions } from "@/Views/Models/Chat/Interfaces/ResolvedRunMentions";
import { TurnContextBuilder } from "@/Views/Models/Chat/Runtime/TurnContextBuilder";

import { projectFile, projectState } from "@test/ProjectFileFixtures";

const CONTEXT: ProjectRunContext = {
  projectId: "project-1",
  projectName: "Pilot episode",
  projectRevision: 1,
  coordinator: () => null,
};

const NO_MENTIONS: ResolvedRunMentions = { mentionedFiles: [], rejectedIds: [] };

describe("TurnContextBuilder", () => {
  it("names the project and reports rejected mentions, without frames, layers or packs", () => {
    const block = TurnContextBuilder.scoped({ context: CONTEXT, mentions: { ...NO_MENTIONS, rejectedIds: ["f9"] } });

    expect(block.startsWith("<turn-context>")).toBe(true);
    expect(block).toContain("Project: Pilot episode");
    expect(block).toContain("Ignored mentions (not in this project): f9");
    expect(block).not.toMatch(/Frame|Pack|layer|Sorting/u);
  });

  it("ends with what the conversation notes about now: the whiteboard, an interruption", () => {
    const block = TurnContextBuilder.scoped({
      context: CONTEXT,
      mentions: NO_MENTIONS,
      notes: ["Whiteboard now: empty.", "The user interrupted your last answer while you were speaking; they heard none of it."],
    });

    expect(block.split("\n")).toEqual([
      "<turn-context>",
      "Project: Pilot episode",
      "Whiteboard now: empty.",
      "The user interrupted your last answer while you were speaking; they heard none of it.",
      "</turn-context>",
    ]);
  });

  it("describes exact file mention targets", () => {
    const block = TurnContextBuilder.scoped({
      context: CONTEXT,
      mentions: { ...NO_MENTIONS, mentionedFiles: [{ id: "f2", name: "Logo.svg", kind: "vector" }] },
      unattachedFiles: ["Logo.svg"],
    });

    expect(block).toContain("Logo.svg | fileId f2 | vector");
    expect(block).toContain("Mentioned pictures not attached to this turn (call read_project_file): Logo.svg");
  });

  it("leaves the project's file library out (the agent searches it itself)", () => {
    const logo = { id: "f1", name: "Logo.svg", mediaType: "image/svg+xml", sizeBytes: 42, sha256: "a".repeat(64), addedAt: "2026-10-16T00:00:00Z" };
    const coordinator = projectState({ ...projectFile(), files: [logo] });
    const block = TurnContextBuilder.scoped({ context: { ...CONTEXT, coordinator: () => coordinator }, mentions: NO_MENTIONS });

    expect(block).not.toContain("Logo.svg");
  });
});
