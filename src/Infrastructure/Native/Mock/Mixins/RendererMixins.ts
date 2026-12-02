import { RENDER_ENGINE_COMPATIBILITY_KEY } from "@/Application/Ports/Config/RenderEngineCompatibilityKey";
import type { RenderPngRequest } from "@/Application/Ports/Interfaces/RenderPngRequest";
import type { RenderPngResult } from "@/Application/Ports/Interfaces/RenderPngResult";
import { RenderError } from "@/Application/Ports/Models/RenderError";
import type { MockNativeBridge } from "../Models/MockNativeBridge";

/** Deterministic placeholder bytes; the Tauri adapter returns real resvg PNG bytes. */
export const rendererMockMethods = {
  renderPng(this: MockNativeBridge, request: RenderPngRequest): Promise<RenderPngResult>
  {
    this.calls.push("renderPng");

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    if (request.signal?.aborted === true) {
      return Promise.reject(new RenderError("cancelled", "render request was cancelled"));
    }

    if (request.sanitized !== true) {
      return Promise.reject(new RenderError("input_not_sanitized", "native rendering accepts only sanitized SVG"));
    }

    const width = request.width ?? 1;
    const height = request.height ?? 1;

    return Promise.resolve({
      bytes: new Uint8Array([137, 80, 78, 71]),
      width,
      height,
      revision: request.revision ?? 0,
      engineCompatibilityKey: RENDER_ENGINE_COMPATIBILITY_KEY,
      warnings: [],
    });
  },
};
