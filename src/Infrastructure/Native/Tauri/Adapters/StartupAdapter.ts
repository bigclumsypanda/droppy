import { invoke } from "@tauri-apps/api/core";

import { NativeErrorMapper } from "@/Application/Errors/NativeErrorMapper";
import type { StartupPort } from "@/Application/Ports/Interfaces/StartupPort";
import type { StartupSetting } from "@/Application/Ports/Interfaces/StartupSetting";

export class StartupAdapter
{
  static create(): StartupPort
  {
    return {
      readStartup: () => StartupAdapter.call<StartupSetting>("startup.read", {}),
      writeStartup: (setting) => StartupAdapter.call<StartupSetting>("startup.write", { request: setting }),
      launchedHidden: async () => (await StartupAdapter.call<{ readonly hidden: boolean }>("startup.launch", {})).hidden,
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
