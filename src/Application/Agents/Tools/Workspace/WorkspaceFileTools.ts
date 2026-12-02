import { WORKSPACE_TOOL_CONFIG } from "../../Config/WorkspaceToolConfig";
import type { DroppyBoundTool } from "../../Interfaces/DroppyBoundTool";
import { AgentToolValidation } from "../AgentToolValidation";
import { WorkspaceToolSupport } from "./WorkspaceToolSupport";

/** Delete goes to the trash. */
export class WorkspaceFileTools
{
  private readonly support: WorkspaceToolSupport;

  constructor(support: WorkspaceToolSupport)
  {
    this.support = support;
  }

  create(): readonly DroppyBoundTool[]
  {
    return [this.read(), this.write(), this.edit(), this.list(), this.search(), this.move(), this.remove()];
  }

  private read(): DroppyBoundTool
  {
    return this.support.bind(
      AgentToolValidation.defineReadTool({
        name: "read_file",
        description: `Read a file. Text comes as numbered lines (up to ${WORKSPACE_TOOL_CONFIG.readLines}; page with offset/limit); a picture (png, jpg, gif, webp) comes as an image.`,
        inputSchema: AgentToolValidation.objectSchema({
          path: { type: "string", description: "Relative to the chat's folder, or absolute." },
          offset: { type: "integer", minimum: 1, description: "First line, from 1." },
          limit: { type: "integer", minimum: 1 },
        }, ["path"]),
        validateFields: (input) => WorkspaceToolSupport.text(input["path"], "path"),
      }),
      async (input) => {
        const path = await this.support.path(input["path"]);
        const extension = path.split(".").pop()?.toLowerCase() ?? "";
        const pictureType = WORKSPACE_TOOL_CONFIG.pictureTypes[extension];

        if (pictureType !== undefined) {
          const bytes = await this.support.port.readWorkspaceBytes(path);

          if (bytes.length > WORKSPACE_TOOL_CONFIG.pictureBytes) {
            return { ok: false, error: `the picture is ${bytes.length} bytes, too big to look at` };
          }

          return { ok: true, data: { path: await this.support.shown(path), image: { mediaType: pictureType, dataBase64: WorkspaceFileTools.base64(bytes) } } };
        }

        const file = await this.support.port.readWorkspaceText(path);

        if (file.binary) {
          return { ok: true, data: { path: await this.support.shown(path), binary: true, size: file.size } };
        }

        const lines = file.content.split(/\r?\n/u);
        const start = Math.max(1, Number(input["offset"] ?? 1));
        const count = Math.min(WORKSPACE_TOOL_CONFIG.readLines, Math.max(1, Number(input["limit"] ?? WORKSPACE_TOOL_CONFIG.readLines)));

        const shown = lines.slice(start - 1, start - 1 + count).map((line, index) =>
          `${String(start + index).padStart(6)}\t${line.length > WORKSPACE_TOOL_CONFIG.lineChars ? `${line.slice(0, WORKSPACE_TOOL_CONFIG.lineChars)}…` : line}`
        );

        const more = start - 1 + count < lines.length ? `\n(${lines.length} lines; continue with offset ${start + count})` : "";

        return { ok: true, summary: `${shown.join("\n")}${more}` };
      },
    );
  }

  private write(): DroppyBoundTool
  {
    return this.support.bind(
      AgentToolValidation.defineTool({
        name: "write_file",
        description: "Create or overwrite a file with the whole content; missing folders are made. To change part of a file use edit_file.",
        inputSchema: AgentToolValidation.objectSchema({ path: { type: "string" }, content: { type: "string" } }, ["path", "content"]),
        validateFields: (input) => WorkspaceToolSupport.text(input["path"], "path") ?? (typeof input["content"] === "string" ? null : "content must be a string"),
      }),
      async (input) => {
        const path = await this.support.path(input["path"]);
        const size = await this.support.port.writeWorkspaceBytes(path, new TextEncoder().encode(String(input["content"])));
        this.support.wrote(path);

        return { ok: true, summary: `Wrote ${await this.support.shown(path)} (${size} bytes).` };
      },
    );
  }

  private edit(): DroppyBoundTool
  {
    return this.support.bind(
      AgentToolValidation.defineTool({
        name: "edit_file",
        description: "Replace exact text in a file. old_text must match once (include surrounding lines to make it unique) unless replace_all. Read the file first.",
        inputSchema: AgentToolValidation.objectSchema({
          path: { type: "string" },
          old_text: { type: "string" },
          new_text: { type: "string" },
          replace_all: { type: "boolean" },
        }, ["path", "old_text", "new_text"]),
        validateFields: (input) =>
          WorkspaceToolSupport.text(input["path"], "path") ?? WorkspaceToolSupport.text(input["old_text"], "old_text") ?? (typeof input["new_text"] === "string" ? null : "new_text must be a string"),
      }),
      async (input) => {
        const path = await this.support.path(input["path"]);
        const file = await this.support.port.readWorkspaceText(path);

        if (file.binary) {
          return { ok: false, error: "the file is not text" };
        }

        const crlf = file.content.includes("\r\n");
        const wanted = String(input["old_text"]);
        const replacement = String(input["new_text"]);
        const [find, put] = crlf && !file.content.includes(wanted) ? [wanted.replace(/\r?\n/gu, "\r\n"), replacement.replace(/\r?\n/gu, "\r\n")] : [wanted, replacement];
        const count = file.content.split(find).length - 1;

        if (count === 0) {
          return { ok: false, error: "old_text was not found; read the file and copy the text exactly" };
        }

        if (count > 1 && input["replace_all"] !== true) {
          return { ok: false, error: `old_text matches ${count} times; give more surrounding text or replace_all: true` };
        }

        const next = input["replace_all"] === true ? file.content.split(find).join(put) : file.content.replace(find, () => put);
        await this.support.port.writeWorkspaceBytes(path, new TextEncoder().encode(next));
        this.support.wrote(path);

        return { ok: true, summary: `Edited ${await this.support.shown(path)} (${input["replace_all"] === true ? count : 1} replacement${count === 1 ? "" : "s"}).` };
      },
    );
  }

