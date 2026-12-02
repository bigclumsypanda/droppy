import { SecurityError } from "@/Application/Errors/SecurityError";
import { RENDER_ENGINE_COMPATIBILITY_KEY } from "@/Application/Ports/Config/RenderEngineCompatibilityKey";
import type { AppHealth } from "@/Application/Ports/Interfaces/AppHealth";
import type { AppMetadata } from "@/Application/Ports/Interfaces/AppMetadata";
import type { ClipboardImage } from "@/Application/Ports/Interfaces/ClipboardImage";
import type { ExternalOpenEvent } from "@/Application/Ports/Interfaces/ExternalOpenEvent";
import type { NativeBridge } from "@/Application/Ports/Interfaces/NativeBridge";
import type { PickedPath } from "@/Application/Ports/Interfaces/PickedPath";
import type { ProviderHttpResponse } from "@/Application/Ports/Interfaces/ProviderHttpResponse";
import type { WindowState } from "@/Application/Ports/Interfaces/WindowState";
import type { AppUpdateCheck } from "@/Application/Ports/Types/AppUpdateCheck";
import type { ExternalOpenListener } from "@/Application/Ports/Types/ExternalOpenListener";
import type { FileDropListener } from "@/Application/Ports/Types/FileDropListener";
import type { PathScope } from "@/Application/Security/Interfaces/PathScope";
import type { ProviderDestinationPolicy } from "@/Application/Security/Interfaces/ProviderDestinationPolicy";

import { DEFAULT_HEALTH, DEFAULT_METADATA } from "../Config/MockBridgeConfig";
import type { MockDatabaseEngine } from "../Interfaces/MockDatabaseEngine";
import type { MockNativeBridgeOptions } from "../Interfaces/MockNativeBridgeOptions";
import type { MockNativeBridgeTestHooks } from "../Interfaces/MockNativeBridgeTestHooks";
import type { MockProviderConfig } from "../Interfaces/MockProviderConfig";
import type { MockScopes } from "../Interfaces/MockScopes";
import { appDataMockMethods } from "../Mixins/AppDataMixins";
import { appLifecycleMockMethods } from "../Mixins/AppLifecycleMixins";
import { appUpdateMockMethods } from "../Mixins/AppUpdateMixins";
import { clipboardMockMethods } from "../Mixins/ClipboardMixins";
import { databaseMockMethods } from "../Mixins/DatabaseMixins";
import { desktopMockMethods } from "../Mixins/DesktopMixins";
import { fileDropMockMethods } from "../Mixins/FileDropMixins";
import { fileStoreMockMethods } from "../Mixins/FileStoreMixins";
import { launcherMockMethods } from "../Mixins/LauncherMixins";
import { oauthLoopbackMockMethods } from "../Mixins/OAuthLoopbackMixins";
import { overlayMockMethods } from "../Mixins/OverlayMixins";
import { pictureDownloadMockMethods } from "../Mixins/PictureDownloadMixins";
import { providerHttpMockMethods } from "../Mixins/ProviderHttpMixins";
import { rendererMockMethods } from "../Mixins/RendererMixins";
import { secureStorageMockMethods } from "../Mixins/SecureStorageMixins";
import { speechMockMethods } from "../Mixins/SpeechMixins";
import { startupMockMethods } from "../Mixins/StartupMixins";
import { systemAccessMockMethods } from "../Mixins/SystemAccessMixins";
import { systemNotificationMockMethods } from "../Mixins/SystemNotificationMixins";
import { whiteboardFrameMockMethods } from "../Mixins/WhiteboardFrameMixins";
import { windowControlsMockMethods } from "../Mixins/WindowControlsMixins";
import { workspaceMockMethods } from "../Mixins/WorkspaceMixins";

import { MockFileStore } from "./MockFileStore";

/**
 * A faithful simulation, not a stub that trusts the caller: file access goes through the same path policy as the
 * native `PathGuard`, provider requests through the same destination validator. Capabilities live in `Mixins/*`
 * mixed onto the prototype; they share one virtual file system, call log and fault switch, so those fields are not
 * `private`.
 */
// eslint-disable-next-line @typescript-eslint/no-unsafe-declaration-merging -- deliberate TS mixin pattern (see the `export interface MockNativeBridge` merge below): the class owns state/construction, the merged interface declares the type surface the prototype mixins install at module load, verified by the full test suite exercising every NativeBridge method through this class.
export class MockNativeBridge
{
  readonly engineCompatibilityKey = RENDER_ENGINE_COMPATIBILITY_KEY;
  /** Every method rejects with this error (simulates an IPC failure). */
  failWith: Error | undefined;

  /** Native method names invoked, in order. */
  readonly calls: string[] = [];

  readonly windowMaximizedListeners = new Set<(maximized: boolean) => void>();

  readonly windowFullscreenListeners = new Set<(fullscreen: boolean) => void>();

  readonly windowFocusedListeners = new Set<(focused: boolean) => void>();

  windowFullscreen = false;

  /** Announcements stay silent while it is focused. */
  windowFocused = true;
  windowOnScreen = true;

  windowMaximizable = false;

  windowResizable = true;

  /** null = user cancels. */
  nextOpenPick: PickedPath | null = null;

  /** null = user cancels. */
  nextSavePick: PickedPath | null = null;

  nextClipboardImage: ClipboardImage | null = null;
  nextClipboardText: string | null = null;

  /** null = up to date with `metadata.version`. */
  nextAppUpdateCheck: AppUpdateCheck | null = null;
  /** The real install restarts the app. */
  appUpdateInstalled = false;

  /** null = user cancels. */
  nextProjectPick: { readonly path: string } | null = null;

