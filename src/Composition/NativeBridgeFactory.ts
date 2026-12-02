import type { NativeBridge } from "@/Application/Ports/Interfaces/NativeBridge";
import { NativeRuntimeDetector } from "@/Composition/NativeRuntimeDetector";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";
import { TauriNativeBridgeFactory } from "@/Infrastructure/Native/Tauri/Runtime/TauriNativeBridgeFactory";

/** The Tauri adapter inside the webview; the in-memory mock in a plain browser (`vite dev:web`) and in tests. */
export class NativeBridgeFactory
{
  static create(): NativeBridge
  {
    if (NativeRuntimeDetector.isTauriWebview()) {
      return TauriNativeBridgeFactory.create();
    }

    return new MockNativeBridge();
  }
}
