import type { LucideIcon } from "lucide-react";

export interface SupportPlatform
{
  readonly id: "tipeee" | "kofi" | "patreon";
  /** Shown as-is, never translated. */
  readonly name: string;
  /** Always https: the native opener refuses anything else. */
  readonly url: string;
  readonly icon: LucideIcon;
}
