/** Paths relative to the searched folder. */
export interface WorkspaceMatches
{
  readonly matches: readonly { readonly path: string; readonly line: number; readonly text: string }[];
  readonly truncated: boolean;
}
