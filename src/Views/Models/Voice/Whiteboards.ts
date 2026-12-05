import type { ThreadMessage } from "@assistant-ui/react";

import { NEW_WHITEBOARD_TOOL, NEW_WHITEBOARD_TOOL_BEFORE } from "@/Application/Agents/Config/PresentationToolConfig";
import { ChatPromptHistory } from "@/Application/Chat/Messages/ChatPromptHistory";
import { SayScript } from "@/Application/Speech/Models/SayScript";
import { SpokenSounds } from "@/Application/Speech/Models/SpokenSounds";
import { SpokenText } from "@/Application/Speech/Models/SpokenText";
import { TextToolMarkup } from "@/Application/Speech/Models/TextToolMarkup";
import { MentionDirectiveCodec } from "@/Domain/Mention/MentionDirectiveCodec";
import { DocumentChatMetadataReader } from "@/Views/Models/Chat/AssistantUi/Runtime/DocumentChatMetadataReader";
import { DocumentChatSteeredPart } from "@/Views/Models/Chat/AssistantUi/Runtime/DocumentChatSteeredPart";

import type { ShownWhiteboard } from "./Interfaces/ShownWhiteboard";
import type { Whiteboard } from "./Interfaces/Whiteboard";
import type { WhiteboardCues } from "./Interfaces/WhiteboardCues";
import { SaidSections } from "./SaidSections";
import type { WhiteboardCallState } from "./Types/WhiteboardCallState";
import type { WhiteboardItem } from "./Types/WhiteboardItem";
import { WhiteboardBook } from "./WhiteboardBook";
import { WhiteboardItemEdits } from "./WhiteboardItemEdits";
import { WhiteboardItemReader } from "./WhiteboardItemReader";

/** Only drawing reads this; speech never comes from here, so a reopened chat redraws its whiteboards silently. */
export class Whiteboards
{
  private static readonly EDITS: ReadonlySet<string> = new Set(["edit_shown", "mark_shown"]);

  static of(messages: readonly ThreadMessage[], running: boolean): readonly Whiteboard[]
  {
    const book = new WhiteboardBook();

    for (const message of messages) {
      if (message.role === "user") {
        // News for the agent is not a request: its answer goes on under the one before.
        if (!DocumentChatMetadataReader.userNotice(message)) {
          book.request(message.id, Whiteboards.userText(message));
        }

        continue;
      }

      if (message.role === "assistant") {
        Whiteboards.read(message, book, running && message === messages.at(-1));
      }
    }

    return book.build(running);
  }

  /**
   * One the user went back to stays until they go on; otherwise the newest, except while the agent is answering and has
   * put nothing on a new whiteboard yet, when the previous one stays, grayed. A new whiteboard with nothing shown or said on it
   * is not shown.
   */
  static shown(whiteboards: readonly Whiteboard[], pinnedId: string | null): ShownWhiteboard
  {
    const latest = whiteboards.at(-1) ?? null;
    const pinned = pinnedId === null ? undefined : whiteboards.find((whiteboard) => whiteboard.id === pinnedId);

    if (pinned !== undefined && pinned !== latest) {
      return { whiteboard: pinned, dimmed: false, pinned: true };
    }

    if (latest === null) {
      return { whiteboard: null, dimmed: false, pinned: false };
    }

    if (latest.items.length === 0 && (latest.live || latest.said.length === 0)) {
      const previous = whiteboards.at(-2) ?? null;

      return { whiteboard: previous, dimmed: previous !== null && latest.live, pinned: false };
    }

    return { whiteboard: latest, dimmed: false, pinned: false };
  }

  /**
   * The newest, unless it is a new whiteboard of the same request with nothing shown or heard on it yet (a transcript the
   * voice has not reached), when the one before it is.
   */
  static voiced(whiteboards: readonly Whiteboard[]): Whiteboard | null
  {
    const latest = whiteboards.at(-1) ?? null;
    const previous = whiteboards.at(-2);
    const unreached = latest !== null && latest.items.length === 0 && latest.lines.length === 0 && previous?.turn === latest.turn;

    return unreached ? previous : latest;
  }

  /**
   * In the exchange being spoken (`heldTurn`), each thing appears once the words before it began to sound, and each said
   * line once it begins to sound, so a transcript that went on to a new whiteboard moves there with the voice. A thing gives
   * its cells to its replacement only once that one is on the whiteboard.
   */
  static revealed(whiteboards: readonly Whiteboard[], cues: WhiteboardCues, heldTurn: string | null): readonly Whiteboard[]
  {
    const held = cues.open ? null : heldTurn;

    return whiteboards.map((whiteboard) => {
      const present = new Set(whiteboard.items.filter((item) => item.turn !== held || Whiteboards.sounded(item, cues)).map((item) => item.id));
      const items = whiteboard.items.filter((item) => present.has(item.id) && (item.replacedBy === null || !present.has(item.replacedBy)));
      const lines = whiteboard.turn === held ? whiteboard.lines.filter((line) => cues.started.includes(SaidSections.callOf(line.key))) : whiteboard.lines;

      if (items.length === whiteboard.items.length && lines.length === whiteboard.lines.length) {
        return whiteboard;
      }

      return { ...whiteboard, items, lines, said: lines.map((line) => line.text).join(" ") };
    });
  }

