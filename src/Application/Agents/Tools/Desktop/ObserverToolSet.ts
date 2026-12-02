import { WATCH_SCREEN_TOOL } from "../../Config/AgentToolNames";
import { OBSERVER_CONFIG } from "../../Config/ObserverConfig";
import { HEAR_COMPUTER_SOUND } from "../../Config/ToolSwitchConfig";
import type { DroppyBoundTool } from "../../Interfaces/DroppyBoundTool";
import type { DroppyToolHandlerContext } from "../../Interfaces/DroppyToolHandlerContext";
import type { Observer } from "../../Models/Observer";
import { ToolSwitchAdvice } from "../../Models/ToolSwitchAdvice";
import type { DroppyToolOutcome } from "../../Types/DroppyToolOutcome";
import { AgentToolValidation } from "../AgentToolValidation";
import { ObserverAnswers } from "./ObserverAnswers";
import type { ObserverFeed } from "./ObserverFeed";

/**
 * The user's own message ends the wait at once. Observer mode stays on while the agent does other work: what it sees
 * and hears comes with those calls' results. Entering it (and starting to hear) is told to the user first.
 */
export class ObserverToolSet
{
  private readonly feed: ObserverFeed;
  private readonly observer: Observer;
  private readonly chatId: string;

  constructor(parts: { readonly feed: ObserverFeed; readonly observer: Observer; readonly chatId: string })
  {
    this.feed = parts.feed;
    this.observer = parts.observer;
    this.chatId = parts.chatId;
  }

  create(): readonly DroppyBoundTool[]
  {
    const { maxCount, maxPerSecond } = OBSERVER_CONFIG.storyboard;

    return [{
      ...AgentToolValidation.defineReadTool({
        name: WATCH_SCREEN_TOOL,
        description:
          `Observer mode: watch the user's screen, and with sound: true also hear what the computer plays (a video, a call). Waits for the next change and returns it as they see it: frames "single" (one picture) or "storyboard" (several frames a second on one sheet, for motion such as a game). Observer mode stays on while you do other work: new looks and what was heard come with your other calls' results, so you can act and see the outcome; call watch_screen when you only wait. When it begins, tell the user in one short sentence that you are watching (and listening). Remark only when it is worth it; to stay quiet, call watch_screen again. stop: true ends it. Settings stay until changed.`,
        inputSchema: AgentToolValidation.objectSchema({
          stop: { type: "boolean", description: "true ends observer mode." },
          frames: { type: "string", enum: ["single", "storyboard"], description: "single: one picture; storyboard: several frames a second on one sheet." },
          count: { type: "integer", minimum: 2, maximum: maxCount, description: "Storyboard frames (the user's setting if not given)." },
          per_second: { type: "number", minimum: 1, maximum: maxPerSecond, description: "Storyboard frames a second (the user's setting if not given)." },
          sound: { type: "boolean", description: "true: also hear the computer's sound; false: stop hearing it." },
          wait: { type: "number", minimum: 1, description: "Answer after at most this many seconds even if nothing changed (the user's setting if not given)." },
          every: { type: "number", minimum: 0.5, description: "Seconds between looks while observer mode lasts (the user's setting if not given)." },
        }, []),
        validateFields: (input) => ObserverToolSet.invalid(input),
      }),
      handle: (input, context) => this.handle(input, context),
    }];
  }

  private static invalid(input: Readonly<Record<string, unknown>>): string | null
  {
    const { maxCount, maxPerSecond } = OBSERVER_CONFIG.storyboard;

    for (const flag of ["stop", "sound"]) {
      if (input[flag] !== undefined && typeof input[flag] !== "boolean") {
        return `${flag} must be true or false`;
      }
    }

    if (input["frames"] !== undefined && input["frames"] !== "single" && input["frames"] !== "storyboard") {
      return "frames must be single or storyboard";
    }

    const count = input["count"];

    if (count !== undefined && (typeof count !== "number" || !Number.isInteger(count) || count < 2 || count > maxCount)) {
      return `count must be a whole number from 2 to ${maxCount}`;
    }

    for (const [name, least] of [["wait", 1], ["every", 0.5]] as const) {
      const value = input[name];

      if (value !== undefined && (typeof value !== "number" || !Number.isFinite(value) || value < least)) {
        return `${name} must be a number of seconds, at least ${least}`;
      }
    }

    const perSecond = input["per_second"];

    return perSecond !== undefined && (typeof perSecond !== "number" || perSecond < 1 || perSecond > maxPerSecond) ? `per_second must be from 1 to ${maxPerSecond}` : null;
  }

  private async handle(input: Readonly<Record<string, unknown>>, context: DroppyToolHandlerContext): Promise<DroppyToolOutcome>
  {
    if (input["stop"] === true) {
      this.observer.stop();

      return { ok: true, summary: "Observer mode ended. Say a short goodbye if you have not." };
    }

    if (!context.isCurrent()) {
      return { ok: false, error: "the conversation moved on; nothing was watched" };
    }

    this.useFrames(input);

    if (typeof input["every"] === "number") {
      this.observer.every = input["every"];
    }

    const notes: string[] = [];
    const heardBefore = this.observer.hearsSound;

    // Hearing switched off (before, or while it heard): it stops, and the agent hears what it still has.
    if (context.isDisabled?.(HEAR_COMPUTER_SOUND) === true && (input["sound"] === true || heardBefore)) {
      await this.observer.hearSound(false);
      notes.push(ToolSwitchAdvice.refusal(HEAR_COMPUTER_SOUND, context.isDisabled));
    } else if (typeof input["sound"] === "boolean") {
      const why = await this.observer.hearSound(input["sound"]);

      if (why !== null) {
        notes.push(ObserverAnswers.cannotHear(why));
      }
    }

    const began = this.observer.watched(this.chatId);

    if (began || (!heardBefore && this.observer.hearsSound)) {
      this.observer.announcement.began(this.observer.hearsSound, began);
    } else {
      this.observer.announcement.remind();
    }

    const due = this.observer.announcement.pending;

    // Entering it is told first: the watch waits until the agent has said so.
    if (due !== null) {
      return { ok: true, summary: [ObserverAnswers.announce(due.sound, due.fresh), ...notes].join(" ") };
    }

    try {
      const wait = typeof input["wait"] === "number" ? input["wait"] * 1000 : this.observer.tuning().quietMs;
      const news = await this.feed.next(context.signal, wait);
      const summary = [...notes, news.summary].join(" ");

      return { ok: true, summary, ...(news.image === undefined ? {} : { data: { image: news.image } }) };
    } catch (error) {
      if (context.signal?.aborted === true) {
        return { ok: false, error: "watching was stopped" };
      }

      return { ok: false, error: error instanceof Error ? error.message : String(error) };
    }
  }

  private useFrames(input: Readonly<Record<string, unknown>>): void
  {
    const kind = input["frames"] ?? (input["count"] !== undefined || input["per_second"] !== undefined ? "storyboard" : this.observer.frames.kind);
    const was = this.observer.frames;

    if (kind !== "storyboard") {
      this.observer.frames = { kind: "single" };

      return;
    }

    // A storyboard keeps what the agent asked for unless told otherwise; what it never asked for is the user's setting.
    const kept: { readonly count?: number; readonly perSecond?: number } = was.kind === "storyboard" ? was : {};
    const count = typeof input["count"] === "number" ? input["count"] : kept.count;
    const perSecond = typeof input["per_second"] === "number" ? input["per_second"] : kept.perSecond;

    this.observer.frames = { kind: "storyboard", ...(count === undefined ? {} : { count }), ...(perSecond === undefined ? {} : { perSecond }) };
  }
}
