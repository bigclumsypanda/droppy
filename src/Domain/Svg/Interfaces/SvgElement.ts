import type { SvgComment } from "@/Domain/Svg/Interfaces/SvgComment";
import type { SvgText } from "@/Domain/Svg/Interfaces/SvgText";

export interface SvgElement
{
  readonly kind: "element";
  readonly name: string;
  readonly attrs: readonly (readonly [string, string])[];
  readonly children: readonly (SvgElement | SvgText | SvgComment)[];
}
