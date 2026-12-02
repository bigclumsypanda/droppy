import type { PathScopeKind } from "../Types/PathScopeKind";

export interface PathScope
{
  readonly kind: PathScopeKind;
  /** Canonical (symlink-resolved) when known. */
  readonly root: string;
}
