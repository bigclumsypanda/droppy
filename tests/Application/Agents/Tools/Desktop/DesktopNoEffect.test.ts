import { describe, expect, it } from "vitest";

import { DesktopNoEffect } from "@/Application/Agents/Tools/Desktop/DesktopNoEffect";

describe("DesktopNoEffect", () => {
  it("speaks up when the same action changed nothing twice, and forgets once something changed", () => {
    const guard = new DesktopNoEffect();

    expect(guard.note("click #4", true)).toBeNull();
    expect(guard.note("click #4", true)).toContain("This did nothing twice");
    expect(guard.note("click #5", true)).toBeNull();
    expect(guard.note("click #5", false)).toBeNull();
    expect(guard.note("click #5", true)).toBeNull();
  });
});
