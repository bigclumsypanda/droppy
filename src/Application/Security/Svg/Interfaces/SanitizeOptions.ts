import type { SvgSanitizeLimits } from "@/Application/Security/Svg/Types/SvgSanitizeLimits";

export interface SanitizeOptions
{
  /** A subtree fragment (AI replacement/import). */
  readonly fragment?: boolean;
  readonly limits?: Partial<SvgSanitizeLimits>;
}
