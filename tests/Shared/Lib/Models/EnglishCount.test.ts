import { describe, expect, it } from "vitest";

import { EnglishCount } from "@/Shared/Lib/Models/EnglishCount";

describe("EnglishCount", () => {
  it("says a count with its noun the way the history journal reads it", () => {
    expect(EnglishCount.of(1, "block")).toBe("1 block");
    expect(EnglishCount.of(3, "block")).toBe("3 blocks");
    expect(EnglishCount.of(0, "change")).toBe("0 changes");
    expect(EnglishCount.of(2, "entry", "entries")).toBe("2 entries");
  });
});
