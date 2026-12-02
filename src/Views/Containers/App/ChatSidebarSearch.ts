import type { ScopedChatSession } from "@/Application/Chat/Interfaces/ScopedChatSession";
import type { ProjectSummary } from "@/Application/Projects/Library/Interfaces/ProjectSummary";

export class ChatSidebarSearch
{
  /** Null while nothing is typed (the list shows projects instead). */
  static find(
    query: string,
    projects: readonly ProjectSummary[],
    chats: ReadonlyMap<string, readonly ScopedChatSession[]>,
  ): readonly { readonly chat: ScopedChatSession; readonly project: ProjectSummary }[] | null
  {
    const words = query.toLocaleLowerCase().split(/\s+/u).filter((word) => word.length > 0);

    if (words.length === 0) {
      return null;
    }

    return projects
      .flatMap((project) => (chats.get(project.id) ?? []).map((chat) => ({ chat, project })))
      .filter(({ chat, project }) => {
        const haystack = `${chat.title} ${project.name}`.toLocaleLowerCase();

        return words.every((word) => haystack.includes(word));
      })
      .sort((a, b) => b.chat.updatedAt.localeCompare(a.chat.updatedAt))
      .slice(0, 100);
  }
}
