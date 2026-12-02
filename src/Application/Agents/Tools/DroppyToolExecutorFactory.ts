import { AbortSignalUnion } from "@/Shared/Lib/Models/AbortSignalUnion";

import { GAVE_WAY } from "../Config/ToolLaneConfig";
import type { DocumentToolExecutionHooks } from "../Interfaces/DocumentToolExecutionHooks";
import type { DroppyBoundTool } from "../Interfaces/DroppyBoundTool";
import type { DroppyRecordedToolCall } from "../Interfaces/DroppyRecordedToolCall";
import type { DroppyToolExecutor } from "../Interfaces/DroppyToolExecutor";
import { EmbeddedRasterVault } from "../Models/EmbeddedRasterVault";
import { MutationInputEnricher } from "../Models/MutationInputEnricher";
import { ToolSwitchAdvice } from "../Models/ToolSwitchAdvice";
import { TurnInterruption } from "../Models/TurnInterruption";
import type { DroppyToolOutcome } from "../Types/DroppyToolOutcome";
import type { DroppyToolResultCategory } from "../Types/DroppyToolResultCategory";
import { AgentToolAllowlist } from "./AgentToolAllowlist";
import { ToolGiveWay } from "./ToolGiveWay";
import { ToolIoSanitizer } from "./ToolIoSanitizer";

