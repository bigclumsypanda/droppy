/** Bounded; safe to persist. */
export interface ChatToolImagePreview
{
  readonly mediaType: "image/png" | "image/jpeg";
  readonly dataBase64: string;
  readonly width: number;
  readonly height: number;
  /** A layer id, a trace handle, or a file name with the magnified region. */
  readonly layerId: string;
}
