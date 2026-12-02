import { TURN_CONTEXT_CLOSE, TURN_CONTEXT_OPEN } from "@/Application/Agents/Config/AgentInstructions";
import type { ProjectRunContext } from "@/Application/Agents/Interfaces/ProjectRunContext";

import type { ResolvedRunMentions } from "../Interfaces/ResolvedRunMentions";

/**
 * Everything that changes between turns lives here instead of the system prompt, so the cached prefix (tools, system
 * prompt, earlier messages) stays byte-identical. Only the newest user message carries it; the stored transcript keeps
 * the user's plain text.
 */
export class TurnContextBuilder
{
  static scoped(input: {
    readonly context: ProjectRunContext;
    readonly mentions: ResolvedRunMentions;
    /** Image limit or unreadable. */
    readonly unattachedFiles?: readonly string[];
    readonly notes?: readonly string[];
  }): string
  {
    const { context, mentions } = input;
    const lines = [`Project: ${context.projectName}`];

    if (mentions.rejectedIds.length > 0) {
      lines.push(`Ignored mentions (not in this project): ${mentions.rejectedIds.join(", ")}`);
    }

    lines.push(...TurnContextBuilder.fileLines(mentions.mentionedFiles));

    if (input.unattachedFiles !== undefined && input.unattachedFiles.length > 0) {
      lines.push(`Mentioned pictures not attached to this turn (call read_project_file): ${input.unattachedFiles.join(", ")}`);
    }

    lines.push(...(input.notes ?? []));

    return TurnContextBuilder.wrap(lines);
  }

  /** Context block first, then the user's own words. */
  static attach(block: string, prompt: string): string
  {
    return `${block}\n\n${prompt}`;
  }

  /** The library itself is not listed: the agent searches it with list_project_files. */
  private static fileLines(mentioned: ResolvedRunMentions["mentionedFiles"]): string[]
  {
    if (mentioned.length === 0) {
      return [];
    }

    return ["Mentioned files:", ...mentioned.map((file) => `- ${file.name} | fileId ${file.id} | ${file.kind}`)];
  }

  private static wrap(lines: readonly string[]): string
  {
    return [TURN_CONTEXT_OPEN, ...lines, TURN_CONTEXT_CLOSE].join("\n");
  }
}
