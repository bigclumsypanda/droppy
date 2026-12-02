import { GUIDE_SKILL } from "@/Application/Agents/Config/BuiltInSkills";
import { LOCKED_TOOLS, SWITCHED_PARTS } from "@/Application/Agents/Config/ToolSwitchConfig";
import type { AgentProjectResources } from "@/Application/Agents/Interfaces/AgentProjectResources";
import type { AgentRunScope } from "@/Application/Agents/Interfaces/AgentRunScope";
import type { DocumentAgentTurnRequest } from "@/Application/Agents/Interfaces/DocumentAgentTurnRequest";
import type { DroppyBoundTool } from "@/Application/Agents/Interfaces/DroppyBoundTool";
import type { ProjectRunContext } from "@/Application/Agents/Interfaces/ProjectRunContext";
import { BuiltInSkillSwitch } from "@/Application/Agents/Models/BuiltInSkillSwitch";
import { AgentToolSetFactory } from "@/Application/Agents/Tools/AgentToolSetFactory";
import { SettingsTool } from "@/Application/Agents/Tools/Guide/SettingsTool";
import { PresentationToolSet } from "@/Application/Agents/Tools/Presentation/PresentationToolSet";

import type { DocumentAgentRuntimeDependencies } from "../Interfaces/DocumentAgentRuntimeDependencies";
import { ChatAttachmentToolSet } from "./ChatAttachmentToolSet";
import type { ChatTurnToolSet } from "./Interfaces/ChatTurnToolSet";
import type { ObserverTurn } from "./ObserverTurn";

/**
 * The same whichever agent runs the turn, less what the user switched off. A chat already told about a tool keeps it
 * declared (`announced`), so a cached beginning holds; a call to it is refused. `read_settings` comes with Droppy's
 * guide, switched on the Skills page rather than the Security tab.
 */
export class ChatTurnTools
{
  static assemble(dependencies: DocumentAgentRuntimeDependencies, turn: {
    readonly request: DocumentAgentTurnRequest;
    readonly scoped: ProjectRunContext;
    readonly runScope: AgentRunScope;
    readonly resources: AgentProjectResources | null;
    readonly observer: ObserverTurn;
    readonly announced: ReadonlySet<string> | null;
  }): ChatTurnToolSet
  {
    const projectFiles = dependencies.getProjectFileTools?.() ?? null;
    const workspace = dependencies.getWorkspaceTools?.() ?? null;

    const project = AgentToolSetFactory.scoped({
      context: turn.scoped,
      scope: turn.runScope,
      resources: turn.resources,
      ...(projectFiles === null ? {} : { projectFiles }),
      ...(workspace === null ? {} : { workspace }),
      ...(dependencies.skillsOff === undefined ? {} : { skillsOff: dependencies.skillsOff }),
    }, dependencies.experiments);

    const attachmentTools = ChatAttachmentToolSet.create({ dependencies, request: turn.request });
    const guide = ChatTurnTools.guide(dependencies, turn.request, turn.announced);
    const all: readonly DroppyBoundTool[] = [...project, ...guide, ...attachmentTools, ...PresentationToolSet.create(dependencies.conversationNotes ?? null), ...turn.observer.tools()];
    const switchedOff = dependencies.disabledTools?.() ?? new Set<string>();
    const definitions = all.filter((definition) => !switchedOff.has(definition.name) || turn.announced?.has(definition.name) === true);

    return { definitions, attachmentTools, projectFiles, switchedOff, declared: new Set(definitions.map((definition) => definition.name)) };
  }

  /** Offered while the guide is on; a chat already told of it keeps it, and a call is refused while the guide is off. */
  private static guide(dependencies: DocumentAgentRuntimeDependencies, request: DocumentAgentTurnRequest, announced: ReadonlySet<string> | null): readonly DroppyBoundTool[]
  {
    const settings = dependencies.settings;

    if (settings === undefined) {
      return [];
    }

    const isOn = (): boolean => BuiltInSkillSwitch.isOn(GUIDE_SKILL, dependencies.skillsOff?.() ?? []);
    const tool = SettingsTool.create(settings, { profileId: request.profileId, modelId: request.modelId, reasoningEffort: request.reasoningEffort ?? null }, isOn);

    return isOn() || announced?.has(tool.name) === true ? [tool] : [];
  }

  /**
   * A new chat is not told to use what it does not have; a running one stops trying what is refused. A switch that is a
   * part of a tool is named by how it is used (`watch_screen with sound: true`). Null while nothing is off.
   */
  static switchedOffSection(switchedOff: ReadonlySet<string>): string | null
  {
    const off = [...switchedOff].filter((name) => !LOCKED_TOOLS.has(name)).sort().map((name) => SWITCHED_PARTS[name] ?? name);

    return off.length === 0 ? null : `# Switched off\nThe user switched these tools off; do not use them, even where these instructions mention them: ${off.join(", ")}.`;
  }
}
