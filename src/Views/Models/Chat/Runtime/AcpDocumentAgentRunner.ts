/**
 * The agent keeps the conversation in its own session and does files and commands with its own tools; Droppy's other
 * tools reach it through Droppy's MCP server, every call through the same executor as Pi's, and its updates become the
 * same Droppy agent events.
 */

import type { ContentBlock } from "@agentclientprotocol/sdk/unstable";

import { ACP_PROFILE_PREFIX } from "@/Application/Agents/Acp/Config/AcpAgentConfig";
import { AcpSteering } from "@/Application/Agents/Acp/Models/AcpSteering";
import { AcpToolScope } from "@/Application/Agents/Acp/Models/AcpToolScope";
import { ACP_INSTRUCTIONS } from "@/Application/Agents/Config/AcpInstructions";
import { PROJECT_FILE_TOOL_NAMES } from "@/Application/Agents/Config/AgentToolNames";
import type { DocumentAgentRunner } from "@/Application/Agents/Interfaces/DocumentAgentRunner";
import type { DocumentAgentTurnOutcome } from "@/Application/Agents/Interfaces/DocumentAgentTurnOutcome";
import type { DocumentAgentTurnRequest } from "@/Application/Agents/Interfaces/DocumentAgentTurnRequest";
import type { DroppyAgentRunResult } from "@/Application/Agents/Interfaces/DroppyAgentRunResult";
import type { ProjectRunContext } from "@/Application/Agents/Interfaces/ProjectRunContext";
import type { SteeredMessage } from "@/Application/Agents/Interfaces/SteeredMessage";
import { AgentConfigFactory } from "@/Application/Agents/Models/AgentConfigFactory";
import { AgentRunScopeModel } from "@/Application/Agents/Models/AgentRunScope";
import { PromptCommandExpander } from "@/Application/Agents/Models/PromptCommandExpander";
import { RunnerInbox } from "@/Application/Agents/Models/RunnerInbox";
import { TurnInterruption } from "@/Application/Agents/Models/TurnInterruption";
import { PiToolPolicy } from "@/Application/Agents/Pi/Models/PiToolPolicy";
import { DroppyToolExecutorFactory } from "@/Application/Agents/Tools/DroppyToolExecutorFactory";
import type { DroppyAgentEvent } from "@/Application/Agents/Types/DroppyAgentEvent";
import { DEFAULT_REFERENCE_IMAGE_LIMITS } from "@/Application/Chat/Config/ReferenceImageDefaults";
import { ChatScopeKey } from "@/Application/Chat/Messages/ChatScopeKey";
import { AgentStepRecords } from "../AgentStepRecords";
import type { AcpDocumentAgentRunnerDependencies } from "../Interfaces/AcpDocumentAgentRunnerDependencies";
import { AcpChatHistory } from "./AcpChatHistory";
import { AcpTurnEventHandler } from "./AcpTurnEventHandler";
import { ChatAttachmentPromptNotes } from "./ChatAttachmentPromptNotes";
import { ChatTurnTools } from "./ChatTurnTools";
import { DesktopHold } from "./DesktopHold";
import { MentionedFileImages } from "./MentionedFileImages";
import { ObserverTurn } from "./ObserverTurn";
import { PiPromptBuilder } from "./PiPromptBuilder";
import { ScopedMentionResolver } from "./ScopedMentionResolver";
import { TurnContextBuilder } from "./TurnContextBuilder";
import { WorkTurn } from "./WorkTurn";

