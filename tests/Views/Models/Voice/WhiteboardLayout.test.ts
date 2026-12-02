import { describe, expect, it } from "vitest";

import { WhiteboardAreaNotation } from "@/Application/Agents/Tools/Presentation/WhiteboardAreaNotation";
import type { WhiteboardItem } from "@/Views/Models/Voice/Types/WhiteboardItem";
import { WhiteboardLayout } from "@/Views/Models/Voice/WhiteboardLayout";

function notes(id: string, area: string | null): WhiteboardItem
{
  return { kind: "markdown", id, number: 1, area: area === null ? null : WhiteboardAreaNotation.parse(area), after: null, turn: "u1", answer: null, replacedBy: null, title: null, markdown: id };
}

function areas(items: readonly WhiteboardItem[]): readonly string[] | null
{
  return WhiteboardLayout.arrange(items)?.map((area) => WhiteboardAreaNotation.format(area)) ?? null;
}

describe("WhiteboardLayout", () => {
  it("leaves a whiteboard nothing was placed on to the whiteboard", () => {
    expect(WhiteboardLayout.arrange([notes("a", null), notes("b", null)])).toBeNull();
  });

  it("puts placed things exactly where the agent said", () => {
    expect(areas([notes("chart", "A1:C3"), notes("notes", "D1:D2"), notes("quiz", "D3")])).toEqual(["A1:C3", "D1:D2", "D3"]);
  });

  it("gives an overlapping or unplaced thing the largest free rectangle left", () => {
    expect(areas([notes("chart", "A1:D2"), notes("clash", "B2:C3")])).toEqual(["A1:D2", "A3:D3"]);
    expect(areas([notes("chart", "A1:B3"), notes("free", null)])).toEqual(["A1:B3", "C1:D3"]);
  });

  it("falls back to the whiteboard's own arrangement when something finds no room", () => {
    expect(areas([notes("all", "A1:D3"), notes("more", null)])).toBeNull();
  });

  it("draws things side by side on one line: raised to their highest free row, empty rows folded away", () => {
    const tall = { column: 1, row: 1, columns: 2, rows: 3 };
    const hanging = { column: 3, row: 2, columns: 2, rows: 1 };

    expect(WhiteboardLayout.settle([tall, hanging])).toEqual([{ ...tall, rows: 1 }, { ...hanging, row: 1 }]);
  });

  it("keeps a stack that the agent made on purpose", () => {
    const left = { column: 1, row: 1, columns: 2, rows: 2 };
    const top = { column: 3, row: 1, columns: 2, rows: 1 };
    const below = { column: 3, row: 2, columns: 2, rows: 1 };

    expect(WhiteboardLayout.settle([left, top, below])).toEqual([left, top, below]);
  });
});
