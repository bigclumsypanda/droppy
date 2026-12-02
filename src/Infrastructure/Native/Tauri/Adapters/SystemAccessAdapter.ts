import { invoke } from "@tauri-apps/api/core";

import { NativeErrorMapper } from "@/Application/Errors/NativeErrorMapper";
import type { SystemAccessPort } from "@/Application/Ports/Interfaces/SystemAccessPort";
import type { SystemAccessState } from "@/Application/Ports/Interfaces/SystemAccessState";

export class SystemAccessAdapter
{
  static create(): SystemAccessPort
  {
    return {
      listSystemAccess: () => SystemAccessAdapter.call<readonly SystemAccessState[]>("permissions.list", {}),
      askSystemAccess: (access) => SystemAccessAdapter.call<undefined>("permissions.ask", { access }),
      restartForSystemAccess: () => SystemAccessAdapter.call<undefined>("permissions.restart", {}),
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
