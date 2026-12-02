import { WHITEBOARD_GRID } from "../../Config/PresentationToolConfig";
import type { WhiteboardArea } from "../../Interfaces/WhiteboardArea";

/**
 * Spreadsheet-like: columns A…, rows 1…, an area is two corners (`A1:C2`) or one cell (`D3`), corners in any order and
 * case.
 */
export class WhiteboardAreaNotation
{
  private static readonly PATTERN = /^\s*([a-z])(\d+)\s*(?::\s*([a-z])(\d+)\s*)?$/iu;

  static parse(text: unknown): WhiteboardArea | null
  {
    if (typeof text !== "string") {
      return null;
    }

    const match = WhiteboardAreaNotation.PATTERN.exec(text);

    if (match === null) {
      return null;
    }

    const first = WhiteboardAreaNotation.cell(match[1] ?? "", match[2] ?? "");
    const second = match[3] === undefined ? first : WhiteboardAreaNotation.cell(match[3], match[4] ?? "");

    if (first === null || second === null) {
      return null;
    }

    const column = Math.min(first.column, second.column);
    const row = Math.min(first.row, second.row);

    return { column, row, columns: Math.abs(first.column - second.column) + 1, rows: Math.abs(first.row - second.row) + 1 };
  }

  static format(area: WhiteboardArea): string
  {
    const corner = (column: number, row: number): string => `${String.fromCharCode(64 + column)}${row}`;
    const start = corner(area.column, area.row);
    const end = corner(area.column + area.columns - 1, area.row + area.rows - 1);

    return start === end ? start : `${start}:${end}`;
  }

  static whole(): string
  {
    return WhiteboardAreaNotation.format({ column: 1, row: 1, columns: WHITEBOARD_GRID.columns, rows: WHITEBOARD_GRID.rows });
  }

  private static cell(letter: string, digits: string): { readonly column: number; readonly row: number } | null
  {
    const column = letter.toUpperCase().charCodeAt(0) - 64;
    const row = Number.parseInt(digits, 10);

    if (column < 1 || column > WHITEBOARD_GRID.columns || !Number.isInteger(row) || row < 1 || row > WHITEBOARD_GRID.rows) {
      return null;
    }

    return { column, row };
  }
}
