import type { MagnifierSource } from "../Types/MagnifierSource";
import type { MagnifiedPicture } from "./MagnifiedPicture";
import type { MagnifierRequest } from "./MagnifierRequest";

/**
 * Draws from the original rather than the reduced copy a model usually gets. Drawing needs the browser, so the view
 * layer supplies it.
 */
export interface PictureMagnifier
{
  /** @throws {Error} With a message for the model (a region outside the picture, an unreadable file). */
  magnify(source: MagnifierSource, request: MagnifierRequest): Promise<MagnifiedPicture>;
}
