import type { ProjectChangeSource } from "../Types/ProjectChangeSource";

export type ProjectRevisionEvent = { readonly type: "project-revision"; readonly revision: number; readonly source: ProjectChangeSource } | {
  readonly type: "project-opened";
  readonly revision: number;
  readonly projectId: string;
} | { readonly type: "project-closed"; readonly projectId: string };
