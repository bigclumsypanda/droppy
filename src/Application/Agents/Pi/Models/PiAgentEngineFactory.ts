import { Agent } from "@earendil-works/pi-agent-core";
import type { AfterToolCallContext, AfterToolCallResult, AgentMessage } from "@earendil-works/pi-agent-core";
import type { UserMessage } from "@earendil-works/pi-ai";

import type { SteeredMessage } from "../../Interfaces/SteeredMessage";
import { PI_PICTURES } from "../Config/PiPictureConfig";
import type { PiAgentEngine } from "../Interfaces/PiAgentEngine";
import type { PiAgentEngineDependencies } from "../Interfaces/PiAgentEngineDependencies";
import type { PiAgentRunEvent } from "../Interfaces/PiAgentRunEvent";
import type { PiAgentRunRequest } from "../Interfaces/PiAgentRunRequest";
import type { PiTurnReplayContext } from "../Interfaces/PiTurnReplayContext";
import { PiAgentErrorMapper } from "./PiAgentErrorMapper";
import { PiAgentEventMapper } from "./PiAgentEventMapper";
import { PiContextCompactor } from "./PiContextCompactor";
import { PiHistoryMapper } from "./PiHistoryMapper";
import { PiImageMapper } from "./PiImageMapper";
import { PiPictureBudget } from "./PiPictureBudget";
import { PiPresentationTurnEnd } from "./PiPresentationTurnEnd";
import { PiRunEventQueue } from "./PiRunEventQueue";
import { PiRunTracker } from "./PiRunTracker";
import { PiSilenceNudge } from "./PiSilenceNudge";
import { PiToolPolicy } from "./PiToolPolicy";
import { PiTurnReplay } from "./PiTurnReplay";
import { PiUnheardText } from "./PiUnheardText";

/**
 * Each `run` creates a fresh Pi `Agent` seeded from the caller's history: working state for that run only, never a chat
 * store, with no filesystem, shell or process authority.
 */
