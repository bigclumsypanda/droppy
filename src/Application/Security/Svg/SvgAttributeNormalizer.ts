import { ALLOWED_ATTRIBUTES, ALLOWED_DATA_ATTRIBUTES, URL_REFERENCE_ATTRIBUTES } from "@/Application/Security/Svg/Config/SvgAllowlists";
import type { NormalizeContext } from "@/Application/Security/Svg/Interfaces/NormalizeContext";
import type { SvgSanitizeError } from "@/Application/Security/Svg/Interfaces/SvgSanitizeError";
import type { SvgSanitizeWarning } from "@/Application/Security/Svg/Interfaces/SvgSanitizeWarning";
import { SvgCssSanitizer } from "@/Application/Security/Svg/SvgCssSanitizer";
import { SvgIdNormalizer } from "@/Application/Security/Svg/SvgIdNormalizer";
import { SvgReferencePolicy } from "@/Application/Security/Svg/SvgReferencePolicy";
import type { SvgSanitizeLimits } from "@/Application/Security/Svg/Types/SvgSanitizeLimits";

export class SvgAttributeNormalizer
{
  /** The generic cap would mutilate legitimate complex SVG or drop every embedded image. */
  private static valueCap(input: { readonly name: string; readonly value: string; readonly elementName: string; readonly limits: SvgSanitizeLimits }): number
  {
    const { name, value, elementName, limits } = input;
    const isHref = name === "href" || name === "xlink:href";

    if (name === "d" || name === "points") {
      return limits.maxPathDataLength;
    }

    if (isHref && elementName === "image" && SvgReferencePolicy.looksLikeEmbeddedRaster(value)) {
      return limits.maxEmbeddedRasterLength;
    }

    return limits.maxAttributeLength;
  }

  static normalizeAttribute(
    name: string,
    value: string,
    elementName: string,
    isRoot: boolean,
    limits: SvgSanitizeLimits,
    warnings: SvgSanitizeWarning[],
    errors: SvgSanitizeError[],
    context: NormalizeContext,
  ): [string, string] | undefined
  {
    const location = `attribute '${name}' on <${elementName}>`;

    if (/^on[a-z]+$/i.test(name)) {
      warnings.push({ code: "attribute.active", message: `removed event-handler ${location}` });

      return undefined;
    }

    if (value.length > SvgAttributeNormalizer.valueCap({ name, value, elementName, limits })) {
      warnings.push({ code: "attribute.removed", message: `removed ${location}: value too long` });

      return undefined;
    }

    // No active URL scheme anywhere, whatever the attribute.
    if (/javascript\s*:/i.test(value) || value.includes("\u0000")) {
      warnings.push({ code: "attribute.active", message: `removed ${location}: active value` });

      return undefined;
    }

    if (name.startsWith("data-")) {
      if (!ALLOWED_DATA_ATTRIBUTES.has(name)) {
        return undefined;
      }

      if (name === "data-droppy-id") {
        const managed = SvgIdNormalizer.managed({ value, location, elementName, warnings, errors, context });

        if (managed === undefined) {
          return undefined;
        }
      }

      return [name, value];
    }

    // Only on the root, only the two known namespaces.
    if (name === "xmlns" || name === "xmlns:xlink") {
      if (!isRoot) {
        warnings.push({ code: "namespace.rejected", message: `removed ${location}` });

        return undefined;
      }

      return [name, value];
    }

    if (!ALLOWED_ATTRIBUTES.has(name)) {
      return undefined;
    }

    if (name === "id") {
      return SvgIdNormalizer.plain({ value, location, elementName, warnings, errors, context });
    }

    if (name === "href" || name === "xlink:href") {
      if (SvgReferencePolicy.isSafeHref(value, elementName)) {
        // Canonical form: data: URIs carry no whitespace, since the native gate admits only the stripped alphabet.
        return [name, SvgReferencePolicy.normalizeHrefValue(value)];
      }

      warnings.push({
        code: "reference.external",
        message: `removed ${location}: only local '#ref' or embedded data:image allowed`,
      });

      return undefined;
    }

    if (URL_REFERENCE_ATTRIBUTES.has(name)) {
      const trimmed = value.trim();

      if (name === "fill" || name === "stroke") {
        // A color, a local paint-server reference, or a fallback color followed by one (`red url(#g)` is valid SVG paint).
        if (!trimmed.includes("url(") || SvgReferencePolicy.isLocalUrlRef(trimmed) || SvgReferencePolicy.isLocalPaintFallback(trimmed)) {
          return [name, value];
        }
      } else if (trimmed === "none" || SvgReferencePolicy.isLocalUrlRef(trimmed)) {
        return [name, value];
      }

      warnings.push({
        code: "reference.external",
        message: `removed ${location}: paint/filter references must be 'none' or url(#local)`,
      });

      return undefined;
    }

    if (name === "style") {
      const { css, dropped } = SvgCssSanitizer.sanitize(value, limits.maxCssValueLength);

      if (dropped > 0) {
        warnings.push({
          code: "css.removed",
          message: `removed ${dropped} unsafe declaration(s) from ${location}`,
        });
      }

      if (css.length === 0) {
        return undefined;
      }

      return [name, css];
    }

    // No other attribute may carry a non-local `url()`: `font-family="url(http://evil/font.woff)"` would let the preview
    // fetch a remote resource. Local `url(#id)` references are inert anywhere and stay allowed.
    if (SvgReferencePolicy.hasNonLocalUrl(value)) {
      warnings.push({
        code: "reference.external",
        message: `removed ${location}: url() must reference a local '#' fragment`,
      });

      return undefined;
    }

    return [name, value];
  }
}
