import type { SvgSanitizeWarningCode } from "@/Application/Security/Svg/Types/SvgSanitizeWarningCode";

export interface SvgSanitizeWarning
{
  readonly code: SvgSanitizeWarningCode;
  readonly message: string;
}
