import { SAYS_PER_WHITEBOARD } from "./Config/WhiteboardConfig";
import type { SaidLine } from "./Interfaces/SaidLine";
import type { Whiteboard } from "./Interfaces/Whiteboard";
import type { WhiteboardCall } from "./Interfaces/WhiteboardCall";
import type { WhiteboardDraft } from "./Interfaces/WhiteboardDraft";
import type { WhiteboardExchangeDraft } from "./Interfaces/WhiteboardExchangeDraft";
import { SaidSections } from "./SaidSections";
import type { WhiteboardCarry } from "./Types/WhiteboardCarry";
import type { WhiteboardItemSeed } from "./Types/WhiteboardItemSeed";
import { WhiteboardPlacement } from "./WhiteboardPlacement";

/**
 * A new whiteboard starts when the agent asks for one, when a thing shown would leave nothing of the whiteboard, when there is
 * no room left, when one answer has replaced everything before it (so the earlier whiteboard stays whole in the history),
 * and when one request has said more on it than it holds (`SAYS_PER_WHITEBOARD`). What led to a new whiteboard (said after
 * the last thing shown) goes with it.
 */
export class WhiteboardBook
{
  private readonly whiteboards: WhiteboardDraft[] = [];
  private readonly exchanges: WhiteboardExchangeDraft[] = [];
  private shownCount = 0;

  /** Things are counted through the whole chat. */
  get nextNumber(): number
  {
    return this.shownCount + 1;
  }

  request(id: string, request: string): void
  {
    const exchange: WhiteboardExchangeDraft = { id, request, calls: [], lastSay: null, opened: 0 };
    this.exchanges.push(exchange);

    const whiteboard = this.whiteboards.at(-1);

    if (whiteboard === undefined) {
      this.open(null);

      return;
    }

    whiteboard.exchanges.push(exchange);
  }

  /** One opens here when the agent spoke before any request. */
  exchange(fallbackId: string): WhiteboardExchangeDraft
  {
    if (this.exchanges.length === 0) {
      this.request(fallbackId, "");
    }

    return this.exchanges.at(-1)!;
  }

  say(line: SaidLine): void
  {
    const exchange = this.exchanges.at(-1);

    if (exchange === undefined) {
      return;
    }

    exchange.lastSay = SaidSections.callOf(line.key);

    if (line.text.length === 0) {
      return;
    }

    this.roomToSay(exchange, line.key).said.push({ exchange: exchange.id, line });
  }

  call(call: WhiteboardCall): void
  {
    this.exchanges.at(-1)?.calls.push(call);
  }

  /** One that holds nothing yet is the new whiteboard already. */
  newWhiteboard(title: string | null): void
  {
    const whiteboard = this.whiteboards.at(-1);

    if (whiteboard !== undefined && whiteboard.items.length === 0) {
      whiteboard.title = title ?? whiteboard.title;

      return;
    }

    this.open(title, "leaving");
  }

  show(item: WhiteboardItemSeed): void
  {
    const whiteboard = this.whiteboards.at(-1);

    if (whiteboard === undefined) {
      return;
    }

    this.shownCount = Math.max(this.shownCount, item.number);

    const shown = whiteboard.items.filter((entry) => entry.replacedBy === null);
    const decision = WhiteboardPlacement.decide(shown.map((entry) => entry.item), item);

    // An answer that changes its own things goes on where it is; anything else that leaves nothing starts a new whiteboard.
    const ownWhiteboard = item.area !== null && shown.every((entry) => entry.item.turn === item.turn);

    if (decision.fresh && !ownWhiteboard) {
      WhiteboardBook.place(this.open(null), [{ item, replacedBy: null }]);

      return;
    }

    for (const entry of shown) {
      if (decision.replaced.includes(entry.item.id)) {
        entry.replacedBy = item.id;
      }
    }

    WhiteboardBook.place(whiteboard, [{ item, replacedBy: null }]);
    this.splitWhenReplaced(whiteboard, item.turn);
  }

  /** A number nothing has is left alone. */
  edit(number: number, change: (item: WhiteboardItemSeed) => WhiteboardItemSeed): void
  {
    for (const whiteboard of this.whiteboards) {
      for (const entry of whiteboard.items) {
        if (entry.item.number === number) {
          entry.item = change(entry.item);
        }
      }
    }
  }

