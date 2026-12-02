import { DATA_DROPPY_ID } from "@/Domain/Svg/Config/SvgLimits";
import type { SvgTree } from "@/Domain/Svg/Interfaces/SvgTree";
import { SvgNavigation } from "@/Domain/Svg/Models/SvgNavigation";
import type { SvgNode } from "@/Domain/Svg/Types/SvgNode";

export class ElementIdCollector
{
  static collectManagedIds(node: SvgNode): string[]
  {
    return ElementIdCollector.collect(node, DATA_DROPPY_ID);
  }

  static collectElementIds(node: SvgNode): string[]
  {
    return ElementIdCollector.collect(node, "id");
  }

  static collectAllManagedIds(tree: SvgTree): string[]
  {
    return ElementIdCollector.collectManagedIds(tree.root);
  }

  static collectAllElementIds(tree: SvgTree): string[]
  {
    return ElementIdCollector.collectElementIds(tree.root);
  }

  private static collect(node: SvgNode, attribute: string): string[]
  {
    const ids: string[] = [];

    const visit = (current: SvgNode): void => {
      if (current.kind !== "element") {
        return;
      }

      const id = SvgNavigation.getAttribute(current, attribute);

      if (id !== undefined && id.length > 0 && !ids.includes(id)) {
        ids.push(id);
      }

      for (const child of current.children) {
        visit(child);
      }
    };

    visit(node);

    return ids;
  }
}
