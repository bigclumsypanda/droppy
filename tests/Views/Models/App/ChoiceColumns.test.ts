import { describe, expect, it } from "vitest";

import { ChoiceColumns } from "@/Views/Models/App/ChoiceColumns";

const TILE = { min: 5.75, gap: 0.375 };

describe("ChoiceColumns", () => {
  it("fills rows evenly instead of leaving one tile alone on the last", () => {
    // Eight tiles fit across 50 rem.
    expect(ChoiceColumns.of(50, 10, TILE)).toBe(5);
    expect(ChoiceColumns.of(50, 9, TILE)).toBe(5);
    expect(ChoiceColumns.of(50, 24, TILE)).toBe(8);
    expect(ChoiceColumns.of(50, 7, TILE)).toBe(7);
  });

  it("gives one answer or a few no more columns than answers, and never fewer than one", () => {
    expect(ChoiceColumns.of(50, 1, TILE)).toBe(1);
    expect(ChoiceColumns.of(50, 3, TILE)).toBe(3);
    expect(ChoiceColumns.of(3, 5, TILE)).toBe(1);
    expect(ChoiceColumns.of(50, 0, TILE)).toBe(1);
  });
});
