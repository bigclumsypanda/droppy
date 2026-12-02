import type { DroppyToolInput } from "./DroppyToolInput";

export type DroppyToolValidation = { readonly ok: true; readonly value: DroppyToolInput } | { readonly ok: false; readonly reason: string };
