import type { AgentMessage, StreamFn } from "@earendil-works/pi-agent-core";
import { type Message, normalizeContext, type UserMessage } from "@earendil-works/pi-ai";
import { estimateContextTokens, estimateMessageTokens } from "@earendil-works/pi-ai/utils/estimate";

import { COMPACTION_PROMPT, COMPACTION_SUMMARY_OPENING, COMPACTION_SYSTEM_PROMPT, COMPACTION_UPDATE_PROMPT, PI_COMPACTION } from "../Config/PiCompactionConfig";
import { PI_PICTURES } from "../Config/PiPictureConfig";
import type { PiModel } from "../Types/PiModel";
import { PiCompactionCut } from "./PiCompactionCut";
import { PiCompactionMemory } from "./PiCompactionMemory";
import { PiConversationText } from "./PiConversationText";
import { PiPictureBudget } from "./PiPictureBudget";

/**
 * Once a request would fill more than `PI_COMPACTION.threshold` of the window, older messages become a summary the model
 * writes (brought up to date from the last one), the newest go on whole, and system messages always stay. Asked for
 * (`/compact`), the first request summarizes everything before its newest message, whatever its size.
 */
export class PiContextCompactor
{
  private readonly parts: {
    readonly streamFn: StreamFn;
    readonly model: PiModel;
    readonly memory: PiCompactionMemory;
    /** Null keeps none. */
    readonly chat: string | null;
    readonly now: () => number;
    readonly force?: boolean;
    readonly kept?: () => number;
  };

  /** True only until the first request. */
  private forcing: boolean;

  constructor(parts: PiContextCompactor["parts"])
  {
    this.parts = parts;
    this.forcing = parts.force === true;
  }

  async fit(messages: readonly AgentMessage[], signal?: AbortSignal): Promise<AgentMessage[]>
  {
    const window = this.parts.model.contextWindow;
    const forced = this.forcing;

    this.forcing = false;

    if (!forced && (!Number.isFinite(window) || window <= 0)) {
      return PiPictureBudget.trim([...messages], this.kept());
    }

    const body = messages.filter((message) => message.role !== "system");
    const remembered = this.parts.chat === null ? null : this.parts.memory.get(this.parts.chat);
    const holds = remembered !== null && remembered.count <= body.length && PiCompactionMemory.fingerprint(body.slice(0, remembered.count)) === remembered.fingerprint;
    const covered = holds ? remembered.count : 0;
    const summary = holds ? remembered.summary : null;
    const sized = PiPictureBudget.trim(this.compose(messages, covered, summary), this.kept());

    if (!forced && PiContextCompactor.tokens(sized, covered > 0) <= window * PI_COMPACTION.threshold) {
      return sized;
    }

    const rest = body.slice(covered) as Message[];
    // Asked for, only the newest message (the request itself) stays whole.
    const keep = forced ? 1 : Math.min(PI_COMPACTION.keepRecentTokens, Math.floor(window * PI_COMPACTION.keepRecentShare));
    const cut = PiCompactionCut.find(rest, keep);

    if (cut === 0) {
      return sized;
    }

    let next: string;

    try {
      next = await this.summarize(rest.slice(0, cut), summary, signal);
    } catch (error) {
      // The request goes as it is: a provider that refuses its size says so.
      console.warn("[droppy] the conversation could not be compacted", error);

      return sized;
    }

    const count = covered + cut;

    if (this.parts.chat !== null) {
      this.parts.memory.set(this.parts.chat, { count, fingerprint: PiCompactionMemory.fingerprint(body.slice(0, count)), summary: next });
    }

    return PiPictureBudget.trim(this.compose(messages, count, next), this.kept());
  }

  private kept(): number
  {
    return this.parts.kept?.() ?? PI_PICTURES.keep;
  }

  /** The first `covered` non-system messages become `summary`, where the first of them stood. */
  private compose(messages: readonly AgentMessage[], covered: number, summary: string | null): AgentMessage[]
  {
    if (covered === 0 || summary === null) {
      return [...messages];
    }

    const composed: AgentMessage[] = [];
    let seen = 0;

    for (const message of messages) {
      if (message.role === "system") {
        composed.push(message);

        continue;
      }

      seen += 1;

      if (seen === 1) {
        composed.push(this.summaryMessage(summary));
      }

      if (seen > covered) {
        composed.push(message);
      }
    }

    return composed;
  }

  private summaryMessage(summary: string): UserMessage
  {
    return { role: "user", content: [{ type: "text", text: `${COMPACTION_SUMMARY_OPENING}\n\n<summary>\n${summary}\n</summary>` }], timestamp: this.parts.now() };
  }

  /** Or `previous` brought up to date with them. */
  private async summarize(messages: readonly Message[], previous: string | null, signal?: AbortSignal): Promise<string>
  {
    const asked = [
      `<conversation>\n${PiConversationText.of(messages)}\n</conversation>`,
      previous === null ? "" : `<previous-summary>\n${previous}\n</previous-summary>`,
      previous === null ? COMPACTION_PROMPT : COMPACTION_UPDATE_PROMPT,
    ].filter((part) => part.length > 0).join("\n\n");

    const context = normalizeContext({ systemPrompt: COMPACTION_SYSTEM_PROMPT, messages: [{ role: "user", content: [{ type: "text", text: asked }], timestamp: this.parts.now() }] });
    const most = this.parts.model.maxTokens > 0 ? Math.min(PI_COMPACTION.summaryTokens, this.parts.model.maxTokens) : PI_COMPACTION.summaryTokens;
    const stream = await this.parts.streamFn(this.parts.model, context, { maxTokens: most, ...(signal === undefined ? {} : { signal }) });
    const reply = await stream.result();

    // A summary cut short would be taken for the whole conversation.
    if (reply.stopReason !== "stop") {
      throw new Error(`the summary did not finish (${reply.stopReason}${reply.errorMessage === undefined ? "" : `: ${reply.errorMessage}`})`);
    }

    const text = reply.content.flatMap((part) => part.type === "text" ? [part.text] : []).join("\n").trim();

    if (text.length === 0) {
      throw new Error("the summary came back empty");
    }

    return text;
  }

  /**
   * The last reply's reported usage plus an estimate of what came after; all estimated once compacted (the usage then
   * counted messages no longer sent).
   */
  private static tokens(messages: readonly AgentMessage[], compacted: boolean): number
  {
    const sent = messages as readonly Message[];

    return compacted ? sent.reduce((sum, message) => sum + estimateMessageTokens(message), 0) : estimateContextTokens(sent).tokens;
  }
}
