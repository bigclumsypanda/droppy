import type { WorkspaceServerEvent } from "../Types/WorkspaceServerEvent";
import type { MediaPart } from "./MediaPart";
import type { MediaReadRequest } from "./MediaReadRequest";
import type { WorkspaceJobEnd } from "./WorkspaceJobEnd";
import type { WorkspaceJobOutput } from "./WorkspaceJobOutput";
import type { WorkspaceListing } from "./WorkspaceListing";
import type { WorkspaceMatches } from "./WorkspaceMatches";
import type { WorkspacePathInfo } from "./WorkspacePathInfo";
import type { WorkspaceRunResult } from "./WorkspaceRunResult";
import type { WorkspaceTextFile } from "./WorkspaceTextFile";

/** Every path is absolute; the application resolves a relative one against the chat's folder. */
export interface WorkspacePort
{
  homeFolder(): Promise<string>;
  /** The same for every chat; the app empties it at start and every six hours. */
  scratchFolder(): Promise<string>;
  listFolder(path: string, options?: { readonly depth?: number; readonly pattern?: string; readonly limit?: number }): Promise<WorkspaceListing>;
  readWorkspaceText(path: string): Promise<WorkspaceTextFile>;
  readWorkspaceBytes(path: string): Promise<Uint8Array>;
  /** Windows and macOS. */
  readMedia(request: MediaReadRequest): Promise<MediaPart>;
  writeWorkspaceBytes(path: string, bytes: Uint8Array): Promise<number>;
  makeFolder(path: string): Promise<void>;
  movePath(from: string, to: string): Promise<void>;
  trashPath(path: string): Promise<void>;
  pathInfo(path: string): Promise<WorkspacePathInfo>;
  searchFiles(path: string, pattern: string, options?: { readonly glob?: string; readonly ignoreCase?: boolean; readonly limit?: number }): Promise<WorkspaceMatches>;
  /** PowerShell on Windows, sh elsewhere; `id` lets `cancelCommand` end it. */
  runCommand(request: { readonly id: string; readonly cwd: string; readonly command: string; readonly timeoutSeconds?: number }): Promise<WorkspaceRunResult>;
  cancelCommand(id: string): Promise<boolean>;
  /**
   * Its `runCommand` answers at once with what it wrote so far; `onEnded` hears when it is over. False when it already
   * ended.
   */
  detachCommand(id: string, jobId: string, onEnded: (end: WorkspaceJobEnd) => void): Promise<boolean>;
  /** Returns at once; `onEnded` hears when it is over. */
  startJob(request: { readonly id: string; readonly cwd: string; readonly command: string }, onEnded: (end: WorkspaceJobEnd) => void): Promise<void>;
  /** From byte offset `from`. */
  readJob(id: string, from: number): Promise<WorkspaceJobOutput>;
  /** With everything it started; false when it was not running. */
  stopJob(id: string): Promise<boolean>;
  /** Null when the user cancels. */
  pickFolder(): Promise<string | null>;
  openPath(path: string): Promise<void>;
  /** Outside the page's CORS rules. */
  webFetch(url: string, init?: { readonly method?: string; readonly headers?: Readonly<Record<string, string>>; readonly body?: string; readonly signal?: AbortSignal }): Promise<Response>;
  startLocalServer(
    request: { readonly id: string; readonly command: string; readonly args: readonly string[]; readonly env: Readonly<Record<string, string>>; readonly cwd: string | null },
    onEvent: (event: WorkspaceServerEvent) => void,
  ): Promise<void>;
  sendToLocalServer(id: string, line: string): Promise<void>;
  stopLocalServer(id: string): Promise<void>;
  /** PATH, or a `${DROPPY_DIR}` path beside Droppy; null for one not there. */
  findPrograms(names: readonly string[]): Promise<Readonly<Record<string, string | null>>>;
}
