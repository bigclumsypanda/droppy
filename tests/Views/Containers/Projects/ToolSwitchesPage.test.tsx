// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { TOOL_SWITCH_GROUPS } from "@/Application/Agents/Config/ToolSwitchConfig";
import { DatabaseServiceFactory } from "@/Application/Persistence/Database/DatabaseServiceFactory";
import { ProjectLibraryService } from "@/Application/Projects/Library/Models/ProjectLibraryService";
import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";
import { ToolSwitchesPage } from "@/Views/Containers/Projects/ToolSwitchesPage";
import { I18nInitializer } from "@/Views/Translations";

async function project(): Promise<ProjectFile>
{
  const persistence = DatabaseServiceFactory.create(new MockNativeBridge({}));
  await persistence.init();

  return new ProjectLibraryService(persistence.projects).create("Switches site", "/home/user/switches-site");
}

const withOff = (file: ProjectFile, disabledTools: readonly string[]): ProjectFile => ({ ...file, agentConfiguration: { ...file.agentConfiguration, disabledTools: [...disabledTools] } });

describe("ToolSwitchesPage", () => {
  it("names every action in plain words, says how many are off and allows everything again", async () => {
    I18nInitializer.setup("en");
    const file = withOff(await project(), ["delete_path", "web_search", "web_fetch", "download_file"]);
    const changes: (readonly string[])[] = [];

    render(<ToolSwitchesPage project={file} home={false} onChange={(disabled) => changes.push(disabled)} />);

    expect(screen.getByText(/“Switches site”/u)).toBeTruthy();
    expect(screen.getByTestId("security-summary").textContent).toContain("4 actions are turned off.");

    // Every action has its own words (a missing one fails the translation guard), none shows its tool name.
    for (const group of TOOL_SWITCH_GROUPS) {
      const trigger = screen.getByTestId(`security-group-${group.id}`).querySelector("[data-slot=collapsible-trigger]");

      if (trigger !== null) {
        fireEvent.click(trigger);
      }
    }

    expect(screen.getByText("Delete files and folders")).toBeTruthy();
    expect(screen.queryByText("delete_path")).toBeNull();
    expect(screen.getByTestId("security-group-files").textContent).toContain("7 of 8 allowed");
    expect(screen.getByTestId("security-group-web").textContent).toContain("Off");

    fireEvent.click(screen.getByTestId("security-switch-web"));
    expect(new Set(changes.at(-1))).toEqual(new Set(["delete_path"]));

    fireEvent.click(screen.getByTestId("security-tool-read_file"));
    expect(new Set(changes.at(-1))).toEqual(new Set(["delete_path", "read_file"]));

    fireEvent.click(screen.getByTestId("security-allow-all"));
    expect(changes.at(-1)).toEqual([]);
  });
});
