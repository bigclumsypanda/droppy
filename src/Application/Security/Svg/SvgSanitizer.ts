import DOMPurify from "dompurify";

import { ALLOWED_ATTRIBUTES, ALLOWED_ELEMENTS } from "@/Application/Security/Svg/Config/SvgAllowlists";
import { SVG_LIMITS } from "@/Application/Security/Svg/Config/SvgLimits";
import { SVG_NAMESPACE, XLINK_NAMESPACE } from "@/Application/Security/Svg/Config/SvgNamespaces";
import type { NormalizeContext } from "@/Application/Security/Svg/Interfaces/NormalizeContext";
import type { SanitizedSvg } from "@/Application/Security/Svg/Interfaces/SanitizedSvg";
import type { SanitizeOptions } from "@/Application/Security/Svg/Interfaces/SanitizeOptions";
import type { SvgSanitizeError } from "@/Application/Security/Svg/Interfaces/SvgSanitizeError";
import type { SvgSanitizeWarning } from "@/Application/Security/Svg/Interfaces/SvgSanitizeWarning";
import { SanitizerUnavailableError } from "@/Application/Security/Svg/SanitizerUnavailableError";
import { SvgElementNormalizer } from "@/Application/Security/Svg/SvgElementNormalizer";
import { SvgPreScanner } from "@/Application/Security/Svg/SvgPreScanner";
import { ElementIdCollector } from "@/Domain/Svg/Models/ElementIdCollector";
import { SvgSerializer } from "@/Domain/Svg/Models/SvgSerializer";
import { SvgTreeParser } from "@/Domain/Svg/Models/SvgTreeParser";

/**
 * The single trusted ingestion path, with no bypasses: plain-SVG import, a saved SVG file (via the native gate) and every
 * AI-created subtree, sanitized after composition and before commit.
 * Pipeline:
 *   1. pre-parse bounds on the raw input;
 *   2. DOMPurify in XML mode with Droppy's allowlists (`DOMPurify.removed` is never a security decision);
 *   3. a second validator: allowlists, active content (`on*`, `javascript:`, `foreignObject`, animation, stylesheets),
 *      CSS policy, URL/reference policy, namespaces, id/ref normalization, `data-droppy-*` per the document schema;
 *   4. canonical re-serialization.
 */
export class SvgSanitizer
{
  static sanitize(input: string, options: SanitizeOptions = {}): SanitizedSvg
  {
    if (typeof window === "undefined" || typeof document === "undefined") {
      throw new SanitizerUnavailableError();
    }

    const limits = { ...SVG_LIMITS, ...options.limits };

    // Measured in UTF-8 bytes, not UTF-16 code units, so non-ASCII input cannot bypass the limit.
    const inputBytes = new TextEncoder().encode(input).length;

    if (inputBytes > limits.maxInputBytes) {
      return SvgSanitizer.fatal(`input exceeds the ${limits.maxInputBytes} byte limit`);
    }

    const pre = SvgPreScanner.scanBounds(input, limits);

    if (pre.error !== undefined) {
      return SvgSanitizer.fatal(pre.error);
    }

    // An XML prolog confuses XML-mode parsing in some environments (jsdom reduces such a document to nothing), wiping every
    // canonical SVG this app writes. The serializer re-emits the prolog.
    const withoutProlog = input.replace(/^\s*<\?xml\s[^>]*\?>\s*/, "");

    // KEEP_CONTENT is true: with false, XML mode also drops the text nodes of allowed elements (<text>/<tspan>); kept
    // content of removed elements is filtered by the second validator. Fragments are wrapped in an <svg> root for the parser
    // and unwrapped by the second validator.
    const rawActiveWarnings = SvgPreScanner.collectRawActiveWarnings(input);
    const purifyInput = options.fragment ? `<svg xmlns="${SVG_NAMESPACE}">${withoutProlog}</svg>` : withoutProlog;

    const sanitizedByPurify = DOMPurify.sanitize(purifyInput, {
      ALLOWED_TAGS: [...ALLOWED_ELEMENTS],
      ALLOWED_ATTR: [...ALLOWED_ATTRIBUTES],
      // DOMPurify v3 selects XML mode through the media type; there is no XML_MODE key.
      PARSER_MEDIA_TYPE: "application/xhtml+xml",
      NAMESPACE: SVG_NAMESPACE,
      ALLOWED_NAMESPACES: [SVG_NAMESPACE, XLINK_NAMESPACE],
      KEEP_CONTENT: true,
      ALLOW_DATA_ATTR: true, // data-droppy-* survives; the validator filters the rest
      ALLOW_ARIA_ATTR: false,
      ALLOW_UNKNOWN_PROTOCOLS: false,
      WHOLE_DOCUMENT: false,
    });

    const wrapped = sanitizedByPurify;

    // All-hostile input may reduce to nothing: a valid inert outcome.
    if (wrapped.trim().length === 0) {
      return SvgSanitizer.inertEmptyResult(options.fragment ?? false, rawActiveWarnings);
    }

    let tree;

    try {
      tree = SvgTreeParser.parse(wrapped, { maxDepth: limits.maxDepth, maxNodes: limits.maxElements });
    } catch (error) {
      return SvgSanitizer.fatal(`sanitized SVG is not well-formed: ${SvgSanitizer.messageOf(error)}`);
    }

    const warnings = [...rawActiveWarnings];
    const errors: SvgSanitizeError[] = [];

    const context: NormalizeContext = {
      ids: new Map(),
      managedIds: new Map(),
      reserved: new Set([...ElementIdCollector.collectAllElementIds(tree), ...ElementIdCollector.collectAllManagedIds(tree)]),
    };

    const normalizedRoot = SvgElementNormalizer.normalizeElement(tree.root, true, limits, warnings, errors, context);

    if (normalizedRoot === null) {
      return SvgSanitizer.inertEmptyResult(options.fragment ?? false, rawActiveWarnings);
    }

    const normalizedTree = { root: normalizedRoot, trailing: tree.trailing };
    const ids = SvgElementNormalizer.collectIds(normalizedTree);
    SvgElementNormalizer.validateReferences(normalizedTree, ids, warnings);

    const svg = (options.fragment ?? false) ? normalizedRoot.children.map((child) => SvgSerializer.serializeNode(child)).join("") : SvgSerializer.serialize(normalizedTree);

    return { svg, warnings, errors };
  }

  private static inertEmptyResult(fragment: boolean, warnings: SvgSanitizeWarning[]): SanitizedSvg
  {
    if (fragment) {
      return { svg: "", warnings, errors: [] };
    }

    return { svg: `<svg xmlns="${SVG_NAMESPACE}"/>`, warnings, errors: [] };
  }

  private static fatal(message: string): SanitizedSvg
  {
    return { svg: "", warnings: [], errors: [{ message }] };
  }

  private static messageOf(error: unknown): string
  {
    return error instanceof Error ? error.message : String(error);
  }
}
