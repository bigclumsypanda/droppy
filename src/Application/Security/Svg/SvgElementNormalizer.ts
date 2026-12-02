import { ALLOWED_ELEMENTS, FORBIDDEN_ACTIVE_ELEMENTS } from "@/Application/Security/Svg/Config/SvgAllowlists";
import { SVG_NAMESPACE, XLINK_NAMESPACE } from "@/Application/Security/Svg/Config/SvgNamespaces";
import type { NormalizeContext } from "@/Application/Security/Svg/Interfaces/NormalizeContext";
import type { SvgSanitizeError } from "@/Application/Security/Svg/Interfaces/SvgSanitizeError";
import type { SvgSanitizeWarning } from "@/Application/Security/Svg/Interfaces/SvgSanitizeWarning";
import { SvgAttributeNormalizer } from "@/Application/Security/Svg/SvgAttributeNormalizer";
import { SvgReferencePolicy } from "@/Application/Security/Svg/SvgReferencePolicy";
import type { SvgSanitizeLimits } from "@/Application/Security/Svg/Types/SvgSanitizeLimits";
import type { SvgElement } from "@/Domain/Svg/Interfaces/SvgElement";
import type { SvgNode } from "@/Domain/Svg/Types/SvgNode";

export class SvgElementNormalizer
{
  /** Their text content is kept verbatim. */
  private static readonly TEXT_CAPABLE_ELEMENTS: ReadonlySet<string> = new Set([
    "text",
    "tspan",
    "textPath",
    "title",
    "desc",
  ]);

  static normalizeElement(element: SvgElement, isRoot: boolean, limits: SvgSanitizeLimits, warnings: SvgSanitizeWarning[], errors: SvgSanitizeError[], context: NormalizeContext): SvgElement | null
  {
    const location = `<${element.name}>`;

    if (!ALLOWED_ELEMENTS.has(element.name)) {
      if (FORBIDDEN_ACTIVE_ELEMENTS.has(element.name)) {
        warnings.push({
          code: "element.active",
          message: `removed active element <${element.name}>`,
        });
      } else {
        warnings.push({
          code: "element.removed",
          message: `removed unsupported element <${element.name}>`,
        });
      }

      return null;
    }

    // A nested xmlns redefining the default namespace makes the whole subtree foreign content: drop it.
    const xmlns = SvgElementNormalizer.attributeOf(element, "xmlns");

    if (xmlns !== undefined && !isRoot) {
      warnings.push({
        code: "namespace.rejected",
        message: `removed ${location}: redefines the default namespace`,
      });

      return null;
    }

    const attrs: Array<[string, string]> = [];
    // Enforced, not just warned about: otherwise the constant would promise a bound the pipeline never holds.
    const boundedAttrs = element.attrs.length > limits.maxAttributesPerElement ? element.attrs.slice(0, limits.maxAttributesPerElement) : element.attrs;

    if (boundedAttrs.length !== element.attrs.length) {
      warnings.push({
        code: "attribute.removed",
        message: `removed ${location}: too many attributes (kept ${boundedAttrs.length})`,
      });
    }

    for (const [name, value] of boundedAttrs) {
      const kept = SvgAttributeNormalizer.normalizeAttribute(name, value, element.name, isRoot, limits, warnings, errors, context);

      if (kept !== undefined) {
        attrs.push(kept);
      }
    }

    // Downstream consumers (img embedding, usvg) rely on the root declaring the SVG and XLink namespaces.
    if (isRoot) {
      if (!attrs.some(([name]) => name === "xmlns")) {
        attrs.unshift(["xmlns", SVG_NAMESPACE]);
      }

      if (!attrs.some(([name]) => name === "xmlns:xlink")) {
        attrs.push(["xmlns:xlink", XLINK_NAMESPACE]);
      }
    }

    const children: SvgNode[] = [];
    const textCapable = SvgElementNormalizer.TEXT_CAPABLE_ELEMENTS.has(element.name);

    for (const child of element.children) {
      if (child.kind !== "element") {
        // Stray text outside text-capable elements (script/foreignObject residue) is dropped; whitespace formatting is kept.
        if (child.kind === "text" && !textCapable && /\S/.test(child.data)) {
          continue;
        }

        children.push(child);
        continue;
      }

      const normalized = SvgElementNormalizer.normalizeElement(child, false, limits, warnings, errors, context);

      if (normalized !== null) {
        children.push(normalized);
      }
    }

    return { kind: "element", name: element.name, attrs, children };
  }

  static collectIds(tree: { root: SvgElement }): Set<string>
  {
    const ids = new Set<string>();

    const visit = (node: SvgNode): void => {
      if (node.kind !== "element") {
        return;
      }

      for (const [name, value] of node.attrs) {
        if (name === "id") {
          ids.add(value);
        }
      }

      for (const child of node.children) {
        visit(child);
      }
    };

    visit(tree.root);

    return ids;
  }

  static validateReferences(tree: { root: SvgElement }, ids: Set<string>, warnings: SvgSanitizeWarning[]): void
  {
    const visit = (node: SvgNode): void => {
      if (node.kind !== "element") {
        return;
      }

      for (const [name, value] of node.attrs) {
        // A bare `#x` is a reference only in href attributes; elsewhere (`fill="#e11d48"`) it is a hex color.
        const isHref = name === "href" || name === "xlink:href";
        const referenced = isHref || value.trim().startsWith("url(") ? SvgReferencePolicy.localReferenceId(value) : null;

        if (referenced !== null && !ids.has(referenced)) {
          warnings.push({
            code: "reference.missing",
            message: `reference to missing id '#${referenced}' on <${node.name}>`,
          });
        }
      }

      for (const child of node.children) {
        visit(child);
      }
    };

    visit(tree.root);
  }

  private static attributeOf(element: SvgElement, name: string): string | undefined
  {
    for (const [attrName, value] of element.attrs) {
      if (attrName === name) {
        return value;
      }
    }

    return undefined;
  }
}
