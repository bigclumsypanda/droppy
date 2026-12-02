import { describe, expect, it } from "vitest";

import { WorkspaceFileSendSink } from "@/Application/Projects/Files/Models/WorkspaceFileSendSink";
import { openFileLibrary } from "@test/ProjectFileFixtures";

describe("WorkspaceFileSendSink", () => {
  it("adds the readable files of a message as one Undo step and reports every refusal at once", async () => {
    const { projectFiles, service } = await openFileLibrary("Send");
    const reported: string[][] = [];
    const sink = new WorkspaceFileSendSink(service, (reasons) => reported.push([...reasons]));
    const revision = projectFiles.revision;

    const files = await sink.add([
      { name: "brief.md", bytes: Promise.resolve(new TextEncoder().encode("# Brief")) },
      { name: "lost.md", bytes: Promise.reject(new Error("gone")) },
      { name: "notes.md", bytes: Promise.resolve(new TextEncoder().encode("# Notes")) },
    ]);

    expect(files.map((file) => file?.name ?? null)).toEqual(["brief.md", null, "notes.md"]);
    expect(projectFiles.revision).toBe(revision + 1);
    expect(reported).toEqual([["lost.md: could not be read"]]);
  });
});
