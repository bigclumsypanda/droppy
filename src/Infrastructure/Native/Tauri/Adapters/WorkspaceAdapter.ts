import { Channel, invoke } from "@tauri-apps/api/core";
import { fetch as tauriFetch } from "@tauri-apps/plugin-http";

import { NativeErrorMapper } from "@/Application/Errors/NativeErrorMapper";
import type { WorkspaceJobEnd } from "@/Application/Ports/Interfaces/WorkspaceJobEnd";
import type { WorkspacePort } from "@/Application/Ports/Interfaces/WorkspacePort";
import type { WorkspaceServerEvent } from "@/Application/Ports/Types/WorkspaceServerEvent";

import { BinaryPayload } from "../Models/BinaryPayload";

export class WorkspaceAdapter
{
  static create(): WorkspacePort
  {
    return {
      homeFolder: () => WorkspaceAdapter.call("workspace.home", {}),
      scratchFolder: () => WorkspaceAdapter.call("workspace.scratch", {}),
      listFolder: (path, options = {}) => WorkspaceAdapter.call("workspace.list", { request: { path, ...options } }),
      readWorkspaceText: (path) => WorkspaceAdapter.call("workspace.read_text", { request: { path } }),
      readWorkspaceBytes: async (path) => new Uint8Array(await WorkspaceAdapter.call<ArrayBuffer>("workspace.read_bytes", { request: { path } })),
      readMedia: (request) => WorkspaceAdapter.call("media.read", { request }),
      writeWorkspaceBytes: async (path, bytes) => {
        try {
          return await invoke<number>("workspace.write_bytes", bytes, { headers: { "x-path": BinaryPayload.toBase64(new TextEncoder().encode(path)) } });
        } catch (error) {
          throw NativeErrorMapper.fromPayload(error);
        }
      },
      makeFolder: (path) => WorkspaceAdapter.call("workspace.make_folder", { request: { path } }),
      movePath: (from, to) => WorkspaceAdapter.call("workspace.move", { request: { from, to } }),
      trashPath: (path) => WorkspaceAdapter.call("workspace.trash", { request: { path } }),
      pathInfo: (path) => WorkspaceAdapter.call("workspace.info", { request: { path } }),
      searchFiles: (path, pattern, options = {}) => WorkspaceAdapter.call("workspace.search", { request: { path, pattern, ...options } }),
      runCommand: (request) => WorkspaceAdapter.call("workspace.run", { request }),
      cancelCommand: (id) => WorkspaceAdapter.call("workspace.cancel_run", { request: { id } }),
      detachCommand: async (id, jobId, onEnded) => {
        const ended = new Channel<WorkspaceJobEnd>();
        ended.onmessage = onEnded;

        return WorkspaceAdapter.call("workspace.detach_run", { request: { id, job: jobId }, ended });
      },
      pickFolder: () => WorkspaceAdapter.call("workspace.pick_folder", {}),
      openPath: (path) => WorkspaceAdapter.call("workspace.open", { request: { path } }),
      webFetch: (url, init = {}) =>
        tauriFetch(url, {
          method: init.method ?? "GET",
          ...(init.headers === undefined ? {} : { headers: init.headers }),
          ...(init.body === undefined ? {} : { body: init.body }),
          ...(init.signal === undefined ? {} : { signal: init.signal }),
        }),
      startJob: async (request, onEnded) => {
        const ended = new Channel<WorkspaceJobEnd>();
        ended.onmessage = onEnded;
        await WorkspaceAdapter.call("workspace.job_start", { request, ended });
      },
      readJob: (id, from) => WorkspaceAdapter.call("workspace.job_read", { request: { id, from } }),
      stopJob: (id) => WorkspaceAdapter.call("workspace.job_stop", { request: { id } }),
      startLocalServer: async (request, onEvent) => {
        const events = new Channel<WorkspaceServerEvent>();
        events.onmessage = onEvent;
        await WorkspaceAdapter.call("mcp_stdio.start", { request: { ...request, args: [...request.args] }, events });
      },
      sendToLocalServer: (id, line) => WorkspaceAdapter.call("mcp_stdio.send", { request: { id, line } }),
      stopLocalServer: (id) => WorkspaceAdapter.call("mcp_stdio.stop", { request: { id } }),
      findPrograms: (names) => WorkspaceAdapter.call("programs.find", { names }),
    };
  }

  private static async call<T>(command: string, args: Record<string, unknown>): Promise<T>
  {
    try {
      return await invoke<T>(command, args);
    } catch (error) {
      throw NativeErrorMapper.fromPayload(error);
    }
  }
}
