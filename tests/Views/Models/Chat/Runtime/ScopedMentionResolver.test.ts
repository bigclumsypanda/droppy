import { describe, expect, it } from "vitest";

import type { ProjectRunContext } from "@/Application/Agents/Interfaces/ProjectRunContext";
import type { OpenProjectState } from "@/Application/Projects/ProjectFiles/Interfaces/OpenProjectState";
import { ScopedMentionResolver } from "@/Views/Models/Chat/Runtime/ScopedMentionResolver";

import { projectFile, projectState } from "@test/ProjectFileFixtures";

function context(coordinator: OpenProjectState | null = null): ProjectRunContext
{
  return { projectId: "project-1", projectName: "Pilot", projectRevision: 4, coordinator: () => coordinator };
}

describe("ScopedMentionResolver", () => {
  it("ignores frame, layer, entity, scene and reference directives: the agent has none to target", () => {
    const resolved = ScopedMentionResolver.resolve(
      "compare :frame[Hero]{frameId=frame-a} and :layer[Door]{name=frame-a::door}, :entity[Hero]{name=e_hero0000001} in :scene[Storm]{name=d_scene000001} like :reference[Bike]{name=ref-1}",
      context(),
    );

    expect(resolved).toEqual({ mentionedFiles: [], rejectedIds: [] });
  });

  it("resolves a file mention by id to its current name and drops an unknown one", () => {
    const logo = { id: "f1", name: "Logo.svg", mediaType: "image/svg+xml", sizeBytes: 42, sha256: "a".repeat(64), addedAt: "2026-10-16T00:00:00Z" };
    const coordinator = projectState({ ...projectFile(), files: [logo] });
    const resolved = ScopedMentionResolver.resolve("use :file[old.svg]{name=f1} and :file[gone.png]{name=f9}", context(coordinator));

    expect(resolved.mentionedFiles).toEqual([{ id: "f1", name: "Logo.svg", kind: "vector" }]);
    expect(resolved.rejectedIds).toEqual(["f9"]);
  });
});
