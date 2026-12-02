// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { DatabaseServiceFactory } from "@/Application/Persistence/Database/DatabaseServiceFactory";
import { ProjectLibraryService } from "@/Application/Projects/Library/Models/ProjectLibraryService";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";
import { ProjectSettingsPage } from "@/Views/Containers/Projects/ProjectSettingsPage";
import type { ChatWorkspace } from "@/Views/Hooks/App/Interfaces/ChatWorkspace";
import { I18nInitializer } from "@/Views/Translations";

function workspace(overrides: Partial<ChatWorkspace> = {}): ChatWorkspace
{
  return {
    home: "/home/user",
    scratch: null,
    folder: "/home/user/site",
    instructions: null,
    skills: [],
    mcpServers: [],
    commands: [],
    refresh: () => undefined,
    place: () => Promise.resolve({ folder: "/home/user/site", home: "/home/user" }),
    ...overrides,
  };
}

async function fixture()
{
  const bridge = new MockNativeBridge({});
  const persistence = DatabaseServiceFactory.create(bridge);
  await persistence.init();
  const library = new ProjectLibraryService(persistence.projects);
  const project = await library.create("Site", "/home/user/site");

  return { bridge, library, project };
}

describe("Project settings", () => {
  it("shows the folder, edits AGENTS.md, lists both levels of skills and servers and adds a server to .mcp.json", async () => {
    I18nInitializer.setup("en");
    const { bridge, library, project } = await fixture();
    await bridge.writeWorkspaceBytes("/home/user/site/AGENTS.md", new TextEncoder().encode("# Site\n\nBuild with pnpm.\n"));
    let refreshed = 0;

    const current = workspace({
      refresh: () => {
        refreshed += 1;
      },
      skills: [
        { name: "deploy", description: "Ship the site.", path: "/home/user/site/.agents/skills/deploy/SKILL.md", scope: "project" },
        { name: "notes", description: "Keep notes.", path: "/home/user/.agents/skills/notes/SKILL.md", scope: "global" },
      ],
      mcpServers: [{ name: "files", scope: "global", file: "/home/user/.mcp.json", config: null, problem: "switched off in the file" }],
    });

    render(
      <ProjectSettingsPage
        projectFile={project}
        projectFiles={library.active}
        workspace={current}
        builtInSkills={{ off: [], set: () => undefined }}
        port={bridge}
        mcp={{ projectId: null, servers: [], issues: [] }}
        onSignIn={() => Promise.resolve()}
        home={false}
        onChooseFolder={() => undefined}
        onError={(error) => {
          throw error;
        }}
      />,
    );

    expect(screen.getByTestId("project-folder-path").textContent).toBe("/home/user/site");
    expect(screen.getByText("deploy")).toBeTruthy();
    expect(screen.getByText("notes")).toBeTruthy();
    expect(screen.getByText("Switched off")).toBeTruthy();
    // A project's folder is shown, never changed.
    expect(screen.queryByRole("button", { name: "Choose folder…" })).toBeNull();
    await waitFor(() => expect(screen.getByTestId("project-instructions").textContent).toContain("Build with pnpm."));

    fireEvent.click(screen.getByRole("button", { name: "Add server" }));
    fireEvent.change(await screen.findByLabelText("Name"), { target: { value: "files" } });
    fireEvent.change(screen.getByLabelText("Command"), { target: { value: "npx" } });
    fireEvent.change(screen.getByLabelText("Arguments"), { target: { value: '-y "@scope/server files" .' } });
    fireEvent.change(screen.getByLabelText("Environment"), { target: { value: "TOKEN=${TOKEN}" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(refreshed).toBe(1));

    expect(JSON.parse((await bridge.readWorkspaceText("/home/user/site/.mcp.json")).content)).toEqual({
      mcpServers: { files: { command: "npx", args: ["-y", "@scope/server files", "."], env: { TOKEN: "${TOKEN}" } } },
    });
  });
});
