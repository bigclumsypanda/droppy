// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { PlacedMark } from "@/Application/Ports/Interfaces/PlacedMark";
import { ScreenMarks } from "@/Views/Components/Voice/ScreenMarks";

const MARKS: readonly PlacedMark[] = [
  { shape: "ellipse", x: 10, y: 20, width: 200, height: 60, color: "red" },
  { shape: "box", x: 10, y: 120, width: 160, height: 40, color: "yellow", fill: true },
  { shape: "arrow", x: 400, y: 40, toX: 300, toY: 90, color: "blue" },
  { shape: "number", x: 500, y: 200, number: 3, color: "green" },
  { shape: "label", x: 520, y: 230, text: "Draw-on label", color: "green" },
];

describe("ScreenMarks", () => {
  it("draws every line on along its own length, one mark after another", () => {
    render(<ScreenMarks marks={MARKS} />);

    const groups = [...screen.getByTestId("screen-marks").querySelectorAll(":scope > .droppy-mark")];

    expect(groups.map((group) => (group as SVGGElement).style.getPropertyValue("--droppy-mark-delay"))).toEqual(["0s", "0.18s", "0.36s", "0.54s", "0.72s"]);

    const strokes = [...screen.getByTestId("screen-marks").querySelectorAll(".droppy-mark-stroke")];

    expect(strokes.map((stroke) => stroke.tagName)).toEqual(["ellipse", "ellipse", "rect", "rect", "line", "line"]);
    expect(strokes.every((stroke) => stroke.getAttribute("pathLength") === "1")).toBe(true);
  });

  it("lands what is not a line after its stroke: the fill, the arrowhead, the number and the note", () => {
    render(<ScreenMarks marks={MARKS} />);

    const marks = screen.getByTestId("screen-marks");

    expect(marks.querySelector(".droppy-mark-fill")?.getAttribute("fill-opacity")).toBe("0.18");
    expect(marks.querySelectorAll(".droppy-mark-head polygon")).toHaveLength(2);
    expect(marks.querySelector(".droppy-mark-pop text")?.textContent).toBe("3");
    expect(marks.querySelector(".droppy-mark-note")?.textContent).toBe("Draw-on label");
  });
});
