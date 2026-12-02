import type { NativeBridge } from "@/Application/Ports/Interfaces/NativeBridge";

import { AppDataAdapter } from "../Adapters/AppDataAdapter";
import { AppLifecycleAdapter } from "../Adapters/AppLifecycleAdapter";
import { AppUpdateAdapter } from "../Adapters/AppUpdateAdapter";
import { ChatAttachmentFilesAdapter } from "../Adapters/ChatAttachmentFilesAdapter";
import { ClipboardAdapter } from "../Adapters/ClipboardAdapter";
import { DatabaseAdapter } from "../Adapters/DatabaseAdapter";
import { DesktopAdapter } from "../Adapters/DesktopAdapter";
import { FileDropAdapter } from "../Adapters/FileDropAdapter";
import { FileStoreAdapter } from "../Adapters/FileStoreAdapter";
import { LauncherAdapter } from "../Adapters/LauncherAdapter";
import { OAuthLoopbackAdapter } from "../Adapters/OAuthLoopbackAdapter";
import { OverlayAdapter } from "../Adapters/OverlayAdapter";
import { PictureDownloadAdapter } from "../Adapters/PictureDownloadAdapter";
import { ProviderHttpAdapter } from "../Adapters/ProviderHttpAdapter";
import { RenderingAdapter } from "../Adapters/RenderingAdapter";
import { SecureStorageAdapter } from "../Adapters/SecureStorageAdapter";
import { SpeechAdapter } from "../Adapters/SpeechAdapter";
import { StartupAdapter } from "../Adapters/StartupAdapter";
import { SystemAccessAdapter } from "../Adapters/SystemAccessAdapter";
import { SystemNotificationAdapter } from "../Adapters/SystemNotificationAdapter";
import { WhiteboardFrameAdapter } from "../Adapters/WhiteboardFrameAdapter";
import { WindowControlsAdapter } from "../Adapters/WindowControlsAdapter";
import { WorkspaceAdapter } from "../Adapters/WorkspaceAdapter";

/** The only frontend module allowed to import `@tauri-apps/*` (through the adapters it wires): no `invoke` elsewhere. */
export class TauriNativeBridgeFactory
{
  static create(): NativeBridge
  {
    return {
      ...AppLifecycleAdapter.create(),
      ...AppUpdateAdapter.create(),
      ...ClipboardAdapter.create(),
      ...ChatAttachmentFilesAdapter.create(),
      ...FileDropAdapter.create(),
      ...OAuthLoopbackAdapter.create(),
      ...FileStoreAdapter.create(),
      ...SpeechAdapter.create(),
      ...WhiteboardFrameAdapter.create(),
      ...AppDataAdapter.create(),
      ...DatabaseAdapter.create(),
      ...SecureStorageAdapter.create(),
      ...ProviderHttpAdapter.create(),
      ...PictureDownloadAdapter.create(),
      ...WindowControlsAdapter.create(),
      ...RenderingAdapter.create(),
      ...WorkspaceAdapter.create(),
      ...SystemNotificationAdapter.create(),
      ...DesktopAdapter.create(),
      ...OverlayAdapter.create(),
      ...LauncherAdapter.create(),
      ...StartupAdapter.create(),
      ...SystemAccessAdapter.create(),
    };
  }
}
