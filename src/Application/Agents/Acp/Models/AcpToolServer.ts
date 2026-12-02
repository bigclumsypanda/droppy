import { fromMcpServer, type McpServerAdapter } from "@agentclientprotocol/sdk/experimental/mcp-server";
import { type CallToolResult, fromJsonSchema, type JsonSchemaType, McpServer } from "@modelcontextprotocol/server";

import type { PiAgentTool } from "../../Pi/Types/PiAgentTool";
import { ToolResultContentBuilder } from "../../Tools/ToolResultContentBuilder";
import { ACP_TOOL_SERVER } from "../Config/AcpAgentConfig";
import { ACCEPT_AS_IS } from "../Config/AcpSchemaConfig";
import type { AcpToolTable } from "../Interfaces/AcpToolTable";

/**
 * Served over the ACP connection itself (MCP-over-ACP, no port). Calls run through the turn's tool executor, as Pi's
 * adapter does, so validation and switches are the same whichever agent calls. The library builds a fresh server for
 * every MCP request, so each request sees the turn's current tools.
 */
export class AcpToolServer
{
  readonly adapter: McpServerAdapter;
  private table: AcpToolTable | null = null;
  private calls = 0;

  constructor()
  {
    this.adapter = fromMcpServer((_context, acp) => this.server(acp.toolCallId));
  }

  serve(table: AcpToolTable): void
  {
    this.table = table;
  }

  private server(toolCallId: string | undefined): McpServer
  {
    const server = new McpServer({ name: ACP_TOOL_SERVER, version: "1.0.0" }, { jsonSchemaValidator: ACCEPT_AS_IS });

    for (const definition of this.table?.definitions ?? []) {
      server.registerTool(
        definition.name,
        { description: definition.description, inputSchema: fromJsonSchema(definition.inputSchema as JsonSchemaType, ACCEPT_AS_IS) },
        (input: unknown) => this.call(definition.name, input, toolCallId),
      );
    }

    for (const tool of this.table?.remote ?? []) {
      server.registerTool(
        tool.name,
        { description: tool.description, inputSchema: fromJsonSchema(tool.parameters as JsonSchemaType, ACCEPT_AS_IS) },
        (input: unknown) => this.callRemote(tool, input, toolCallId),
      );
    }

    return server;
  }

  /** Its content goes back as it came. */
  private async callRemote(tool: PiAgentTool, input: unknown, toolCallId: string | undefined): Promise<CallToolResult>
  {
    this.calls += 1;

    try {
      const result = await tool.execute(toolCallId ?? `acp-call-${this.calls}`, input, this.table?.signal);

      return { content: await this.observed(tool.name, result.content), ...(result.isError === true ? { isError: true } : {}) };
    } catch (error) {
      return { content: [{ type: "text", text: error instanceof Error ? error.message : String(error) }], isError: true };
    }
  }

  private async call(name: string, input: unknown, toolCallId: string | undefined): Promise<CallToolResult>
  {
    const table = this.table;

    if (table === null) {
      return { content: [{ type: "text", text: "Droppy has no turn under way; nothing was done." }], isError: true };
    }

    this.calls += 1;
    const outcome = await table.call(name, input, toolCallId ?? `acp-call-${this.calls}`);

    if (!outcome.ok) {
      return { content: [{ type: "text", text: outcome.error }], isError: true };
    }

    return { content: await this.observed(name, ToolResultContentBuilder.build(outcome)) };
  }

  private async observed(name: string, content: CallToolResult["content"]): Promise<CallToolResult["content"]>
  {
    const news = await this.table?.observe?.(name, content.some((block) => block.type === "image")) ?? null;

    if (news === null) {
      return content;
    }

    const image = news.image === undefined ? [] : [{ type: "image" as const, data: news.image.dataBase64, mimeType: news.image.mediaType }];

    return [...content, { type: "text", text: news.summary }, ...image];
  }
}
