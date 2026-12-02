import { describe, expect, it } from "vitest";

import { DrawingDocument } from "@/Views/Models/Voice/DrawingDocument";

const ground = (rect: string, before = "") => `<svg viewBox="0 0 300 620" xmlns="http://www.w3.org/2000/svg">${before}${rect}<circle cx="10" cy="10" r="5"/></svg>`;

describe("DrawingDocument", () => {
  it("lays a drawing on its own ground when it paints one over all of it", () => {
    expect(DrawingDocument.paper(ground('<rect width="300" height="620" fill="#12141a"/>'))).toBe("#12141a");
    expect(DrawingDocument.paper(ground('<rect x="0" y="0" width="100%" height="100%" style="stroke:none; fill: rgb(18, 20, 26)"/>'))).toBe("rgb(18, 20, 26)");
    expect(DrawingDocument.paper(ground("<rect width='300' height='620' fill='navy'/>", "<title>Graph</title><defs><marker id='a'/></defs>"))).toBe("navy");
    expect(DrawingDocument.of(ground('<rect width="300" height="620" fill="#12141a"/>'))).toContain("background:#12141a");
  });

  it("keeps white paper for a drawing on a bare ground, a partial rect or a color it cannot trust", () => {
    expect(DrawingDocument.paper('<svg viewBox="0 0 10 10"><circle cx="5" cy="5" r="4"/></svg>')).toBeNull();
    expect(DrawingDocument.paper(ground('<rect width="150" height="620" fill="#000"/>'))).toBeNull();
    expect(DrawingDocument.paper(ground('<rect x="20" width="300" height="620" fill="#000"/>'))).toBeNull();
    expect(DrawingDocument.paper(ground('<circle r="1"/><rect width="300" height="620" fill="#000"/>'))).toBeNull();
    expect(DrawingDocument.paper(ground('<rect width="300" height="620" fill="url(#sky)"/>'))).toBeNull();
    expect(DrawingDocument.paper(ground('<rect width="300" height="620" fill="none"/>'))).toBeNull();
    expect(DrawingDocument.paper(ground('<rect width="300" height="620" fill="red;}body{display:none"/>'))).toBeNull();
    expect(DrawingDocument.of('<svg viewBox="0 0 10 10"/>')).toContain("background:white");
  });

  it("puts a card's drawing at the top, and keeps choices and the viewer centred", () => {
    const svg = ground('<rect width="300" height="620" fill="#000"/>');

    expect(DrawingDocument.of(svg, "contain", "top")).toContain("place-items:start center");
    expect(DrawingDocument.of(svg, "contain")).toContain("place-items:center");
    expect(DrawingDocument.of(svg, "cover", "top")).toContain("place-items:center");
  });
});
