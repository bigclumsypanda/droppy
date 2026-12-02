import { WHITEBOARD_GRID } from "@/Application/Agents/Config/PresentationToolConfig";
import type { ShownBlock } from "@/Application/Agents/Interfaces/ShownBlock";
import { WhiteboardAreaNotation } from "@/Application/Agents/Tools/Presentation/WhiteboardAreaNotation";

import type { WhiteboardItem } from "./Types/WhiteboardItem";
import { WhiteboardFormAnswers } from "./WhiteboardFormAnswers";
import { WhiteboardItemEdits } from "./WhiteboardItemEdits";
import { WhiteboardItemReader } from "./WhiteboardItemReader";
import { WhiteboardLayout } from "./WhiteboardLayout";

/**
 * For the agent's turn context: each thing with its cells and the free cells, so the agent need not guess from its own
 * earlier calls.
 */
export class WhiteboardDescription
{
  /** The line names the thing, it does not quote it. */
  private static readonly LABEL_CHARS = 60;

  static lines(items: readonly WhiteboardItem[]): readonly string[]
  {
    if (items.length === 0) {
      return ["Whiteboard now: empty."];
    }

    const areas = WhiteboardLayout.arrange(items);

    if (areas === null) {
      return [
        `Whiteboard now (${items.length} of ${WHITEBOARD_GRID.capacity} things, arranged by the app):`,
        ...items.map((item) => `- #${item.number} ${WhiteboardDescription.name(item)}`),
        items.length >= WHITEBOARD_GRID.capacity ? "- no room left: the next thing starts a clean whiteboard" : "- a thing shown with no area joins them",
      ];
    }

    const free = WhiteboardLayout.freeCells(areas).map((area) => WhiteboardAreaNotation.format(area));

    return [
      "Whiteboard now:",
      ...items.map((item, index) => `- #${item.number} ${WhiteboardAreaNotation.format(areas[index]!)}: ${WhiteboardDescription.name(item)}`),
      free.length > 0 ? `- free cells: ${free.join(", ")}` : "- no free cells",
    ];
  }

  /** As `edit_shown` and `mark_shown` check them. */
  static blocks(items: readonly WhiteboardItem[]): ReadonlyMap<number, ShownBlock>
  {
    return new Map(items.map((item) => {
      let parts = 0;

      if (item.kind === "choices") {
        parts = item.options.length;
      } else if (item.kind === "form") {
        parts = item.questions.length;
      }

      return [item.number, { kind: item.kind, texts: WhiteboardItemEdits.texts(item), parts }];
    }));
  }

  private static name(item: WhiteboardItem): string
  {
    const label = (WhiteboardItemReader.label(item) ?? "").replace(/\s+/gu, " ").trim();
    const clipped = label.length > WhiteboardDescription.LABEL_CHARS ? `${label.slice(0, WhiteboardDescription.LABEL_CHARS)}…` : label;
    const named = clipped.length > 0 ? `show_${item.kind} "${clipped}"` : `show_${item.kind}`;
    const state = WhiteboardDescription.state(item);

    return state === null ? named : `${named} ${state}`;
  }

  private static state(item: WhiteboardItem): string | null
  {
    if (item.kind === "choices") {
      if (item.picked !== null) {
        return item.picked.length === 0 ? "skipped" : `answered: ${item.picked.join(",")}`;
      }

      return item.answer === null ? "open" : "answered in words, not marked";
    }

    if (item.kind === "form") {
      if (item.marks !== null) {
        return "graded";
      }

      return WhiteboardFormAnswers.parse(item.answer, item.number, item.questions) === null ? "open" : "submitted";
    }

    return null;
  }
}
