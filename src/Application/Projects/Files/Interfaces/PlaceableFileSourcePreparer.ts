import type { PlaceableImageSource } from "@/Application/Agents/Types/PlaceableImageSource";
import type { WorkspaceFile } from "@/Domain/Project/Interfaces/WorkspaceFile";

/** Re-encoding needs the browser, so the view layer supplies it. */
export interface PlaceableFileSourcePreparer
{
  /** @throws {Error} When the file cannot become a layer. */
  preparePlaceable(file: WorkspaceFile, bytes: Uint8Array): Promise<PlaceableImageSource>;
}
