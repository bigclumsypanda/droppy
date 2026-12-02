import type { PictureMagnifier } from "@/Application/Chat/Interfaces/PictureMagnifier";
import type { StagedProjectFile } from "@/Application/Ports/Interfaces/StagedProjectFile";
import type { PictureDownloadCall } from "@/Application/Projects/Files/Interfaces/PictureDownloadCall";
import type { PlaceableFileSourcePreparer } from "@/Application/Projects/Files/Interfaces/PlaceableFileSourcePreparer";
import type { WorkspaceFileReader } from "@/Application/Projects/Files/Models/WorkspaceFileReader";
import type { WorkspaceFile } from "@/Domain/Project/Interfaces/WorkspaceFile";

export interface ProjectFileToolDependencies
{
  /** Read live: files added mid-run are there. */
  readonly files: () => readonly WorkspaceFile[];
  readonly reader: Pick<WorkspaceFileReader, "read" | "magnify">;
  /** Draws a part of a picture large (`region` of the picture reading tools). */
  readonly magnifier: PictureMagnifier;
  readonly readBytes: (file: WorkspaceFile) => Promise<Uint8Array>;
  /** SVG through the sanitizer, with its intrinsic size. */
  readonly placeable: PlaceableFileSourcePreparer;
  /** @throws {Error} With a message for the model. */
  readonly saveImageFromUrl: (url: string, name: string | null, call: PictureDownloadCall) => Promise<WorkspaceFile>;
  /** Stages bytes without adding them to the library. */
  readonly stageBytes: (name: string, bytes: Uint8Array) => Promise<StagedProjectFile>;
  /** Converted like `saveImageFromUrl` but not added. @throws {Error} With a message for the model. */
  readonly fetchPicture: (url: string, name: string | null, call: PictureDownloadCall) => Promise<{ readonly name: string; readonly bytes: Uint8Array }>;
}
