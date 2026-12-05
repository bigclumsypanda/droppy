import { INTERACTION_NOTICES } from "@/Application/Agents/Config/InteractionNotices";
import type { DroppyDrag } from "@/Application/Ports/Interfaces/DroppyDrag";
import type { ChatNavigator } from "@/Views/Models/Chat/Navigation/ChatNavigator";

import { DROPPY_NOTICE_REST, DROPPY_NOTICE_SETTLE, DROPPY_NOTICE_UNANSWERED, DROPPY_PLAIN_CLICKS, DROPPY_TAP_GAP } from "./Config/DroppyNoticeTimes";
import type { DroppyAnswerWatch } from "./Interfaces/DroppyAnswerWatch";
import type { SpeechSettingsStore } from "./SpeechSettingsStore";
import type { DroppyDeed } from "./Types/DroppyDeed";
import type { DroppyNoticeState } from "./Types/DroppyNoticeState";

/**
 * What the user does to Droppy goes to the chat on screen as news, soon, so it reacts while the user still looks:
 *
 *   open → gathering (a deed waits a moment for its quick corrections, which go with it; nothing while Droppy is held)
 *   gathering → answering (told; the agent thinks and speaks) → resting (for a while after its last word) → open
 *
 * What the user does while it answers or rests is not told at all, never queued behind the answer. A deed is told even
 * while the agent works on something else: news reaches the turn under way without stopping it.
 */
export class DroppyNotices
{
  private readonly settings: Pick<SpeechSettingsStore, "current">;
  private readonly navigator: Pick<ChatNavigator, "ask">;
  private readonly answer: DroppyAnswerWatch;
  private state: DroppyNoticeState = "open";
  private deeds: DroppyDeed[] = [];
  private opens = false;
  private holding = false;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private unwatch: (() => void) | null = null;
  private answered = false;
  private pokedAt = Number.NEGATIVE_INFINITY;
  private size: number | null = null;

  constructor(settings: Pick<SpeechSettingsStore, "current">, navigator: Pick<ChatNavigator, "ask">, answer: DroppyAnswerWatch)
  {
    this.settings = settings;
    this.navigator = navigator;
    this.answer = answer;
  }

  get current(): DroppyNoticeState
  {
    return this.state;
  }

  /** Each click of a series from the third. `opens`: it may begin a chat. */
  poked(opens: boolean, now: number = Date.now()): void
  {
    const sameSeries = now - this.pokedAt <= DROPPY_TAP_GAP;

    this.pokedAt = now;

    if (!this.taking()) {
      return;
    }

    const last = this.deeds.at(-1);

    this.opens ||= opens;

    if (last?.kind === "tripleClick") {
      // A new series in the same run counts its plain clicks too.
      this.deeds[this.deeds.length - 1] = { kind: "tripleClick", times: last.times + (sameSeries ? 1 : DROPPY_PLAIN_CLICKS + 1) };
    } else {
      this.deeds.push({ kind: "tripleClick", times: DROPPY_PLAIN_CLICKS + 1 });
    }

    this.gather(DROPPY_NOTICE_SETTLE.tripleClick);
  }

  /** Null as the user takes Droppy. A shake is told instead of the move it was. */
  dragged(drag: DroppyDrag | null): void
  {
    if (drag === null) {
      this.holding = true;

      if (this.state === "gathering") {
        clearTimeout(this.timer);
      }

      return;
    }

    this.holding = false;

    if (!this.taking()) {
      return;
    }

    const last = this.deeds.at(-1);

    if (drag.shaken) {
      if (last?.kind !== "shaken") {
        this.deeds.push({ kind: "shaken" });
      }
    } else if (last?.kind === "moved") {
      this.deeds[this.deeds.length - 1] = { kind: "moved", from: last.from, to: drag.to };
    } else {
      this.deeds.push({ kind: "moved", from: drag.from, to: drag.to });
    }

    this.gather(drag.shaken ? DROPPY_NOTICE_SETTLE.shaken : DROPPY_NOTICE_SETTLE.moved);
  }

  /** The first size heard is where it starts from; a size put back is no deed. */
  sized(size: number): void
  {
    const from = this.size;

    this.size = size;

    if (from === null || from === size || !this.taking()) {
      return;
    }

    const last = this.deeds.at(-1);

    if (last?.kind === "resized") {
      this.deeds.pop();

      if (last.from !== size) {
        this.deeds.push({ kind: "resized", from: last.from, to: size });
      }
    } else {
      this.deeds.push({ kind: "resized", from, to: size });
    }

    this.gather(DROPPY_NOTICE_SETTLE.resized);
  }

  /** Nothing waits any more; the notices may be used again from the start. */
  dispose(): void
  {
    clearTimeout(this.timer);
    this.unwatch?.();
    this.unwatch = null;
    this.state = "open";
    this.deeds = [];
    this.holding = false;
  }

  private taking(): boolean
  {
    return this.state === "open" || this.state === "gathering";
  }

  private gather(settle: number): void
  {
    this.state = "gathering";
    clearTimeout(this.timer);

    if (!this.holding) {
      this.timer = setTimeout(() => this.tell(), settle);
    }
  }

  private tell(): void
  {
    const switches = this.settings.current.interactions;
    const told = this.deeds.filter((deed) => switches[deed.kind]).map((deed) => DroppyNotices.words(deed));
    const opens = this.opens;

    this.deeds = [];
    this.opens = false;

    if (told.length === 0) {
      this.state = "open";

      return;
    }

    this.state = "answering";
    this.answer.hush(true);
    this.answered = this.answer.answering();
    this.unwatch = this.answer.watch(() => this.heard());
    this.navigator.ask({ text: INTERACTION_NOTICES.told(told), picture: null, newChat: false, notice: true, opens });
    // No chat may take it up (a click outside any chat): then nothing will answer.
    this.timer = setTimeout(() => !this.answered && this.rest(), DROPPY_NOTICE_UNANSWERED);
  }

  /** The answer is over once the agent, seen answering, stops thinking and speaking. */
  private heard(): void
  {
    if (this.state !== "answering") {
      return;
    }

    if (this.answer.answering()) {
      this.answered = true;

      return;
    }

    if (this.answered) {
      this.rest();
    }
  }

  private rest(): void
  {
    this.unwatch?.();
    this.unwatch = null;
    this.answer.hush(false);
    this.state = "resting";
    clearTimeout(this.timer);

    this.timer = setTimeout(() => {
      this.state = "open";
    }, DROPPY_NOTICE_REST);
  }

  private static words(deed: DroppyDeed): string
  {
    switch (deed.kind) {
      case "tripleClick":
        return INTERACTION_NOTICES.clicked(deed.times);
      case "shaken":
        return INTERACTION_NOTICES.shaken;
      case "moved":
        return INTERACTION_NOTICES.moved(deed.from, deed.to);
      case "resized":
        return INTERACTION_NOTICES.resized(deed.from, deed.to);
    }
  }
}
