import type { SpeechPort } from "@/Application/Ports/Interfaces/SpeechPort";

import { ChatTitleNamer } from "./ChatTitleNamer";

/**
 * Starts as the request is sent (`prepare`), before the chat is kept; the chat takes the title with `write`. A short
 * request is its own title. What the model writes is kept only as one short line in the request's alphabet that is not
 * the request itself.
 */
export class ChatTitleWriter
{
  static readonly ownTitleWords = 3;
  /** In characters. */
  static readonly longest = 60;

  private readonly port: Pick<SpeechPort, "writeChatTitle">;
  private started: { readonly request: string; readonly title: Promise<string | null> } | null = null;

  constructor(port: Pick<SpeechPort, "writeChatTitle">)
  {
    this.port = port;
  }

  prepare(request: string): void
  {
    const plain = ChatTitleNamer.plain(request);

    if (this.started?.request !== plain) {
      this.started = { request: plain, title: this.compose(plain) };
    }
  }

  /** Null when the request's own words stay. */
  write(request: string): Promise<string | null>
  {
    const plain = ChatTitleNamer.plain(request);
    const started = this.started?.request === plain ? this.started.title : null;

    if (started !== null) {
      this.started = null;

      return started;
    }

    return this.compose(plain);
  }

  /** Null when `written` does not read as a title of `request`. */
  static accepted(request: string, written: string): string | null
  {
    const title = written.replace(/\s+/g, " ").trim();

    if (title.length === 0 || title.length > ChatTitleWriter.longest || title.toLowerCase() === request.toLowerCase()) {
      return null;
    }

    return ChatTitleWriter.cyrillic(title) === ChatTitleWriter.cyrillic(request) ? title : null;
  }

  private async compose(plain: string): Promise<string | null>
  {
    if (plain.split(" ").filter((word) => word.length > 0).length <= ChatTitleWriter.ownTitleWords) {
      return null;
    }

    const written = await this.port.writeChatTitle(plain).catch((error: unknown) => {
      console.warn("[droppy] the chat title was not written", error);

      return null;
    });

    return written === null ? null : ChatTitleWriter.accepted(plain, written);
  }

  private static cyrillic(text: string): boolean
  {
    return /\p{Script=Cyrillic}/u.test(text);
  }
}
