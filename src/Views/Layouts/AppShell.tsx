import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";
import { useDefaultLayout } from "react-resizable-panels";

import type { AgentLibraryStore } from "@/Application/AgentLibrary/Models/AgentLibraryStore";
import { AcpChatModelCatalog } from "@/Application/Agents/Acp/Models/AcpChatModelCatalog";
import type { AgentPersona } from "@/Application/Agents/Interfaces/AgentPersona";
import type { AgentRecognizer } from "@/Application/Agents/Interfaces/AgentRecognizer";
import { SkillCommands } from "@/Application/Agents/Models/SkillCommands";
import { WorkspaceToolSupport } from "@/Application/Agents/Tools/Workspace/WorkspaceToolSupport";
import { ProjectMentionRegistryFactory } from "@/Application/Chat/Mentions/Models/ProjectMentionRegistryFactory";
import { ChatPromptHistory } from "@/Application/Chat/Messages/ChatPromptHistory";
import { PiChatModelCatalog } from "@/Application/Chat/Models/PiChatModelCatalog";
import { SwitchingChatModelCatalog } from "@/Application/Chat/Models/SwitchingChatModelCatalog";
import type { McpServices } from "@/Application/Mcp/Interfaces/McpServices";
import type { RemoteMcpSnapshot } from "@/Application/Mcp/Interfaces/RemoteMcpSnapshot";
import type { NativeBridge } from "@/Application/Ports/Interfaces/NativeBridge";
import { DEFAULT_OBSERVER_PREFERENCE } from "@/Application/Preferences/Config/ObserverPreferenceConfig";
import { DEFAULT_SPEECH_PREFERENCE } from "@/Application/Preferences/Config/SpeechPreferenceConfig";
import type { SpeechPreference } from "@/Application/Preferences/Interfaces/SpeechPreference";
import { CompanionPresetStore } from "@/Application/Preferences/Models/CompanionPresetStore";
import { BrowserFileDropReader } from "@/Application/Projects/Files/Drop/BrowserFileDropReader";
import type { ProjectLibrary } from "@/Application/Projects/Library/Interfaces/ProjectLibrary";
import type { PiAppRuntime } from "@/Application/Providers/Pi/Interfaces/PiAppRuntime";
import type { WebAccess } from "@/Application/Workspace/Interfaces/WebAccess";
import { WorkspacePaths } from "@/Application/Workspace/Models/WorkspacePaths";
import { MentionDirectiveCodec } from "@/Domain/Mention/MentionDirectiveCodec";
import { AppRail } from "@/Views/Components/App/AppRail";
import { RailPage } from "@/Views/Components/App/RailPage";
import { SessionTitle } from "@/Views/Components/App/SessionTitle";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/Views/Components/Ui/resizable";
import { Tabs } from "@/Views/Components/Ui/tabs";
import { ChatSidebar } from "@/Views/Containers/App/ChatSidebar";
import { AcpAgentPicker } from "@/Views/Containers/Chat/AcpAgentPicker";
import { AcpSwitchButton } from "@/Views/Containers/Chat/AcpSwitchButton";
import { ShortcutsPage } from "@/Views/Containers/Launcher/ShortcutsPage";
import { SummonPage } from "@/Views/Containers/Launcher/SummonPage";
import { GlobalResourcesPage } from "@/Views/Containers/Projects/GlobalResourcesPage";
import { ProjectFolderPage } from "@/Views/Containers/Projects/ProjectFolderPage";
import { ProjectSettingsPage } from "@/Views/Containers/Projects/ProjectSettingsPage";
import { ToolSwitchesPage } from "@/Views/Containers/Projects/ToolSwitchesPage";
import { FirstRunSetup } from "@/Views/Containers/Setup/FirstRunSetup";
import { DroppyPage } from "@/Views/Containers/Voice/DroppyPage";
import { InspectorAgentMcpSection } from "@/Views/Containers/Voice/InspectorAgentMcpSection";
import { InteractionPage } from "@/Views/Containers/Voice/InteractionPage";
import { VoiceSettingsPage } from "@/Views/Containers/Voice/VoiceSettingsPage";
import { VoiceSwitchButtons } from "@/Views/Containers/Voice/VoiceSwitchButtons";
import { useAgentRuntimes } from "@/Views/Hooks/App/useAgentRuntimes";
import { useAgentSetupStatus } from "@/Views/Hooks/App/useAgentSetupStatus";
import { useAppUpdateInstallGuard } from "@/Views/Hooks/App/useAppUpdateInstallGuard";
import { useBusyChat } from "@/Views/Hooks/App/useBusyChat";
import { useChatWorkspace } from "@/Views/Hooks/App/useChatWorkspace";
import { useFirstRunSetup } from "@/Views/Hooks/App/useFirstRunSetup";
import { useNativeFileDrops } from "@/Views/Hooks/App/useNativeFileDrops";
import { useProjectMcpActivation } from "@/Views/Hooks/App/useProjectMcpActivation";
import { useRuntimeMode } from "@/Views/Hooks/App/useRuntimeMode";
import { useScopedChatSessions } from "@/Views/Hooks/App/useScopedChatSessions";
import { useSidePanels } from "@/Views/Hooks/App/useSidePanels";
import { useSwapMotion } from "@/Views/Hooks/App/useSwapMotion";
import { useWorkspaceDrop } from "@/Views/Hooks/App/useWorkspaceDrop";
import { useChatAttachmentFiles } from "@/Views/Hooks/Chat/useChatAttachmentFiles";
import { useChatDirectory } from "@/Views/Hooks/Chat/useChatDirectory";
import { useWorkspaceFiles } from "@/Views/Hooks/Files/useWorkspaceFiles";
import { useLauncher } from "@/Views/Hooks/Launcher/useLauncher";
import { usePromptShortcuts } from "@/Views/Hooks/Launcher/usePromptShortcuts";
import { useProjectLibrary } from "@/Views/Hooks/Projects/useProjectLibrary";
import { usePiModelListFreshness } from "@/Views/Hooks/Providers/usePiModelListFreshness";
import { useDroppyNotices } from "@/Views/Hooks/Voice/useDroppyNotices";
import { useFloatingDroppy } from "@/Views/Hooks/Voice/useFloatingDroppy";
import { useObserver } from "@/Views/Hooks/Voice/useObserver";
import { useVoiceConversation } from "@/Views/Hooks/Voice/useVoiceConversation";
import { useWardrobePrewarm } from "@/Views/Hooks/Voice/useWardrobePrewarm";
import { useWornCompanionLook } from "@/Views/Hooks/Voice/useWornCompanionLook";
import { HomeTitleBar } from "@/Views/Layouts/HomeTitleBar";
import { WindowResizeGrips } from "@/Views/Layouts/WindowResizeGrips";
import { AudioDevices } from "@/Views/Lib/Audio/AudioDevices";
import { cn } from "@/Views/Lib/Cn/cn";
import { APP_RAIL_ITEMS } from "@/Views/Models/App/Config/AppRailItems";
import type { AppSection } from "@/Views/Models/App/Types/AppSection";
import type { ProjectTab } from "@/Views/Models/App/Types/ProjectTab";
import { AcpSwitch } from "@/Views/Models/Chat/AcpSwitch";
import { PROMPT_RECALL_LIMIT } from "@/Views/Models/Chat/Config/PromptRecallConfig";
import { ChatFilePicturesContext } from "@/Views/Models/Chat/Files/ChatFilePicturesContext";
import type { ChatFilePictures } from "@/Views/Models/Chat/Files/Interfaces/ChatFilePictures";
import { ChatNavigator } from "@/Views/Models/Chat/Navigation/ChatNavigator";
import { DraftTextFeed } from "@/Views/Models/Chat/Navigation/DraftTextFeed";
import { PromptRecallContext } from "@/Views/Models/Chat/PromptRecallContext";
import { SlashCommands } from "@/Views/Models/Commands/SlashCommands";
import { SlashCommandsContext } from "@/Views/Models/Commands/SlashCommandsContext";
import { CompanionStatusStore } from "@/Views/Models/Voice/CompanionStatusStore";
import { SpeechModelLoads } from "@/Views/Models/Voice/SpeechModelLoads";
import { VoiceSwitches } from "@/Views/Models/Voice/VoiceSwitches";
import { WhiteboardActions } from "@/Views/Models/Voice/WhiteboardActions";
import { WhiteboardActionsContext } from "@/Views/Models/Voice/WhiteboardActionsContext";
import { WhiteboardWorkspace } from "@/Views/Models/Voice/WhiteboardWorkspace";
import { WhiteboardWorkspaceContext } from "@/Views/Models/Voice/WhiteboardWorkspaceContext";
import { AboutPage } from "@/Views/Pages/About/AboutPage";
import { ConversationPage } from "@/Views/Pages/Chat/ConversationPage";
import { AcpAgentsPage } from "@/Views/Pages/Settings/AcpAgentsPage";
import { ProvidersPage } from "@/Views/Pages/Settings/ProvidersPage";
import { SettingsPage } from "@/Views/Pages/Settings/SettingsPage";
import { useAppInfo } from "@/Views/Providers/AppInfo/app-info-context";
import { useNotifications } from "@/Views/Providers/Notifications/notifications-context";
import { usePersistence } from "@/Views/Providers/Persistence/persistence-context";

