import type { PlaceableFileSourcePreparer } from "@/Application/Projects/Files/Interfaces/PlaceableFileSourcePreparer";
import type { WorkspaceFile } from "@/Domain/Project/Interfaces/WorkspaceFile";

export interface ProjectMcpImageSourceDependencies
{
  readonly files: () => readonly WorkspaceFile[];
  readonly readBytes: (file: WorkspaceFile) => Promise<Uint8Array>;
  /** An SVG file through the sanitizer, with its intrinsic size. */
  readonly placeable: PlaceableFileSourcePreparer;
  /** Renders sanitized SVG markup to a PNG with a transparent background. */
  readonly renderSvg: (svg: string, width: number, height: number) => Promise<Uint8Array>;
}
