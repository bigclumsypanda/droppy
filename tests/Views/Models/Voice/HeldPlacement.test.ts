import { describe, expect, it } from "vitest";

import { HeldPlacement } from "@/Views/Models/Voice/HeldPlacement";
import type { CompanionSpot } from "@/Views/Models/Voice/Interfaces/CompanionSpot";

const SPOT: CompanionSpot = { x: 0.5, y: 0.2, yaw: 0, pitch: 0, roll: 0 };

function element(): HTMLElement
{
  return { style: { cssText: "" } } as HTMLElement;
}

describe("HeldPlacement", () => {
  it("enlarges what a larger companion holds and wears by as much, about where it is held", () => {
    const bubble = element();
    const nameTag = element();

    HeldPlacement.place(bubble, SPOT, "right", 2.357);
    HeldPlacement.pin(nameTag, SPOT, "top", 2.357);

    expect(bubble.style.cssText).toContain("scale(2.357)");
    expect(bubble.style.cssText).toContain("transform-origin:12px 100%");
    expect(nameTag.style.cssText).toContain("scale(2.357)");
    expect(nameTag.style.cssText).toContain("transform-origin:50% 0");
  });

  it("leaves it at its own size on a companion of the floating one's size", () => {
    const bubble = element();

    HeldPlacement.place(bubble, SPOT, "left");

    expect(bubble.style.cssText).not.toContain("scale(");
  });
});
