import { describe, expect, it } from "vitest";

import { DatabaseServiceFactory } from "@/Application/Persistence/Database/DatabaseServiceFactory";
import { ProjectLibraryService } from "@/Application/Projects/Library/Models/ProjectLibraryService";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";

describe("ScopedChatRepository", () => {
  it("stores the project scope and lists one project at a time, archived threads on request", async () => {
    const persistence = DatabaseServiceFactory.create(new MockNativeBridge());
    await persistence.init();

    const session = (id: string, projectId: string, at: string) => persistence.chat.createSession({ id, title: JSON.stringify({ title: id }), createdAt: at, updatedAt: at, projectId });

    await session("story-chat", "project-1", "2026-09-16T00:00:00Z");
    await session("second-chat", "project-1", "2026-09-16T00:00:01Z");
    await session("other-project-chat", "project-2", "2026-09-16T00:00:02Z");

    const projectChats = await persistence.chat.listScopedSessions("project-1");

    expect(projectChats.map((row) => row.id).sort()).toEqual(["second-chat", "story-chat"]);

    await persistence.chat.setArchivedScope("second-chat", JSON.stringify({ archivedAt: "2026-09-16T00:00:03Z" }), "2026-09-16T00:00:03Z");

    expect(await persistence.chat.listScopedSessions("project-1")).toHaveLength(1);
    expect(await persistence.chat.listScopedSessions("project-1", true)).toHaveLength(2);
    expect(await persistence.chat.getSession("story-chat")).toMatchObject({ projectId: "project-1", archivedScope: null });

    await persistence.close();
  });

  it("deletes a project's chats with it, their messages and the pictures they hold", async () => {
    const persistence = DatabaseServiceFactory.create(new MockNativeBridge());
    await persistence.init();

    const projects = new ProjectLibraryService(persistence.projects, () => "2026-11-30T00:00:00.000Z");
    await projects.openLatest("Chats");
    const doomed = await projects.create("Doomed project", "/work/doomed");
    const kept = await projects.create("Kept project", "/work/kept");
    const at = "2026-11-30T00:00:00Z";

    for (const [id, projectId] of [["doomed-chat", doomed.id], ["kept-chat", kept.id]] as const) {
      await persistence.chat.createSession({ id, title: JSON.stringify({ title: id }), createdAt: at, updatedAt: at, projectId });

      await persistence.chat.commitMessage(id, {
        id: `${id}-reply`,
        role: "assistant",
        content: JSON.stringify({ v: 1, replay: { messages: [{ content: [{ type: "image", data: "QUJD" }] }] } }),
        createdAt: at,
      });
    }

    await projects.remove(doomed.id);

    expect(await persistence.chat.getSession("doomed-chat")).toBeNull();
    expect(await persistence.chat.listMessages("doomed-chat")).toEqual([]);
    expect(await persistence.chat.listMessages("kept-chat")).toHaveLength(1);

    await persistence.close();
  });
});
