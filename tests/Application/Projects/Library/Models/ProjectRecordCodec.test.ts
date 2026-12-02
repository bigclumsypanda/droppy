import { describe, expect, it } from "vitest";

import type { ProjectRecord } from "@/Application/Persistence/Interfaces/ProjectRecord";
import { ProjectRecordCodec } from "@/Application/Projects/Library/Models/ProjectRecordCodec";

function record(agentConfiguration: string): ProjectRecord
{
  return {
    id: "project-codec-1",
    name: "Biology",
    createdAt: "2026-10-01T00:00:00.000Z",
    updatedAt: "2026-10-02T00:00:00.000Z",
    openedAt: null,
    revision: 3,
    agentConfiguration,
    files: "[]",
    coverFileId: null,
    folder: null,
    runtime: "pi",
  };
}

describe("ProjectRecordCodec", () => {
  it("reads a project an earlier version stored with reference pictures, and leaves them behind", () => {
    const instructions = { markdown: "Answer briefly.", enabled: true, updatedAt: "2026-10-02T00:00:00.000Z" };
    const librarySwitches = { skills: { "skill-1": true }, mcpServers: {}, skillsEnabled: true };

    const earlier = JSON.stringify({
      instructions,
      librarySwitches,
      references: { enabled: true, items: [{ id: "ref-1", name: "Cat style", description: "Warm cat", mediaType: "image/png", dataBase64: "iVBORw0KGgo=" }] },
    });

    const project = ProjectRecordCodec.decode(record(earlier));

    expect(project.agentConfiguration).toEqual({ description: "", instructions, librarySwitches, disabledTools: [], mutedMcpServers: [] });
    expect(ProjectRecordCodec.encode(project, 4, null).agentConfiguration).not.toContain("references");
  });

  it("reads the tools switched off as names, each once, never say, and keeps them through a save", () => {
    const stored = ProjectRecordCodec.decode(record(JSON.stringify({ disabledTools: ["run_command", "say", 7, "run_command", "screen_act"] })));

    expect(stored.agentConfiguration.disabledTools).toEqual(["run_command", "screen_act"]);
    expect(ProjectRecordCodec.decode(ProjectRecordCodec.encode(stored, 1, null)).agentConfiguration.disabledTools).toEqual(["run_command", "screen_act"]);
    expect(ProjectRecordCodec.decode(record(JSON.stringify({ disabledTools: "all" }))).agentConfiguration.disabledTools).toEqual([]);
  });

  it("keeps what the project is about through a save, and reads a description that is not text as none", () => {
    const described = ProjectRecordCodec.decode(record(JSON.stringify({ description: "Physics exam in June." })));

    expect(described.agentConfiguration.description).toBe("Physics exam in June.");
    expect(ProjectRecordCodec.decode(ProjectRecordCodec.encode(described, 4, null)).agentConfiguration.description).toBe("Physics exam in June.");
    expect(ProjectRecordCodec.decode(record(JSON.stringify({ description: 42 }))).agentConfiguration.description).toBe("");
  });

  it("gives a project whose agent configuration cannot be read the empty one", () => {
    expect(ProjectRecordCodec.decode(record("not json")).agentConfiguration).toEqual(ProjectRecordCodec.emptyAgentConfiguration());
    expect(ProjectRecordCodec.decode(record("null")).agentConfiguration).toEqual(ProjectRecordCodec.emptyAgentConfiguration());
    expect(ProjectRecordCodec.decode(record("{}")).agentConfiguration).toEqual(ProjectRecordCodec.emptyAgentConfiguration());
  });
});
