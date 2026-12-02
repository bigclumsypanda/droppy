import { act, cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import type { ScopedChatSession } from "@/Application/Chat/Interfaces/ScopedChatSession";
import { ChatSidebar } from "@/Views/Containers/App/ChatSidebar";
import { I18nInitializer } from "@/Views/Translations";

class SidebarResizeObserver
{
  observe(): void
  {}

  unobserve(): void
  {}

  disconnect(): void
  {}
}

const PROJECTS = [
  { id: "draft-home", name: "Chats", fileCount: 0, updatedAt: "2026-12-01T12:00:00.000Z", folder: null, home: true, runtime: "pi" as const },
  { id: "draft-house", name: "House", fileCount: 0, updatedAt: "2026-12-01T12:00:00.000Z", folder: "C:/House", home: false, runtime: "pi" as const },
];

function chat(id: string, projectId: string, title: string): ScopedChatSession
{
  return {
    id,
    scope: { projectId },
    title,
    renamed: true,
    profileId: null,
    modelId: null,
    reasoningEffort: null,
    archivedScope: null,
    createdAt: "2026-12-01T12:00:00.000Z",
    updatedAt: "2026-12-01T12:00:00.000Z",
  };
}

const CHATS = new Map([["draft-home", [chat("draft-chat-a", "draft-home", "Hello")]], ["draft-house", [chat("draft-chat-b", "draft-house", "Walls")]]]);

function sidebar(activeProjectId: string, activeChatId: string | null, chats: ReadonlyMap<string, readonly ScopedChatSession[]> = CHATS): ReturnType<typeof render>
{
  const ignore = (): void => undefined;

  return render(
    <ChatSidebar
      projects={PROJECTS}
      chats={chats}
      activeProjectId={activeProjectId}
      activeChatId={activeChatId}
      onOpenChat={ignore}
      onNewChat={ignore}
      onNewProject={ignore}
      onRevealProject={ignore}
      onReorderProjects={ignore}
      onRenameProject={ignore}
      onDeleteProject={ignore}
      onOpenProjectSettings={ignore}
      onRenameChat={ignore}
      onArchiveChat={ignore}
      onDeleteChat={ignore}
    />,
  );
}

describe("ChatSidebar", () => {
  beforeAll(() => {
    Object.defineProperty(window, "ResizeObserver", { configurable: true, value: SidebarResizeObserver });
    I18nInitializer.setup("en");
  });

  afterEach(cleanup);

  it("marks a new chat of a project atop that project's chats, as the open chat", () => {
    sidebar("draft-house", null);

    const draft = screen.getByTestId("sidebar-draft-chat");

    expect(draft).toHaveAttribute("aria-current", "page");
    expect(within(draft).getByText("New chat")).toBeInTheDocument();
    expect(draft.nextElementSibling).toHaveTextContent("Walls");
  });

  it("marks a new chat outside projects atop the chats", () => {
    sidebar("draft-home", null);

    expect(screen.getByTestId("sidebar-draft-chat").nextElementSibling).toHaveTextContent("Hello");
  });

  it("keeps a new chat marked until its list holds it, then shows only its own row", () => {
    sidebar("draft-house", "draft-chat-unsaved");
    expect(screen.getByTestId("sidebar-draft-chat")).toBeInTheDocument();

    cleanup();
    sidebar("draft-house", "draft-chat-b");
    expect(screen.queryByTestId("sidebar-draft-chat")).toBeNull();
  });

  it("keeps a chat just made, before its first request named it, as the new chat in its own row's place", () => {
    const made = { ...chat("draft-chat-new", "draft-house", "Chat 2"), renamed: false, placeholder: true };
    sidebar("draft-house", "draft-chat-new", new Map([["draft-house", [made, chat("draft-chat-b", "draft-house", "Walls")]]]));

    expect(screen.getByTestId("sidebar-draft-chat")).toBeInTheDocument();
    expect(screen.queryByText("Chat 2")).toBeNull();

    cleanup();
    sidebar("draft-house", "draft-chat-new", new Map([["draft-house", [{ ...made, title: "plan a trip", placeholder: false }]]]));
    expect(screen.queryByTestId("sidebar-draft-chat")).toBeNull();
    expect(screen.getByText("plan a trip")).toBeInTheDocument();
  });

  it("shows what is being written in a new chat's row, as its title will read", () => {
    const written = { text: "  Plan a trip\n to the hills  ", get: () => written.text, subscribe: () => () => undefined };
    const ignore = (): void => undefined;

    render(
      <ChatSidebar
        projects={PROJECTS}
        chats={CHATS}
        activeProjectId="draft-house"
        activeChatId={null}
        draftText={written}
        onOpenChat={ignore}
        onNewChat={ignore}
        onNewProject={ignore}
        onRevealProject={ignore}
        onReorderProjects={ignore}
        onRenameProject={ignore}
        onDeleteProject={ignore}
        onOpenProjectSettings={ignore}
        onRenameChat={ignore}
        onArchiveChat={ignore}
        onDeleteChat={ignore}
      />,
    );

    expect(screen.getByTestId("sidebar-draft-chat")).toHaveTextContent("Plan a trip to the hills");
  });

  it("types in a title the title model wrote, letter by letter, and shows any other title whole", () => {
    vi.useFakeTimers();

    try {
      const request = chat("draft-chat-c", "draft-house", "plan a weekend trip to the hills");
      const view = sidebar("draft-house", "draft-chat-c", new Map([["draft-house", [request]]]));

      expect(screen.getByText("plan a weekend trip to the hills")).toBeInTheDocument();
      expect(screen.queryByTestId("sidebar-title-caret")).toBeNull();

      const ignore = (): void => undefined;

      view.rerender(
        <ChatSidebar
          projects={PROJECTS}
          chats={new Map([["draft-house", [{ ...request, title: "Hills trip", titled: true }]]])}
          activeProjectId="draft-house"
          activeChatId="draft-chat-c"
          onOpenChat={ignore}
          onNewChat={ignore}
          onNewProject={ignore}
          onRevealProject={ignore}
          onReorderProjects={ignore}
          onRenameProject={ignore}
          onDeleteProject={ignore}
          onOpenProjectSettings={ignore}
          onRenameChat={ignore}
          onArchiveChat={ignore}
          onDeleteChat={ignore}
        />,
      );

      expect(screen.getByTestId("sidebar-title-caret")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Hills trip" })).toBeInTheDocument();

      act(() => {
        vi.advanceTimersByTime(20 * 4);
      });

      expect(screen.getByTitle("Hills trip")).toHaveTextContent(/^Hill$/);

      act(() => {
        vi.advanceTimersByTime(20 * 10);
      });

      expect(screen.getByTitle("Hills trip")).toHaveTextContent(/^Hills trip$/);
      expect(screen.queryByTestId("sidebar-title-caret")).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it("folds a new chat's row away when it is left empty for another chat, and not when it became a chat", () => {
    vi.useFakeTimers();

    try {
      const view = sidebar("draft-house", null);
      const ignore = (): void => undefined;

      const at = (activeChatId: string | null, chats: ReadonlyMap<string, readonly ScopedChatSession[]>) => (
        <ChatSidebar
          projects={PROJECTS}
          chats={chats}
          activeProjectId="draft-house"
          activeChatId={activeChatId}
          onOpenChat={ignore}
          onNewChat={ignore}
          onNewProject={ignore}
          onRevealProject={ignore}
          onReorderProjects={ignore}
          onRenameProject={ignore}
          onDeleteProject={ignore}
          onOpenProjectSettings={ignore}
          onRenameChat={ignore}
          onArchiveChat={ignore}
          onDeleteChat={ignore}
        />
      );

      view.rerender(at("draft-chat-b", CHATS));
      expect(screen.getByTestId("sidebar-draft-closing")).toBeInTheDocument();
      expect(screen.queryByTestId("sidebar-draft-chat")).toBeNull();

      act(() => {
        vi.advanceTimersByTime(200);
      });

      expect(screen.queryByTestId("sidebar-draft-closing")).toBeNull();

      // A new chat sent: its id came while it was still new, and its own row takes the place.
      const made = { ...chat("draft-chat-sent", "draft-house", "Chat 2"), renamed: false, placeholder: true };
      view.rerender(at("draft-chat-sent", new Map([["draft-house", [made]]])));
      expect(screen.getByTestId("sidebar-draft-chat")).toBeInTheDocument();

      view.rerender(at("draft-chat-sent", new Map([["draft-house", [{ ...made, title: "plan a trip", placeholder: false }]]])));
      expect(screen.queryByTestId("sidebar-draft-closing")).toBeNull();
      expect(screen.getByText("plan a trip")).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });
});
