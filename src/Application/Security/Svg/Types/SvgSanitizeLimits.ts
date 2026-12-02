import type { SVG_LIMITS } from "@/Application/Security/Svg/Config/SvgLimits";

export type SvgSanitizeLimits = { [key in keyof typeof SVG_LIMITS]: number };
