import { MAX_DUPLICATE_ID_SUFFIX } from "@/Application/Security/Svg/Config/SvgIdRepair";
import type { NormalizeContext } from "@/Application/Security/Svg/Interfaces/NormalizeContext";
import type { SvgIdNormalizeInput } from "@/Application/Security/Svg/Interfaces/SvgIdNormalizeInput";
import { SvgIdValidator } from "@/Application/Security/Svg/SvgIdValidator";

/**
 * A duplicate `data-droppy-id` (layer identity) is fatal: renaming one would silently detach a layer from its manifest
 * record. A plain `id` has no such record, so a duplicate is repaired.
 */
export class SvgIdNormalizer
{
  /** Returns it when the document may keep it. */
  static managed(input: SvgIdNormalizeInput): string | undefined
  {
    const { value, location, elementName, errors, context } = input;

    if (!SvgIdValidator.isValidManagedId(value)) {
      errors.push({ location, message: `invalid managed id '${value}'` });

      return undefined;
    }

    const existing = context.managedIds.get(value);

    if (existing !== undefined) {
      errors.push({ location, message: `duplicate managed id '${value}' (also used on ${existing})` });

      return undefined;
    }

    context.managedIds.set(value, `<${elementName}>`);

    return value;
  }

  /**
   * Duplicates are repaired, not fatal: rejecting would blank the whole SVG over a cheap slip. The first occurrence keeps
   * the id, as a renderer resolves `url(#id)`, so every reference keeps its target; later duplicates get an id that
   * collides with nothing.
   */
  static plain(input: SvgIdNormalizeInput): [string, string] | undefined
  {
    const { value, location, elementName, warnings, errors, context } = input;

    if (!SvgIdValidator.isValidId(value)) {
      warnings.push({ code: "attribute.removed", message: `removed ${location}: invalid id` });

      return undefined;
    }

    const existing = context.ids.get(value);

    if (existing === undefined) {
      context.ids.set(value, `<${elementName}>`);

      return ["id", value];
    }

    const renamed = SvgIdNormalizer.nextFreeId(value, context);

    if (renamed === undefined) {
      errors.push({ location, message: `duplicate id '${value}' (also used on ${existing}) could not be renamed` });

      return undefined;
    }

    warnings.push({
      code: "attribute.renamed",
      message: `renamed duplicate id '${value}' on <${elementName}> to '${renamed}' (also used on ${existing})`,
    });

    context.ids.set(renamed, `<${elementName}>`);

    return ["id", renamed];
  }

  /** First of `base-2`, `base-3`, … free across the raw document and the ids already claimed. */
  private static nextFreeId(base: string, context: NormalizeContext): string | undefined
  {
    for (let suffix = 2; suffix <= MAX_DUPLICATE_ID_SUFFIX; suffix++) {
      const candidate = `${base}-${suffix}`;
      const taken = context.ids.has(candidate) || context.reserved.has(candidate);

      if (!taken && SvgIdValidator.isValidId(candidate)) {
        return candidate;
      }
    }

    return undefined;
  }
}
