import { describe, expect, it } from "vitest";

import { FrameMenuProbe } from "@/Views/Models/Voice/FrameMenuProbe";

describe("FrameMenuProbe", () => {
  it("adds its reporter before the end of the body, or at the end", () => {
    expect(FrameMenuProbe.inject("<html><body><p>x</p></body></html>")).toMatch(/<p>x<\/p><script>.*contextmenu.*vtFrameMenu.*<\/script><\/body><\/html>$/su);
    expect(FrameMenuProbe.inject("<p>x</p>")).toMatch(/^<p>x<\/p><script>/u);
  });

  it("reads a frame's right click with what it has to copy", () => {
    expect(FrameMenuProbe.read({ vtFrameMenu: { x: 12, y: 40, picked: "two words", whole: "  All of the page.\n" } })).toEqual({ x: 12, y: 40, picked: "two words", whole: "All of the page." });
    expect(FrameMenuProbe.read({ vtFrameMenu: { x: 0, y: 0, picked: "", whole: " " } })).toEqual({ x: 0, y: 0, picked: "", whole: null });
  });

  it("reads nothing else", () => {
    expect(FrameMenuProbe.read({ vtFrameHeight: 420 })).toBeNull();
    expect(FrameMenuProbe.read({ vtFrameMenu: { x: "12", y: 40, picked: "", whole: "" } })).toBeNull();
    expect(FrameMenuProbe.read({ vtFrameMenu: { x: Number.NaN, y: 40, picked: "", whole: "" } })).toBeNull();
    expect(FrameMenuProbe.read({ vtFrameMenu: null })).toBeNull();
    expect(FrameMenuProbe.read("menu")).toBeNull();
  });
});
