import type { ChatSessionRecord } from "@/Application/Persistence/Interfaces/ChatSessionRecord";
import type { ArchivedChatScope, ScopedChatSession } from "../Interfaces/ScopedChatSession";
import { ReasoningEffortCodec } from "./ReasoningEffortCodec";

/**
 * Scope lives in the `project_id` column, never in the title; the title column keeps the metadata envelope. A row
 * without `project_id` is skipped, not guessed at.
 */
export class ScopedChatSessionCodec
{
  static decode(record: ChatSessionRecord): ScopedChatSession | null
  {
    const meta = ScopedChatSessionCodec.metadata(record.title);

    if (record.projectId === null) {
      return null;
    }

    return {
      id: record.id,
      scope: { projectId: record.projectId },
      title: meta.title,
      renamed: meta.renamed,
      ...(meta.titled ? { titled: true } : {}),
      ...(meta.placeholder ? { placeholder: true } : {}),
      profileId: meta.profileId,
      modelId: meta.modelId,
      reasoningEffort: ReasoningEffortCodec.from(meta.reasoningEffort),
      archivedScope: ScopedChatSessionCodec.archived(record.archivedScope),
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    };
  }

  static encodeMetadata(session: ScopedChatSession): string
  {
    return JSON.stringify({
      title: session.title,
      renamed: session.renamed,
      ...(session.titled === true ? { titled: true } : {}),
      ...(session.placeholder === true ? { placeholder: true } : {}),
      profileId: session.profileId,
      modelId: session.modelId,
      reasoningEffort: session.reasoningEffort,
    });
  }

  static encodeArchived(archived: ArchivedChatScope): string
  {
    return JSON.stringify({ archivedAt: archived.archivedAt });
  }

  private static metadata(title: string): {
    readonly title: string;
    readonly renamed: boolean;
    readonly titled: boolean;
    readonly placeholder: boolean;
    readonly profileId: string | null;
    readonly modelId: string | null;
    readonly reasoningEffort: unknown;
  }
  {
    try {
      const meta = JSON.parse(title) as {
        title?: unknown;
        renamed?: unknown;
        titled?: unknown;
        placeholder?: unknown;
        profileId?: unknown;
        modelId?: unknown;
        reasoningEffort?: unknown;
      };

      if (typeof meta.title === "string") {
        return {
          title: meta.title,
          renamed: meta.renamed === true,
          titled: meta.titled === true,
          placeholder: meta.placeholder === true,
          profileId: typeof meta.profileId === "string" ? meta.profileId : null,
          modelId: typeof meta.modelId === "string" ? meta.modelId : null,
          reasoningEffort: meta.reasoningEffort,
        };
      }
    } catch {
      // Not JSON: the row is a plain title.
    }

    return { title, renamed: false, titled: false, placeholder: false, profileId: null, modelId: null, reasoningEffort: null };
  }

  private static archived(raw: string | null | undefined): ArchivedChatScope | null
  {
    if (raw === null || raw === undefined) {
      return null;
    }

    try {
      const meta = JSON.parse(raw) as { archivedAt?: unknown };

      return typeof meta.archivedAt === "string" ? { archivedAt: meta.archivedAt } : null;
    } catch {
      return null;
    }
  }
}
