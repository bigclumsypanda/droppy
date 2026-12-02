import type { PreparedVectorFile } from "./PreparedVectorFile";

/** Rendering needs the browser (bundled fonts, canvas), so the view layer supplies it. */
export interface VectorFilePreparer
{
  /** @throws {Error} When the file is not a usable SVG. */
  prepareVector(name: string, bytes: Uint8Array): Promise<PreparedVectorFile>;
}
