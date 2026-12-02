import type { NormalizeContext } from "@/Application/Security/Svg/Interfaces/NormalizeContext";
import type { SvgSanitizeError } from "@/Application/Security/Svg/Interfaces/SvgSanitizeError";
import type { SvgSanitizeWarning } from "@/Application/Security/Svg/Interfaces/SvgSanitizeWarning";

export interface SvgIdNormalizeInput
{
  readonly value: string;
  readonly location: string;
  readonly elementName: string;
  readonly warnings: SvgSanitizeWarning[];
  readonly errors: SvgSanitizeError[];
  readonly context: NormalizeContext;
}