  private list(): DroppyBoundTool
  {
    return this.support.bind(
      AgentToolValidation.defineReadTool({
        name: "list_files",
        description: 'List a folder (default: the chat\'s folder). pattern is a glob over paths ("**/*.md", "src/**") and searches all levels; .gitignore\'d files are left out.',
        inputSchema: AgentToolValidation.objectSchema({
          path: { type: "string" },
          pattern: { type: "string" },
          depth: { type: "integer", minimum: 1, maximum: 32, description: "Levels without a pattern; 1 by default." },
        }, []),
        validateFields: (input) => WorkspaceToolSupport.text(input["path"], "path", false) ?? WorkspaceToolSupport.text(input["pattern"], "pattern", false),
      }),
      async (input) => {
        const path = await this.support.path(input["path"]);
        const pattern = typeof input["pattern"] === "string" ? input["pattern"] : undefined;
        const listing = await this.support.port.listFolder(path, { depth: pattern === undefined ? Number(input["depth"] ?? 1) : 32, ...(pattern === undefined ? {} : { pattern }), limit: 1000 });
        const lines = listing.entries.map((entry) => entry.kind === "dir" ? `${entry.path}/` : `${entry.path} (${entry.size} B)`);

        return { ok: true, summary: `${lines.join("\n") || "(empty)"}${listing.truncated ? "\n(more left out; narrow the pattern)" : ""}` };
      },
    );
  }

  private search(): DroppyBoundTool
  {
    return this.support.bind(
      AgentToolValidation.defineReadTool({
        name: "search_files",
        description: "Search file contents with a regular expression (Rust regex syntax) under a folder or in one file; glob limits which files.",
        inputSchema: AgentToolValidation.objectSchema({
          pattern: { type: "string" },
          path: { type: "string" },
          glob: { type: "string", description: 'e.g. "*.ts" or "src/**/*.md".' },
          ignore_case: { type: "boolean" },
        }, ["pattern"]),
        validateFields: (input) => WorkspaceToolSupport.text(input["pattern"], "pattern") ?? WorkspaceToolSupport.text(input["glob"], "glob", false),
      }),
      async (input) => {
        const path = await this.support.path(input["path"]);

        const found = await this.support.port.searchFiles(path, String(input["pattern"]), {
          ...(typeof input["glob"] === "string" ? { glob: input["glob"] } : {}),
          ignoreCase: input["ignore_case"] === true,
          limit: 200,
        });

        const lines = found.matches.map((match) => `${match.path}:${match.line}: ${match.text}`);

        return { ok: true, summary: `${lines.join("\n") || "No matches."}${found.truncated ? "\n(more left out; narrow the search)" : ""}` };
      },
    );
  }

  private move(): DroppyBoundTool
  {
    return this.support.bind(
      AgentToolValidation.defineTool({
        name: "move_path",
        description: "Move or rename a file or folder; the target must not exist.",
        inputSchema: AgentToolValidation.objectSchema({ from: { type: "string" }, to: { type: "string" } }, ["from", "to"]),
        validateFields: (input) => WorkspaceToolSupport.text(input["from"], "from") ?? WorkspaceToolSupport.text(input["to"], "to"),
      }),
      async (input) => {
        const from = await this.support.path(input["from"]);
        const to = await this.support.path(input["to"]);
        await this.support.port.movePath(from, to);

        return { ok: true, summary: `Moved to ${await this.support.shown(to)}.` };
      },
    );
  }

  private remove(): DroppyBoundTool
  {
    return this.support.bind(
      AgentToolValidation.defineTool({
        name: "delete_path",
        description: "Move a file or folder to the system trash.",
        inputSchema: AgentToolValidation.objectSchema({ path: { type: "string" } }, ["path"]),
        validateFields: (input) => WorkspaceToolSupport.text(input["path"], "path"),
      }),
      async (input) => {
        const path = await this.support.path(input["path"]);

        if (path === await this.support.folder()) {
          return { ok: false, error: "the chat's own folder cannot be deleted" };
        }

        await this.support.port.trashPath(path);

        return { ok: true, summary: `Moved ${await this.support.shown(path)} to the trash.` };
      },
    );
  }

  private static base64(bytes: Uint8Array): string
  {
    let binary = "";

    for (let index = 0; index < bytes.length; index += 0x8000) {
      binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
    }

    return btoa(binary);
  }
}
