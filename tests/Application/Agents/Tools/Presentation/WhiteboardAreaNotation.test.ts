import { describe, expect, it } from "vitest";

import { WhiteboardAreaNotation } from "@/Application/Agents/Tools/Presentation/WhiteboardAreaNotation";

describe("WhiteboardAreaNotation", () => {
  it("reads spreadsheet ranges and single cells of the 4×3 whiteboard", () => {
    expect(WhiteboardAreaNotation.parse("A1:D3")).toEqual({ column: 1, row: 1, columns: 4, rows: 3 });
    expect(WhiteboardAreaNotation.parse("c2")).toEqual({ column: 3, row: 2, columns: 1, rows: 1 });
    expect(WhiteboardAreaNotation.parse(" d3 : b1 ")).toEqual({ column: 2, row: 1, columns: 3, rows: 3 });
  });

  it("refuses what is not a cell of the grid", () => {
    for (const text of ["E1", "A4", "A0:B2", "left", "", "A1-B2", 3]) {
      expect(WhiteboardAreaNotation.parse(text)).toBeNull();
    }
  });

  it("writes an area back the same way", () => {
    expect(WhiteboardAreaNotation.format({ column: 1, row: 3, columns: 4, rows: 1 })).toBe("A3:D3");
    expect(WhiteboardAreaNotation.format({ column: 2, row: 2, columns: 1, rows: 1 })).toBe("B2");
    expect(WhiteboardAreaNotation.whole()).toBe("A1:D3");
  });
});
