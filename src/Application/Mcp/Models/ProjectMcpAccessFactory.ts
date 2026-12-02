import type { ProjectFileToolDependencies } from "@/Application/Agents/Interfaces/ProjectFileToolDependencies";
import type { McpProjectAccess } from "@/Application/Mcp/Interfaces/McpProjectAccess";
import { McpResultFileLibrary } from "@/Application/Mcp/Models/McpResultFileLibrary";
import { ProjectMcpImageSource } from "@/Application/Mcp/Models/ProjectMcpImageSource";
import { RenderFontSettings } from "@/Application/Pictures/Fonts/RenderFontSettings";
import type { PictureRenderPort } from "@/Application/Ports/Interfaces/PictureRenderPort";
import type { PictureTranscoder } from "@/Application/Projects/Files/Interfaces/PictureTranscoder";
import type { WorkspaceFileService } from "@/Application/Projects/Files/Models/WorkspaceFileService";

/** Null unless the call's project is the open one. */
export class ProjectMcpAccessFactory
{
  static create(input: {
    readonly projectId: string;
    readonly service: WorkspaceFileService | null;
    readonly files: ProjectFileToolDependencies | null;
    readonly transcoder: PictureTranscoder;
    readonly renderer: PictureRenderPort;
  }): McpProjectAccess | null
  {
    const { projectId, service, files } = input;

    if (service === null || files === null || service.currentProjectId() !== projectId) {
      return null;
    }

    return {
      files: new McpResultFileLibrary(service, projectId, input.transcoder),
      pictures: input.transcoder,
      images: new ProjectMcpImageSource({
        files: files.files,
        readBytes: files.readBytes,
        placeable: files.placeable,
        renderSvg: (svg, width, height) => ProjectMcpAccessFactory.renderSvg(input.renderer, svg, { width, height }),
      }),
    };
  }

  private static async renderSvg(renderer: PictureRenderPort, svg: string, size: { readonly width: number; readonly height: number }): Promise<Uint8Array>
  {
    const rendered = await renderer.renderPng({
      svg,
      sanitized: true,
      revision: 0,
      width: size.width,
      height: size.height,
      background: { kind: "transparent" },
      fonts: await RenderFontSettings.forMarkup(svg),
      purpose: "export",
    });

    return rendered.bytes;
  }
}
