import { useContext, useEffect, useMemo } from "react";

import { ACP_DEFAULT_AGENT_ID, ACP_FALLBACK_REGISTRY } from "@/Application/Agents/Acp/Config/AcpAgentConfig";
import { AcpAgentCatalog } from "@/Application/Agents/Acp/Models/AcpAgentCatalog";
import { AcpAgentHost } from "@/Application/Agents/Acp/Models/AcpAgentHost";
import { AcpAgents } from "@/Application/Agents/Acp/Models/AcpAgents";
import { AcpCustomAgents } from "@/Application/Agents/Acp/Models/AcpCustomAgents";
import { BUILT_IN_PROMPT_COMMANDS } from "@/Application/Agents/Config/PromptCommands";
import type { ProjectRunContext } from "@/Application/Agents/Interfaces/ProjectRunContext";
import { AgentBackground } from "@/Application/Agents/Models/AgentBackground";
import { AgentEventTap } from "@/Application/Agents/Models/AgentEventTap";
import { ConversationNotes } from "@/Application/Agents/Models/ConversationNotes";
import { ExperimentalAgentFeatures } from "@/Application/Agents/Models/ExperimentalAgentFeatures";
import { Observer } from "@/Application/Agents/Models/Observer";
import { SkillCommands } from "@/Application/Agents/Models/SkillCommands";
import { TappedAgentRunner } from "@/Application/Agents/Models/TappedAgentRunner";
import { McpToolAdapter } from "@/Application/Mcp/Models/McpToolAdapter";
import { ProjectMcpAccessFactory } from "@/Application/Mcp/Models/ProjectMcpAccessFactory";
import { ExperimentalFeatureGate } from "@/Application/Preferences/Models/ExperimentalFeatureGate";
import { WORKSPACE_CONFIG } from "@/Application/Workspace/Config/WorkspaceConfig";
import { CommandOutput } from "@/Views/Models/Chat/Runtime/CommandOutput";
import { createDocumentAgentRuntime } from "@/Views/Models/Chat/Runtime/DocumentAgentRuntime";
import { ProjectRunContextFactory } from "@/Views/Models/Chat/Runtime/ProjectRunContextFactory";
import { WorkspacePrompt } from "@/Views/Models/Chat/Runtime/WorkspacePrompt";
import { AppSettingsReport } from "@/Views/Models/Guide/AppSettingsReport";
import { useExperimentalFeatures } from "@/Views/Providers/Experimental/experimental-features-context";
import { PreferencesContext } from "@/Views/Providers/Preferences/preferences-context";

import type { AgentRuntimes } from "./Interfaces/AgentRuntimes";
import type { AgentRuntimesInput } from "./Interfaces/AgentRuntimesInput";

