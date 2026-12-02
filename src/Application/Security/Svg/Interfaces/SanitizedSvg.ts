import type { SvgSanitizeError } from "@/Application/Security/Svg/Interfaces/SvgSanitizeError";
import type { SvgSanitizeWarning } from "@/Application/Security/Svg/Interfaces/SvgSanitizeWarning";

export interface SanitizedSvg
{
  /** Empty for an all-removed fragment. */
  readonly svg: string;
  readonly warnings: readonly SvgSanitizeWarning[];
  /** Non-empty: the input was rejected; never commit it. */
  readonly errors: readonly SvgSanitizeError[];
}
