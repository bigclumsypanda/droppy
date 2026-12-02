import type { AppDataPort } from "@/Application/Ports/Interfaces/AppDataPort";
import type { AppHealth } from "@/Application/Ports/Interfaces/AppHealth";
import type { AppMetadata } from "@/Application/Ports/Interfaces/AppMetadata";
import type { AppUpdatePort } from "@/Application/Ports/Interfaces/AppUpdatePort";
import type { ChatAttachmentFileData } from "@/Application/Ports/Interfaces/ChatAttachmentFileData";
import type { ClipboardPort } from "@/Application/Ports/Interfaces/ClipboardPort";
import type { ComputerSoundPort } from "@/Application/Ports/Interfaces/ComputerSoundPort";
import type { DatabasePort } from "@/Application/Ports/Interfaces/DatabasePort";
import type { DesktopPort } from "@/Application/Ports/Interfaces/DesktopPort";
import type { FileStorePort } from "@/Application/Ports/Interfaces/FileStorePort";
import type { LauncherPort } from "@/Application/Ports/Interfaces/LauncherPort";
import type { OAuthLoopbackPort } from "@/Application/Ports/Interfaces/OAuthLoopbackPort";
import type { OverlayPort } from "@/Application/Ports/Interfaces/OverlayPort";
import type { PictureDownloadPort } from "@/Application/Ports/Interfaces/PictureDownloadPort";
import type { PictureRenderPort } from "@/Application/Ports/Interfaces/PictureRenderPort";
import type { ProviderCredentialStorePort } from "@/Application/Ports/Interfaces/ProviderCredentialStorePort";
import type { ProviderHttpPort } from "@/Application/Ports/Interfaces/ProviderHttpPort";
import type { SpeechPort } from "@/Application/Ports/Interfaces/SpeechPort";
import type { StartupPort } from "@/Application/Ports/Interfaces/StartupPort";
import type { SystemAccessPort } from "@/Application/Ports/Interfaces/SystemAccessPort";
import type { SystemNotificationPort } from "@/Application/Ports/Interfaces/SystemNotificationPort";
import type { WhiteboardFramePort } from "@/Application/Ports/Interfaces/WhiteboardFramePort";
import type { WindowCloseHandler } from "@/Application/Ports/Interfaces/WindowCloseHandler";
import type { WindowControlsPort } from "@/Application/Ports/Interfaces/WindowControlsPort";
import type { WorkspacePort } from "@/Application/Ports/Interfaces/WorkspacePort";
import type { ExternalOpenListener } from "@/Application/Ports/Types/ExternalOpenListener";
import type { FileDropListener } from "@/Application/Ports/Types/FileDropListener";

/** The single typed boundary to the native runtime: components and services never call `invoke` directly. */
export interface NativeBridge
  extends
    AppDataPort,
    AppUpdatePort,
    ClipboardPort,
    ComputerSoundPort,
    DatabasePort,
    DesktopPort,
    FileStorePort,
    LauncherPort,
    OAuthLoopbackPort,
    OverlayPort,
    ProviderHttpPort,
    PictureDownloadPort,
    PictureRenderPort,
    ProviderCredentialStorePort,
    SpeechPort,
    WhiteboardFramePort,
    StartupPort,
    SystemAccessPort,
    SystemNotificationPort,
    WindowControlsPort,
    WorkspacePort
{
  getAppMetadata(): Promise<AppMetadata>;
  getAppHealth(): Promise<AppHealth>;
  /** Null when the user cancelled. */
  pickChatAttachments?(): Promise<readonly ChatAttachmentFileData[] | null>;
  /** A path from the system's native file-drop event. */
  readDroppedChatAttachment?(path: string): Promise<ChatAttachmentFileData>;
  /** When the runtime supports them. */
  listenForFileDrops?(listener: FileDropListener): Promise<() => void>;
  /** OS file-association and single-instance opens. */
  listenForExternalOpens?(listener: ExternalOpenListener): Promise<() => void>;
  /** The handler may keep the window open. */
  listenForCloseRequested?(handler: WindowCloseHandler): Promise<() => void>;
}
