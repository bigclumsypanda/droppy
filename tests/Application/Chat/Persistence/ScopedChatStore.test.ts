import { describe, expect, it } from "vitest";

import type { ChatScope } from "@/Application/Chat/Interfaces/ChatScope";
import { ScopedChatStore } from "@/Application/Chat/Persistence/ScopedChatStore";
import { InMemoryChatRepository } from "@test/Fakes/InMemoryChatRepository";

const PROJECT: ChatScope = { projectId: "project-1" };

describe("ScopedChatStore", () => {
  it("creates, lists and reopens project chats", async () => {
    const store = new ScopedChatStore(new InMemoryChatRepository());
    const first = await store.createChat(PROJECT);
    const second = await store.createChat(PROJECT);
    await store.appendUserTurn(first, "hello pack");
    await store.appendUserTurn(first, "second message");

    const sessions = await store.listSessions(PROJECT);

    expect(sessions).toHaveLength(2);
    expect(sessions.map((session) => session.id).sort()).toEqual([first.id, second.id].sort());
    expect(sessions.every((session) => session.scope.projectId === PROJECT.projectId)).toBe(true);
    expect(await store.getSession(PROJECT, first.id)).toMatchObject({ id: first.id, title: "hello pack" });
    expect((await store.listMessages(first.id)).map((message) => message.role)).toEqual(["user", "user"]);
  });

  it("keeps every chat created concurrently in the scope cache", async () => {
    const store = new ScopedChatStore(new InMemoryChatRepository());

    const [first, second] = await Promise.all([
      store.createChat(PROJECT),
      store.createChat(PROJECT),
    ]);

    const sessions = await store.listSessions(PROJECT);

    expect(sessions).toHaveLength(2);
    expect(new Set(sessions.map((session) => session.id))).toEqual(new Set([first.id, second.id]));
    expect(new Set(sessions.map((session) => session.title))).toEqual(new Set(["Chat 1", "Chat 2"]));
  });

  it("lists every chat of the project, and never another project's", async () => {
    const store = new ScopedChatStore(new InMemoryChatRepository());
    const started = await store.createChat(PROJECT);
    await store.createChat(PROJECT);
    await store.createChat({ projectId: "project-2" });

    expect(await store.listSessions(PROJECT)).toHaveLength(2);
    expect((await store.getSession(PROJECT, started.id))?.scope.projectId).toBe(PROJECT.projectId);
    expect(await store.getSession({ projectId: "project-2" }, started.id)).toBeNull();
  });

  it("tells of a chat's first request, once, and takes a written title only in place of the request's words", async () => {
    const firsts: string[] = [];
    const store = new ScopedChatStore(new InMemoryChatRepository(), { onFirstRequest: (_session, request) => firsts.push(request) });
    const chat = await store.createChat(PROJECT);
    await store.appendUserTurn(chat, "plan a weekend trip to the mountains");
    await store.appendUserTurn(chat, "and pack light");

    expect(firsts).toEqual(["plan a weekend trip to the mountains"]);
    expect(chat.placeholder).toBe(true);
    expect((await store.getSession(PROJECT, chat.id))?.placeholder).toBeUndefined();
    expect(await store.writeTitle(PROJECT, chat.id, "Mountain trip", "something else")).toBeNull();
    expect(await store.writeTitle(PROJECT, chat.id, "Mountain trip", "plan a weekend trip to the mountains")).toMatchObject({ title: "Mountain trip", titled: true, renamed: false });
    // Written once, the request's words are gone: a second title has nothing to replace.
    expect(await store.writeTitle(PROJECT, chat.id, "Trip", "plan a weekend trip to the mountains")).toBeNull();
  });

  it("never writes over a chat the user renamed", async () => {
    const store = new ScopedChatStore(new InMemoryChatRepository());
    const chat = await store.createChat(PROJECT);
    await store.appendUserTurn(chat, "plan a weekend trip");
    await store.renameChat(PROJECT, chat.id, "plan a weekend trip");

    expect(await store.writeTitle(PROJECT, chat.id, "Weekend trip", "plan a weekend trip")).toBeNull();
  });

  it("renames chats and commits model selection without clobbering", async () => {
    const store = new ScopedChatStore(new InMemoryChatRepository());
    const chat = await store.createChat(PROJECT);

    await store.setChatSelection(PROJECT, chat.id, { profileId: "profile-2", modelId: "model-2", reasoningEffort: "high" });

    expect(await store.getSession(PROJECT, chat.id)).toMatchObject({
      profileId: "profile-2",
      modelId: "model-2",
      reasoningEffort: "high",
    });

    const renamed = await store.renameChat(PROJECT, chat.id, "My house");

    expect(renamed?.title).toBe("My house");
    expect(renamed?.renamed).toBe(true);
  });

  it("keeps a chat's time and place when its model or reasoning is chosen, and writes nothing unchanged", async () => {
    const repository = new InMemoryChatRepository();
    const store = new ScopedChatStore(repository);
    const older = await store.createChat(PROJECT);
    await store.appendUserTurn(older, "an older chat");
    const newer = await store.createChat(PROJECT);
    await store.appendUserTurn(newer, "a newer chat");
    const before = await store.getSession(PROJECT, older.id);
    const order = (await store.listSessions(PROJECT)).map((chat) => chat.id);

    await store.setChatSelection(PROJECT, older.id, { profileId: "profile-x", modelId: "model-x", reasoningEffort: "low" });
    await store.setChatReasoningEffort(PROJECT, older.id, "high");

    expect(await store.getSession(PROJECT, older.id)).toMatchObject({ modelId: "model-x", reasoningEffort: "high", updatedAt: before?.updatedAt });
    expect((await store.listSessions(PROJECT)).map((chat) => chat.id)).toEqual(order);

    const same = await store.setChatReasoningEffort(PROJECT, older.id, "high");

    expect(same?.updatedAt).toBe(before?.updatedAt);
  });

  it("deletes history only, keeping committed artwork untouched", async () => {
    const store = new ScopedChatStore(new InMemoryChatRepository());
    const chat = await store.createChat(PROJECT);
    await store.appendUserTurn(chat, "hello");

    expect(await store.deleteChat(PROJECT, chat.id)).toBe(true);
    expect(await store.listSessions(PROJECT)).toHaveLength(0);
    expect(await store.deleteChat(PROJECT, chat.id)).toBe(false);
  });

  it("archives a chat by hand, keeping its transcript, and restores it", async () => {
    const store = new ScopedChatStore(new InMemoryChatRepository());
    const chat = await store.createChat(PROJECT);
    await store.createChat(PROJECT);
    await store.appendUserTurn(chat, "hello story");

    expect(await store.archiveChat(PROJECT, chat.id)).toBe(true);
    expect(await store.listSessions(PROJECT)).toHaveLength(1);

    const archived = await store.listArchived("project-1");

    expect(archived.map((session) => session.id)).toEqual([chat.id]);
    expect(typeof archived[0]?.archivedScope?.archivedAt).toBe("string");
    expect(await store.listMessages(chat.id)).toHaveLength(1);

    expect(await store.unarchiveChat(PROJECT, chat.id)).toBe(true);
    expect(await store.listSessions(PROJECT)).toHaveLength(2);
  });
});
