import { describe, expect, it } from "vitest";

import { FrameHeightProbe } from "@/Views/Models/Voice/FrameHeightProbe";

describe("FrameHeightProbe", () => {
  it("adds its reporter before the end of the body, or at the end", () => {
    expect(FrameHeightProbe.inject("<html><body><p>x</p></body></html>")).toMatch(/<p>x<\/p><style>[^<]*<\/style><script>.*vtFrameHeight.*<\/script><\/body><\/html>$/su);
    expect(FrameHeightProbe.inject("<p>x</p>")).toMatch(/^<p>x<\/p><style>/u);
  });

  it("reads only a frame's height report", () => {
    expect(FrameHeightProbe.read({ vtFrameHeight: 420 })).toBe(420);
    expect(FrameHeightProbe.read({ other: 1 })).toBeNull();
    expect(FrameHeightProbe.read("420")).toBeNull();
  });

  it("grows the frame to content that needs clearly more room, within bounds", () => {
    expect(FrameHeightProbe.next(200, 520, 0, null)).toBe(520);
    expect(FrameHeightProbe.next(200, 230, 0, null)).toBeNull();
    expect(FrameHeightProbe.next(200, 5000, 0, null)).toBe(FrameHeightProbe.MAX_HEIGHT_PX);
    expect(FrameHeightProbe.next(200, 520, FrameHeightProbe.MAX_GROWTHS, null)).toBeNull();
  });

  it("stops when the document only follows its frame (100 % plus a margin)", () => {
    expect(FrameHeightProbe.next(260, 320, 1, 60)).toBeNull();
    expect(FrameHeightProbe.next(260, 520, 1, 60)).toBe(520);
  });
});
