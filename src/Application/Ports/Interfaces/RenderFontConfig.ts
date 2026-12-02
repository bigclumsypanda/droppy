export interface RenderFontConfig
{
  /** Explicit because system fonts are not portable fidelity. */
  readonly loadSystemFonts?: boolean;
  /** Already validated; the renderer never fetches fonts. */
  readonly bundledFonts?: readonly Uint8Array[];
  /** For thumbnail caching. */
  readonly cacheKey?: string;
}
