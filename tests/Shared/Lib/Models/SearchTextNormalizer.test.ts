import { describe, expect, it } from "vitest";

import { SearchTextNormalizer } from "@/Shared/Lib/Models/SearchTextNormalizer";

describe("Home search normalization", () => {
  it("normalizes Unicode compatibility forms, whitespace and case without changing display data", () => {
    expect(SearchTextNormalizer.normalize("  Ｐроект\tИконки  ")).toBe("pроект иконки");
    expect(SearchTextNormalizer.searchableText("Дом.DROPPY", "  Большой  дом ")).toBe("дом.droppy большой дом");
  });
});
