import type { McpBindingSources } from "../Interfaces/McpBindingSources";
import type { McpBindingTarget } from "../Interfaces/McpBindingTarget";
import type { McpServerRuntimeState } from "../Interfaces/McpServerRuntimeState";
import type { McpToolBinding } from "../Interfaces/McpToolBinding";
import type { McpToolDescriptor } from "../Interfaces/McpToolDescriptor";
import type { McpToolIssue } from "../Interfaces/McpToolIssue";
import type { RemoteMcpSnapshot } from "../Interfaces/RemoteMcpSnapshot";
import { McpImageArguments } from "./McpImageArguments";
import { McpImageFields } from "./McpImageFields";
import { McpModelPictures } from "./McpModelPictures";
import { McpResultFiles } from "./McpResultFiles";
import type { McpServerRuntime } from "./McpServerRuntime";
import { McpSignInRequiredError } from "./McpSignInRequiredError";
import { McpToolCatalog } from "./McpToolCatalog";
import { McpToolStates } from "./McpToolStates";

export class RemoteMcpRegistry
{
  /**
   * `sources.project` gives, at each call, the project it is made in (null: no pictures to send, no files kept). A
   * reconnecting server keeps offering its last tools; `sources.client` reconnects it before such a call is sent.
   */
  static buildBindings(runtimes: readonly McpServerRuntime[], sources: McpBindingSources): {
    readonly bindings: readonly McpToolBinding[];
    readonly issues: readonly McpToolIssue[];
  }
  {
    const bindings: McpToolBinding[] = [];
    const issues: McpToolIssue[] = [];
    const usedNames = new Set<string>();

    for (const runtime of runtimes) {
      if (RemoteMcpRegistry.offers(runtime)) {
        RemoteMcpRegistry.bindServerTools(runtime, { usedNames, bindings, issues, sources });
      }
    }

    return { bindings, issues };
  }

  static snapshot(projectId: string | null, runtimes: readonly McpServerRuntime[], bindings: readonly McpToolBinding[], issues: readonly McpToolIssue[]): RemoteMcpSnapshot
  {
    return {
      projectId,
      servers: runtimes.map((runtime) => RemoteMcpRegistry.toState(runtime, bindings, issues)),
      issues,
    };
  }

  private static offers(runtime: McpServerRuntime): boolean
  {
    return (runtime.status === "connected" && runtime.client !== null) || runtime.status === "reconnecting";
  }

  private static bindServerTools(runtime: McpServerRuntime, into: McpBindingTarget): void
  {
    const { usedNames, bindings, issues, sources } = into;

    const selection = McpToolCatalog.select({
      serverId: runtime.config.id,
      stableKey: runtime.config.stableKey,
      displayName: runtime.config.displayName,
      allowedTools: runtime.config.allowedTools,
      deniedTools: runtime.config.deniedTools,
      tools: runtime.tools,
      usedNames,
    });

    issues.push(...selection.issues);

    for (const registration of selection.registrations) {
      const tool = registration.tool;

      usedNames.add(registration.modelName);

      bindings.push({
        modelName: registration.modelName,
        serverId: runtime.config.id,
        serverDisplayName: runtime.config.displayName,
        toolName: tool.name,
        description: RemoteMcpRegistry.description(tool),
        // References pass the advertised schema; the server's own checks what is sent (McpImageArguments).
        inputSchema: McpImageFields.acceptingReferences(tool.inputSchema),
        readOnly: tool.readOnly,
        call: async (args, signal, options) => {
          // Taken before the call: pictures come from, and files go to, the project the call was made in.
          const access = sources.project();
          const sent = await McpImageArguments.expand(args, tool.inputSchema, access?.images ?? null);
          const client = await sources.client(runtime.config.id);

          const result = await client.callTool({
            name: tool.name,
            args: sent,
            ...(signal === undefined ? {} : { signal }),
            ...(options?.interactive === undefined ? {} : { interactive: options.interactive }),
          }).catch((error: unknown) => {
            throw signal?.aborted === true || error instanceof McpSignInRequiredError ? error : RemoteMcpRegistry.dropped(error);
          });

          if (result.isError || access === null) {
            return result;
          }

          // Kept as the server sent them; shown to the model as PNG or JPEG.
          return McpModelPictures.forModel(await McpResultFiles.keep(result, access.files, tool.name), access.pictures);
        },
      });
    }
  }

  /** As the model reads it: if the connection dropped, trying again reconnects first. */
  private static dropped(error: unknown): Error
  {
    const message = error instanceof Error ? error.message : String(error);

    return new Error(`${message} — if the connection to the server dropped, Droppy reconnects on its own and the call can be tried again.`);
  }

  /** Led by where Droppy pictures go, first so a shortened description keeps it. */
  private static description(tool: McpToolDescriptor): string
  {
    const own = tool.description.length > 0 ? tool.description : `${tool.name} (remote MCP tool)`;
    const pictures = McpImageFields.describe(tool.inputSchema);

    return pictures === null ? own : `${pictures}\n${own}`;
  }

  private static toState(runtime: McpServerRuntime, bindings: readonly McpToolBinding[], issues: readonly McpToolIssue[]): McpServerRuntimeState
  {
    const serverId = runtime.config.id;
    const registered = new Set(bindings.filter((binding) => binding.serverId === serverId).map((binding) => binding.toolName));
    const listed = RemoteMcpRegistry.offers(runtime) ? runtime.tools : [];

    const tools = McpToolStates.build({ server: runtime.config, tools: listed, registered, issues });

    return {
      serverId,
      displayName: runtime.config.displayName,
      status: runtime.status,
      serverName: runtime.serverName,
      serverVersion: runtime.serverVersion,
      protocolVersion: runtime.protocolVersion,
      registeredToolCount: registered.size,
      message: runtime.message,
      nextAttemptAt: runtime.nextAttemptAt,
      tools,
    };
  }
}