  build(running: boolean): readonly Whiteboard[]
  {
    const answers = new Map(this.exchanges.map((exchange, index) => [exchange.id, this.exchanges[index + 1]?.request ?? null]));

    return this.whiteboards.map((draft, index) => {
      const latest = draft.exchanges.at(-1);
      const lines = draft.said.filter((say) => say.exchange === latest?.id).map((say) => say.line);
      const first = draft.items[0]?.item.turn;
      const drawnFor = draft.exchanges.find((exchange) => exchange.id === first) ?? latest;

      return {
        id: draft.id,
        number: index + 1,
        title: draft.title ?? drawnFor?.request ?? "",
        request: latest?.request ?? "",
        said: lines.map((line) => line.text).join(" "),
        lines,
        turn: latest?.id ?? draft.id,
        items: draft.items.map((entry) => ({ ...entry.item, replacedBy: entry.replacedBy, answer: answers.get(entry.item.turn) ?? null })),
        calls: draft.exchanges.flatMap((exchange) => exchange.calls),
        live: running && index === this.whiteboards.length - 1,
      };
    });
  }

  /**
   * What it said leading to the new whiteboard goes along as `carry` says; a transcript that only ran out of room keeps the
   * exchange and its words where they are.
   */
  private open(title: string | null, carry: WhiteboardCarry = "led"): WhiteboardDraft
  {
    const exchange = this.exchanges.at(-1);
    const previous = this.whiteboards.at(-1);

    if (exchange === undefined) {
      throw new Error("a whiteboard opens in an exchange");
    }

    exchange.opened += 1;

    const id = exchange.opened === 1 ? exchange.id : `${exchange.id}:${exchange.opened}`;
    const whiteboard: WhiteboardDraft = { id, title, items: [], exchanges: [exchange], said: [], settled: 0 };

    if (previous !== undefined && carry !== "none") {
      WhiteboardBook.carry(previous, whiteboard, { exchange, onlyLeaving: carry === "leaving" });
    }

    this.whiteboards.push(whiteboard);

    return whiteboard;
  }

  /** Counted by `say` call, whose lines are sections of their own (`<call id>#<line id>`); a call is never split. */
  private roomToSay(exchange: WhiteboardExchangeDraft, key: string): WhiteboardDraft
  {
    const whiteboard = this.whiteboards.at(-1) ?? this.open(null);
    const limit = whiteboard.items.length > 0 ? SAYS_PER_WHITEBOARD.drawn : SAYS_PER_WHITEBOARD.spoken;
    const calls = new Set(whiteboard.said.filter((say) => say.exchange === exchange.id).map((say) => SaidSections.callOf(say.line.key)));

    return calls.has(SaidSections.callOf(key)) || calls.size < limit ? whiteboard : this.open(null, "none");
  }

  /**
   * Everything, when it has shown nothing on `from` (the exchange leaves it), else what it said after the last thing
   * shown there (not for the agent's own new whiteboard).
   */
  private static carry(from: WhiteboardDraft, to: WhiteboardDraft, how: { readonly exchange: WhiteboardExchangeDraft; readonly onlyLeaving: boolean }): void
  {
    const { exchange } = how;
    const leaves = !from.items.some((entry) => entry.item.turn === exchange.id);

    if (!leaves && how.onlyLeaving) {
      return;
    }

    const start = leaves ? 0 : from.settled;
    const moved = from.said.filter((say, index) => index >= start && say.exchange === exchange.id);

    if (leaves) {
      from.exchanges = from.exchanges.filter((other) => other !== exchange);
    }

    from.settled = from.said.slice(0, from.settled).filter((say) => !moved.includes(say)).length;
    from.said = from.said.filter((say) => !moved.includes(say));
    to.said.push(...moved);
  }

  /** What was said on it so far came before them. */
  private static place(whiteboard: WhiteboardDraft, entries: WhiteboardDraft["items"]): void
  {
    whiteboard.items.push(...entries);
    whiteboard.settled = whiteboard.said.length;
  }

  /**
   * Once exchange `turn` has replaced everything the whiteboard held before it, what it showed is a whiteboard of its own; the
   * earlier things go back to their whiteboard, which stays in the history.
   */
  private splitWhenReplaced(whiteboard: WhiteboardDraft, turn: string): void
  {
    const mine = whiteboard.items.filter((entry) => entry.item.turn === turn);
    const mineIds = new Set(mine.map((entry) => entry.item.id));
    const before = whiteboard.items.filter((entry) => entry.item.turn !== turn && (entry.replacedBy === null || mineIds.has(entry.replacedBy)));

    if (before.length === 0 || before.some((entry) => entry.replacedBy === null)) {
      return;
    }

    whiteboard.items = whiteboard.items.filter((entry) => entry.item.turn !== turn);

    for (const entry of before) {
      entry.replacedBy = null;
    }

    WhiteboardBook.place(this.open(null), mine);
  }
}
