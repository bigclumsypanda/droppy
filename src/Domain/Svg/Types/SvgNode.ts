import type { SvgComment } from "@/Domain/Svg/Interfaces/SvgComment";
import type { SvgElement } from "@/Domain/Svg/Interfaces/SvgElement";
import type { SvgText } from "@/Domain/Svg/Interfaces/SvgText";

export type SvgNode = SvgElement | SvgText | SvgComment;
