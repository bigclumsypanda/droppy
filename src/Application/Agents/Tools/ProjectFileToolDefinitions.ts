import { NON_NEGATIVE_INTEGER } from "../Config/ToolSchemaFragments";
import type { DroppyToolDefinition } from "../Interfaces/DroppyToolDefinition";
import { MagnifierArguments } from "../Models/MagnifierArguments";
import { AgentToolValidation } from "./AgentToolValidation";

export class ProjectFileToolDefinitions
{
  private static readonly FILE = { type: "string", description: "File id (f3a9c01b2e4d1) or name from the turn context." };

  static create(): readonly DroppyToolDefinition[]
  {
    return [
      AgentToolValidation.defineReadTool({
        name: "list_project_files",
        description: "List the project's files (pictures, SVG files, documents) with ids, names, kinds and sizes.",
        inputSchema: AgentToolValidation.objectSchema({
          query: { type: "string", description: "Part of a file name." },
          kind: { type: "string", enum: ["image", "vector", "document"] },
          offset: NON_NEGATIVE_INTEGER,
          limit: { type: "integer", minimum: 1, maximum: 200 },
        }),
        validateFields: (input) => AgentToolValidation.optionalNonEmptyString(input, "query"),
      }),
      AgentToolValidation.defineReadTool({
        name: "read_project_file",
        description:
          "Read one project file: a picture comes back as an image, an SVG as its sanitized markup plus a rendered image, a document as text in parts (pass part for the next). A picture arrives reduced; pass region to look at a detail up close (grid adds rulers, pick reads exact colors).",
        inputSchema: AgentToolValidation.objectSchema({ file: ProjectFileToolDefinitions.FILE, part: { type: "integer", minimum: 1 }, ...MagnifierArguments.properties }, ["file"]),
        validateFields: (input) => ProjectFileToolDefinitions.checkFile(input) ?? MagnifierArguments.validate(input),
      }),
      AgentToolValidation.defineTool({
        name: "save_image_from_url",
        description:
          "Save the picture a link points to (a URL a tool result gave) into the project's files; it is then an ordinary project file you read or send by id. PNG, JPEG, WebP, GIF and SVG are kept as they are, other picture formats become PNG.",
        inputSchema: AgentToolValidation.objectSchema({
          url: { type: "string", description: "https:// link to the picture (http:// only on this computer)." },
          name: { type: "string", description: "File name; defaults to the link's file name. The extension follows the picture's type." },
        }, ["url"]),
        validateFields: (input) => ProjectFileToolDefinitions.checkUrl(input) ?? AgentToolValidation.optionalNonEmptyString(input, "name"),
      }),
    ];
  }

  private static checkUrl(input: Record<string, unknown>): string | null
  {
    const url = input["url"];

    return typeof url === "string" && /^https?:\/\//iu.test(url.trim()) ? null : "url must be an http(s) link";
  }

  private static checkFile(input: Record<string, unknown>): string | null
  {
    return AgentToolValidation.nonEmptyString(input["file"]) ? null : "file must be a file id or name from list_project_files";
  }
}
