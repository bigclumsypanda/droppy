// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { UserLine } from "@/Views/Components/Voice/UserLine";

describe("UserLine", () => {
  it("shows what is heard as words apart from each other, the phrase still being said after the ones recognized", () => {
    render(<UserLine finals="Tell me about photosynthesis." partial="And also" live label="You said:" />);

    expect(screen.getByTestId("user-line").textContent).toBe("You said:Tell me about photosynthesis. And also");
    expect(screen.getByTestId("user-line").className).toContain("italic");
    expect(screen.getByTestId("user-line").className).toContain("text-center");
  });

  it("shows a listening cue while the microphone is open and silent, and nothing while it is shut", () => {
    const { rerender } = render(<UserLine finals="" partial="" live label="You said:" />);

    expect(screen.getByTestId("user-line").querySelectorAll(".droppy-listen-dot")).toHaveLength(3);

    rerender(<UserLine finals="" partial="" live={false} label="You said:" />);
    expect(screen.queryByTestId("user-line")).toBeNull();
  });
});
