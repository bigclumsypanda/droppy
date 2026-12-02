import { WHITEBOARD_GRID } from "@/Application/Agents/Config/PresentationToolConfig";
import type { WhiteboardArea } from "@/Application/Agents/Interfaces/WhiteboardArea";

import type { WhiteboardItem } from "./Types/WhiteboardItem";

/**
 * Each placed item takes its area in the order shown; one whose area is taken, or that named none, gets the largest
 * free rectangle left (topmost, then leftmost). When nothing was placed or something finds no room, the whiteboard arranges
 * the whiteboard itself.
 */
export class WhiteboardLayout
{
  /** Null when the whiteboard should arrange the whiteboard itself. */
  static arrange(items: readonly WhiteboardItem[]): readonly WhiteboardArea[] | null
  {
    if (!items.some((item) => item.area !== null)) {
      return null;
    }

    const taken = Array.from({ length: WHITEBOARD_GRID.rows }, () => Array.from({ length: WHITEBOARD_GRID.columns }, () => false));
    const areas = items.map((item) => item.area !== null && WhiteboardLayout.free(taken, item.area) ? WhiteboardLayout.take(taken, item.area) : null);
    const arranged: WhiteboardArea[] = [];

    for (const area of areas) {
      const placed = area ?? WhiteboardLayout.largestFree(taken);

      if (placed === null) {
        return null;
      }

      arranged.push(area ?? WhiteboardLayout.take(taken, placed));
    }

    return arranged;
  }

  /**
   * Each area moves up to the highest row its columns are free from, then rows nothing starts in fold away. The agent's
   * own areas stay as they were; only the drawing settles.
   */
  static settle(areas: readonly WhiteboardArea[]): readonly WhiteboardArea[]
  {
    const taken = Array.from({ length: WHITEBOARD_GRID.rows }, () => Array.from({ length: WHITEBOARD_GRID.columns }, () => false));
    const raised: WhiteboardArea[] = [...areas];
    const order = areas.map((area, index) => ({ area, index })).sort((a, b) => a.area.row - b.area.row || a.area.column - b.area.column);

    for (const { area, index } of order) {
      let row = 1;

      while (row < area.row && !WhiteboardLayout.free(taken, { ...area, row })) {
        row += 1;
      }

      raised[index] = WhiteboardLayout.take(taken, { ...area, row });
    }

    const starts = [...new Set(raised.map((area) => area.row))].sort((a, b) => a - b);
    const rank = (row: number): number => starts.filter((start) => start <= row).length;

    return raised.map((area) => {
      const row = rank(area.row);

      return { ...area, row, rows: Math.max(1, rank(area.row + area.rows - 1) - row + 1) };
    });
  }

  /** Largest first. */
  static freeCells(areas: readonly WhiteboardArea[]): readonly WhiteboardArea[]
  {
    const taken = Array.from({ length: WHITEBOARD_GRID.rows }, () => Array.from({ length: WHITEBOARD_GRID.columns }, () => false));
    areas.forEach((area) => WhiteboardLayout.take(taken, area));

    const free: WhiteboardArea[] = [];

    for (let area = WhiteboardLayout.largestFree(taken); area !== null; area = WhiteboardLayout.largestFree(taken)) {
      free.push(WhiteboardLayout.take(taken, area));
    }

    return free;
  }

  private static free(taken: readonly (readonly boolean[])[], area: WhiteboardArea): boolean
  {
    for (let row = area.row; row < area.row + area.rows; row += 1) {
      for (let column = area.column; column < area.column + area.columns; column += 1) {
        if (taken[row - 1]?.[column - 1] !== false) {
          return false;
        }
      }
    }

    return true;
  }

  private static take(taken: boolean[][], area: WhiteboardArea): WhiteboardArea
  {
    for (let row = area.row; row < area.row + area.rows; row += 1) {
      for (let column = area.column; column < area.column + area.columns; column += 1) {
        const cells = taken[row - 1];

        if (cells !== undefined) {
          cells[column - 1] = true;
        }
      }
    }

    return area;
  }

  private static largestFree(taken: readonly (readonly boolean[])[]): WhiteboardArea | null
  {
    let best: WhiteboardArea | null = null;

    for (let row = 1; row <= WHITEBOARD_GRID.rows; row += 1) {
      for (let column = 1; column <= WHITEBOARD_GRID.columns; column += 1) {
        for (let rows = 1; row + rows - 1 <= WHITEBOARD_GRID.rows; rows += 1) {
          for (let columns = 1; column + columns - 1 <= WHITEBOARD_GRID.columns; columns += 1) {
            const area = { column, row, columns, rows };

            if (WhiteboardLayout.free(taken, area) && (best === null || columns * rows > best.columns * best.rows)) {
              best = area;
            }
          }
        }
      }
    }

    return best;
  }
}
