import { SVG_LIMITS } from "@/Application/Security/Svg/Config/SvgLimits";

/** Shared by the sanitizer and the import planner. */
export class SvgIdValidator
{
  /** Non-empty, bounded, no whitespace or control characters, allowed charset. */
  static isValidId(value: string): boolean
  {
    if (value.length === 0 || value.length > SVG_LIMITS.maxIdLength) {
      return false;
    }

    return /^[A-Za-z0-9._:-]+$/.test(value) && !/\s/.test(value);
  }

  /** Alphanumeric start, then [A-Za-z0-9._-]. */
  static isValidManagedId(value: string): boolean
  {
    return (
      value.length > 0
      && value.length <= SVG_LIMITS.maxIdLength
      && /^[A-Za-z0-9]/.test(value)
      && /^[A-Za-z0-9._-]*$/.test(value)
    );
  }
}
