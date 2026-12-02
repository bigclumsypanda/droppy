import type { KnockKey } from "../Types/KnockKey";

export type LauncherSummon = { readonly kind: "off" } | { readonly kind: "knock"; readonly key: KnockKey; readonly times: number } | { readonly kind: "shortcut"; readonly keys: string };
