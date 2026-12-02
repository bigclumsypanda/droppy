import { describe, expect, it } from "vitest";

import { BubbleActivity } from "@/Views/Models/Voice/BubbleActivity";
import { ToolActivityGuess } from "@/Views/Models/Voice/ToolActivityGuess";

describe("BubbleActivity", () => {
  it("says listening from the first word heard, not from an open microphone", () => {
    expect(BubbleActivity.dictating({ finals: [], partial: "", speaking: true })).toBe(false);
    expect(BubbleActivity.dictating({ finals: [], partial: " ", speaking: true })).toBe(false);
    expect(BubbleActivity.dictating({ finals: [], partial: "Hello", speaking: true })).toBe(true);
    expect(BubbleActivity.dictating({ finals: ["open my mail"], partial: "", speaking: false })).toBe(true);
  });

  it("puts the user's words first, then the agent's work, and says nothing while it waits", () => {
    expect(BubbleActivity.of({ dictating: true, working: true, activity: "reading" })).toBe("listening");
    expect(BubbleActivity.of({ dictating: false, working: true, activity: "reading" })).toBe("reading");
    expect(BubbleActivity.of({ dictating: false, working: true, activity: "thinking" })).toBe("thinking");
    expect(BubbleActivity.of({ dictating: false, working: false, activity: "reading" })).toBeNull();
    expect(BubbleActivity.of({ dictating: false, working: true, activity: null })).toBe("thinking");
    // Waiting for the screen to change (observer) is watching, not idle; the user's words still come first.
    expect(BubbleActivity.of({ dictating: false, working: false, activity: "watching" })).toBe("watching");
    expect(BubbleActivity.of({ dictating: true, working: false, activity: "watching" })).toBe("listening");
  });
});

describe("ToolActivityGuess", () => {
  it("guesses a server tool's word from the verb in its name", () => {
    expect(ToolActivityGuess.of("mcp_blender_get_scene_info")).toBe("reading");
    expect(ToolActivityGuess.of("mcp_blender_execute_blender_code")).toBe("running");
    expect(ToolActivityGuess.of("mcp_github_searchIssues")).toBe("searching");
    expect(ToolActivityGuess.of("mcp_figma_render_frame")).toBe("drawing");
    expect(ToolActivityGuess.of("mcp_weather_forecast")).toBe("using");
  });
});