  /** Lower case, as the native library keeps them. */
  readonly libraryReservations = new Set<string>();

  readonly fileStore = new MockFileStore();

  readonly metadata: AppMetadata;
  readonly health: AppHealth;
  files: Record<string, string>;
  binaryFiles: Record<string, Uint8Array> = {};
  readonly scopes: MockScopes;
  readonly provider: {
    readonly response: ProviderHttpResponse;
    readonly policy: ProviderDestinationPolicy;
    readonly fetch?: MockProviderConfig["fetch"];
  };

  readonly userSelectedFiles: Set<string> = new Set();
  readonly providerCredentials = new Map<string, string>();
  readonly providerCredentialRevisions = new Map<string, number>();
  windowState: WindowState = { width: 960, height: 680, maximized: false };
  database: MockDatabaseEngine | null = null;
  readonly fileDropListeners = new Set<FileDropListener>();
  readonly externalOpenListeners = new Set<ExternalOpenListener>();
  readonly pendingExternalOpenEvents: ExternalOpenEvent[];
  readonly mockSymlinks = new Set<string>();
  readonly openedExternalUrls: string[] = [];
  nextOAuthCallbackUrl: string | null = null;

  constructor(options: MockNativeBridgeOptions = {})
  {
    this.metadata = options.metadata ?? DEFAULT_METADATA;
    this.health = options.health ?? DEFAULT_HEALTH;
    this.files = { ...(options.files ?? {}) };
    this.scopes = options.scopes ?? {};

    this.provider = {
      response: options.provider?.response ?? { status: 200, headers: {}, body: "{}" },
      policy: options.provider?.policy ?? {
        allowedOrigins: ["https://api.openai.com"],
        allowLocalInference: true,
      },
      fetch: options.provider?.fetch,
    };

    this.nextOpenPick = options.nextOpenPick ?? null;
    this.nextSavePick = options.nextSavePick ?? null;
    this.pendingExternalOpenEvents = [...(options.initialExternalOpenEvents ?? [])];
  }

  /**
   * Shared across document files and app data: a registered file must authorize later opens in the same session,
   * mirroring the native user-selected-file registration.
   */
  effectiveScopes(): PathScope[]
  {
    const scopes: PathScope[] = [];

    for (const root of this.userSelectedFiles) {
      scopes.push({ kind: "userSelectedFile", root });
    }

    for (const root of this.scopes.projectRoots ?? []) {
      scopes.push({ kind: "projectRoot", root });
    }

    if (this.scopes.appDataDir !== undefined) {
      scopes.push({ kind: "appData", root: this.scopes.appDataDir });
    }

    if (this.scopes.appCacheDir !== undefined) {
      scopes.push({ kind: "appCache", root: this.scopes.appCacheDir });
    }

    return scopes;
  }

  async ensureMockDatabase(): Promise<MockDatabaseEngine>
  {
    if (this.database === null) {
      await this.load();
    }

    const database = this.database;

    if (database === null) {
      throw SecurityError.nativeUnavailable("mock SQLite engine failed to open; run load() first");
    }

    return database;
  }
}

// eslint-disable-next-line @typescript-eslint/no-unsafe-declaration-merging -- see the class declaration above.
export interface MockNativeBridge extends NativeBridge, MockNativeBridgeTestHooks
{}

Object.assign(
  MockNativeBridge.prototype,
  appLifecycleMockMethods,
  appUpdateMockMethods,
  clipboardMockMethods,
  fileStoreMockMethods,
  speechMockMethods,
  whiteboardFrameMockMethods,
  appDataMockMethods,
  databaseMockMethods,
  secureStorageMockMethods,
  providerHttpMockMethods,
  pictureDownloadMockMethods,
  oauthLoopbackMockMethods,
  windowControlsMockMethods,
  rendererMockMethods,
  fileDropMockMethods,
  workspaceMockMethods,
  systemNotificationMockMethods,
  desktopMockMethods,
  overlayMockMethods,
  launcherMockMethods,
  startupMockMethods,
  systemAccessMockMethods,
);

/**
 * The declaration-merged interface above is an assertion, not a check: this fails the build if a mixin drops or
 * renames a member the port requires. Non-method members (`engineCompatibilityKey`) live on the class.
 */
type MockBridgeMixinMethods =
  & typeof appLifecycleMockMethods
  & typeof appUpdateMockMethods
  & typeof clipboardMockMethods
  & typeof fileStoreMockMethods
  & typeof speechMockMethods
  & typeof whiteboardFrameMockMethods
  & typeof appDataMockMethods
  & typeof databaseMockMethods
  & typeof secureStorageMockMethods
  & typeof providerHttpMockMethods
  & typeof pictureDownloadMockMethods
  & typeof oauthLoopbackMockMethods
  & typeof windowControlsMockMethods
  & typeof rendererMockMethods
  & typeof fileDropMockMethods
  & typeof workspaceMockMethods
  & typeof systemNotificationMockMethods
  & typeof desktopMockMethods
  & typeof overlayMockMethods
  & typeof launcherMockMethods
  & typeof startupMockMethods
  & typeof systemAccessMockMethods;

type NativeBridgeMethodName = {
  [K in keyof NativeBridge]-?: NativeBridge[K] extends (...args: never[]) => unknown ? K : never;
}[keyof NativeBridge];

type MissingMockBridgeMethods = Exclude<NativeBridgeMethodName, keyof MockBridgeMixinMethods>;
type AssertMockBridgeComplete = MissingMockBridgeMethods extends never ? true
  : MissingMockBridgeMethods;
const mockBridgeCompleteness: AssertMockBridgeComplete = true;
void mockBridgeCompleteness;
