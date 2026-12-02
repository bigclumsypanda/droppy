import type { WorkspacePort } from "@/Application/Ports/Interfaces/WorkspacePort";
import { WorkspacePaths } from "@/Application/Workspace/Models/WorkspacePaths";

import type { DroppyBoundTool } from "../../Interfaces/DroppyBoundTool";
import type { DroppyToolHandlerContext } from "../../Interfaces/DroppyToolHandlerContext";
import type { DroppyToolOutcome } from "../../Types/DroppyToolOutcome";
import type { WorkspaceToolDependencies } from "./WorkspaceToolDependencies";

export class WorkspaceToolSupport
{
  readonly port: WorkspacePort;
  private readonly dependencies: WorkspaceToolDependencies;

  constructor(dependencies: WorkspaceToolDependencies)
  {
    this.dependencies = dependencies;
    this.port = dependencies.port;
  }

  wrote(path: string): void
  {
    this.dependencies.wrote?.(path);
  }

  get media(): WorkspaceToolDependencies["media"]
  {
    return this.dependencies.media;
  }

  get web(): WorkspaceToolDependencies["web"]
  {
    return this.dependencies.web;
  }

  async folder(): Promise<string>
  {
    return (await this.dependencies.place()).folder;
  }

  async path(value: unknown): Promise<string>
  {
    const place = await this.dependencies.place();

    return WorkspacePaths.resolve(place.folder, place.home, typeof value === "string" && value.trim().length > 0 ? value : ".");
  }

  /** Relative to the folder when it is inside. */
  async shown(path: string): Promise<string>
  {
    return WorkspacePaths.relative(await this.folder(), path);
  }

  bind(definition: Omit<DroppyBoundTool, "handle">, run: (input: Readonly<Record<string, unknown>>, context: DroppyToolHandlerContext) => Promise<DroppyToolOutcome>): DroppyBoundTool
  {
    return {
      ...definition,
      handle: async (input, context) => {
        if (!context.isCurrent()) {
          return { ok: false, error: "the conversation moved on" };
        }

        try {
          return await run(input, context);
        } catch (error) {
          return { ok: false, error: WorkspaceToolSupport.message(error) };
        }
      },
    };
  }

  static text(value: unknown, field: string, required = true): string | null
  {
    if (value === undefined && !required) {
      return null;
    }

    return typeof value === "string" && (value.length > 0 || !required) ? null : `${field} must be a non-empty string`;
  }

  static message(error: unknown): string
  {
    if (error instanceof Error) {
      return error.message;
    }

    if (typeof error === "object" && error !== null && "message" in error && typeof error.message === "string") {
      return error.message;
    }

    return String(error);
  }
}
