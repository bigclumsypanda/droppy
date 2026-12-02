/**
 * Every tool call goes straight into the Application operations through the shared executor (revision safety,
 * idempotency, Undo). The runner captures an immutable `AgentRunScope` at turn start; opening another project ends the
 * run, and stale tool calls fail closed.
 */

import { PROJECT_FILE_TOOL_NAMES } from "@/Application/Agents/Config/AgentToolNames";
import { COMPACT_COMMAND, COMPACT_NOTE } from "@/Application/Agents/Config/PromptCommands";
import { SWITCHED_OFF_SECTION } from "@/Application/Agents/Config/ToolSwitchConfig";
import type { DocumentAgentRunner } from "@/Application/Agents/Interfaces/DocumentAgentRunner";
import type { DocumentAgentTurnOutcome } from "@/Application/Agents/Interfaces/DocumentAgentTurnOutcome";
import type { DocumentAgentTurnRequest } from "@/Application/Agents/Interfaces/DocumentAgentTurnRequest";
import type { DroppyAgentRunResult } from "@/Application/Agents/Interfaces/DroppyAgentRunResult";
import type { ProjectRunContext } from "@/Application/Agents/Interfaces/ProjectRunContext";
import { AgentConfigFactory } from "@/Application/Agents/Models/AgentConfigFactory";
import { AgentRunScopeModel } from "@/Application/Agents/Models/AgentRunScope";
import { PromptCommandExpander } from "@/Application/Agents/Models/PromptCommandExpander";
import { RunnerInbox } from "@/Application/Agents/Models/RunnerInbox";
import { TurnInterruption } from "@/Application/Agents/Models/TurnInterruption";
import { PiAgentEngineFactory } from "@/Application/Agents/Pi/Models/PiAgentEngineFactory";
import { PiCompactionMemory } from "@/Application/Agents/Pi/Models/PiCompactionMemory";
import { PiConversationSystemPlanner } from "@/Application/Agents/Pi/Models/PiConversationSystemPlanner";
import { PiThinkingLevelMapper } from "@/Application/Agents/Pi/Models/PiThinkingLevelMapper";
import { PiToolAdapter } from "@/Application/Agents/Pi/Models/PiToolAdapter";
import { PiToolPolicy } from "@/Application/Agents/Pi/Models/PiToolPolicy";
import { PiTurnReplayBudget } from "@/Application/Agents/Pi/Models/PiTurnReplayBudget";
import { DroppyToolExecutorFactory } from "@/Application/Agents/Tools/DroppyToolExecutorFactory";
import type { DroppyAgentEvent } from "@/Application/Agents/Types/DroppyAgentEvent";
import { DEFAULT_REFERENCE_IMAGE_LIMITS } from "@/Application/Chat/Config/ReferenceImageDefaults";
import type { ChatScope } from "@/Application/Chat/Interfaces/ChatScope";
import { ChatScopeKey } from "@/Application/Chat/Messages/ChatScopeKey";
import { AgentStepRecords } from "../AgentStepRecords";
import type { PiDocumentAgentRunnerDependencies } from "../Interfaces/PiDocumentAgentRunnerDependencies";
import { ChatAttachmentPromptNotes } from "./ChatAttachmentPromptNotes";
import { ChatTurnTools } from "./ChatTurnTools";
import { DesktopHold } from "./DesktopHold";
import { MentionedFileImages } from "./MentionedFileImages";
import { ObserverTurn } from "./ObserverTurn";
import { PiPromptBuilder } from "./PiPromptBuilder";
import { PiTurnEventHandler } from "./PiTurnEventHandler";
import { PiTurnReplaySelection } from "./PiTurnReplaySelection";
import { ScopedMentionResolver } from "./ScopedMentionResolver";
import { TurnContextBuilder } from "./TurnContextBuilder";
import { WorkTurn } from "./WorkTurn";