/** The same validation, stale-context refusal, cancellation, revision, recording and event path regardless of transport. */
export class DroppyToolExecutorFactory
{
  static create(definitions: readonly DroppyBoundTool[], hooks: DocumentToolExecutionHooks): DroppyToolExecutor
  {
    AgentToolAllowlist.assertNoForbidden(definitions.map((definition) => definition.name));
    const byName = new Map(definitions.map((definition) => [definition.name, definition]));
    const now = hooks.now ?? Date.now;
    const recorded: DroppyRecordedToolCall[] = [];

    const record = (entry: DroppyRecordedToolCall, stepNumber: number): void => {
      recorded.push(entry);
      hooks.onToolRecorded?.({ ...entry, stepNumber });
    };

    async function execute(name: string, input: unknown, toolCallId: string, signal?: AbortSignal): Promise<DroppyToolOutcome>
    {
      const definition = byName.get(name);

      if (definition === undefined) {
        return { ok: false as const, error: `tool '${name}' is not registered` };
      }

      const base = hooks.createBase();
      const stepNumber = Math.max(1, hooks.getStepNumber());
      const startedAt = now();

      // A superseded chat/document context must not mutate or update anything.
      if (!hooks.isCurrent()) {
        return { ok: false as const, error: "agent context changed; result discarded" };
      }

      // Switched off (still declared in a chat that already had it, so its cached beginning holds): refused before it is told
      // as requested, so a refused screen call starts no desktop work and ends no observer.
      if (hooks.isDisabled?.(name) === true) {
        const reason = ToolSwitchAdvice.refusal(name, hooks.isDisabled);

        record({ toolName: definition.name, toolCallId, category: "validation-error", durationMs: 0 }, stepNumber);
        hooks.emit({ ...base, type: "tool-validation-failed", stepNumber, toolName: definition.name, toolCallId, reason });

        return { ok: false as const, error: reason };
      }

      // Mutations derive their own operationId and default baseRevision; embedded-image tokens turn back into bitmaps first.
      const restored = EmbeddedRasterVault.tryRestore(MutationInputEnricher.enrich(definition, input, hooks));

      if (!restored.ok) {
        return { ok: false as const, error: restored.error };
      }

      const effectiveInput = restored.value;

      const requestInput = ToolIoSanitizer.compactToolPayload(effectiveInput, name);

      hooks.emit({
        ...base,
        type: "tool-requested",
        stepNumber,
        toolName: definition.name,
        toolCallId,
        ...(requestInput === undefined ? {} : { input: requestInput }),
      });

      const aborted = () => signal?.aborted === true || hooks.signal?.aborted === true;

      if (aborted()) {
        throw DroppyToolExecutorFactory.abortError([signal, hooks.signal]);
      }

      const validation = definition.validate(effectiveInput);

      if (!validation.ok) {
        record({
          toolName: definition.name,
          toolCallId,
          category: "validation-error",
          durationMs: Math.max(0, now() - startedAt),
        }, stepNumber);

        hooks.emit({
          ...base,
          type: "tool-validation-failed",
          stepNumber,
          toolName: definition.name,
          toolCallId,
          reason: validation.reason,
        });

        return { ok: false as const, error: validation.reason };
      }

      hooks.emit({
        ...base,
        type: "tool-execution-started",
        stepNumber,
        toolName: definition.name,
        toolCallId,
      });

      // A stop that lands between request and execution must skip the handler.
      if (aborted() || !hooks.isCurrent()) {
        if (!hooks.isCurrent()) {
          return { ok: false as const, error: "agent context changed; result discarded" };
        }

        throw DroppyToolExecutorFactory.abortError([signal, hooks.signal]);
      }

      const value = validation.value;
      const lane = hooks.lane?.begin(definition.name) ?? null;
      // Read live: the lane can make the call give way while it runs.
      const yielded = (): boolean => lane?.signal.aborted === true;

      // An ordinary answer, never a failure the loop guards count.
      const gaveWay = (): DroppyToolOutcome => {
        const durationMs = Math.max(0, now() - startedAt);
        record({ toolName: definition.name, toolCallId, category: "read", durationMs }, stepNumber);
        hooks.emit({ ...base, type: "tool-result", stepNumber, toolName: definition.name, toolCallId, category: "read", durationMs, summary: GAVE_WAY });

        return ToolGiveWay.ANSWER;
      };

      try {
        // A call of a kind already giving way (a message waits) does not start at all.
        if (yielded()) {
          return gaveWay();
        }

        // This call's own stop, the run's, and giving way to the user.
        const callSignal = AbortSignalUnion.either(AbortSignalUnion.either(signal, hooks.signal), lane?.signal);

        hooks.beforeTool?.();

        const handled = await definition.handle(value, {
          contextKey: hooks.contextKey,
          ...(callSignal === undefined ? {} : { signal: callSignal }),
          isCurrent: hooks.isCurrent,
          ...(hooks.isDisabled === undefined ? {} : { isDisabled: hooks.isDisabled }),
          interrupted: () => TurnInterruption.of(hooks.signal) || TurnInterruption.of(lane?.signal),
        });

        // Safety net for result paths that did not tokenize bitmaps; a call that gave way did not fail, whatever it answered.
        const outcome = ToolGiveWay.outcome(EmbeddedRasterVault.elideValue(handled), yielded() && !aborted());
        const durationMs = Math.max(0, now() - startedAt);

        if (!outcome.ok) {
          const category: DroppyToolResultCategory = outcome.conflict === true ? "conflict" : "error";
          record({ toolName: definition.name, toolCallId, category, durationMs }, stepNumber);

          hooks.emit({
            ...base,
            type: "tool-result",
            stepNumber,
            toolName: definition.name,
            toolCallId,
            category,
            durationMs,
            message: ToolIoSanitizer.compactFailureMessage(outcome.error),
          });

          return { ok: false as const, error: outcome.error };
        }

        const category: DroppyToolResultCategory = definition.kind === "mutation" ? "mutation" : "read";
        const resultSummary = ToolIoSanitizer.compactToolPayload(outcome.summary);
        const resultOutput = ToolIoSanitizer.compactToolPayload(outcome.data);
        const resultPreview = ToolIoSanitizer.imagePreviewFromToolData(definition.name, outcome.data);
        let operationId: string | undefined;

        if (definition.kind === "mutation") {
          const rawOperationId = value["operationId"];
          operationId = typeof rawOperationId === "string" ? rawOperationId : undefined;

          if (operationId !== undefined) {
            hooks.onMutationCommitted?.(operationId);
          }
        }

        if (
          outcome.previousRevision !== undefined
          && outcome.revision !== undefined
          && outcome.revision !== outcome.previousRevision
        ) {
          // No raw SVG ever flows through these fields.
          const revisionSummary = ToolIoSanitizer.compactToolPayload(outcome.summary);
          const revisionAffectedIds = ToolIoSanitizer.affectedIdsFromToolData(outcome.data);

          hooks.onRevisionChanged?.({
            toolName: definition.name,
            operationId: operationId ?? "",
            previousRevision: outcome.previousRevision,
            revision: outcome.revision,
            ...(revisionSummary === undefined ? {} : { summary: revisionSummary }),
            ...(revisionAffectedIds === undefined ? {} : { affectedIds: revisionAffectedIds }),
          });

          hooks.emit({
            ...base,
            type: "document-revision-changed",
            toolName: definition.name,
            operationId: operationId ?? "",
            previousRevision: outcome.previousRevision,
            revision: outcome.revision,
            ...(revisionSummary === undefined ? {} : { summary: revisionSummary }),
            ...(revisionAffectedIds === undefined ? {} : { affectedIds: revisionAffectedIds }),
          });
        }

        record({
          toolName: definition.name,
          toolCallId,
          category,
          ...(operationId === undefined ? {} : { operationId }),
          durationMs,
        }, stepNumber);

        hooks.emit({
          ...base,
          type: "tool-result",
          stepNumber,
          toolName: definition.name,
          toolCallId,
          category,
          durationMs,
          ...(resultSummary === undefined ? {} : { summary: resultSummary }),
          ...(resultOutput === undefined ? {} : { output: resultOutput }),
          ...(resultPreview === undefined ? {} : { preview: resultPreview }),
        });

        return {
          ok: true as const,
          ...(outcome.summary === undefined ? {} : { summary: outcome.summary }),
          ...(outcome.revision === undefined ? {} : { revision: outcome.revision }),
          ...(outcome.data === undefined ? {} : { data: outcome.data }),
          ...(outcome.terminate === true ? { terminate: true } : {}),
        };
      } catch (error) {
        if (yielded() && !aborted() && hooks.isCurrent()) {
          return gaveWay();
        }

        if (DroppyToolExecutorFactory.isAbortError(error) || aborted() || !hooks.isCurrent()) {
          throw error;
        }

        const durationMs = Math.max(0, now() - startedAt);
        record({ toolName: definition.name, toolCallId, category: "error", durationMs }, stepNumber);
        const failureMessage = error instanceof Error ? error.message : "tool execution failed";

        hooks.emit({
          ...base,
          type: "tool-result",
          stepNumber,
          toolName: definition.name,
          toolCallId,
          category: "error",
          durationMs,
          message: ToolIoSanitizer.compactFailureMessage(failureMessage),
        });

        return {
          ok: false as const,
          error: failureMessage,
        };
      } finally {
        lane?.end();
      }
    }

    return {
      definitions,
      execute,
      records: () => [...recorded],
    };
  }

  private static isAbortError(value: unknown): boolean
  {
    if (value instanceof DOMException) {
      return value.name === "AbortError";
    }

    return (
      value instanceof Error
      && (value.name === "AbortError"
        || value.message.toLowerCase().includes("aborted")
        || value.message.toLowerCase().includes("abort"))
    );
  }

  private static abortError(signals: readonly (AbortSignal | undefined)[]): Error
  {
    for (const signal of signals) {
      const reason: unknown = signal?.reason;

      if (reason instanceof Error) {
        return reason;
      }
    }

    return new DOMException("Aborted", "AbortError");
  }
}
