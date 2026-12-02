import type { ChatToolKind } from "../Types/ChatToolKind";

/** Unknown tools default to read. */
export class ChatToolCatalog
{
  private static readonly MUTATION_TOOLS: ReadonlySet<string> = new Set(["save_image_from_url"]);

  static kindFor(toolName: string): ChatToolKind
  {
    return ChatToolCatalog.MUTATION_TOOLS.has(toolName) ? "mutation" : "read";
  }
}
