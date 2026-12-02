import { describe, expect, it } from "vitest";

import type { DroppyBoundTool } from "@/Application/Agents/Interfaces/DroppyBoundTool";
import { WorkspaceToolSet } from "@/Application/Agents/Tools/Workspace/WorkspaceToolSet";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";

const FOLDER = "/home/user/site";

function tools(bridge: MockNativeBridge): ReadonlyMap<string, DroppyBoundTool>
{
  const set = WorkspaceToolSet.create({
    port: bridge,
    web: {
      search: () => Promise.resolve({ results: [], answeredBy: [], note: null, unavailable: false }),
      read: () => Promise.reject(new Error("offline")),
      download: () => Promise.reject(new Error("offline")),
    },
    place: () => Promise.resolve({ folder: FOLDER, home: "/home/user" }),
  }, false);

  return new Map(set.map((tool) => [tool.name, tool]));
}

async function run(tool: DroppyBoundTool | undefined, input: Record<string, unknown>): Promise<Awaited<ReturnType<DroppyBoundTool["handle"]>>>
{
  return tool!.handle(input, { contextKey: "test", isCurrent: () => true });
}

async function text(bridge: MockNativeBridge, path: string): Promise<string>
{
  return (await bridge.readWorkspaceText(path)).content;
}

describe("workspace file tools", () => {
  it("writes, reads with line numbers, edits one unique match and refuses an ambiguous one", async () => {
    const bridge = new MockNativeBridge({});
    const set = tools(bridge);

    expect(await run(set.get("write_file"), { path: "notes/a.txt", content: "one\ntwo\ntwo\n" })).toMatchObject({ ok: true });
    expect(await run(set.get("read_file"), { path: "notes/a.txt" })).toMatchObject({ ok: true, summary: expect.stringContaining("     2\ttwo") as unknown });

    expect(await run(set.get("edit_file"), { path: "notes/a.txt", old_text: "two", new_text: "2" })).toMatchObject({ ok: false, error: expect.stringContaining("2 times") as unknown });
    expect(await run(set.get("edit_file"), { path: "notes/a.txt", old_text: "one", new_text: "1" })).toMatchObject({ ok: true });
    expect(await run(set.get("edit_file"), { path: "notes/a.txt", old_text: "two", new_text: "2", replace_all: true })).toMatchObject({ ok: true });
    expect(await text(bridge, `${FOLDER}/notes/a.txt`)).toBe("1\n2\n2\n");
  });

  it("matches text written with \\n in a file that uses \\r\\n, and keeps the file's line ends", async () => {
    const bridge = new MockNativeBridge({});
    await bridge.writeWorkspaceBytes(`${FOLDER}/win.txt`, new TextEncoder().encode("alpha\r\nbeta\r\n"));

    expect(await run(tools(bridge).get("edit_file"), { path: "win.txt", old_text: "alpha\nbeta", new_text: "a\nb" })).toMatchObject({ ok: true });
    expect(await text(bridge, `${FOLDER}/win.txt`)).toBe("a\r\nb\r\n");
  });

  it("searches, moves and trashes, but never the chat's own folder", async () => {
    const bridge = new MockNativeBridge({});
    const set = tools(bridge);
    await run(set.get("write_file"), { path: "src/main.ts", content: "const answer = 42;\n" });

    expect(await run(set.get("search_files"), { pattern: "answer" })).toMatchObject({ ok: true, summary: "src/main.ts:1: const answer = 42;" });
    expect(await run(set.get("move_path"), { from: "src/main.ts", to: "src/index.ts" })).toMatchObject({ ok: true });
    expect((await bridge.pathInfo(`${FOLDER}/src/index.ts`)).exists).toBe(true);
    expect(await run(set.get("delete_path"), { path: "." })).toMatchObject({ ok: false });
    expect(await run(set.get("delete_path"), { path: "src/index.ts" })).toMatchObject({ ok: true });
    expect((await bridge.pathInfo(`${FOLDER}/src/index.ts`)).exists).toBe(false);
  });
});
