import { WHITEBOARD_GRID } from "@/Application/Agents/Config/PresentationToolConfig";
import type { WhiteboardArea } from "@/Application/Agents/Interfaces/WhiteboardArea";

import type { WhiteboardItem } from "./Types/WhiteboardItem";

/**
 * Without an area a new thing joins the whiteboard while it has room. With an area it takes those cells and what was shown
 * there is `replaced`; when nothing of the whiteboard would be left it is `fresh`: a new whiteboard starts, so the old one stays
 * in the history (the caller keeps a whiteboard holding only the same answer's things, which simply change).
 */
export class WhiteboardPlacement
{
  static decide(shown: readonly Pick<WhiteboardItem, "id" | "area">[], item: Pick<WhiteboardItem, "area">): { readonly fresh: boolean; readonly replaced: readonly string[] }
  {
    if (shown.length === 0) {
      return { fresh: false, replaced: [] };
    }

    const { area } = item;

    if (area === null) {
      return { fresh: shown.length >= WHITEBOARD_GRID.capacity, replaced: [] };
    }

    const replaced = shown.filter((other) => other.area !== null && WhiteboardPlacement.overlap(other.area, area)).map((other) => other.id);
    const whole = area.columns >= WHITEBOARD_GRID.columns && area.rows >= WHITEBOARD_GRID.rows;

    return { fresh: whole || replaced.length === shown.length, replaced };
  }

  private static overlap(first: WhiteboardArea, second: WhiteboardArea): boolean
  {
    const apart = first.column + first.columns <= second.column
      || second.column + second.columns <= first.column
      || first.row + first.rows <= second.row
      || second.row + second.rows <= first.row;

    return !apart;
  }
}
