import type { DocumentAgentRuntimeKind } from "@/Application/Agents/Types/DocumentAgentRuntimeKind";
import type { OpenProjectFileService } from "@/Application/Projects/ProjectFiles/Interfaces/OpenProjectFileService";
import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";

import type { ProjectSummary } from "./ProjectSummary";

/** One project is active at a time (the open chat's), and there is always at least one. */
export interface ProjectLibrary
{
  readonly active: OpenProjectFileService;
  /** The most recently opened first. */
  list(): Promise<readonly ProjectSummary[]>;
  /** The active one is simply returned. */
  open(id: string): Promise<ProjectFile>;
  /** Its home scope (named `homeName`) is made the first time. */
  openLatest(homeName: string, runtime?: DocumentAgentRuntimeKind): Promise<ProjectFile>;
  /** `folder` is an absolute path; the new project becomes active. */
  create(name: string, folder?: string | null, runtime?: DocumentAgentRuntimeKind): Promise<ProjectFile>;
  /** Either runtime's home scope. */
  isHome(id: string): boolean;
  setFolder(id: string, folder: string | null): Promise<void>;
  reorder(ids: readonly string[]): Promise<void>;
  rename(id: string, name: string): Promise<void>;
  /** `disabled` are off for its chats, every other tool on (the Security tab). */
  setDisabledTools(id: string, disabled: readonly string[]): Promise<void>;
  /** For its new chats only. */
  setMutedMcpServers(id: string, muted: readonly string[]): Promise<void>;
  /** Its chats are removed by the caller; its folder stays on disk; the home scope cannot go. */
  remove(id: string): Promise<void>;
  /** Null when a list cannot be read: sweep nothing. */
  referencedFiles(): Promise<ReadonlySet<string> | null>;
  subscribe(listener: () => void): () => void;
}
