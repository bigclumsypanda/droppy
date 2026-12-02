import { WATCH_SCREEN_TOOL } from "@/Application/Agents/Config/AgentToolNames";
import { OBSERVER_CONFIG, OBSERVER_NOTE, OBSERVER_NUDGE, OBSERVER_UNHEARD } from "@/Application/Agents/Config/ObserverConfig";
import { PRESENTATION_TOOL_NAMES, SAY_TOOL } from "@/Application/Agents/Config/PresentationToolConfig";
import type { DroppyBoundTool } from "@/Application/Agents/Interfaces/DroppyBoundTool";
import type { ObserverNews } from "@/Application/Agents/Interfaces/ObserverNews";
import type { Observer } from "@/Application/Agents/Models/Observer";
import type { PiImageAttachment } from "@/Application/Agents/Pi/Types/PiImageAttachment";
import { ObserverFeed } from "@/Application/Agents/Tools/Desktop/ObserverFeed";
import { ObserverToolSet } from "@/Application/Agents/Tools/Desktop/ObserverToolSet";
import type { DroppyAgentEvent } from "@/Application/Agents/Types/DroppyAgentEvent";
import type { DroppyGenerationOutcome } from "@/Application/Agents/Types/DroppyGenerationOutcome";
import type { DesktopPort } from "@/Application/Ports/Interfaces/DesktopPort";

/**
 * Hands what observer mode saw and heard to the agent with its other calls' results (`observe`), keeps the turn going
 * after a remark said while watching, and tells `Observer` how the turn ended. The user's words while it watched carry
 * their screen as they spoke.
 */
export class ObserverTurn
{
  private readonly observer: Observer | null;
  private readonly chatId: string;
  private readonly desktop: DesktopPort | null;
  private readonly turn: number;
  private readonly saySteps = new Set<number>();
  private readonly feed: ObserverFeed | null;

  constructor(parts: { readonly observer: Observer | undefined; readonly chatId: string; readonly desktop: DesktopPort | undefined })
  {
    this.observer = parts.observer ?? null;
    this.chatId = parts.chatId;
    this.desktop = parts.desktop ?? null;
    this.turn = this.observer?.turnStarted(this.chatId) ?? 0;
    this.feed = this.observer === null || this.desktop === null ? null : new ObserverFeed(this.desktop, this.observer);
  }

  tools(): readonly DroppyBoundTool[]
  {
    if (this.observer === null || this.feed === null) {
      return [];
    }

    return new ObserverToolSet({ feed: this.feed, observer: this.observer, chatId: this.chatId }).create();
  }

  /** A fresh glance when none was kept. */
  async pictures(): Promise<readonly PiImageAttachment[]>
  {
    if (this.observer?.activeIn(this.chatId) !== true) {
      return [];
    }

    const spoken = this.observer.takeSpokenScreen();

    if (spoken !== null) {
      return [spoken];
    }

    if (this.desktop === null) {
      return [];
    }

    try {
      const glance = await this.desktop.desktopGlance({ maxSide: this.observer?.tuning().pictureSide ?? OBSERVER_CONFIG.glanceSide });

      return [{ mediaType: "image/jpeg", dataBase64: glance.data }];
    } catch {
      return [];
    }
  }

  /** Due sound and a changed screen (none over a picture the call brought, `pictured`); nothing for watching and talking. */
  observe(toolName: string, pictured: boolean): Promise<ObserverNews | null>
  {
    if (this.feed === null || this.observer?.activeIn(this.chatId) !== true || toolName === WATCH_SCREEN_TOOL || PRESENTATION_TOOL_NAMES.has(toolName)) {
      return Promise.resolve(null);
    }

    return this.feed.due(pictured).catch(() => null);
  }

  spokenScreen(): readonly PiImageAttachment[]
  {
    if (this.observer?.activeIn(this.chatId) !== true) {
      return [];
    }

    const spoken = this.observer.takeSpokenScreen();

    return spoken === null ? [] : [spoken];
  }

  notes(): readonly string[]
  {
    return this.observer?.activeIn(this.chatId) === true ? [OBSERVER_NOTE] : [];
  }

  /** A `say` is what observer mode had to tell about itself (`ObserverAnnouncement`). */
  heard(event: DroppyAgentEvent): void
  {
    if (event.type !== "tool-requested" || this.observer === null) {
      return;
    }

    if (event.toolName === SAY_TOOL) {
      this.saySteps.add(event.stepNumber);
      this.observer.announcement.spoke();
    }

    if (event.toolName === WATCH_SCREEN_TOOL) {
      this.observer.announcement.requested(this.saySteps.has(event.stepNumber));
    }
  }

  /** The turn goes on once instead of ending. */
  readonly goesOn = (): string | null => (this.observer?.goesOn(this.chatId) === true ? OBSERVER_NUDGE : null);

  /** Text only is unheard: the agent is told so and the turn goes on. */
  readonly unheard = (): string | null => (this.observer?.goesOn(this.chatId) === true ? OBSERVER_UNHEARD : null);

  /** True when observer mode goes on in a new turn of its own. */
  ended(outcome: DroppyGenerationOutcome, cancelled: boolean, stopped = false): boolean
  {
    return this.observer?.turnEnded(this.chatId, this.turn, {
      watching: this.observer.activeIn(this.chatId),
      outOfSteps: outcome === "step-limit",
      cancelled: cancelled || outcome === "cancelled" || outcome === "interrupted",
      stopped,
    }) ?? false;
  }
}
