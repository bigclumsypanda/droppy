import { describe, expect, it } from "vitest";

import { MathDelimiters } from "@/Views/Models/Chat/Markdown/MathDelimiters";

describe("MathDelimiters", () => {
  it("turns \\( \\) and \\[ \\] into dollars and leaves code alone", () => {
    expect(MathDelimiters.normalize("Area \\( \\pi r^2 \\) and\n\\[ E = mc^2 \\]")).toBe("Area $\\pi r^2$ and\n$$ E = mc^2 $$");
    expect(MathDelimiters.normalize("`\\(x\\)` stays")).toBe("`\\(x\\)` stays");
    expect(MathDelimiters.normalize("plain $x$")).toBe("plain $x$");
  });
});
