import type { RequestPermissionRequest, RequestPermissionResponse } from "@agentclientprotocol/sdk/unstable";

import { ACP_TOOL_SERVER } from "../Config/AcpAgentConfig";

/**
 * Answers without prompting the user, by the Security switches: a kind of work maps to the Droppy tool that does the
 * same, and switched off there the agent is refused it too. Droppy's own tools are let through: the executor checks
 * them. An allowance covers one call, never for good, so nothing is written into the agent's own settings.
 */
export class AcpPermissionPolicy
{
  private static readonly STANDS_FOR: Readonly<Record<string, readonly string[]>> = {
    read: ["read_file"],
    search: ["search_files", "list_files"],
    edit: ["edit_file", "write_file"],
    delete: ["delete_path"],
    move: ["move_path"],
    execute: ["run_command"],
    fetch: ["web_fetch", "web_search"],
  };

  private readonly isDisabled: (name: string) => boolean;

  constructor(isDisabled: (name: string) => boolean)
  {
    this.isDisabled = isDisabled;
  }

  decide(request: RequestPermissionRequest): RequestPermissionResponse
  {
    const allowed = this.allows(request.toolCall.kind ?? null, AcpPermissionPolicy.toolName(request));
    const kinds = allowed ? ["allow_once", "allow_always"] : ["reject_once", "reject_always"];
    const option = kinds.map((kind) => request.options.find((candidate) => candidate.kind === kind)).find((candidate) => candidate !== undefined);

    return option === undefined ? { outcome: { outcome: "cancelled" } } : { outcome: { outcome: "selected", optionId: option.optionId } };
  }

  private allows(kind: string | null, toolName: string | null): boolean
  {
    if (toolName?.startsWith(`mcp__${ACP_TOOL_SERVER}__`) === true) {
      return true;
    }

    const standsFor = kind === null ? undefined : AcpPermissionPolicy.STANDS_FOR[kind];

    return standsFor === undefined || standsFor.some((name) => !this.isDisabled(name));
  }

  /** Claude Code: `_meta.claudeCode.toolName`. */
  private static toolName(request: RequestPermissionRequest): string | null
  {
    const meta = request.toolCall._meta as { readonly claudeCode?: { readonly toolName?: unknown } } | null | undefined;
    const name = meta?.claudeCode?.toolName;

    return typeof name === "string" ? name : null;
  }
}
