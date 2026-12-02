import type { DroppyBoundTool } from "../../Interfaces/DroppyBoundTool";
import type { AgentBackground } from "../../Models/AgentBackground";
import { WorkspaceFileTools } from "./WorkspaceFileTools";
import { WorkspaceJobTools } from "./WorkspaceJobTools";
import { WorkspaceMediaTool } from "./WorkspaceMediaTool";
import { WorkspaceRunWebTools } from "./WorkspaceRunWebTools";
import type { WorkspaceToolDependencies } from "./WorkspaceToolDependencies";
import { WorkspaceToolSupport } from "./WorkspaceToolSupport";

export class WorkspaceToolSet
{
  static create(dependencies: WorkspaceToolDependencies, windows: boolean, background?: { readonly background: AgentBackground; readonly chatId: string }): readonly DroppyBoundTool[]
  {
    const support = new WorkspaceToolSupport(dependencies);
    const jobs = background === undefined ? null : new WorkspaceJobTools(support, background.background, background.chatId);

    const media = support.media === undefined ? [] : [new WorkspaceMediaTool(support).create()];

    return [...new WorkspaceFileTools(support).create(), ...media, ...new WorkspaceRunWebTools(support, windows, jobs).create(), ...(jobs?.create() ?? [])];
  }
}
