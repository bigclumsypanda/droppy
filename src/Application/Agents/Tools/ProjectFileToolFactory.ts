import type { DroppyBoundTool } from "../Interfaces/DroppyBoundTool";
import type { DroppyToolHandlerContext } from "../Interfaces/DroppyToolHandlerContext";
import type { ProjectFileToolDependencies } from "../Interfaces/ProjectFileToolDependencies";
import type { DroppyToolHandler } from "../Types/DroppyToolHandler";
import type { DroppyToolOutcome } from "../Types/DroppyToolOutcome";
import { ProjectFileReadHandlers } from "./ProjectFileReadHandlers";
import { ProjectFileToolDefinitions } from "./ProjectFileToolDefinitions";

export class ProjectFileToolFactory
{
  static create(dependencies: ProjectFileToolDependencies): readonly DroppyBoundTool[]
  {
    const handlers: Readonly<Record<string, DroppyToolHandler>> = {
      list_project_files: (input) => Promise.resolve(ProjectFileReadHandlers.list(dependencies, input)),
      read_project_file: (input) => ProjectFileReadHandlers.read(dependencies, input),
      save_image_from_url: (input, context) => ProjectFileToolFactory.saveFromUrl(dependencies, input, context),
    };

    return ProjectFileToolDefinitions.create().map((definition) => ({
      ...definition,
      handle: handlers[definition.name] ?? (() => Promise.resolve({ ok: false as const, error: `no handler for '${definition.name}'` })),
    }));
  }

  private static async saveFromUrl(dependencies: ProjectFileToolDependencies, input: Readonly<Record<string, unknown>>, context: DroppyToolHandlerContext): Promise<DroppyToolOutcome>
  {
    const url = String(input["url"]).trim();
    const name = typeof input["name"] === "string" ? input["name"] : null;

    try {
      const file = await dependencies.saveImageFromUrl(url, name, { ...(context.signal === undefined ? {} : { signal: context.signal }), isCurrent: context.isCurrent });

      return { ok: true, summary: `Saved ${file.name} as project file ${file.id}`, data: { file: ProjectFileReadHandlers.describe(file) } };
    } catch (error) {
      return { ok: false, error: `save_image_from_url: ${error instanceof Error ? error.message : String(error)}` };
    }
  }
}
