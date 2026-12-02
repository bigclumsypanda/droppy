import type { ProjectRunContext } from "@/Application/Agents/Interfaces/ProjectRunContext";
import { FILE_MENTION_TYPE } from "@/Application/Chat/Mentions/Config/FileMentionConfig";
import type { MentionableFile } from "@/Application/Chat/Mentions/Interfaces/MentionableFile";
import { FileMentionProvider } from "@/Application/Chat/Mentions/Models/FileMentionProvider";
import { MentionProviderRegistry } from "@/Application/Chat/Mentions/Models/MentionProviderRegistry";
import { MentionDirectiveCodec } from "@/Domain/Mention/MentionDirectiveCodec";
import { WorkspaceFiles } from "@/Domain/Project/Models/WorkspaceFiles";

import type { ResolvedRunMentions } from "../Interfaces/ResolvedRunMentions";

/** Forged, stale and cross-project directives are rejected before any model or tool runs. */
export class ScopedMentionResolver
{
  static resolve(prompt: string, context: ProjectRunContext): ResolvedRunMentions
  {
    const registry = new MentionProviderRegistry([new FileMentionProvider(ScopedMentionResolver.files(context))]);
    const mentionContext = { projectId: context.projectId };
    const seen = new Set<string>();
    const mentionedFiles: ResolvedRunMentions["mentionedFiles"][number][] = [];
    const rejected: string[] = [];

    for (const directive of MentionDirectiveCodec.parseMany(prompt)) {
      if (!registry.supports(directive.type)) {
        continue;
      }

      const key = `${directive.type}:${directive.id}`;

      if (seen.has(key)) {
        continue;
      }

      seen.add(key);
      const resolution = registry.resolve(directive.type, directive.id, mentionContext);

      if (resolution === null || !resolution.inScope) {
        rejected.push(directive.id);

        continue;
      }

      if (directive.type === FILE_MENTION_TYPE) {
        mentionedFiles.push({ id: directive.id, name: resolution.item.label, kind: resolution.item.description ?? "document" });
      }
    }

    return { mentionedFiles, rejectedIds: rejected };
  }

  private static files(context: ProjectRunContext): readonly MentionableFile[]
  {
    const files = context.coordinator()?.state.files ?? [];

    return files.map((file) => ({ id: file.id, projectId: context.projectId, name: file.name, kind: WorkspaceFiles.typeOf(file)?.kind ?? "document" }));
  }
}
