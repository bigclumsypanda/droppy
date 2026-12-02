import type { ProjectLibrary } from "@/Application/Projects/Library/Interfaces/ProjectLibrary";
import type { ProjectLibraryView } from "@/Views/Hooks/Projects/Interfaces/ProjectLibraryView";

export interface RuntimeModeInput
{
  readonly settings: {
    readonly loaded: boolean;
    readonly current: { readonly acpOn: boolean };
    subscribe(listener: () => void): () => void;
  };
  readonly library: ProjectLibraryView;
  readonly projects: Pick<ProjectLibrary, "openLatest">;
  readonly homeName: string;
  readonly activeChatId: string | null;
  /** Null: a new one. The page on screen stays as it is. */
  readonly showChat: (projectId: string, chatId: string | null) => void;
  readonly report: (error: unknown) => void;
}