export function createPiDocumentAgentRunner(dependencies: PiDocumentAgentRunnerDependencies): DocumentAgentRunner
{
  let contextGeneration = 0;
  let activeAbort: ((reason?: TurnInterruption) => void) | null = null;
  let liveTurn: { readonly turnId: string } | null = null;
  const desktopHold = new DesktopHold();
  // Reused while the chat's next requests stand for the same messages.
  const compactions = new PiCompactionMemory();
  const inbox = new RunnerInbox();

  const currentScopedContext = (): ProjectRunContext | null => dependencies.getProjectRunContext();

  return {
    kind: "pi" as const,

    contextKeyFor(chatId: string): string | null
    {
      const scoped = currentScopedContext();

      return scoped === null ? null : ChatScopeKey.forScope({ projectId: scoped.projectId }, chatId);
    },

    switchContext(_chatId: string | null): void
    {
      // Observer mode on the chat before ends with it.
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
      if (liveTurn !== null) {
        inbox.lane.yield(scope);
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
      // Overwriting `liveTurn` would orphan a live run: the turn lock should prevent it, so cancel defensively. A new message
      // while one runs interrupts it.
      if (liveTurn !== null) {
        activeAbort?.(new TurnInterruption());
      }

      if (request.profileId.length === 0 || request.modelId.length === 0) {
        throw new Error("the selected model is no longer configured; choose another model");
      }

      desktopHold.take();
      inbox.lane.reset();

      const controller = new AbortController();
      const documentGeneration = contextGeneration;
      let observer: ObserverTurn | null = null;
      let work: WorkTurn | null = null;
      let outcome: DroppyAgentRunResult["outcome"] = "error";
      const turnId = crypto.randomUUID();
      liveTurn = { turnId };
      activeAbort = (reason) => controller.abort(reason);

      const onExternalAbort = (): void => {
        controller.abort();
      };

      request.signal.addEventListener("abort", onExternalAbort, { once: true });

      if (request.signal.aborted) {
        controller.abort();
      }

      try {
        const model = await dependencies.piModelRuntime.resolveModel(request.profileId, request.modelId);

        if (model === null) {
          throw new Error(`provider profile '${request.profileId}' is not configured for model '${request.modelId}'`);
        }

        const scoped = currentScopedContext();

        if (scoped === null) {
          throw new Error("no project is open");
        }

        const resources = dependencies.getProjectAgentResources === undefined ? null : await dependencies.getProjectAgentResources(scoped.projectId);

        const mentions = ScopedMentionResolver.resolve(request.prompt, scoped);
        // A prepared prompt's command (`/review main`) goes to the agent as its prompt; `/compact` summarizes the chat now.
        const compactNow = PromptCommandExpander.parse(request.prompt)?.name === COMPACT_COMMAND;
        const commands = dependencies.promptCommands?.();
        const expanded = compactNow || commands === undefined ? null : await PromptCommandExpander.expand(request.prompt, commands.commands, commands);
        const prompt = expanded ?? request.prompt;

        const runScope = AgentRunScopeModel.capture({
          projectId: scoped.projectId,
          chatId: request.chatId,
          projectRevision: scoped.projectRevision,
        });

        const chatScope: ChatScope = { projectId: scoped.projectId };
        const contextKey = ChatScopeKey.forScope(chatScope, request.chatId);
        const persona = await dependencies.persona?.(request.chatId);
        const config = AgentConfigFactory.createChatAgent(persona?.name);
        observer = new ObserverTurn({ observer: dependencies.observer, chatId: request.chatId, desktop: dependencies.getWorkspaceTools?.()?.desktop });
        work = new WorkTurn();

        // Tools the user switched off are not offered in a new chat; a chat already told about one keeps it declared
        // (so its cached beginning holds) and a call to it is refused (`isDisabled`).
        const storedSystem = PiPromptBuilder.conversationSystem(request.history);
        const announced = PiConversationSystemPlanner.announced(storedSystem);
        const { definitions, attachmentTools, projectFiles, switchedOff, declared } = ChatTurnTools.assemble(dependencies, { request, scoped, runScope, resources, observer, announced });

        const mcpTools = dependencies.getProjectMcpTools === undefined ? [] : await dependencies.getProjectMcpTools(scoped.projectId, (name) => announced?.has(name) === true);

        if (mcpTools.length > 0) {
          PiToolPolicy.assertAllowed(mcpTools.map((tool) => tool.name));
        }

        // Said while Droppy watched the screen: the screen as it was then goes with the words.
        const spokenScreen = await observer.pictures();
        const imageRoom = Math.max(0, DEFAULT_REFERENCE_IMAGE_LIMITS.maxImagesPerTurn - request.images.length - spokenScreen.length);
        const mentionedFiles = projectFiles === null ? { images: [], unattached: [] } : await MentionedFileImages.collect(mentions.mentionedFiles, projectFiles, imageRoom);

        const turnContext = TurnContextBuilder.scoped({
          context: scoped,
          mentions,
          unattachedFiles: mentionedFiles.unattached,
          notes: [
            ...(dependencies.conversationNotes?.take() ?? []),
            ...(await dependencies.conversationNotes?.outOfSight() ?? []),
            ...observer.notes(),
            ...(compactNow ? [COMPACT_NOTE] : []),
          ],
        });

        let delivered = 0;

        const isCurrent = (): boolean => {
          if (liveTurn?.turnId !== turnId || contextGeneration !== documentGeneration) {
            return false;
          }

          // Closing or replacing the project ends the run and late tool calls fail closed.
          const live = currentScopedContext();

          return live !== null && live.projectId === runScope.projectId;
        };

        // A run whose context is gone stops instead of calling tools whose results are discarded.
        const isCurrentOrAbort = (): boolean => {
          const current = isCurrent();

          if (!current) {
            controller.abort();
          }

          return current;
        };

        const base = { agentId: config.agentId, mode: "chat" as const, contextKey, turnId };

        const emit = (event: DroppyAgentEvent): void => {
          if (!isCurrent()) {
            return;
          }

          observer?.heard(event);
          work?.heard(event);

          delivered += 1;
          request.onEvent(event);
        };

        const turnEvents = new PiTurnEventHandler({
          base,
          stepLimit: config.stepLimit,
          profileId: request.profileId,
          modelId: request.modelId,
          emit,
        });

        const executor = DroppyToolExecutorFactory.create(definitions, {
          contextKey,
          signal: controller.signal,
          lane: inbox.lane,
          isCurrent: isCurrentOrAbort,
          isDisabled: (name) => dependencies.disabledTools?.().has(name) === true,
          getStepNumber: () => turnEvents.currentStep(),
          // Writes are checked against the project revision, like every project change.
          currentRevision: () => scoped.coordinator()?.revision ?? scoped.projectRevision,
          beforeTool: () => scoped.coordinator()?.markExternalRead(),
          emit,
          createBase: () => ({ ...base }),
          onMutationCommitted: (operationId) => turnEvents.recordCommittedOperation(operationId),
          onToolRecorded: (record) => turnEvents.recordToolCall(record),
        });

        const tools = [...PiToolAdapter.toAgentTools(definitions, executor), ...mcpTools];

        const engine = PiAgentEngineFactory.create({
          streamFn: dependencies.piModelRuntime.streamFn,
          allowedToolNames: new Set(tools.map((tool) => tool.name)),
          compactions,
        });

        const thinkingLevel = dependencies.piModelRuntime.clampThinkingLevel(model, PiThinkingLevelMapper.fromReasoningEffort(request.reasoningEffort));
        const thinkingBudgets = await dependencies.piModelRuntime.thinkingBudgets(request.profileId, request.modelId);

        // Earlier turns go back whole while they fit, so the agent goes on from what it read and did.
        const replayed = PiTurnReplaySelection.select(request.history, PiTurnReplayBudget.tokens(model.contextWindow));

        const sections = PiPromptBuilder.systemSections(config, resources, {
          // By what is declared, so switching a tool off in a running chat changes none of its sections.
          chatAttachments: attachmentTools.some((tool) => declared.has(tool.name)),
          projectFiles: projectFiles !== null && PROJECT_FILE_TOOL_NAMES.some((name) => declared.has(name)),
          experimentInstructions: dependencies.experiments?.instructions() ?? [],
          ...(persona === undefined ? {} : { userInstructions: persona.instructions }),
        });

        // A section of its own, appended when it changes, so the cached beginning stays.
        const off = ChatTurnTools.switchedOffSection(switchedOff);

        if (off !== null) {
          sections[SWITCHED_OFF_SECTION] = off;
        }

        const system = PiConversationSystemPlanner.plan({ stored: storedSystem, sections, tools, now: Date.now() });

        try {
          for await (
            const event of engine.run({
              systemPrompt: Object.values(sections).join("\n\n"),
              system,
              droppedTurns: PiTurnReplaySelection.dropped(request.history, replayed),
              history: PiPromptBuilder.history(request.history, replayed),
              prompt: TurnContextBuilder.attach(turnContext, ChatAttachmentPromptNotes.compose(prompt, request.attachments ?? [])),
              images: [...request.images, ...mentionedFiles.images, ...spokenScreen],
              model,
              thinkingLevel,
              ...(thinkingBudgets === undefined ? {} : { thinkingBudgets }),
              tools,
              sessionId: contextKey,
              compactNow,
              ...(dependencies.pictures === undefined ? {} : { picturesKept: dependencies.pictures }),
              ...(config.stepLimit === null ? {} : { maxSteps: config.stepLimit }),
              abortSignal: controller.signal,
              // A step that only spoke goes on in observer mode or after work on the user's screen, the agent reminded why.
              goesOn: () => observer?.goesOn() ?? work?.goesOn() ?? null,
              // Likewise after a step that wrote only text: it goes on once, the agent told it went unheard.
              unheard: () => observer?.unheard() ?? work?.unheard() ?? null,
              ...(dependencies.voiceQuietSince === undefined ? {} : { quietSince: dependencies.voiceQuietSince }),
              inbox: inbox.of(request.chatId, () => observer?.spokenScreen() ?? []),
              observe: (name, pictured) => observer?.observe(name, pictured) ?? Promise.resolve(null),
            })
          ) {
            if (event.type === "cancelled" || isCurrent()) {
              turnEvents.handle(event);
            }
          }
        } catch (error) {
          if (contextGeneration === documentGeneration) {
            turnEvents.handleFatalError(error);
          }
        }

        // Interrupted, not stopped (the user's new message cut in): the next turn is told what became of it.
        const interrupted = turnEvents.outcome === "cancelled" && TurnInterruption.of(controller.signal);

        if (interrupted) {
          const moved = dependencies.getWorkspaceTools?.()?.background?.takeMoved(request.chatId) ?? [];

          dependencies.conversationNotes?.workInterrupted(moved.map((job) => `${job.id} (${job.command})`));
        }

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
