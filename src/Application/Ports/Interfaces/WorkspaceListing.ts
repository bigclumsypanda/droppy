/** Paths relative to the folder, with `/`. */
export interface WorkspaceListing
{
  readonly entries: readonly { readonly path: string; readonly kind: "file" | "dir"; readonly size: number; readonly modified: number | null }[];
  /** Stopped at its limit. */
  readonly truncated: boolean;
}
