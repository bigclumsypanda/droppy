/**
 * Some platforms do not expose a copied bitmap to `ClipboardEvent` (WebKitGTK on Linux/Wayland), so the composer
 * reads it natively and feeds the same attachment pipeline.
 */

export interface ClipboardImage
{
  readonly png: Uint8Array;
  readonly width: number;
  readonly height: number;
}
