import { describe, expect, it } from "vitest";

import type { ChatWorkspace } from "@/Views/Hooks/App/Interfaces/ChatWorkspace";
import { WorkspacePrompt } from "@/Views/Models/Chat/Runtime/WorkspacePrompt";

const workspace: ChatWorkspace = {
  home: "C:/prompt-home",
  scratch: null,
  folder: "C:/prompt-home",
  instructions: null,
  skills: [{ name: "droppy-guide", description: "A folder's own guide.", path: "C:/prompt-home/.agents/skills/droppy-guide/SKILL.md", scope: "global" }],
  mcpServers: [],
  commands: [],
  refresh: () => undefined,
  place: () => Promise.resolve({ folder: "C:/prompt-home", home: "C:/prompt-home" }),
};

describe("WorkspacePrompt", () => {
  it("lists Droppy's own skills first, and leaves out the guide while the user has it switched off", () => {
    const on = WorkspacePrompt.resources(workspace, null)?.skills.map((skill) => skill.name);
    const off = WorkspacePrompt.resources(workspace, null, ["droppy-guide"])?.skills.map((skill) => skill.name);

    expect(on).toEqual(["droppy-guide", "droppy-setup", "droppy-computer-use"]);
    expect(off).toEqual(["droppy-setup", "droppy-computer-use"]);
  });
});
