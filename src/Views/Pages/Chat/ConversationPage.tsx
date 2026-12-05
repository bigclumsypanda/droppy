import { AssistantRuntimeProvider, type PendingAttachment, useAui, useAuiState } from "@assistant-ui/react";
import { type ReactNode, type RefObject, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";
import { useDefaultLayout } from "react-resizable-panels";

import type { AgentBackground } from "@/Application/Agents/Models/AgentBackground";
import { CapabilityPolicy } from "@/Application/Agents/Models/CapabilityPolicy";
import type { ChatAttachmentRef } from "@/Application/Chat/Interfaces/ChatAttachmentRef";
import type { ChatModelCatalog } from "@/Application/Chat/Interfaces/ChatModelCatalog";
import type { ChatScope } from "@/Application/Chat/Interfaces/ChatScope";
import type { ChatSelectionUpdate } from "@/Application/Chat/Interfaces/ChatSelectionUpdate";
import type { ResolvedChatModel } from "@/Application/Chat/Interfaces/ResolvedChatModel";
import type { MentionItem } from "@/Application/Chat/Mentions/Interfaces/MentionItem";
import type { ComposerDraftPart } from "@/Application/Chat/Mentions/Types/ComposerDraftPart";
import type { ScopedChatStore } from "@/Application/Chat/Persistence/ScopedChatStore";
import type { ReasoningEffort } from "@/Application/Chat/Types/ReasoningEffort";
import type { RemoteMcpSnapshot } from "@/Application/Mcp/Interfaces/RemoteMcpSnapshot";
import type { ClipboardImage } from "@/Application/Ports/Interfaces/ClipboardImage";
import type { CompanionLook } from "@/Application/Preferences/Interfaces/CompanionLook";
import type { WorkspaceFileSink } from "@/Application/Projects/Files/Interfaces/WorkspaceFileSink";
import { MentionDirectiveCodec } from "@/Domain/Mention/MentionDirectiveCodec";
import { ImageLightbox } from "@/Views/Components/Chat/ImageLightbox";
import { Button } from "@/Views/Components/Ui/button";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/Views/Components/Ui/resizable";
import type { ModelOption } from "@/Views/Components/Vendor/AssistantUi/model-selector.aui";
import { AssistantChatComposer } from "@/Views/Containers/Chat/AssistantChatComposer";
import { ChatLog } from "@/Views/Containers/Chat/ChatLog";
import { DocumentChatLiveRegion } from "@/Views/Containers/Chat/DocumentChatLiveRegion";
import { ProjectTabs } from "@/Views/Containers/Projects/ProjectTabs";
import { ComposerVoiceSurface } from "@/Views/Containers/Voice/ComposerVoiceSurface";
import { ConversationInspector } from "@/Views/Containers/Voice/ConversationInspector";
import { VoiceWhiteboard } from "@/Views/Containers/Voice/VoiceWhiteboard";
import { WhiteboardsScope } from "@/Views/Containers/Voice/WhiteboardsScope";
import { useElementWidth } from "@/Views/Hooks/App/useElementWidth";
import { useAgentWakeups } from "@/Views/Hooks/Chat/useAgentWakeups";
import { useOutsideAsks } from "@/Views/Hooks/Chat/useOutsideAsks";
import { useQueueDrain } from "@/Views/Hooks/Chat/useQueueDrain";
import { useScopedChatRuntime } from "@/Views/Hooks/Chat/useScopedChatRuntime";
import { useTurnConductor } from "@/Views/Hooks/Chat/useTurnConductor";
import { useVoiceSnapshot } from "@/Views/Hooks/Voice/useVoiceConversation";
import { cn } from "@/Views/Lib/Cn/cn";
import type { SidePanels } from "@/Views/Models/App/Interfaces/SidePanels";
import type { ProjectTab } from "@/Views/Models/App/Types/ProjectTab";
import { DOCUMENT_CHAT_MODEL_ID_SEPARATOR } from "@/Views/Models/Chat/AssistantUi/Config/DocumentChatModelConfig";
import { DocumentChatAttachmentAdapter } from "@/Views/Models/Chat/AssistantUi/Runtime/DocumentChatAttachmentAdapter";
import { DocumentChatModelOptionsMapper } from "@/Views/Models/Chat/AssistantUi/Runtime/DocumentChatModelOptionsMapper";
import type { ChatTurnRunner } from "@/Views/Models/Chat/Interfaces/ChatTurnRunner";
import type { ContextUse } from "@/Views/Models/Chat/Interfaces/ContextUse";
import type { ChatNavigator } from "@/Views/Models/Chat/Navigation/ChatNavigator";
import type { DraftTextFeed } from "@/Views/Models/Chat/Navigation/DraftTextFeed";
import { ChatQueue } from "@/Views/Models/Chat/Queue/ChatQueue";
import { ChatQueueContext } from "@/Views/Models/Chat/Queue/ChatQueueContext";
import type { TurnConductor } from "@/Views/Models/Chat/Queue/TurnConductor";
import type { CompanionStatusStore } from "@/Views/Models/Voice/CompanionStatusStore";
import type { DroppyNotices } from "@/Views/Models/Voice/DroppyNotices";
import type { WhiteboardsState } from "@/Views/Models/Voice/Interfaces/WhiteboardsState";
import type { SpeechSettingsStore } from "@/Views/Models/Voice/SpeechSettingsStore";
import type { VoiceConversation } from "@/Views/Models/Voice/VoiceConversation";

/** Below this width the inspector steps aside: the whiteboard's least width, the inspector's and the handle. */
const INSPECTOR_ROOM = 660;

/** A send fills the chat first, so the sidebar's new-chat row empties only after this. */
const DRAFT_EMPTIED_MS = 300;

const NO_CONTEXT_USE: ContextUse = { load: 0, used: 0, window: null };

/** So a chat page made again starts from them. */
const KNOWN_MODELS = new WeakMap<ChatModelCatalog, readonly ResolvedChatModel[]>();

export interface ConversationPageProps
{
  readonly projectId: string;
  readonly mentionItems: readonly MentionItem[];
  readonly store: ScopedChatStore;
  readonly runner: ChatTurnRunner;
  readonly navigator: ChatNavigator;
  /** Told what the user does to the companion, shared with the floating Droppy (`useDroppyNotices`). */
  readonly droppyNotices: DroppyNotices;
  readonly voice: VoiceConversation;
  /** The chat then does not show a second one. */
  readonly droppyAway?: boolean;
  readonly companionStatus?: CompanionStatusStore;
  readonly speechSettings: SpeechSettingsStore;
  /** The open chat's: its preset's, or the Droppy page's. */
  readonly companionLook: CompanionLook;
  /** Answers its URL. */
  readonly whiteboardFrame: (html: string) => Promise<string>;
  readonly mcp: RemoteMcpSnapshot;
  /** By id. */
  readonly mcpMuted?: readonly string[];
  readonly onMuteMcp?: (serverId: string, muted: boolean) => void;
  readonly agentMcp?: ReactNode;
  readonly onOpenVoiceSettings: () => void;
  readonly modelCatalog: ChatModelCatalog;
  readonly composerLead?: ReactNode;
  readonly onOpenAiSettings: () => void;
  readonly readClipboardImage?: () => Promise<ClipboardImage | null>;
  readonly onRegisterStop?: (stop: (() => Promise<void>) | null) => void;
  readonly onRegisterAttachmentDrop?: (add: ((files: readonly File[]) => Promise<void>) | null) => void;
  readonly onRegisterComposerDraft?: (insert: ((parts: readonly ComposerDraftPart[]) => void) | null) => void;
  readonly projectFiles?: () => WorkspaceFileSink | null;
  readonly pickChatAttachments?: () => Promise<readonly File[] | null>;
  readonly onTurnDone?: (said: string) => void;
  readonly tabs?: {
    readonly tab: ProjectTab;
    readonly onTab: (tab: ProjectTab) => void;
    readonly title: string;
    /** Absent for the chats outside projects. */
    readonly place?: string;
    readonly files: ReactNode;
    readonly settings: ReactNode;
    readonly security: ReactNode;
    readonly aside?: ReactNode;
  };
  /** null while a new chat has no id yet. */
  readonly onActiveChatChange?: (chatId: string | null) => void;
  readonly draftFeed?: DraftTextFeed;
  /** Its news wakes the agent in its chat. */
  readonly background?: AgentBackground;
  /** Its button is in the window's title bar; without it the inspector shows whenever there is room. */
  readonly inspector?: SidePanels["inspector"];
}

/** Another project rebuilds the runtime, which ends a streaming run first. */
export function ConversationPage(properties: ConversationPageProps)
{
  const { projectId, store, runner, modelCatalog, onOpenAiSettings, readClipboardImage, pickChatAttachments, voice } = properties;
  const { t } = useTranslation("editor");
  const scope: ChatScope = useMemo(() => ({ projectId }), [projectId]);
  // A chat page made again (another project, a new chat) starts from the list it had: reading it anew takes a moment,
  // and an empty list meanwhile would flash "no model is configured".
  const [models, setModels] = useState<readonly ResolvedChatModel[] | null>(() => KNOWN_MODELS.get(modelCatalog) ?? null);
  const [lightboxAttachment, setLightboxAttachment] = useState<ChatAttachmentRef | null>(null);
  const [logOpen, setLogOpen] = useState(false);
  const [context, setContext] = useState<ContextUse>(NO_CONTEXT_USE);
  const [modelLabel, setModelLabel] = useState<string | null>(null);
  const nameTagOn = useSyncExternalStore((listener) => properties.speechSettings.subscribe(listener), () => properties.speechSettings.current.nameTag);
  const nameTag = useMemo(() => ({ model: modelLabel, context: context.load }), [context.load, modelLabel]);

  useEffect(() => {
    properties.companionStatus?.set(nameTag);
  }, [nameTag, properties.companionStatus]);

  const inspectorLayout = useDefaultLayout({ id: "droppy-conversation", onlySaveAfterUserInteractions: true });
  // A narrow window keeps the conversation whole: the inspector steps aside until the whiteboard and it both fit.
  const areaRef = useRef<HTMLDivElement>(null);
  const areaWidth = useElementWidth(areaRef);
  const roomy = areaWidth === null || areaWidth >= INSPECTOR_ROOM;
  const setRoomy = properties.inspector?.setRoomy;
  const docked = roomy && (properties.inspector?.wanted ?? true);
  const over = !roomy && (properties.inspector?.over ?? false);

  useEffect(() => {
    setRoomy?.(roomy);
  }, [roomy, setRoomy]);

  const look = properties.companionLook;
  const bubble = useSyncExternalStore((listener) => properties.speechSettings.subscribe(listener), () => properties.speechSettings.current.bubble);
  const companionOpacity = useSyncExternalStore((listener) => properties.speechSettings.subscribe(listener), () => properties.speechSettings.current.opacity);
  const bubbleOpacity = useSyncExternalStore((listener) => properties.speechSettings.subscribe(listener), () => properties.speechSettings.current.bubbleOpacity);
  const opacity = useMemo(() => ({ companion: companionOpacity, bubble: bubbleOpacity }), [bubbleOpacity, companionOpacity]);
  const inputOn = useSyncExternalStore((listener) => properties.speechSettings.subscribe(listener), () => properties.speechSettings.current.listeningOn);
  const pokeHeard = useSyncExternalStore((listener) => properties.speechSettings.subscribe(listener), () => properties.speechSettings.current.interactions.tripleClick);

  useEffect(() => {
    let disposed = false;

    const load = (): void => {
      void modelCatalog.list().then((list) => {
        KNOWN_MODELS.set(modelCatalog, list);

        if (!disposed) {
          setModels(list);
        }
      });
    };

    load();
    const unsubscribe = modelCatalog.subscribe(load);

    return () => {
      disposed = true;
      unsubscribe();
    };
  }, [modelCatalog]);

  useEffect(() => {
    runner.switchContext(null);
  }, [runner, projectId]);

  const labelForEffort = useCallback((effort: ReasoningEffort): string => t(`chat.reasoning${effort.charAt(0).toUpperCase()}${effort.slice(1)}`), [t]);
  const modelOptions = useMemo(() => DocumentChatModelOptionsMapper.toOptions(models ?? [], labelForEffort), [labelForEffort, models]);

  const projectFiles = properties.projectFiles ?? null;
  // Shared with pictures sent from outside the chat (the launcher's screenshot).
  const attachments = useMemo(() => new DocumentChatAttachmentAdapter(store.attachmentSources, projectFiles), [projectFiles, store]);
  const queue = useMemo(() => new ChatQueue(), []);
  const runtime = useScopedChatRuntime({ store, scope, defaultTitlePrefix: t("chat.defaultTitle"), runner, attachments });
  // A saved chat of this project is on its way: the runtime's own new chat meanwhile is not the one to show.
  const opening = useSyncExternalStore((listener) => properties.navigator.watchOpening(listener), () => properties.navigator.opening(projectId));

  const inspectorPanel = (whiteboards: WhiteboardsState): ReactNode => (
    <ConversationInspector
      context={context}
      mcp={properties.mcp}
      {...(properties.mcpMuted === undefined ? {} : { mcpMuted: properties.mcpMuted })}
      onMuteMcp={properties.onMuteMcp}
      agentMcp={properties.agentMcp}
      background={properties.background}
      speechSettings={properties.speechSettings}
      whiteboards={whiteboards}
      onOpenVoiceSettings={properties.onOpenVoiceSettings}
    />
  );

  return (
    <AssistantRuntimeProvider runtime={runtime} key={projectId}>
      <ConversationConductor queue={queue} runner={runner} voice={voice} attachments={attachments} store={store}>
        <ConversationRuntimeBridge
          queue={queue}
          projectId={projectId}
          navigator={properties.navigator}
          attachments={attachments}
          voice={voice}
          {...(properties.onRegisterStop === undefined ? {} : { onRegisterStop: properties.onRegisterStop })}
          {...(properties.onRegisterAttachmentDrop === undefined ? {} : { onRegisterAttachmentDrop: properties.onRegisterAttachmentDrop })}
          {...(properties.onRegisterComposerDraft === undefined ? {} : { onRegisterComposerDraft: properties.onRegisterComposerDraft })}
          {...(properties.onActiveChatChange === undefined ? {} : { onActiveChatChange: properties.onActiveChatChange })}
          {...(properties.draftFeed === undefined ? {} : { draftFeed: properties.draftFeed })}
          {...(properties.background === undefined ? {} : { background: properties.background })}
        />
        <div className="relative flex h-full min-h-0 min-w-0 flex-col" data-chat-drop data-testid="conversation">
          {models?.length === 0 && (
            <div className="flex shrink-0 items-center gap-2 border-b px-3 py-1.5 text-xs" role="status" data-testid="chat-agent-unconfigured">
              <p className="text-muted-foreground">{t("chat.agentNotConfigured")}</p>
              <Button type="button" variant="outline" size="sm" onClick={onOpenAiSettings} className="h-auto py-0.5">
                {t("chat.openAgentSettings")}
              </Button>
            </div>
          )}
          <WhiteboardsScope voice={voice}>
            {(whiteboards) => (
              <div ref={areaRef} className="relative flex min-h-0 min-w-0 flex-1">
                <ResizablePanelGroup id="droppy-conversation" className="min-h-0 flex-1" defaultLayout={inspectorLayout.defaultLayout} onLayoutChanged={inspectorLayout.onLayoutChanged}>
                  <ResizablePanel id="whiteboard" minSize={420} className="min-w-0">
                    <div className="flex h-full min-h-0 flex-col">
                      {properties.tabs !== undefined && (
                        <ProjectTabs
                          tab={properties.tabs.tab}
                          onTab={properties.tabs.onTab}
                          title={properties.tabs.title}
                          aside={properties.tabs.aside}
                          log={{ open: logOpen, onToggle: () => setLogOpen((open) => !open) }}
                        />
                      )}
                      {/* The chat stays mounted under the other tabs, so a running turn keeps going. */}
                      <div className={cn("relative min-h-0 flex-1", properties.tabs !== undefined && properties.tabs.tab !== "chat" && !logOpen && "hidden")}>
                        <div
                          className={cn(
                            "h-full transition-[opacity,scale,visibility] duration-300 ease-out motion-reduce:transition-none",
                            logOpen && "pointer-events-none invisible scale-[0.98] opacity-0",
                            properties.tabs !== undefined && properties.tabs.tab !== "chat" && "hidden",
                          )}
                          inert={logOpen}
                        >
                          <VoiceWhiteboard
                            voice={voice}
                            whiteboards={whiteboards}
                            whiteboardFrame={properties.whiteboardFrame}
                            onAnswer={(text) => voice.sendText(text)}
                            onOpenVoiceSettings={properties.onOpenVoiceSettings}
                            {...(properties.onTurnDone === undefined ? {} : { onTurnDone: properties.onTurnDone })}
                            {...(pokeHeard ? { onPoke: () => properties.droppyNotices.poked(false) } : {})}
                            look={look}
                            bubble={bubble}
                            opacity={opacity}
                            away={properties.droppyAway === true}
                            nameTag={nameTagOn ? nameTag : null}
                            inputOn={inputOn}
                            opening={opening}
                            {...(properties.tabs?.place === undefined ? {} : { place: properties.tabs.place })}
                            composer={
                              <ConversationComposer
                                scope={scope}
                                store={store}
                                models={models ?? []}
                                modelOptions={modelOptions}
                                mentionItems={properties.mentionItems}
                                readClipboardImage={readClipboardImage}
                                pickChatAttachments={pickChatAttachments}
                                voice={voice}
                                speechSettings={properties.speechSettings}
                                onContext={setContext}
                                onModel={setModelLabel}
                                lead={properties.composerLead}
                              />
                            }
                          />
                        </div>
                        {logOpen && (
                          <div className="absolute inset-0 duration-300 ease-out animate-in fade-in-0 zoom-in-[0.98] motion-reduce:animate-none">
                            <ChatLog onOpenImage={setLightboxAttachment} />
                          </div>
                        )}
                      </div>
                      {!logOpen && properties.tabs?.tab === "files" && <div className="min-h-0 flex-1 duration-200 animate-in fade-in-0">{properties.tabs.files}</div>}
                      {!logOpen && properties.tabs?.tab === "project" && <div className="min-h-0 flex-1 duration-200 animate-in fade-in-0">{properties.tabs.settings}</div>}
                      {!logOpen && properties.tabs?.tab === "security" && <div className="min-h-0 flex-1 duration-200 animate-in fade-in-0">{properties.tabs.security}</div>}
                    </div>
                  </ResizablePanel>
                  {docked && <ResizableHandle />}
                  {docked && (
                    <ResizablePanel id="inspector" defaultSize={288} minSize={200} maxSize={520} groupResizeBehavior="preserve-pixel-size">
                      {inspectorPanel(whiteboards)}
                    </ResizablePanel>
                  )}
                </ResizablePanelGroup>
                {over && (
                  <aside
                    className="absolute inset-y-0 right-0 z-30 w-72 max-w-[85%] overflow-y-auto border-l bg-background shadow-lg duration-200 animate-in fade-in-0 slide-in-from-right-4 motion-reduce:animate-none"
                    data-testid="inspector-over"
                  >
                    {inspectorPanel(whiteboards)}
                  </aside>
                )}
              </div>
            )}
          </WhiteboardsScope>
          <DocumentChatLiveRegion />
          <ImageLightbox attachment={lightboxAttachment} onClose={() => setLightboxAttachment(null)} />
        </div>
      </ConversationConductor>
    </AssistantRuntimeProvider>
  );
}

function ConversationComposer(properties: {
  readonly scope: ChatScope;
  readonly store: ScopedChatStore;
  readonly models: readonly ResolvedChatModel[];
  readonly modelOptions: readonly ModelOption[];
  readonly mentionItems: readonly MentionItem[];
  readonly readClipboardImage: (() => Promise<ClipboardImage | null>) | undefined;
  readonly pickChatAttachments: (() => Promise<readonly File[] | null>) | undefined;
  readonly voice: VoiceConversation;
  readonly speechSettings: SpeechSettingsStore;
  readonly onContext: (use: ContextUse) => void;
  readonly lead: ReactNode;
  readonly onModel: (label: string | null) => void;
})
{
  const { scope, store, models, modelOptions, mentionItems, readClipboardImage, pickChatAttachments, voice, speechSettings } = properties;
  const listening = useVoiceSnapshot(voice).listening;
  const interruptible = useSyncExternalStore((listener) => speechSettings.subscribe(listener), () => speechSettings.current.bargeIn);
  const modelName = useAuiState((state) => state.modelContext.modelName);
  const selected = modelName === undefined ? null : models.find((model) => `${model.profileId}${DOCUMENT_CHAT_MODEL_ID_SEPARATOR}${model.modelId}` === modelName) ?? null;
  const decision = selected === null ? null : CapabilityPolicy.evaluateImageInput(selected.record);
  const { onModel } = properties;
  const label = selected?.displayName ?? null;

  useEffect(() => {
    onModel(label);
  }, [label, onModel]);

  const unsupported = decision !== null && !decision.allowed && !decision.requiresVerification;

  // Stable identities: the composer re-runs its restore load whenever these change.
  const loadChatSelection = useCallback(async (chatId: string) => {
    const session = await store.getSession(scope, chatId);

    return session === null ? null : { profileId: session.profileId, modelId: session.modelId, reasoningEffort: session.reasoningEffort };
  }, [scope, store]);

  const saveChatSelection = useCallback((chatId: string, update: ChatSelectionUpdate) => {
    void store.setChatSelection(scope, chatId, update);
  }, [scope, store]);

  const saveChatReasoningEffort = useCallback((chatId: string, effort: ReasoningEffort | null) => {
    void store.setChatReasoningEffort(scope, chatId, effort);
  }, [scope, store]);

  return (
    <AssistantChatComposer
      loadChatSelection={loadChatSelection}
      saveChatSelection={saveChatSelection}
      saveChatReasoningEffort={saveChatReasoningEffort}
      models={models}
      modelOptions={modelOptions}
      imagesEnabled={!unsupported}
      imageBlockedNo={unsupported}
      readClipboardImage={readClipboardImage ?? (() => Promise.resolve(null))}
      pickChatAttachments={pickChatAttachments}
      onContext={properties.onContext}
      voiceActive={listening}
      voiceSurface={<ComposerVoiceSurface voice={voice} interruptible={interruptible} />}
      lead={properties.lead}
      {...(mentionItems.length === 0 ? {} : { mentionItems })}
    />
  );
}

/** Once, unless the user already has one on screen. */
function openLatestChat(aui: ReturnType<typeof useAui>, opened: RefObject<boolean>): void
{
  if (opened.current) {
    return;
  }

  opened.current = true;
  const latest = aui.threads.getState().threadIds[0];

  if (latest !== undefined && aui.threadListItem.getState().remoteId === undefined && aui.thread.getState().messages.length === 0) {
    aui.threads.switchToThread(latest);
  }
}

function ConversationConductor(properties: {
  readonly queue: ChatQueue;
  readonly runner: ChatTurnRunner;
  readonly voice: VoiceConversation;
  readonly attachments: DocumentChatAttachmentAdapter;
  readonly store: ScopedChatStore;
  readonly children: ReactNode;
})
{
  const { queue, runner, voice, attachments, store } = properties;
  const keep = useCallback((chatId: string, ids: readonly string[]) => void store.attachmentSources.commit(chatId, ids, new Date().toISOString()).catch(() => undefined), [store]);
  const conductor = useTurnConductor({ runner, queue, voice, keep });
  const parts = useMemo(() => ({ queue, prepare: (attachment: PendingAttachment) => attachments.send(attachment), conductor }), [attachments, conductor, queue]);

  return <ChatQueueContext.Provider value={parts}>{properties.children}</ChatQueueContext.Provider>;
}

function useConductor(): TurnConductor
{
  const parts = useContext(ChatQueueContext);

  if (parts === null) {
    throw new Error("the chat's conductor is missing");
  }

  return parts.conductor;
}

function ConversationRuntimeBridge(properties: {
  readonly projectId: string;
  readonly navigator: ChatNavigator;
  readonly attachments: DocumentChatAttachmentAdapter;
  readonly voice: VoiceConversation;
  readonly onRegisterStop?: (stop: (() => Promise<void>) | null) => void;
  readonly onRegisterAttachmentDrop?: (add: ((files: readonly File[]) => Promise<void>) | null) => void;
  readonly onRegisterComposerDraft?: (insert: ((parts: readonly ComposerDraftPart[]) => void) | null) => void;
  readonly onActiveChatChange?: (chatId: string | null) => void;
  readonly draftFeed?: DraftTextFeed;
  readonly background?: AgentBackground;
  readonly queue: ChatQueue;
})
{
  const { projectId, navigator, attachments, voice, onRegisterStop, onRegisterAttachmentDrop, onRegisterComposerDraft, onActiveChatChange } = properties;
  const aui = useAui();
  const conductor = useConductor();
  const activeChatId = useAuiState((state) => state.threadListItem.remoteId) ?? null;
  const loading = useAuiState((state) => state.threads.isLoading);

  const threadId = useAuiState((state) => state.threadListItem.id);

  useEffect(() => {
    onActiveChatChange?.(activeChatId);
    navigator.shown(activeChatId);
  }, [activeChatId, navigator, onActiveChatChange]);

  // What is written goes out as it is typed, for the sidebar's row of a new chat. Sending empties the composer a moment
  // before the chat holds its message, so an emptied composer goes out only once the chat is still empty after a
  // while: the row keeps the words sent until the chat's own row takes its place.
  const draft = useAuiState((state) => state.composer.text);
  const untouched = useAuiState((state) => state.thread.messages.length === 0 && !state.thread.isRunning);
  const draftFeed = properties.draftFeed;

  // The same chat stopped being empty: a first message went out, with the words the row holds (another chat opened
  // is not a message sent).
  const wasUntouched = useRef({ threadId, untouched });

  useEffect(() => {
    const was = wasUntouched.current;
    wasUntouched.current = { threadId, untouched };

    if (was.threadId === threadId && was.untouched && !untouched && draftFeed !== undefined && draftFeed.get().trim().length > 0) {
      draftFeed.sent(draftFeed.get());
    }
  }, [draftFeed, threadId, untouched]);

  useEffect(() => {
    if (draftFeed === undefined || !untouched) {
      return;
    }

    if (draft.length > 0) {
      draftFeed.set(draft);

      return;
    }

    const emptied = window.setTimeout(() => draftFeed.set(""), DRAFT_EMPTIED_MS);

    return () => window.clearTimeout(emptied);
  }, [draft, draftFeed, untouched]);

  // Droppy says its answer whole before the next turn starts (a new turn would cut its speech short).
  const voicePhase = useVoiceSnapshot(voice).phase;
  const quiet = voicePhase !== "speaking" && voicePhase !== "thinking";

  useQueueDrain(properties.queue, activeChatId, quiet);
  // As news, behind what the user queued.
  useAgentWakeups(properties.background, activeChatId, conductor);

  // The voice speaks only the turns of the chat on screen.
  const activeChatRef = useRef(activeChatId);
  activeChatRef.current = activeChatId;

  useEffect(() => voice.clearCaptions(), [threadId, voice]);

  // Speaking over Droppy lowers its voice and makes mouse and key work give way.
  useEffect(() => {
    voice.connect({
      cutIn: () => void conductor.signal({ kind: "voice-began" }),
      chatId: () => activeChatRef.current,
      // Someone writing is not asked to talk: hands-free leaves the microphone shut while the composer holds a draft or the keyboard.
      typing: () => aui.composer.getState().text.trim().length > 0 || (document.activeElement?.closest("[data-voice]") ?? null) !== null,
      send: (utterance) => void conductor.signal({ kind: "message", from: "voice" }, { text: utterance.text, attachments: [] }),
    });

    return () => voice.connect(null);
  }, [aui, conductor, voice]);

  // The sidebar's request for this project: taken once the chat list has loaded.
  // Without one, the project opens at its latest chat, once (the app itself opens on a new chat: `ChatNavigator`).
  const openedLatest = useRef(false);

  useEffect(() => {
    if (loading) {
      return;
    }

    const follow = (): void => {
      const target = navigator.take(projectId);

      if (target === null) {
        openLatestChat(aui, openedLatest);

        return;
      }

      openedLatest.current = true;

      if (target.chatId === null) {
        void aui.threads.switchToNewThread();

        return;
      }

      if (target.chatId === activeChatRef.current) {
        navigator.opened();

        return;
      }

      void aui.threads.reload().then(() => aui.threads.switchToThread(target.chatId!)).catch((error: unknown) => {
        console.warn("[droppy] cannot open chat", error);
        navigator.opened();
      });
    };

    follow();

    return navigator.subscribe(follow);
  }, [aui, loading, navigator, projectId]);

  const begun = useCallback(() => activeChatRef.current !== null, []);

  useOutsideAsks(navigator, attachments, conductor, begun);

  useEffect(() => {
    if (onRegisterStop === undefined) {
      return;
    }

    // Stop and Esc (and the user taking the mouse or keys over) go through the conductor too.
    onRegisterStop(() => conductor.signal({ kind: "stop" }));

    return () => onRegisterStop(null);
  }, [conductor, onRegisterStop]);

  useEffect(() => {
    if (onRegisterAttachmentDrop === undefined) {
      return;
    }

    onRegisterAttachmentDrop(async (files) => {
      for (const file of files) {
        await aui.composer.addAttachment(file);
      }
    });

    return () => onRegisterAttachmentDrop(null);
  }, [aui, onRegisterAttachmentDrop]);

  useEffect(() => {
    if (onRegisterComposerDraft === undefined) {
      return;
    }

    onRegisterComposerDraft((parts) => {
      const text = aui.composer.getState().text;
      const separator = text.length === 0 || /\s$/u.test(text) ? "" : " ";
      const draft = parts.map((part) => (typeof part === "string" ? part : MentionDirectiveCodec.serialize(part))).join(" ");

      aui.composer.setText(`${text}${separator}${draft} `);
    });

    return () => onRegisterComposerDraft(null);
  }, [aui, onRegisterComposerDraft]);

  return null;
}
