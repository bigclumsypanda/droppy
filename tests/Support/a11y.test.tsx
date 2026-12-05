// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import type { DroppyAgentRunResult } from "@/Application/Agents/Interfaces/DroppyAgentRunResult";
import { ConversationNotes } from "@/Application/Agents/Models/ConversationNotes";
import type { ScopedChatSession } from "@/Application/Chat/Interfaces/ScopedChatSession";
import { PiChatModelCatalog } from "@/Application/Chat/Models/PiChatModelCatalog";
import { ScopedChatStore } from "@/Application/Chat/Persistence/ScopedChatStore";
import { DatabaseServiceFactory } from "@/Application/Persistence/Database/DatabaseServiceFactory";
import { DEFAULT_COMPANION_LOOK, DEFAULT_SPEECH_PREFERENCE } from "@/Application/Preferences/Config/SpeechPreferenceConfig";
import type { PiProviderRegistry } from "@/Application/Providers/Pi/Interfaces/PiProviderRegistry";
import { HeardAudioRelay } from "@/Application/Speech/Models/HeardAudioRelay";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";

import { ChatSidebar } from "@/Views/Containers/App/ChatSidebar";
import type { ChatTurnRunner } from "@/Views/Models/Chat/Interfaces/ChatTurnRunner";
import { ChatNavigator } from "@/Views/Models/Chat/Navigation/ChatNavigator";
import type { DocumentChatTurnRequest } from "@/Views/Models/Chat/Types/DocumentChatTurnRequest";
import { DroppyNotices } from "@/Views/Models/Voice/DroppyNotices";
import { SpeechSettingsStore } from "@/Views/Models/Voice/SpeechSettingsStore";
import { VoiceConversation } from "@/Views/Models/Voice/VoiceConversation";
import { ConversationPage } from "@/Views/Pages/Chat/ConversationPage";
import { I18nInitializer } from "@/Views/Translations";

import { assertAccessibleTree } from "@test/a11y-helpers";
import { piProviderSummary } from "@test/Fakes/FakePiAppRuntime";
import { FakePiProviderRegistry } from "@test/Fakes/FakePiProviderRegistry";

class TestStyleSheet
{
  replaceSync(): void
  {}
}

class TestResizeObserver
{
  observe(): void
  {}

  unobserve(): void
  {}

  disconnect(): void
  {}
}

Object.defineProperty(window, "CSSStyleSheet", { configurable: true, value: TestStyleSheet });
Object.defineProperty(window, "ResizeObserver", { configurable: true, value: TestResizeObserver });

function configuredProvider(): PiProviderRegistry
{
  return new FakePiProviderRegistry([piProviderSummary()]);
}

function chatSession(id: string, projectId: string, title: string): ScopedChatSession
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
    createdAt: "2026-09-05T12:00:00.000Z",
    updatedAt: "2026-09-05T12:00:00.000Z",
  };
}

describe("automated accessibility invariants (axe-like)", () => {
  // The audit reads the whole page; test files share a worker, so it starts from an empty one rather than whatever another file left in it.
  beforeEach(() => {
    document.body.replaceChildren();
  });

  it("passes the audit on the chat sidebar with projects and their chats", () => {
    I18nInitializer.setup("en");

    const projects = [
      { id: "project-house", name: "House", fileCount: 2, updatedAt: "2026-09-05T12:00:00.000Z", folder: "C:/House", home: false, runtime: "pi" as const },
      { id: "project-garden", name: "Garden", fileCount: 0, updatedAt: "2026-09-04T12:00:00.000Z", folder: null, home: false, runtime: "pi" as const },
    ];

    const chats = new Map([["project-house", [chatSession("chat-1", "project-house", "Verbs"), chatSession("chat-2", "project-house", "Numbers")]]]);
    const ignore = (): void => undefined;

    render(
      <ChatSidebar
        projects={projects}
        chats={chats}
        activeProjectId="project-house"
        activeChatId="chat-1"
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

    expect(screen.getByRole("complementary")).toBeInTheDocument();
    assertAccessibleTree(document.body);
  });

  it("passes the audit on the conversation and announces measured live regions", async () => {
    const persistence = DatabaseServiceFactory.create(new MockNativeBridge());
    await persistence.init();
    const store = new ScopedChatStore(persistence.chat);

    class FakeRunner implements ChatTurnRunner
    {
      runTurn(request: DocumentChatTurnRequest): Promise<{ runId: string; result: DroppyAgentRunResult }>
      {
        const base = {
          agentId: "droppy-chat",
          mode: "chat" as const,
          contextKey: `project:project-1/pack:pack-1/frame:-/chat:${request.chatId}`,
          turnId: "turn-1",
        };

        request.onEvent({
          ...base,
          type: "generation-started",
          profileId: "p1",
          modelId: "m1",
          stepLimit: 8,
        });

        request.onEvent({ ...base, type: "text-delta", stepNumber: 1, delta: "done" });

        request.onEvent({
          ...base,
          type: "generation-completed",
          outcome: "completed",
          finalText: "done",
          steps: 1,
          toolCalls: 0,
        });

        return Promise.resolve({
          runId: "run-1",
          result: {
            outcome: "completed",
            finalText: "done",
            steps: [],
            committedOperationIds: [],
            eventsDelivered: 3,
          },
        });
      }

      switchContext(): void
      {}
    }

    const { unmount } = render(
      <ConversationPage
        projectId="project-1"
        mentionItems={[]}
        store={store}
        runner={new FakeRunner()}
        navigator={new ChatNavigator()}
        droppyNotices={new DroppyNotices(new SpeechSettingsStore(null), new ChatNavigator(), { answering: () => false, watch: () => () => undefined, hush: () => undefined })}
        modelCatalog={new PiChatModelCatalog(configuredProvider())}
        onOpenAiSettings={() => undefined}
        voice={new VoiceConversation(new MockNativeBridge(), () => DEFAULT_SPEECH_PREFERENCE, new HeardAudioRelay(), new ConversationNotes())}
        speechSettings={new SpeechSettingsStore(null)}
        companionLook={DEFAULT_COMPANION_LOOK}
        whiteboardFrame={() => Promise.resolve("")}
        mcp={{ projectId: null, servers: [], issues: [] }}
        onOpenVoiceSettings={() => undefined}
      />,
    );

    await screen.findByTestId("conversation");
    assertAccessibleTree(document.body);

    expect(screen.getByTestId("chat-live-region")).toHaveAttribute("aria-live", "polite");

    unmount();
    await persistence.close();
  });

  it("accepts labelled inline alertdialog confirmations without modal semantics", () => {
    const { container } = render(
      <div role="alertdialog" aria-label="Delete this chat?" tabIndex={-1}>
        <button type="button">Delete</button>
      </div>,
    );

    // Inline confirmations are named but deliberately not aria-modal.
    assertAccessibleTree(container);
  });
});
