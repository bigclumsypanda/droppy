import { LOCKED_TOOLS } from "@/Application/Agents/Config/ToolSwitchConfig";
import type { DocumentAgentRuntimeKind } from "@/Application/Agents/Types/DocumentAgentRuntimeKind";
import type { ProjectRecord } from "@/Application/Persistence/Interfaces/ProjectRecord";
import type { ProjectAgentConfiguration } from "@/Domain/Project/Interfaces/ProjectAgentConfiguration";
import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";
import type { WorkspaceFile } from "@/Domain/Project/Interfaces/WorkspaceFile";
import type { ProjectId } from "@/Domain/Project/Types/ProjectId";

export class ProjectRecordCodec
{
  /** The skill library starts off: it adds tools and prompt text to every turn. */
  static emptyAgentConfiguration(): ProjectAgentConfiguration
  {
    return {
      description: "",
      instructions: { markdown: "", enabled: true, updatedAt: null },
      librarySwitches: { skills: {}, mcpServers: {}, skillsEnabled: false },
      disabledTools: [],
      mutedMcpServers: [],
    };
  }

  static blank(at: string, id: string, name: string, folder: string | null): ProjectFile
  {
    return {
      id: id as ProjectFile["id"],
      name: ProjectRecordCodec.cleanName(name),
      createdAt: at,
      updatedAt: at,
      agentConfiguration: ProjectRecordCodec.emptyAgentConfiguration(),
      files: [],
      coverFileId: null,
      folder,
    };
  }

  /** Ids only, each once. */
  static mutedMcpServers(value: unknown): readonly string[]
  {
    if (!Array.isArray(value)) {
      return [];
    }

    return [...new Set(value.filter((id): id is string => typeof id === "string" && id.length > 0 && id.length <= 256))];
  }

  /** Names only, each once, never a tool that cannot be switched off. */
  static disabledTools(value: unknown): readonly string[]
  {
    if (!Array.isArray(value)) {
      return [];
    }

    const names = value.filter((name): name is string => typeof name === "string" && name.length > 0 && name.length <= 128 && !LOCKED_TOOLS.has(name));

    return [...new Set(names)];
  }

  static decode(record: ProjectRecord): ProjectFile
  {
    return {
      id: record.id as ProjectId,
      name: record.name,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
      agentConfiguration: ProjectRecordCodec.agentConfiguration(record.agentConfiguration),
      files: ProjectRecordCodec.parse<WorkspaceFile[]>(record.files) ?? [],
      coverFileId: record.coverFileId,
      folder: record.folder,
    };
  }

  static encode(project: ProjectFile, revision: number, openedAt: string | null, runtime: DocumentAgentRuntimeKind = "pi"): ProjectRecord
  {
    return {
      id: project.id,
      name: project.name,
      createdAt: project.createdAt,
      updatedAt: project.updatedAt,
      openedAt,
      revision,
      agentConfiguration: JSON.stringify(project.agentConfiguration),
      files: JSON.stringify(project.files),
      coverFileId: project.coverFileId,
      folder: project.folder,
      runtime,
    };
  }

  /** One line, spaces collapsed, at most 120 characters, "Untitled" when empty. */
  static cleanName(name: string): string
  {
    const trimmed = name.trim().replace(/\s+/gu, " ").slice(0, 120);

    return trimmed.length === 0 ? "Untitled" : trimmed;
  }

  /** Anything else (an older or damaged row) is Droppy's own agent. */
  static runtime(record: Pick<ProjectRecord, "runtime">): DocumentAgentRuntimeKind
  {
    return record.runtime === "acp" ? "acp" : "pi";
  }

  /** Null when the column cannot be read. */
  static fileHashes(files: string): readonly string[] | null
  {
    const parsed = ProjectRecordCodec.parse<WorkspaceFile[]>(files);

    return Array.isArray(parsed) ? parsed.map((file) => file.sha256) : null;
  }

  /**
   * What an earlier version stored and this one no longer has (the reference pictures) is left behind, so it is not
   * written back.
   */
  private static agentConfiguration(stored: string): ProjectAgentConfiguration
  {
    const parsed = ProjectRecordCodec.parse<Partial<ProjectAgentConfiguration>>(stored);
    const empty = ProjectRecordCodec.emptyAgentConfiguration();

    if (parsed === null || typeof parsed !== "object") {
      return empty;
    }

    return {
      // Projects saved before descriptions existed have none.
      description: typeof parsed.description === "string" ? parsed.description : empty.description,
      instructions: parsed.instructions ?? empty.instructions,
      librarySwitches: parsed.librarySwitches ?? empty.librarySwitches,
      // Projects saved before the Security tab have every tool on.
      disabledTools: ProjectRecordCodec.disabledTools(parsed.disabledTools),
      mutedMcpServers: ProjectRecordCodec.mutedMcpServers(parsed.mutedMcpServers),
    };
  }

  private static parse<T>(text: string): T | null
  {
    try {
      return JSON.parse(text) as T;
    } catch {
      return null;
    }
  }
}
