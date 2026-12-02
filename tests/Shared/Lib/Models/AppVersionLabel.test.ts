import { describe, expect, it } from "vitest";

import { AppVersionLabel } from "@/Shared/Lib/Models/AppVersionLabel";

describe("AppVersionLabel", () => {
  it("labels the product stage even though the bundle version is a plain release", () => {
    expect(AppVersionLabel.format("0.1.0")).toBe("0.1.0 Beta");
    expect(AppVersionLabel.format("2.10.3")).toBe("2.10.3 Beta");
  });

  it("passes unexpected version strings through untouched", () => {
    expect(AppVersionLabel.format("1.0.0-rc.1")).toBe("1.0.0-rc.1");
    expect(AppVersionLabel.format("unknown")).toBe("unknown");
    expect(AppVersionLabel.format("")).toBe("");
  });
});