export function useAgentRuntimes(input: AgentRuntimesInput): AgentRuntimes
{
  const {
    bridge,
    piRuntime,
    projects,
    mcpServices,
    scopedChatStoreRef,
    workspaceFilesRef,
    workspaceRef,
    web,
    persona,
    pictures,
    quietSince,
    recognizer,
    acpOn,
    acpAgent,
    speech,
  } = input;

  const preferences = useContext(PreferencesContext);

  const experimentStore = useExperimentalFeatures();
  const experiments = useMemo(() => new ExperimentalAgentFeatures(experimentStore?.gate ?? ExperimentalFeatureGate.defaults()), [experimentStore]);

  // In the tray or minimized, the main window shows its whiteboard to nobody; with the window not in front, Droppy floats
  // over the user's other windows as the overlay shows it (`overlay::set_floating`), and the whiteboard goes unseen.
  const notes = useMemo(() =>
    new ConversationNotes(() => bridge.isWindowOnScreen(), async () => {
      if (!speech.current().floating) {
        return false;
      }

      const [focused, onScreen] = await Promise.all([bridge.isWindowFocused(), bridge.isWindowOnScreen()]);

      return !focused || !onScreen;
    }), [bridge, speech]);

  // Lives as long as the app: jobs still running end natively when it closes.
  const background = useMemo(() => new AgentBackground(bridge), [bridge]);
  const observer = useMemo(() => new Observer((on) => void bridge.holdDroppy("observer", on).catch(() => undefined)), [bridge]);

  const shared = useMemo(() => ({
    conversationNotes: notes,
    observer,
    getProjectAgentResources: () => Promise.resolve(WorkspacePrompt.resources(workspaceRef.current, projects.active.current(), speech.current().skillsOff)),
    disabledTools: () => new Set(projects.active.current()?.agentConfiguration.disabledTools ?? []),
    skillsOff: () => speech.current().skillsOff,
    // A `!`command`` in a prompt runs in the folder unless commands are switched off.
    promptCommands: () => {
      const workspace = workspaceRef.current;
      const folder = workspace.folder ?? workspace.home ?? "";
      const shellOff = projects.active.current()?.agentConfiguration.disabledTools.includes("run_command") === true;

      return {
        commands: [...BUILT_IN_PROMPT_COMMANDS, ...workspace.commands, ...SkillCommands.of(workspace.skills, workspace.commands.map((command) => command.name), speech.current().skillsOff)],
        folder,
        shell: shellOff || folder.length === 0 ? null : (command: string) => CommandOutput.of(bridge, folder, command),
      };
    },
    getWorkspaceTools: () => {
      const windows = navigator.userAgent.includes("Windows");
      const desktop = windows || navigator.userAgent.includes("Macintosh");

      // A server or skill the agent just wrote is read at once: its tools come in the next turn.
      const wrote = (path: string): void => {
        if (WORKSPACE_CONFIG.settingsFile.test(path)) {
          workspaceRef.current.refresh();
        }
      };

      // Read where the system decodes their pictures, as the desktop is.
      const media = desktop ? { media: { hearing: () => recognizer.current() } } : {};

      return { tools: { port: bridge, web, place: () => workspaceRef.current.place(), wrote, ...media }, windows, background, ...(desktop ? { desktop: bridge } : {}) };
    },
    experiments,
    persona: (chatId: string) => persona.current(chatId),
    pictures: () => pictures.current(),
    voiceQuietSince: () => quietSince.current(),
    getProjectRunContext: (): ProjectRunContext | null => {
      const project = projects.active.current();

      return project === null ? null : ProjectRunContextFactory.create(project, () => projects.active.coordinator());
    },
  }), [background, bridge, observer, experiments, notes, persona, pictures, projects, quietSince, recognizer, speech, web, workspaceRef]);

  useEffect(() => {
    mcpServices.runtime.useProject((projectId) => {
      const files = workspaceFilesRef.current;

      return ProjectMcpAccessFactory.create({
        projectId,
        service: files.service,
        files: files.toolDependencies(),
        transcoder: files.transcoder,
        renderer: bridge,
      });
    });

    return () => mcpServices.runtime.useProject(null);
  }, [bridge, mcpServices, shared, workspaceFilesRef]);

  const turns = useMemo(() => new AgentEventTap(), []);

  // The one that runs: the picked one, else the first installed.
  const acpCustom = useMemo(() => new AcpCustomAgents(input.agentLibrary), [input.agentLibrary]);
  const acpAgents = useMemo(() => new AcpAgentCatalog(web, bridge, acpCustom), [acpCustom, bridge, web]);

  const acp = useMemo(() => {
    const fallback = AcpAgents.define(ACP_FALLBACK_REGISTRY.find((entry) => entry.id === ACP_DEFAULT_AGENT_ID) ?? ACP_FALLBACK_REGISTRY[0]!, {}, null);

    return new AcpAgentHost({
      port: bridge,
      agent: fallback,
      choose: async () => {
        const agents = await acpAgents.list();
        const picked = acpAgent.current() || ACP_DEFAULT_AGENT_ID;

        return agents.find((agent) => agent.id === picked) ?? agents.find((agent) => agent.installed) ?? fallback;
      },
      isDisabled: (name) => projects.active.current()?.agentConfiguration.disabledTools.includes(name) === true,
      folder: () => workspaceRef.current.folder ?? workspaceRef.current.home ?? null,
    });
  }, [acpAgent, acpAgents, bridge, projects, workspaceRef]);

  useEffect(() => () => void acp.stop(), [acp]);

  const settings = useMemo(() =>
    new AppSettingsReport({
      speech: () => speech.current(),
      preferences,
      startup: bridge,
      speechModels: bridge,
      providers: piRuntime.providerRegistry,
      acpAgents,
      project: () => projects.active.current(),
      isHome: (projectId) => projects.isHome(projectId),
      mcp: () => mcpServices.runtime.snapshot(),
      skills: () => workspaceRef.current.skills,
      devices: async () => {
        const devices = await navigator.mediaDevices.enumerateDevices();

        return devices.filter((device) => device.kind !== "videoinput" && device.label.length > 0).map((device) => ({ id: device.deviceId, label: device.label }));
      },
    }), [acpAgents, bridge, mcpServices, piRuntime.providerRegistry, preferences, projects, speech, workspaceRef]);

  const chatRunner = useMemo(() => {
    const inner = createDocumentAgentRuntime({
      ...shared,
      settings,
      bridge,
      piModelRuntime: piRuntime.modelRuntime,
      getProjectMcpTools: async (projectId, kept = () => false) => {
        // A server that lost its connection gets a moment to come back before the turn's tools are taken.
        await mcpServices.runtime.recover(projectId);

        if (mcpServices.runtime.snapshot().projectId !== projectId) {
          return [];
        }

        // A chat already told about a switched-off server's tools keeps them.
        const muted = new Set(projects.active.current()?.agentConfiguration.mutedMcpServers ?? []);
        const offered = mcpServices.runtime.bindings().filter((binding) => !muted.has(binding.serverId) || kept(binding.modelName));

        // Each call goes through the binding offered right now: a tool switched off meanwhile refuses.
        return McpToolAdapter.toAgentTools(offered, () => mcpServices.runtime.bindings());
      },
      mutedMcpServerNames: () => {
        const muted = new Set(projects.active.current()?.agentConfiguration.mutedMcpServers ?? []);

        return mcpServices.runtime.snapshot().servers.filter((server) => muted.has(server.serverId)).map((server) => server.displayName);
      },
      loadChatAttachmentSource: (chatId, attachmentId) => scopedChatStoreRef.current.attachmentSources.load(chatId, attachmentId),
      acp,
      acpOn: () => acpOn.current(),
    });

    // The answer is spoken, so a finished turn makes no other sound and shows no notification.
    return new TappedAgentRunner(inner, turns);
  }, [acp, acpOn, bridge, mcpServices, piRuntime.modelRuntime, projects, scopedChatStoreRef, settings, shared, turns]);

  return { chatRunner, turns, notes, background, observer, acp, acpAgents, acpCustom };
}
