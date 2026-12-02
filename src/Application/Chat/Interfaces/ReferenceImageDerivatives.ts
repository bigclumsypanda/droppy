export interface ReferenceImageDerivatives
{
  readonly width: number;
  readonly height: number;
  /** Null when only the model input survived. */
  readonly thumbnailDataUrl: string | null;
  /** EXIF-free, orientation applied. */
  readonly modelDataUrl: string | null;
}
