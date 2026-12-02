import { describe, expect, it } from "vitest";

import { DatabaseServiceFactory } from "@/Application/Persistence/Database/DatabaseServiceFactory";
import type { DatabaseService } from "@/Application/Persistence/Interfaces/DatabaseService";
import { ProjectLibraryService } from "@/Application/Projects/Library/Models/ProjectLibraryService";
import type { ProjectRevisionEvent } from "@/Application/Projects/ProjectFiles/Interfaces/ProjectRevisionEvent";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";

const SHA_A = "a".repeat(64);
const SHA_B = "b".repeat(64);

/** A clock that moves one second per reading. */
async function library(): Promise<{ readonly persistence: DatabaseService; readonly projects: ProjectLibraryService }>
{
  const persistence = DatabaseServiceFactory.create(new MockNativeBridge());
  await persistence.init();
  let tick = 0;
  const now = (): string => new Date(Date.UTC(2026, 10, 1, 0, 0, tick++)).toISOString();

  return { persistence, projects: new ProjectLibraryService(persistence.projects, now) };
}

function file(id: string, name: string, sha256: string)
{
  return { id, name, mediaType: "text/markdown", sizeBytes: 3, sha256, addedAt: "2026-11-01T00:00:00.000Z" };
}

describe("ProjectLibraryService", () => {
  it("keeps Droppy's own agent's projects and ACP mode's apart, each with its own chats with no project", async () => {
    const { projects } = await library();

    const ownHome = await projects.openLatest("Chats");
    const acpHome = await projects.openLatest("Chats", "acp");
    const acpProject = await projects.create("Agent work", "/work/agent", "acp");
    const ownProject = await projects.create("Own work", "/work/own");

    expect(ownHome.id).toBe("home");
    expect(acpHome.id).toBe("home-acp");
    expect(projects.isHome("home-acp")).toBe(true);

    expect((await projects.list()).map((project) => [project.id, project.runtime, project.home])).toEqual(expect.arrayContaining([
      ["home", "pi", true],
      ["home-acp", "acp", true],
      [acpProject.id, "acp", false],
      [ownProject.id, "pi", false],
    ]));

    // Each mode comes back to the project of its own opened last.
    expect((await projects.openLatest("Chats", "acp")).id).toBe(acpProject.id);
    expect((await projects.openLatest("Chats", "pi")).id).toBe(ownProject.id);

    // Removing the open ACP project opens another of ACP mode, not one of Droppy's own agent.
    await projects.open(acpProject.id);
    await projects.remove(acpProject.id);
    expect(projects.active.current()?.id).toBe("home-acp");
    await expect(projects.remove("home-acp")).rejects.toThrow("cannot be deleted");
  });

  it("creates a project with a cleaned name and makes it the active one", async () => {
    const { projects } = await library();
    const events: ProjectRevisionEvent[] = [];
    projects.active.subscribe((event) => events.push(event));

    const created = await projects.create("  Spanish \n verbs  ");

    expect(created.name).toBe("Spanish verbs");
    expect(projects.active.current()).toEqual(created);
    expect(events).toEqual([expect.objectContaining({ type: "project-opened", projectId: created.id })]);
    expect((await projects.create("   ")).name).toBe("Untitled");
  });

  it("keeps the user's order, opens the project opened last, and makes the chats with no project the first time", async () => {
    const { projects } = await library();

    const home = await projects.openLatest("Chats");

    expect(home).toMatchObject({ id: "home", name: "Chats" });

    const second = await projects.create("Second", "/work/second");

    expect((await projects.list()).map((project) => project.name)).toEqual(["Second", "Chats"]);
    expect((await projects.list())[0]).toMatchObject({ folder: "/work/second", home: false });

    await projects.reorder([home.id, second.id]);
    await projects.open(second.id);

    expect((await projects.list()).map((project) => project.id)).toEqual([home.id, second.id]);
    expect((await projects.openLatest("Unused")).id).toBe(second.id);
    await expect(projects.open("project-missing")).rejects.toThrow("there is no project project-missing");
  });

  it("reopening the active project changes nothing and tells nobody", async () => {
    const { projects } = await library();
    const created = await projects.create("Only");
    let changes = 0;

    projects.subscribe(() => {
      changes += 1;
    });

    expect(await projects.open(created.id)).toBe(projects.active.current());
    expect(changes).toBe(0);
  });

  it("renames a project and the active view follows", async () => {
    const { projects } = await library();
    const created = await projects.create("Draft");
    const revision = projects.active.revision;

    await projects.rename(created.id, "  Final  ");

    expect(projects.active.current()?.name).toBe("Final");
    expect(projects.active.revision).toBe(revision + 1);
    expect((await projects.list())[0]?.name).toBe("Final");

    // The same name, or a project that is gone, writes nothing.
    await projects.rename(created.id, "Final");
    await projects.rename("project-missing", "Other");

    expect(projects.active.revision).toBe(revision + 1);
  });

  it("removes a project, opens another when it was the active one, and never removes the last one", async () => {
    const { projects } = await library();
    const kept = await projects.create("Kept");
    const removed = await projects.create("Removed");

    await projects.remove(removed.id);

    expect((await projects.list()).map((project) => project.id)).toEqual([kept.id]);
    expect(projects.active.current()?.id).toBe(kept.id);
    await expect(projects.remove(kept.id)).rejects.toThrow("the last project cannot be deleted");
    expect(await projects.list()).toHaveLength(1);
  });

  it("writes an accessor change as the next revision and counts its files", async () => {
    const { persistence, projects } = await library();
    const created = await projects.create("Files");
    const accessor = projects.active.accessor()!;
    const events: ProjectRevisionEvent[] = [];
    projects.active.subscribe((event) => events.push(event));

    await accessor.update({ ...accessor.get(), files: [file("fa", "notes.md", SHA_A)] }, "Add notes");

    expect(projects.active.revision).toBe(1);
    expect(projects.active.coordinator()).toMatchObject({ revision: 1, state: { files: [{ id: "fa" }] } });
    expect(events).toEqual([{ type: "project-revision", revision: 1, source: "user" }]);
    expect((await projects.list())[0]).toMatchObject({ id: created.id, fileCount: 1 });

    // A fresh library over the same index (a restart) reads the change back.
    const restarted = new ProjectLibraryService(persistence.projects);
    expect((await restarted.open(created.id)).files.map((entry) => entry.name)).toEqual(["notes.md"]);
  });

  it("rejects a change computed from a revision another writer already moved past", async () => {
    const { persistence, projects } = await library();
    const created = await projects.create("Contested");
    const accessor = projects.active.accessor()!;
    const row = (await persistence.projects.get(created.id))!;

    // Another writer (another window, a rename elsewhere) moves the row on.
    expect(await persistence.projects.update({ ...row, name: "Elsewhere", revision: row.revision + 1 }, row.revision)).toBe(true);

    await expect(accessor.update({ ...accessor.get(), name: "Here" }, "Rename")).rejects.toThrow("the project changed meanwhile");
    expect((await persistence.projects.get(created.id))?.name).toBe("Elsewhere");
    expect(projects.active.revision).toBe(row.revision);
  });

  it("refuses an accessor of a project that is no longer the active one", async () => {
    const { projects } = await library();
    await projects.create("First");
    const stale = projects.active.accessor()!;
    const before = stale.get();

    await projects.create("Second");

    expect(() => stale.get()).toThrow("no longer the active one");
    await expect(stale.update(before, "Late")).rejects.toThrow("no longer the active one");
  });

  it("names every file any project keeps, and none at all when a file list cannot be read", async () => {
    const { persistence, projects } = await library();
    const first = await projects.create("First");
    await projects.active.accessor()!.update({ ...projects.active.current()!, files: [file("fa", "a.md", SHA_A)] }, "Add a");
    await projects.create("Second");
    await projects.active.accessor()!.update({ ...projects.active.current()!, files: [file("fb", "b.md", SHA_B), file("fa", "a.md", SHA_A)] }, "Add b");

    expect(await projects.referencedFiles()).toEqual(new Set([SHA_A, SHA_B]));

    const row = (await persistence.projects.get(first.id))!;
    await persistence.projects.update({ ...row, files: "{not json", revision: row.revision + 1 }, row.revision);

    // An unreadable list could name anything: sweep nothing rather than lose its files.
    expect(await projects.referencedFiles()).toBeNull();
  });
});
