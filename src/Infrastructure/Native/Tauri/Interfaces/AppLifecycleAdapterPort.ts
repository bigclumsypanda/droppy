import type { AppHealth } from "@/Application/Ports/Interfaces/AppHealth";
import type { AppMetadata } from "@/Application/Ports/Interfaces/AppMetadata";
import type { WindowCloseHandler } from "@/Application/Ports/Interfaces/WindowCloseHandler";
import type { ExternalOpenListener } from "@/Application/Ports/Types/ExternalOpenListener";

export interface AppLifecycleAdapterPort
{
  getAppMetadata(): Promise<AppMetadata>;
  getAppHealth(): Promise<AppHealth>;
  listenForExternalOpens(listener: ExternalOpenListener): Promise<() => void>;
  /**
   * `handler` runs with the close held open (a bounded autosave flush); the window closes once it settles or the
   * bound elapses.
   */
  listenForCloseRequested(handler: WindowCloseHandler): Promise<() => void>;
}
