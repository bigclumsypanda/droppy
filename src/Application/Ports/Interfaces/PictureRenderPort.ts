import type { RenderPngRequest } from "@/Application/Ports/Interfaces/RenderPngRequest";
import type { RenderPngResult } from "@/Application/Ports/Interfaces/RenderPngResult";

/** The SVG must already be sanitized. */
export interface PictureRenderPort
{
  renderPng(request: RenderPngRequest): Promise<RenderPngResult>;
}
