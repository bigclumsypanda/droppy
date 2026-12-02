import type { BeforeToolCallContext } from "@earendil-works/pi-agent-core";
import { describe, expect, it } from "vitest";

import { PiToolPolicy } from "@/Application/Agents/Pi/Models/PiToolPolicy";

function context(toolName: string): BeforeToolCallContext
{
  return { toolCall: { name: toolName } } as unknown as BeforeToolCallContext;
}

describe("PiToolPolicy", () => {
  it("rejects unknown tools and the app's own page, settings and credentials, and allows the workspace tools", () => {
    for (const name of ["bash", "shell_exec", "eval_js", "get_secret", "sql_query", "mystery_tool", "create_layer", "get_layer"]) {
      expect(() => PiToolPolicy.assertAllowed([name])).toThrow();
    }

    expect(() => PiToolPolicy.assertAllowed(["read_file", "edit_file", "run_command", "web_fetch", "download_file"])).not.toThrow();
  });

  it("blocks a tool call that is not in the allowed set and allows registered ones", async () => {
    const beforeToolCall = PiToolPolicy.createBeforeToolCall(new Set(["read_project_file"]));

    expect(await beforeToolCall(context("read_project_file"))).toBeUndefined();
    expect(await beforeToolCall(context("bash"))).toMatchObject({ block: true });
  });
});
