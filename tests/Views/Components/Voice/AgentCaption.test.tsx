// @vitest-environment jsdom
import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AgentCaption } from "@/Views/Components/Voice/AgentCaption";
import type { SpokenSentence } from "@/Views/Models/Voice/Interfaces/SpokenSentence";

const SENTENCE: SpokenSentence = {
  id: "caption-timer-1",
  source: "say-caption-timer",
  emotion: "neutral",
  text: "Words come by timer",
  startsAt: 1,
  duration: 2,
  words: [{ text: "Words", start: 0 }, { text: "come", start: 0.5 }, { text: "by", start: 1 }, { text: "timer", start: 1.5 }],
};

function shown(): readonly string[]
{
  return [...screen.getByTestId("agent-caption").querySelectorAll<HTMLElement>("[data-word]")].filter((word) => word.dataset["shown"] === "true").map((word) => word.textContent.trim());
}

describe("AgentCaption", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    // A window that is covered or in the background gets no animation frames: the caption must not need them.
    vi.stubGlobal("requestAnimationFrame", () => 0);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("shows each word at its moment on the clock without animation frames", () => {
    const clock = { now: 0 };

    render(<AgentCaption sentences={[SENTENCE]} now={() => clock.now} placeholder="…" />);

    const advance = (seconds: number): void => {
      clock.now += seconds;

      act(() => {
        vi.advanceTimersByTime(seconds * 1000);
      });
    };

    advance(1.1);
    expect(shown()).toEqual(["Words"]);

    advance(1);
    expect(shown()).toEqual(["Words", "come", "by"]);

    advance(1);
    expect(shown()).toEqual(["Words", "come", "by", "timer"]);
    expect(screen.getByTestId("agent-caption").querySelector<HTMLElement>("[data-sentence]")?.dataset["spoken"]).toBe("true");
  });
});
