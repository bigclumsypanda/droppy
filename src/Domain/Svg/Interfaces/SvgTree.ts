import type { SvgElement } from "@/Domain/Svg/Interfaces/SvgElement";

export interface SvgTree
{
  readonly root: SvgElement;
  /** Preserved for byte-stability. */
  readonly trailing: string;
}
