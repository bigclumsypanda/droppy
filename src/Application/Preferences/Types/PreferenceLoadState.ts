import type { AppPreferenceValue } from "../Interfaces/AppPreferenceValue";

/** `value` is present only for `ok`. */
export type PreferenceLoadState = { readonly status: "ok"; readonly value: AppPreferenceValue } | { readonly status: "missing" | "unusable" | "unavailable"; readonly value: null };
