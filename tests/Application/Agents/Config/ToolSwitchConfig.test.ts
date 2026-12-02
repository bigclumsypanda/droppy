import { describe, expect, it } from "vitest";

import { DESKTOP_TOOL_NAMES, PROJECT_FILE_TOOL_NAMES, WATCH_SCREEN_TOOL, WORKSPACE_TOOL_NAMES } from "@/Application/Agents/Config/AgentToolNames";
import { PRESENTATION_TOOL_NAMES } from "@/Application/Agents/Config/PresentationToolConfig";
import { HEAR_COMPUTER_SOUND, LOCKED_TOOLS, SWITCHED_PARTS, TOOL_SWITCH_AREAS, TOOL_SWITCH_GROUPS } from "@/Application/Agents/Config/ToolSwitchConfig";
import { ToolSwitchAdvice } from "@/Application/Agents/Models/ToolSwitchAdvice";

describe("ToolSwitchConfig", () => {
  it("lists every one of the agent's own tools in exactly one group, or as locked", () => {
    const grouped = TOOL_SWITCH_GROUPS.flatMap((group) => group.tools);
    const own = [...WORKSPACE_TOOL_NAMES, ...DESKTOP_TOOL_NAMES, WATCH_SCREEN_TOOL, ...PROJECT_FILE_TOOL_NAMES, ...PRESENTATION_TOOL_NAMES];

    expect(new Set(grouped).size).toBe(grouped.length);

    for (const tool of own) {
      expect(LOCKED_TOOLS.has(tool) || grouped.includes(tool), tool).toBe(true);
    }

    expect(grouped).not.toContain("say");
    // A switch that is a part of a tool is grouped too, and is no tool of its own.
    expect(Object.keys(SWITCHED_PARTS).every((part) => grouped.includes(part) && !own.includes(part))).toBe(true);
  });

  it("puts every permission in an area the Security tab shows, and leaves no area empty", () => {
    for (const area of TOOL_SWITCH_AREAS) {
      expect(TOOL_SWITCH_GROUPS.some((group) => group.area === area), area).toBe(true);
    }

    expect(TOOL_SWITCH_GROUPS.every((group) => TOOL_SWITCH_AREAS.includes(group.area) && group.tools.length > 0)).toBe(true);
  });

  it("tells the agent a switched-off tool is not available and lists what is", () => {
    const refused = ToolSwitchAdvice.refusal("run_command", (name) => name === "run_command");

    expect(refused).toContain("run_command is not available here");
    expect(refused).toContain("job_output");
  });

  it("offers the rest of observer mode when hearing the sound is off, else the rest of the computer", () => {
    expect(ToolSwitchAdvice.refusal(HEAR_COMPUTER_SOUND, (name) => name === HEAR_COMPUTER_SOUND)).toMatch(
      /^watch_screen with sound: true is not available here.*try what is available instead: watch_screen\./,
    );

    const allOff = ToolSwitchAdvice.refusal(HEAR_COMPUTER_SOUND, (name) => name === HEAR_COMPUTER_SOUND || name === "watch_screen");

    expect(allOff).toContain("screen_shot");
    expect(allOff).not.toContain("web_search");
  });
});