/** How long /new waits for a stopped turn to end, and how often it looks. */
const NEW_CHAT_STOP_MS = 3_000;
const NEW_CHAT_TICK_MS = 60;

const RAIL_PAGES = ["listening", "speaking", "droppy", "interaction", "summon", "shortcuts", "providers", "acp", "skills", "servers", "settings", "about"] as const satisfies readonly AppSection[];

/** The conversation stays mounted under every tab and page, so a running turn keeps going while the user looks elsewhere. */
export function AppShell({
  bridge,
  projects,
  agentLibrary,
  piRuntime,
  mcpServices,
  web,
}: {
  readonly bridge: NativeBridge;
  readonly projects: ProjectLibrary;
  readonly agentLibrary: AgentLibraryStore;
  readonly piRuntime: PiAppRuntime;
  readonly mcpServices: McpServices;
  readonly web: WebAccess;
})
{
  const { t } = useTranslation();
  const appInfo = useAppInfo();
  const { notify } = useNotifications();
  const { persistence } = usePersistence();
  const [section, setSection] = useState<AppSection>("chat");
  const [tab, setTab] = useState<ProjectTab>("chat");
  const [mcpSnapshot, setMcpSnapshot] = useState<RemoteMcpSnapshot>({ projectId: null, servers: [], issues: [] });
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [draftFeed] = useState(() => new DraftTextFeed());
  const navigator = useMemo(() => new ChatNavigator(), []);
  // The chat asked for and still on its way: the sidebar marks it at once, and never takes the new chat a project's
  // runtime shows for a moment while it opens for a new chat of its own.
  const coming = useSyncExternalStore((listener) => navigator.watchOpening(listener), () => navigator.coming());
  const shellLayout = useDefaultLayout({ id: "droppy-shell", onlySaveAfterUserInteractions: true });
  const generationStopRef = useRef<(() => Promise<void>) | null>(null);

  const library = useProjectLibrary(projects, t("app:sidebar.chats"));
  const project = library.active;
  const isHome = project !== null && projects.isHome(project.id);
  const companionPresets = useMemo(() => new CompanionPresetStore(persistence.companionPresets), [persistence]);
  const adoptCompanion = useCallback((chatId: string): void => companionPresets.adopt(chatId), [companionPresets]);
  const { store: chatStore, revision: chatRevision } = useScopedChatSessions(persistence.chat, persistence.chatAttachmentSources, bridge, draftFeed, adoptCompanion);
  const chatStoreRef = useRef(chatStore);
  chatStoreRef.current = chatStore;
  const chats = useChatDirectory(chatStore, library.projects, chatRevision);
  const chatTitle = (project === null ? undefined : chats.get(project.id)?.find((chat) => chat.id === activeChatId)?.title) ?? "";

  const workspaceFiles = useWorkspaceFiles(projects.active, project?.id ?? null, bridge);
  const workspaceFilesRef = useRef(workspaceFiles);
  workspaceFilesRef.current = workspaceFiles;

  const workspace = useChatWorkspace(bridge, project);
  const workspaceRef = useRef(workspace);
  workspaceRef.current = workspace;

  usePiModelListFreshness(piRuntime.providerRegistry);

  // Read through a ref: the speech settings are made after the runner.
  const personaRef = useRef<(chatId: string) => Promise<AgentPersona>>(() => Promise.resolve({ name: DEFAULT_SPEECH_PREFERENCE.name, instructions: "" }));
  const recognizerRef = useRef<() => AgentRecognizer | null>(() => null);
  const acpOnRef = useRef<() => boolean>(() => false);
  const acpAgentRef = useRef<() => string>(() => "");
  const speechRef = useRef<() => SpeechPreference>(() => DEFAULT_SPEECH_PREFERENCE);
  const picturesRef = useRef<() => number>(() => DEFAULT_OBSERVER_PREFERENCE.picturesKept);
  const quietSinceRef = useRef<() => number>(() => Number.NEGATIVE_INFINITY);

  const { chatRunner, turns, notes, background, observer, acp, acpAgents, acpCustom } = useAgentRuntimes({
    bridge,
    persona: personaRef,
    recognizer: recognizerRef,
    acpOn: acpOnRef,
    acpAgent: acpAgentRef,
    speech: speechRef,
    pictures: picturesRef,
    quietSince: quietSinceRef,
    piRuntime,
    projects,
    mcpServices,
    scopedChatStoreRef: chatStoreRef,
    workspaceFilesRef,
    workspaceRef,
    web,
    agentLibrary: persistence.agentLibrary,
  });

  const { voice, settings: speechSettings } = useVoiceConversation(bridge, turns, { heardAudio: piRuntime.heardAudio, notes });
  useWardrobePrewarm(() => speechSettings.current.look);
  quietSinceRef.current = () => voice.agent.quietSince();
  companionPresets.follow(() => speechSettings.current.companionPreset);
  personaRef.current = (chatId) => companionPresets.personaOf(chatId, { name: speechSettings.current.name, instructions: speechSettings.current.instructions });
  recognizerRef.current = () => speechSettings.current.recognizerId.length > 0 ? { id: speechSettings.current.recognizerId, language: speechSettings.current.recognitionLanguage } : null;
  acpOnRef.current = () => speechSettings.current.acpOn;
  acpAgentRef.current = () => speechSettings.current.acpAgent;
  speechRef.current = () => speechSettings.current;
  picturesRef.current = () => speechSettings.current.observer.picturesKept;

  const acpSwitch = useMemo(() =>
    new AcpSwitch({
      host: acp,
      settings: { current: () => speechSettings.current, update: (patch) => speechSettings.update(patch), subscribe: (listener) => speechSettings.subscribe(listener) },
    }), [acp, speechSettings]);

  useEffect(() => acpSwitch.resume(), [acpSwitch]);

  const modelCatalog = useMemo(() =>
    new SwitchingChatModelCatalog({ own: new PiChatModelCatalog(piRuntime.providerRegistry), acp: new AcpChatModelCatalog(acp) }, {
      acpOn: () => speechSettings.current.acpOn,
      subscribe: (listener) => speechSettings.subscribe(listener),
    }), [acp, piRuntime.providerRegistry, speechSettings]);

  const modelLoads = useMemo(() => new SpeechModelLoads(bridge), [bridge]);

  const voiceSwitches = useMemo(() =>
    new VoiceSwitches({
      speech: bridge,
      settings: { current: () => speechSettings.current, update: (patch) => speechSettings.update(patch), subscribe: (listener) => speechSettings.subscribe(listener) },
      voice,
    }), [bridge, speechSettings, voice]);

  useEffect(() => {
    const apply = (): void => AudioDevices.choose(speechSettings.current.inputDevice, speechSettings.current.outputDevice);
    apply();

    return speechSettings.subscribe(apply);
  }, [speechSettings]);

  const whiteboardFrame = useCallback((html: string) => bridge.putWhiteboardFrame(html), [bridge]);
  const agentSetup = useAgentSetupStatus(piRuntime.providerRegistry, agentLibrary, acpAgents);
  const firstRun = useFirstRunSetup(bridge);

  useProjectMcpActivation({ mcpServices, workspace, project, onSnapshot: setMcpSnapshot });

  const stopGeneration = useCallback(async (): Promise<void> => {
    await generationStopRef.current?.();
  }, []);

  // While Droppy works in a chat, the other chats and a new one wait until it is done.
  const busyChat = useBusyChat(turns);
  const busyRef = useRef(busyChat);
  busyRef.current = busyChat;
  const activeChatRef = useRef(activeChatId);
  activeChatRef.current = activeChatId;

  useAppUpdateInstallGuard(stopGeneration);
  const companionStatus = useMemo(() => new CompanionStatusStore(), []);
  // The floating Droppy is the open chat's companion; a page that shows it in its own portrait takes it in, so it is not on screen twice.
  const droppyDocked = section === "speaking" || section === "droppy";

  const droppyAway = useFloatingDroppy(
    bridge,
    voice,
    speechSettings,
    stopGeneration,
    companionStatus,
    () => companionPresets.presetOf(activeChatRef.current)?.look ?? speechSettings.current.look,
    droppyDocked,
  );

  const wornLook = useWornCompanionLook(speechSettings, companionPresets, activeChatId);

  // A new chat takes what was chosen for it on the Droppy page; opening another chat forgets that choice.
  useEffect(() => {
    if (activeChatId !== null) {
      companionPresets.forgetNewChat();
    }
  }, [activeChatId, companionPresets]);

  // Ctrl+Enter in the bar opens a new chat without bringing the window forward.
  const showChat = useCallback((): void => {
    setSection("chat");
    setTab("chat");
  }, []);

  // /new is done here; the rest go to the chat.
  const projectRef = useRef(project);
  projectRef.current = project;

  const commands = useMemo(() =>
    new SlashCommands({
      // Stops the turn as Stop does, then opens the new chat.
      newChat: () =>
        void (async () => {
          if (projectRef.current === null) {
            return;
          }

          if (busyRef.current !== null) {
            await stopGeneration();

            for (let waited = 0; waited < NEW_CHAT_STOP_MS && busyRef.current !== null; waited += NEW_CHAT_TICK_MS) {
              await new Promise((resolve) => window.setTimeout(resolve, NEW_CHAT_TICK_MS));
            }
          }

          setSection("chat");
          setTab("chat");
          navigator.request({ projectId: projectRef.current.id, chatId: null });
        })(),
    }), [navigator, stopGeneration]);

  const skillsOff = useSyncExternalStore((listener) => speechSettings.subscribe(listener), () => speechSettings.current.skillsOff);

  // A command of the same name wins over a skill.
  const ownCommands = useMemo(() => [
    ...workspace.commands.map((command) => ({ name: command.name, description: command.description })),
    ...SkillCommands.of(workspace.skills, workspace.commands.map((command) => command.name), skillsOff).map((skill) => ({ name: skill.name, description: skill.description, skill: true })),
  ], [skillsOff, workspace.commands, workspace.skills]);

  const commandOffer = useMemo(() => ({ commands, offered: SlashCommands.offered(ownCommands) }), [commands, ownCommands]);
  const ownCommandsRef = useRef(ownCommands);
  ownCommandsRef.current = ownCommands;

  const recallPrompts = useCallback(
    (chatId: string | null): Promise<readonly string[]> =>
      project === null ? Promise.resolve([]) : ChatPromptHistory.load(persistence.chat, { projectId: project.id, chatId, limit: PROMPT_RECALL_LIMIT }),
    [persistence.chat, project],
  );

  const recalledRef = useRef<readonly string[]>([]);
  const recallRef = useRef(recallPrompts);
  recallRef.current = recallPrompts;
  const recallOnScreen = useCallback(() => recallRef.current(activeChatRef.current), []);

  useEffect(() => {
    let current = true;

    void recallPrompts(activeChatId).then((prompts) => {
      if (current) {
        recalledRef.current = prompts.map((prompt) => MentionDirectiveCodec.toPlainText(prompt));
      }
    }).catch(() => undefined);

    return () => {
      current = false;
    };
  }, [activeChatId, chatRevision, recallPrompts]);

  const launcherPlace = (): { readonly project: string | null; readonly agent: string | null } => {
    const shown = projectRef.current;
    const agent = speechSettings.current.acpOn ? acp.agent.title : null;

    if (shown === null) {
      return { project: null, agent };
    }

    return { project: projects.isHome(shown.id) ? t("app:sidebar.chats") : shown.name, agent };
  };

  useLauncher({ bridge, voice, settings: speechSettings, navigator, showChat, commands, ownCommands: () => ownCommandsRef.current, place: launcherPlace, recalled: () => recalledRef.current });
  useObserver({ observer, overlay: bridge, voice, settings: speechSettings, navigator, stop: stopGeneration });
  usePromptShortcuts(bridge, speechSettings, navigator);
  const droppyNotices = useDroppyNotices(bridge, speechSettings, navigator, voice);

  useEffect(() => {
    if (library.projects.length === 0) {
      return;
    }

    void projects.referencedFiles().then((kept) => kept === null ? 0 : bridge.sweepStoredFiles([...kept])).catch((error: unknown) => console.warn("[droppy] file sweep failed", error));
  }, [bridge, library.projects.length, projects]);

  const chatAttachmentFiles = useChatAttachmentFiles(bridge);

  const handleDrop = useWorkspaceDrop({
    addChatFiles: bridge.readDroppedChatAttachment === undefined ? null : chatAttachmentFiles.addDroppedFiles,
    addProjectFiles: workspaceFiles.addDropped,
    t,
  });

  useNativeFileDrops(bridge, handleDrop);

  const mentionItems = useMemo(() => project === null ? [] : ProjectMentionRegistryFactory.create(project).list({ projectId: project.id }), [project]);

  const chatFilePictures = useMemo((): ChatFilePictures | null => {
    const thumbnails = workspaceFiles.thumbnails;

    return project === null || thumbnails === null ? null : { files: project.files, pictures: thumbnails };
  }, [project, workspaceFiles.thumbnails]);

  const report = useCallback((error: unknown): void => {
    notify(WorkspaceToolSupport.message(error), { tone: "error" });
  }, [notify]);

  const builtInSkills = useMemo(() => ({
    off: skillsOff,
    set: (name: string, on: boolean) => {
      const others = speechSettings.current.skillsOff.filter((off) => off !== name);
      void speechSettings.update({ skillsOff: on ? others : [...others, name] }).catch(report);
    },
  }), [report, skillsOff, speechSettings]);

  const switchChat = useCallback((projectId: string, chatId: string | null): void => {
    if (busyRef.current !== null && busyRef.current !== chatId) {
      return;
    }

    navigator.request({ projectId, chatId });
    void projects.open(projectId).catch(report);
  }, [navigator, projects, report]);

  const openChat = useCallback((projectId: string, chatId: string | null): void => {
    setSection("chat");
    setTab("chat");
    switchChat(projectId, chatId);
  }, [switchChat]);

  const runtimeMode = useRuntimeMode({ settings: speechSettings, library, projects, homeName: t("app:sidebar.chats"), activeChatId, showChat: switchChat, report });
  const modeProjects = useMemo(() => library.projects.filter((candidate) => candidate.runtime === runtimeMode), [library.projects, runtimeMode]);
  const sidebarRef = useRef<HTMLDivElement>(null);
  const sidePanels = useSidePanels();
  // The chat list's own New chat: one outside projects, in the mode on screen.
  const homeProject = modeProjects.find((candidate) => candidate.home) ?? null;

  const newChatInHome = (): void => {
    if (homeProject !== null) {
      openChat(homeProject.id, null);
    }
  };

  const mainRef = useRef<HTMLDivElement>(null);
  useSwapMotion(sidebarRef, runtimeMode, runtimeMode === "acp" ? 1 : -1);
  useSwapMotion(mainRef, runtimeMode, runtimeMode === "acp" ? 1 : -1);

  const turnDone = useCallback((said: string): void => {
    void bridge.showSystemNotification({ title: t("voice:notification.title"), body: said.length > 0 ? said.slice(0, 180) : t("voice:notification.fallback") });
  }, [bridge, t]);

  const whiteboardWorkspace = useMemo(() =>
    new WhiteboardWorkspace({
      port: bridge,
      speech: bridge,
      web,
      place: () => workspaceRef.current.place(),
      voice: () => ({ voiceId: speechSettings.current.voiceId, speed: speechSettings.current.speed }),
    }), [bridge, speechSettings, web]);

  const signIn = useCallback((serverId: string) => mcpServices.runtime.reconnect(serverId), [mcpServices]);

  const whiteboardActions = useMemo(() =>
    new WhiteboardActions({
      port: bridge,
      openLink: (url) => bridge.openExternalUrl(url),
      mcp: mcpServices.runtime,
      refresh: () => workspaceRef.current.refresh(),
      place: () => workspaceRef.current.place(),
    }), [bridge, mcpServices]);

  const newProject = useCallback(async (): Promise<void> => {
    const folder = await bridge.pickFolder();

    if (folder === null) {
      return;
    }

    const created = await projects.create(WorkspacePaths.baseName(folder), folder, runtimeMode ?? "pi");
    openChat(created.id, null);
  }, [bridge, openChat, projects, runtimeMode]);

  const chooseFolder = useCallback(async (): Promise<void> => {
    const folder = await bridge.pickFolder();

    if (folder !== null && project !== null) {
      await projects.setFolder(project.id, folder);
    }
  }, [bridge, project, projects]);

  const pages: Readonly<Record<(typeof RAIL_PAGES)[number], React.ReactNode>> = {
    listening: <VoiceSettingsPage part="listening" speech={bridge} settings={speechSettings} loads={modelLoads} />,
    speaking: <VoiceSettingsPage part="speaking" speech={bridge} settings={speechSettings} loads={modelLoads} status={companionStatus} look={wornLook} />,
    droppy: (
      <DroppyPage
        settings={speechSettings}
        live={{ voice, status: companionStatus }}
        presets={{
          store: companionPresets,
          chatId: activeChatId,
          chatTitle,
          report: (message) => notify(message, { tone: "error" }),
        }}
      />
    ),
    interaction: <InteractionPage settings={speechSettings} />,
    summon: <SummonPage settings={speechSettings} launcher={bridge} />,
    shortcuts: <ShortcutsPage settings={speechSettings} />,
    providers: <ProvidersPage authPort={piRuntime.authPort} providerRegistry={piRuntime.providerRegistry} />,
    acp: <AcpAgentsPage catalog={acpAgents} host={acp} settings={speechSettings} custom={acpCustom} busy={busyChat !== null} />,
    skills: <GlobalResourcesPage only="skills" workspace={workspace} builtInSkills={builtInSkills} port={bridge} mcp={mcpSnapshot} onSignIn={signIn} onError={report} />,
    servers: <GlobalResourcesPage only="servers" workspace={workspace} builtInSkills={builtInSkills} port={bridge} mcp={mcpSnapshot} onSignIn={signIn} onError={report} />,
    settings: <SettingsPage startup={bridge} onRunSetup={firstRun.reopen} />,
    about: <AboutPage bridge={bridge} appVersion={appInfo.version} />,
  };

  return (
    <>
      <div
        className="flex h-dvh flex-col"
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault();
          void BrowserFileDropReader.read(event.dataTransfer.files).then((inputs) => handleDrop(inputs, { x: event.clientX, y: event.clientY }));
        }}
      >
        {/* The window's bar runs over everything below it; the open chat's name stands in its middle on the chat. */}
        <HomeTitleBar
          bridge={bridge}
          platform={appInfo.platform}
          {...(section === "chat" ? { title: <SessionTitle chatId={activeChatId} title={chatTitle} /> } : {})}
          {...(section === "chat" && firstRun.state === "done" ? { panels: sidePanels, newChat: { onStart: newChatInHome, disabled: homeProject === null || busyChat !== null } } : {})}
        />
        <Tabs
          className="relative flex min-h-0 min-w-0 flex-1 flex-row gap-0"
          orientation="vertical"
          value={section}
          onValueChange={(next) => setSection(next as AppSection)}
        >
          {/* While the setup covers the window, what is under it cannot be reached by the keyboard either. */}
          <div className="flex min-w-0 flex-1" inert={firstRun.state !== "done"}>
            <AppRail items={APP_RAIL_ITEMS} label={t("app:rail.label")} status={agentSetup} testIdPrefix="app-rail" onMark={() => setSection("droppy")} />
            <div className="relative flex min-w-0 flex-1">
              <ResizablePanelGroup id="droppy-shell" className="min-w-0 flex-1" defaultLayout={shellLayout.defaultLayout} onLayoutChanged={shellLayout.onLayoutChanged}>
                {sidePanels.chatList.open && (
                  <ResizablePanel id="sidebar" defaultSize={256} minSize={200} maxSize={440} groupResizeBehavior="preserve-pixel-size">
                    <div ref={sidebarRef} className="h-full">
                      <ChatSidebar
                        projects={modeProjects}
                        chats={chats}
                        activeProjectId={coming?.projectId ?? project?.id ?? null}
                        activeChatId={coming?.chatId ?? activeChatId}
                        draftText={draftFeed}
                        onOpenChat={(projectId, chatId) => openChat(projectId, chatId)}
                        onNewChat={(projectId) => openChat(projectId, null)}
                        onNewProject={() => void newProject().catch(report)}
                        onRevealProject={(projectId) => {
                          const folder = library.projects.find((candidate) => candidate.id === projectId)?.folder ?? null;

                          if (folder !== null) {
                            void bridge.openPath(folder).catch(report);
                          }
                        }}
                        onRenameProject={(projectId, name) => void projects.rename(projectId, name).catch(report)}
                        onReorderProjects={(projectIds) => void projects.reorder(projectIds).catch(report)}
                        onDeleteProject={(projectId) => {
                          void projects.remove(projectId).then(async () => {
                            for (const chat of chats.get(projectId) ?? []) {
                              await chatStore.deleteChat({ projectId }, chat.id);
                            }
                          }).catch(report);
                        }}
                        onOpenProjectSettings={(projectId) => {
                          void projects.open(projectId).then(() => {
                            setSection("chat");
                            setTab("project");
                          }).catch(report);
                        }}
                        onRenameChat={(projectId, chatId, title) => void chatStore.renameChat({ projectId }, chatId, title).then(() => navigator.request({ projectId, chatId })).catch(report)}
                        onArchiveChat={(projectId, chatId) =>
                          void chatStore.archiveChat({ projectId }, chatId).then(() => chatId === activeChatId && navigator.request({ projectId, chatId: null })).catch(report)}
                        busy={busyChat !== null}
                        onDeleteChat={(projectId, chatId) =>
                          void chatStore.deleteChat({ projectId }, chatId).then(() => chatId === activeChatId && navigator.request({ projectId, chatId: null })).catch(report)}
                      />
                    </div>
                  </ResizablePanel>
                )}
                {sidePanels.chatList.open && <ResizableHandle />}
                <ResizablePanel id="main" minSize={480} className="flex min-w-0 flex-col">
                  <RailPage value="chat" keepMounted>
                    <div ref={mainRef} className="h-full">
                      {project !== null && (
                        <WhiteboardWorkspaceContext.Provider value={whiteboardWorkspace}>
                          <WhiteboardActionsContext.Provider value={whiteboardActions}>
                            <SlashCommandsContext.Provider value={commandOffer}>
                              <ChatFilePicturesContext.Provider value={chatFilePictures}>
                                <PromptRecallContext.Provider value={recallOnScreen}>
                                  <ConversationPage
                                    key={project.id}
                                    projectId={project.id}
                                    mentionItems={mentionItems}
                                    store={chatStore}
                                    runner={chatRunner}
                                    background={background}
                                    navigator={navigator}
                                    droppyNotices={droppyNotices}
                                    voice={voice}
                                    droppyAway={droppyAway}
                                    companionStatus={companionStatus}
                                    speechSettings={speechSettings}
                                    companionLook={wornLook}
                                    whiteboardFrame={whiteboardFrame}
                                    mcp={mcpSnapshot}
                                    mcpMuted={project.agentConfiguration.mutedMcpServers}
                                    onMuteMcp={(serverId, muted) => {
                                      const others = project.agentConfiguration.mutedMcpServers.filter((id) => id !== serverId);

                                      void projects.setMutedMcpServers(project.id, muted ? [...others, serverId] : others).catch(report);
                                    }}
                                    agentMcp={runtimeMode === "acp" ? <InspectorAgentMcpSection host={acp} /> : null}
                                    onOpenVoiceSettings={() => setSection("speaking")}
                                    modelCatalog={modelCatalog}
                                    composerLead={<AcpAgentPicker catalog={acpAgents} host={acp} settings={speechSettings} />}
                                    onOpenAiSettings={() => setSection("providers")}
                                    readClipboardImage={() => bridge.readClipboardImage()}
                                    onRegisterStop={(stop) => {
                                      generationStopRef.current = stop;
                                    }}
                                    onRegisterAttachmentDrop={chatAttachmentFiles.registerDrop}
                                    onRegisterComposerDraft={workspaceFiles.registerComposerDraft}
                                    projectFiles={workspaceFiles.sink}
                                    pickChatAttachments={chatAttachmentFiles.pick}
                                    onActiveChatChange={setActiveChatId}
                                    inspector={sidePanels.inspector}
                                    draftFeed={draftFeed}
                                    onTurnDone={turnDone}
                                    tabs={{
                                      tab,
                                      onTab: setTab,
                                      title: isHome ? t("app:tabs.project") : project.name,
                                      ...(isHome ? {} : { place: project.name }),
                                      aside: (
                                        <div className="flex items-center gap-2">
                                          <AcpSwitchButton acp={acpSwitch} title={acp.title} failure={() => acp.failure()} busy={busyChat !== null} />
                                          <VoiceSwitchButtons switches={voiceSwitches} loads={modelLoads} />
                                        </div>
                                      ),
                                      files: <ProjectFolderPage folder={workspace.folder} port={bridge} visible={section === "chat" && tab === "files"} onError={report} />,
                                      security: <ToolSwitchesPage project={project} home={isHome} onChange={(disabled) => void projects.setDisabledTools(project.id, disabled).catch(report)} />,
                                      settings: (
                                        <ProjectSettingsPage
                                          projectFile={project}
                                          projectFiles={projects.active}
                                          workspace={workspace}
                                          builtInSkills={builtInSkills}
                                          port={bridge}
                                          mcp={mcpSnapshot}
                                          onSignIn={signIn}
                                          home={isHome}
                                          onChooseFolder={() => void chooseFolder().catch(report)}
                                          onError={report}
                                        />
                                      ),
                                    }}
                                  />
                                </PromptRecallContext.Provider>
                              </ChatFilePicturesContext.Provider>
                            </SlashCommandsContext.Provider>
                          </WhiteboardActionsContext.Provider>
                        </WhiteboardWorkspaceContext.Provider>
                      )}
                    </div>
                  </RailPage>
                </ResizablePanel>
              </ResizablePanelGroup>
              {/* A page of the rail covers the chat list and the chat; the chat stays mounted under it. */}
              <div className={cn("absolute inset-0 z-20 flex flex-col bg-background", section === "chat" && "hidden")}>
                <div className="flex min-h-0 flex-1">
                  {RAIL_PAGES.map((page) => (
                    <RailPage key={page} value={page}>
                      {pages[page]}
                    </RailPage>
                  ))}
                </div>
              </div>
            </div>
          </div>
          {firstRun.state === "unknown" && <div aria-hidden="true" className="absolute inset-0 z-40 bg-background" />}
          {firstRun.state === "open" && (
            <FirstRunSetup
              speech={bridge}
              access={bridge}
              settings={speechSettings}
              loads={modelLoads}
              providerRegistry={piRuntime.providerRegistry}
              authPort={piRuntime.authPort}
              acpSwitch={acpSwitch}
              acp={{ catalog: acpAgents, host: acp, custom: acpCustom }}
              onFinish={() => {
                firstRun.finish();
                showChat();
              }}
            />
          )}
        </Tabs>
        <WindowResizeGrips bridge={bridge} platform={appInfo.platform} />
      </div>
    </>
  );
}