  private static sounded(item: WhiteboardItem, cues: WhiteboardCues): boolean
  {
    if (item.after === null) {
      return cues.started.length > 0;
    }

    return cues.started.includes(item.after);
  }

  private static read(message: ThreadMessage, book: WhiteboardBook, streaming: boolean): void
  {
    let exchange = book.exchange(message.id);
    // The user cut this answer short: what it left unfinished did not fail, it was simply never made.
    const cut = message.status?.type === "incomplete" && message.status.reason === "cancelled";

    for (const [index, part] of message.content.entries()) {
      // The user's words that came in the middle of the answer: what follows answers them, under them.
      const steered = DocumentChatSteeredPart.read(part);

      if (steered !== null) {
        if (!steered.notice) {
          book.request(steered.id.length > 0 ? steered.id : `${message.id}:steered:${index}`, MentionDirectiveCodec.toPlainText(ChatPromptHistory.clean(steered.text)));
          exchange = book.exchange(message.id);
        }

        continue;
      }

      if (part.type === "text" && part.text.trim().length > 0) {
        // A tool call the model wrote as text still reaches the whiteboard; the text itself is never spoken (only `say` is),
        // so what it shows follows the last `say`.
        const markup = TextToolMarkup.read(part.text);

        markup.calls.forEach((call, callIndex) =>
          Whiteboards.act(book, call.name, call.args, { id: `${message.id}:text:${index}:${callIndex}`, after: exchange.lastSay, turn: exchange.id, ready: !streaming })
        );

        continue;
      }

      if (part.type !== "tool-call") {
        continue;
      }

      const args = (part.args ?? {}) as Readonly<Record<string, unknown>>;
      const finished = part.result !== undefined;

      // A call the turn was cut off in (the user interrupted, the run was stopped) was never made: a half-written
      // drawing is not shown. What was said of a `say` cut the same way was heard, so it stays.
      const unmade = Whiteboards.abandoned(part.artifact, finished) || (cut && part.isError === true);

      if (!streaming && part.toolName !== "say" && unmade) {
        continue;
      }

      book.call({ id: part.toolCallId, name: part.toolName, state: Whiteboards.callState(finished || !streaming, part.isError === true && !cut) });

      if (Whiteboards.EDITS.has(part.toolName)) {
        // A change applies once it was accepted; one refused (the words were not there) changed nothing.
        if (finished && part.isError !== true) {
          Whiteboards.act(book, part.toolName, args, { id: part.toolCallId, after: exchange.lastSay, turn: exchange.id, ready: true });
        }

        continue;
      }

      if (part.toolName === "say") {
        // As it was heard, a section per line (`<call id>#<line id>`, as the speaker names them): the line's words,
        // without the marks a model may have put in them.
        const lines = SayScript.read(args);
        const at = Whiteboards.startedAt(part.artifact);

        if (lines.length === 0) {
          book.say({ key: part.toolCallId, text: "", spoken: "", emotion: "neutral", at });
        }

        for (const line of lines) {
          const spoken = SpokenSounds.heard(SpokenText.clean(line.text));

          book.say({ key: `${part.toolCallId}#${line.id}`, text: SpokenSounds.hidden(spoken), spoken, emotion: line.emotion, language: line.language, at });
        }

        continue;
      }

      Whiteboards.act(book, part.toolName, args, { id: part.toolCallId, after: exchange.lastSay, turn: exchange.id, ready: finished || !streaming });
    }
  }

  private static act(
    book: WhiteboardBook,
    tool: string,
    args: Readonly<Record<string, unknown>>,
    place: { readonly id: string; readonly after: string | null; readonly turn: string; readonly ready: boolean },
  ): void
  {
    if (tool === NEW_WHITEBOARD_TOOL || tool === NEW_WHITEBOARD_TOOL_BEFORE) {
      book.newWhiteboard(WhiteboardItemReader.optional(args["title"]));

      return;
    }

    if (Whiteboards.EDITS.has(tool)) {
      book.edit(Number(args["block"]), (item) => WhiteboardItemEdits.apply(item, tool, args));

      return;
    }

    const item = WhiteboardItemReader.read(tool, args, { ...place, number: book.nextNumber });

    if (item !== null) {
      book.show(item);
    }
  }

  /**
   * Whether a call of a turn that is over was never carried out. A live part
   * has no result then; one read back from the chat's record always has, so
   * the record's own status (kept in the part's artifact) says it.
   */
  private static startedAt(artifact: unknown): string | null
  {
    const at = (artifact as { readonly tool?: { readonly startedAt?: unknown } } | undefined)?.tool?.startedAt;

    return typeof at === "string" ? at : null;
  }

  private static abandoned(artifact: unknown, finished: boolean): boolean
  {
    const status = (artifact as { readonly tool?: { readonly status?: unknown } } | undefined)?.tool?.status;

    return typeof status === "string" ? ["requested", "running", "cancelled"].includes(status) : !finished;
  }

  /** What they wrote, a picture's chip left out, a mention by its name. */
  private static userText(message: ThreadMessage): string
  {
    const text = message.content.map((part) => part.type === "text" ? part.text : "").join(" ");

    return MentionDirectiveCodec.toPlainText(ChatPromptHistory.clean(text));
  }

  private static callState(finished: boolean, failed: boolean): WhiteboardCallState
  {
    if (!finished) {
      return "running";
    }

    return failed ? "failed" : "done";
  }
}
