import type { PathOperation } from "../Types/PathOperation";
import type { PathScopeKind } from "../Types/PathScopeKind";

export const PATH_SEPARATOR_PATTERN = /[\\/]/;

/**
 * Scope kinds and operations are cross-checked, not just containment-tested: an `appData` scope may back `appdata.*`
 * operations but never authorizes a `document.write`, and vice versa.
 */
export const ALLOWED_SCOPE_KINDS: Readonly<Record<PathOperation, ReadonlySet<PathScopeKind>>> = {
  "document.read": new Set(["userSelectedFile", "userSelectedDirectory", "projectRoot"]),
  "document.read_svg": new Set(["userSelectedFile", "userSelectedDirectory", "projectRoot"]),
  "document.write": new Set(["userSelectedFile", "userSelectedDirectory", "projectRoot"]),
  "document.reveal_in_folder": new Set([
    "userSelectedFile",
    "userSelectedDirectory",
    "projectRoot",
  ]),
  "appdata.read": new Set(["appData"]),
  "appdata.write": new Set(["appData"]),
  "cache.write": new Set(["appCache"]),
  "reference.read": new Set([
    "userSelectedFile",
    "userSelectedDirectory",
    "projectRoot",
    "appData",
  ]),
};