export function createAcpDocumentAgentRunner(dependencies: AcpDocumentAgentRunnerDependencies): DocumentAgentRunner
{
  const host = dependencies.acp;
  let contextGeneration = 0;
  let activeAbort: ((reason?: TurnInterruption) => void) | null = null;
  let liveTurn: { readonly turnId: string } | null = null;
  const desktopHold = new DesktopHold();
  const inbox = new RunnerInbox();
  let steering: AcpSteering | null = null;
  const currentScopedContext = (): ProjectRunContext | null => dependencies.getProjectRunContext();

  return {
    kind: "acp" as const,
    // The agent brings its own model.
    needsModel: false,

    contextKeyFor(chatId: string): string | null
    {
      const scoped = currentScopedContext();

      return scoped === null ? null : ChatScopeKey.forScope({ projectId: scoped.projectId }, chatId);
    },

    switchContext(_chatId: string | null): void
    {
      dependencies.observer?.stop();
      activeAbort?.();
      contextGeneration += 1;
    },

    abort(): void
    {
      activeAbort?.();
    },

    interrupt(): void
    {
      activeAbort?.(new TurnInterruption());
    },

    yieldTools(scope): void
    {
      if (liveTurn === null) {
        return;
      }

      inbox.lane.yield(scope);

      if (scope === "any") {
        steering?.hurry();
      }
    },

    controlling(): boolean
    {
      return liveTurn !== null && inbox.lane.controlling;
    },

    listenTo(inboxes): void
    {
      inbox.listenTo(inboxes);
    },

    async runTurn(request: DocumentAgentTurnRequest): Promise<DocumentAgentTurnOutcome>
    {
      if (liveTurn !== null) {
        activeAbort?.(new TurnInterruption());
      }

      desktopHold.take();
      inbox.lane.reset();

      const controller = new AbortController();
      const documentGeneration = contextGeneration;
      const turnId = crypto.randomUUID();
      let observer: ObserverTurn | null = null;
      let outcome: DroppyAgentRunResult["outcome"] = "error";
      liveTurn = { turnId };
      activeAbort = (reason) => controller.abort(reason);

      const onExternalAbort = (): void => controller.abort();
      request.signal.addEventListener("abort", onExternalAbort, { once: true });

      if (request.signal.aborted) {
        controller.abort();
      }

      try {
        const scoped = currentScopedContext();

        if (scoped === null) {
          throw new Error("no project is open");
        }

        const resources = dependencies.getProjectAgentResources === undefined ? null : await dependencies.getProjectAgentResources(scoped.projectId);
        const mentions = ScopedMentionResolver.resolve(request.prompt, scoped);
        const commands = dependencies.promptCommands?.();
        const prompt = (commands === undefined ? null : await PromptCommandExpander.expand(request.prompt, commands.commands, commands)) ?? request.prompt;
        const runScope = AgentRunScopeModel.capture({ projectId: scoped.projectId, chatId: request.chatId, projectRevision: scoped.projectRevision });
        const contextKey = ChatScopeKey.forScope({ projectId: scoped.projectId }, request.chatId);
        const persona = await dependencies.persona?.(request.chatId);
        const config = AgentConfigFactory.createChatAgent(persona?.name);
        observer = new ObserverTurn({ observer: dependencies.observer, chatId: request.chatId, desktop: dependencies.getWorkspaceTools?.()?.desktop });
        const work = new WorkTurn();
        const turnTools = ChatTurnTools.assemble(dependencies, { request, scoped, runScope, resources, observer, announced: null });
        const definitions = AcpToolScope.offered(turnTools.definitions, host.agent);
        // A chat that has begun keeps every server's tools it had; a new one leaves out the servers switched off.
        const begun = request.history.length > 0;
        const remote = dependencies.getProjectMcpTools === undefined ? [] : await dependencies.getProjectMcpTools(scoped.projectId, () => begun);

        if (remote.length > 0) {
          PiToolPolicy.assertAllowed(remote.map((tool) => tool.name));
        }

        const folder = commands?.folder ?? "";

        // ACP asks for absolute paths: a chat without a folder yet has none to give.
        if (folder.length === 0) {
          throw new Error("the chat has no folder yet; choose a folder for the project, or wait until the home folder is known");
        }

        let delivered = 0;

        const isCurrent = (): boolean => {
          const live = currentScopedContext();

          return liveTurn?.turnId === turnId && contextGeneration === documentGeneration && live !== null && live.projectId === runScope.projectId;
        };

        const base = { agentId: config.agentId, mode: "chat" as const, contextKey, turnId };

        const emit = (event: DroppyAgentEvent): void => {
          if (!isCurrent()) {
            return;
          }

          observer?.heard(event);
          work.heard(event);
          delivered += 1;
          request.onEvent(event);
        };

        const turnEvents = new AcpTurnEventHandler({ base, stepLimit: null, profileId: `acp:${host.title}`, modelId: host.title, emit });

        const executor = DroppyToolExecutorFactory.create(definitions, {
          contextKey,
          signal: controller.signal,
          lane: inbox.lane,
          isCurrent: () => {
            const current = isCurrent();

            if (!current) {
              controller.abort();
            }

            return current;
          },
          isDisabled: (name) => dependencies.disabledTools?.().has(name) === true,
          getStepNumber: () => turnEvents.currentStep(),
          currentRevision: () => scoped.coordinator()?.revision ?? scoped.projectRevision,
          beforeTool: () => scoped.coordinator()?.markExternalRead(),
          emit,
          createBase: () => ({ ...base }),
          onMutationCommitted: (operationId) => turnEvents.recordCommittedOperation(operationId),
          onToolRecorded: (record) => turnEvents.recordToolCall(record),
        });

        host.tools.serve({
          definitions,
          remote,
          signal: controller.signal,
          call: (name, input, toolCallId) => executor.execute(name, input, toolCallId, controller.signal),
          // While observer mode is on, what it saw and heard meanwhile comes with the call's result.
          observe: (name, pictured) => observer?.observe(name, pictured) ?? Promise.resolve(null),
        });

        const instructions = (): string => {
          const sections = PiPromptBuilder.systemSections(config, resources, {
            chatAttachments: turnTools.attachmentTools.some((tool) => turnTools.declared.has(tool.name)),
            projectFiles: turnTools.projectFiles !== null && PROJECT_FILE_TOOL_NAMES.some((name) => turnTools.declared.has(name)),
            experimentInstructions: dependencies.experiments?.instructions() ?? [],
            ...(persona === undefined ? {} : { userInstructions: persona.instructions }),
          });

          const off = ChatTurnTools.switchedOffSection(turnTools.switchedOff);

          return [ACP_INSTRUCTIONS, ...Object.values(sections), ...(off === null ? [] : [off])].join("\n\n");
        };

        const spokenScreen = await observer.pictures();
        const imageRoom = Math.max(0, DEFAULT_REFERENCE_IMAGE_LIMITS.maxImagesPerTurn - request.images.length - spokenScreen.length);
        const mentionedFiles = turnTools.projectFiles === null ? { images: [], unattached: [] } : await MentionedFileImages.collect(mentions.mentionedFiles, turnTools.projectFiles, imageRoom);

        const turnContext = TurnContextBuilder.scoped({
          context: scoped,
          mentions,
          unattachedFiles: mentionedFiles.unattached,
          notes: [...(dependencies.conversationNotes?.take() ?? []), ...(await dependencies.conversationNotes?.outOfSight() ?? []), ...observer.notes()],
        });

        const { connection, sessionId, fresh } = await host.session(contextKey, {
          cwd: folder,
          instructions,
          persona: persona === undefined ? "" : JSON.stringify(persona),
          disallowed: AcpToolScope.disallowed(host.agent, turnTools.switchedOff),
          muted: begun ? [] : AcpToolScope.muted(host.agent, dependencies.mutedMcpServerNames?.() ?? []),
          // The chat's choice in the composer, when it chose among this agent's models.
          model: request.profileId === `${ACP_PROFILE_PREFIX}${host.agent.id}` && request.modelId.length > 0 ? request.modelId : null,
          effort: request.reasoningEffort ?? null,
        });

        // A session new to a chat that already talked is told what was said, so the agent goes on from it.
        const earlier = fresh ? AcpChatHistory.recap(request.history) : null;
        const text = TurnContextBuilder.attach(turnContext, ChatAttachmentPromptNotes.compose(prompt, request.attachments ?? []));

        const blocks: ContentBlock[] = [
          ...(earlier === null ? [] : [{ type: "text" as const, text: earlier }]),
          { type: "text", text },
          ...[...request.images, ...mentionedFiles.images, ...spokenScreen].map((image): ContentBlock => ({ type: "image", data: image.dataBase64, mimeType: image.mediaType })),
        ];

        // What the user says or writes meanwhile goes into this turn right after a call ends, where the agent takes it.
        const waiting = inbox.of(request.chatId, () => observer?.spokenScreen() ?? []);

        const steer = (prompt: readonly ContentBlock[]): Promise<boolean> => connection.steer(sessionId, prompt);
        const steered = (messages: readonly SteeredMessage[]): void => emit({ ...base, type: "steered", messages });
        const steers = waiting === undefined || !connection.steers ? null : new AcpSteering({ inbox: waiting, lane: inbox.lane, steer, steered });

        steering = steers;

        const unlisten = connection.listen(sessionId, (notification) => {
          if (isCurrent()) {
            steers?.heard(notification.update);
            turnEvents.handle(notification.update);
          }
        });

        const cancel = (): void => void connection.cancel(sessionId);
        controller.signal.addEventListener("abort", cancel, { once: true });

        turnEvents.started();

        try {
          turnEvents.stopped(await connection.prompt(sessionId, blocks));
        } catch (error) {
          if (contextGeneration === documentGeneration) {
            turnEvents.handleFatalError(error);
          }
        } finally {
          steers?.end();
          steering = null;
          unlisten();
          controller.signal.removeEventListener("abort", cancel);
        }

        const interrupted = turnEvents.outcome === "cancelled" && TurnInterruption.of(controller.signal);

        const result: DroppyAgentRunResult = {
          outcome: interrupted ? "interrupted" : turnEvents.outcome,
          finalText: turnEvents.finalText,
          steps: AgentStepRecords.build(turnEvents.stepTextByStep, turnEvents.stepToolCallsByStep),
          committedOperationIds: [...turnEvents.committedOperationIds],
          eventsDelivered: delivered,
          ...(turnEvents.truncated ? { truncated: true } : {}),
          ...(turnEvents.failureMessage === null ? {} : { message: turnEvents.failureMessage }),
        };

        outcome = result.outcome;

        return { runId: turnId, result };
      } finally {
        // Stopped by the user (not a runtime switch, not another chat opened): observer mode ends at once and the next turn is
        // told.
        const stopped = controller.signal.aborted && !TurnInterruption.of(controller.signal) && contextGeneration === documentGeneration;

        observer?.ended(outcome, controller.signal.aborted, stopped);

        if (stopped) {
          dependencies.conversationNotes?.stoppedByUser();
        }

        request.signal.removeEventListener("abort", onExternalAbort);
        desktopHold.release(dependencies);
        inbox.lane.release();

        if (liveTurn?.turnId === turnId) {
          liveTurn = null;
          activeAbort = null;
        }
      }
    },
  };
}
