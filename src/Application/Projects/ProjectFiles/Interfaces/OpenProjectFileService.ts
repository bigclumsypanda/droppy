import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";

import type { OpenProjectState } from "./OpenProjectState";
import type { ProjectFileAccessor } from "./ProjectFileAccessor";
import type { ProjectRevisionEvent } from "./ProjectRevisionEvent";

/** The open chat's project. Projects are rows of the app index, so there is nothing to open, save or close. */
export interface OpenProjectFileService
{
  /** Null when none is active. */
  current(): ProjectFile | null;
  /** Live read access for agents; null when none is active. */
  coordinator(): OpenProjectState | null;
  /** Commits changed views; null when none is active. */
  accessor(): ProjectFileAccessor | null;
  /** 0 when none is active. */
  readonly revision: number;
  subscribe(listener: (event: ProjectRevisionEvent) => void): () => void;
}