export class PiAgentEngineFactory
{
  static create(dependencies: PiAgentEngineDependencies): PiAgentEngine
  {
    const now = dependencies.now ?? Date.now;
    const defaultMaxSteps = dependencies.maxSteps;
    const allowedToolNames = dependencies.allowedToolNames;

    return {
      async *run(request: PiAgentRunRequest): AsyncGenerator<PiAgentRunEvent>
      {
        const maxSteps = PiRunTracker.clampStepLimit(request.maxSteps ?? defaultMaxSteps);

        if (request.abortSignal?.aborted === true) {
          yield { type: "cancelled", text: "", steps: 0, toolCalls: 0 };

          return;
        }

        const tracker = new PiRunTracker(maxSteps);
        // Counted from Droppy's last word.
        const silence = new PiSilenceNudge(now, Math.random, request.quietSince);
        const unheard = new PiUnheardText(request.unheard);

        // The user's setting, read at every request.
        const kept = (): number => request.picturesKept?.() ?? PI_PICTURES.keep;
        const compactor = PiAgentEngineFactory.compactor(dependencies, request, now, kept);

        const queue = new PiRunEventQueue();
        let agent: Agent | null = null;

        agent = new Agent({
          initialState: {
            systemPrompt: request.systemPrompt,
            model: request.model,
            thinkingLevel: request.thinkingLevel,
            tools: [...request.tools],
            messages: [...(request.system === undefined ? [] : [request.system.leading]), ...PiHistoryMapper.toMessages(request.history, request.model, now)],
          },
          streamFn: dependencies.streamFn,
          // The older part is summarized once the request would fill nine tenths of the context.
          transformContext: (messages, signal) => compactor === null ? Promise.resolve(PiPictureBudget.trim(messages, kept())) : compactor.fit(messages, signal),
          toolExecution: "parallel",
          ...(request.thinkingBudgets === undefined ? {} : { thinkingBudgets: request.thinkingBudgets }),
          // Everything waiting goes at once, right after this step's calls.
          steeringMode: "all",
          finishTurn: (turn) => {
            const shouldStop = tracker.shouldStopAfterTurn(turn);

            if (shouldStop || agent === null) {
              return shouldStop ? { action: "end" } : undefined;
            }

            // Taken right before the loop polls what was steered, so a stop in between cannot lose a message. A failed or aborted
            // step takes nothing: what waits stays in the chat for its next turn.
            const ended = turn.message.role === "assistant" && (turn.message.stopReason === "error" || turn.message.stopReason === "aborted");
            const steered = ended || request.abortSignal?.aborted === true ? [] : request.inbox?.take() ?? [];

            for (const message of steered) {
              agent.steer(PiAgentEngineFactory.steeredMessage(message, now));
            }

            if (steered.length > 0) {
              queue.push({ type: "steered", messages: steered });

              return undefined;
            }

            // In observer mode or after work, the run goes on once, the agent told its text went unheard.
            const reminder = unheard.after(turn.message);

            if (reminder !== null) {
              agent.followUp({ role: "user", content: [{ type: "text", text: reminder }], timestamp: now() });
            }

            return undefined;
          },
          afterToolCall: async (context) => {
            const merged = PiPresentationTurnEnd.merge(context, silence.add(context, await tracker.failureGuard.hint(context)), request.goesOn);

            return PiAgentEngineFactory.observed(context, merged, request.observe);
          },
          ...(allowedToolNames === undefined ? {} : { beforeToolCall: PiToolPolicy.createBeforeToolCall(allowedToolNames) }),
          ...(request.sessionId === undefined ? {} : { sessionId: request.sessionId }),
        });

        const unsubscribe = agent.subscribe((event) => {
          // The replay comes before the run's last event, so it is kept with the reply; its older pictures are already a line, as
          // in its last request, so the next request starts with the same bytes.
          const replay = event.type === "agent_end" ? PiTurnReplay.of(PiPictureBudget.trim([...event.messages], kept()), PiAgentEngineFactory.replayContext(request)) : null;

          if (replay !== null) {
            queue.push({ type: "replay", replay });
          }

          for (const mapped of PiAgentEventMapper.map(event, tracker, request.abortSignal?.aborted === true)) {
            queue.push(mapped);
          }

          if (event.type === "agent_end") {
            queue.close();
          }
        });

        const onAbort = (): void => {
          agent.abort();
        };

        request.abortSignal?.addEventListener("abort", onAbort, { once: true });

        const settlement = agent
          .prompt(PiAgentEngineFactory.promptMessages(request, now))
          .catch((error: unknown) => {
            queue.push(PiAgentErrorMapper.toErrorEvent(error));
            queue.close();
          });

        try {
          for await (const event of queue) {
            yield event;
          }
        } finally {
          request.abortSignal?.removeEventListener("abort", onAbort);
          unsubscribe();
          await settlement;
        }
      },
    };
  }

  /** Instructions changed since are appended, never edited in place. */
  private static promptMessages(request: PiAgentRunRequest, now: () => number): AgentMessage[]
  {
    const content: UserMessage["content"] = [{ type: "text", text: request.prompt }, ...PiImageMapper.toImageContent(request.images)];
    const prompt: UserMessage = { role: "user", content, timestamp: now() };
    const update = request.system?.update ?? null;

    return update === null ? [prompt] : [update, prompt];
  }

  private static async observed(context: AfterToolCallContext, result: AfterToolCallResult | undefined, observe: PiAgentRunRequest["observe"]): Promise<AfterToolCallResult | undefined>
  {
    const content = result?.content ?? context.result.content;
    const news = observe === undefined ? null : await observe(context.toolCall.name, content.some((block) => block.type === "image"));

    if (news === null) {
      return result;
    }

    return { ...result, content: [...content, { type: "text", text: news.summary }, ...PiImageMapper.toImageContent(news.image === undefined ? [] : [news.image])] };
  }

  private static steeredMessage(message: SteeredMessage, now: () => number): AgentMessage
  {
    const content: UserMessage["content"] = [{ type: "text", text: message.prompt }, ...PiImageMapper.toImageContent(message.images)];

    return { role: "user", content, timestamp: now() };
  }

  private static compactor(dependencies: PiAgentEngineDependencies, request: PiAgentRunRequest, now: () => number, kept: () => number): PiContextCompactor | null
  {
    const memory = dependencies.compactions;

    if (memory === undefined) {
      return null;
    }

    return new PiContextCompactor({ streamFn: dependencies.streamFn, model: request.model, memory, chat: request.sessionId ?? null, now, force: request.compactNow === true, kept });
  }

  private static replayContext(request: PiAgentRunRequest): PiTurnReplayContext
  {
    return { leading: request.system?.opens === true ? request.system.leading : null, droppedTurns: request.droppedTurns ?? 0 };
  }
}
