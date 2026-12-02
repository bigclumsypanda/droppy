import type { ContentBlock, SessionUpdate } from "@agentclientprotocol/sdk/unstable";

import type { SteeredMessage } from "../../Interfaces/SteeredMessage";
import type { TurnInbox } from "../../Interfaces/TurnInbox";
import type { ToolLane } from "../../Models/ToolLane";

/**
 * Messages go in right after a call ends, once no other call is under way (a message asked to go now goes at once).
 * The agent's calls are told by the session's updates, Droppy's own by its lane. A turn that ended takes nothing.
 * Without the steering extension nothing goes into a turn under way.
 */
export class AcpSteering
{
  private readonly running = new Set<string>();
  private readonly parts: {
    readonly inbox: TurnInbox;
    readonly lane: ToolLane;
    readonly steer: (prompt: readonly ContentBlock[]) => Promise<boolean>;
    readonly steered: (messages: readonly SteeredMessage[]) => void;
  };

  private sending = false;
  private urgent = false;
  private ended = false;
  private readonly unsubscribe: readonly (() => void)[];

  constructor(parts: AcpSteering["parts"])
  {
    this.parts = parts;
    this.unsubscribe = [parts.inbox.subscribe(() => this.maybe(false)), parts.lane.subscribe(() => this.maybe(true))];
  }

  heard(update: SessionUpdate): void
  {
    if (update.sessionUpdate === "tool_call") {
      if (update.status !== "completed" && update.status !== "failed") {
        this.running.add(update.toolCallId);
      }

      return;
    }

    if (update.sessionUpdate === "tool_call_update" && (update.status === "completed" || update.status === "failed") && this.running.delete(update.toolCallId)) {
      this.maybe(true);
    }
  }

  hurry(): void
  {
    this.urgent = true;
    this.maybe(true);
  }

  end(): void
  {
    this.ended = true;

    for (const unsubscribe of this.unsubscribe) {
      unsubscribe();
    }
  }

  /** `boundary`: a call just ended. */
  private maybe(boundary: boolean): void
  {
    const free = this.running.size === 0 && !this.parts.lane.busy;

    if (this.ended || this.sending || !this.parts.inbox.pending() || !(this.urgent || (boundary && free))) {
      return;
    }

    this.sending = true;
    this.urgent = false;
    const messages = this.parts.inbox.take();

    void this.parts.steer(AcpSteering.blocks(messages))
      .catch(() => false)
      .then((injected) => {
        if (injected && !this.ended) {
          this.parts.steered(messages);
        } else {
          this.parts.inbox.restore(messages);
        }
      })
      .finally(() => {
        this.sending = false;
      });
  }

  private static blocks(messages: readonly SteeredMessage[]): readonly ContentBlock[]
  {
    return messages.flatMap((message): ContentBlock[] => [
      { type: "text", text: message.prompt },
      ...message.images.map((image): ContentBlock => ({ type: "image", data: image.dataBase64, mimeType: image.mediaType })),
    ]);
  }
}
