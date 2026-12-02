import { SPOKEN_SCREEN_NOTE } from "../Config/ObserverConfig";
import type { SteeredMessage } from "../Interfaces/SteeredMessage";
import type { TurnInbox } from "../Interfaces/TurnInbox";
import type { TurnInboxes } from "../Interfaces/TurnInboxes";
import type { PiImageAttachment } from "../Pi/Types/PiImageAttachment";
import { ToolLane } from "./ToolLane";

/** Calls that gave way to a message go on as asked once the turn has taken it. */
export class RunnerInbox
{
  readonly lane = new ToolLane();
  private inboxes: TurnInboxes | null = null;

  listenTo(inboxes: TurnInboxes | null): void
  {
    this.inboxes = inboxes;
  }

  /**
   * None while nothing tells where messages wait. `pictures` go with the user's first message taken (their screen as they
   * began to speak while observer mode watched).
   */
  of(chatId: string, pictures: () => readonly PiImageAttachment[] = () => []): TurnInbox | undefined
  {
    const inbox = this.inboxes?.of(chatId);

    if (inbox === undefined) {
      return undefined;
    }

    const lane = this.lane;

    return {
      pending: () => inbox.pending(),
      take: () => {
        const taken = inbox.take();

        if (taken.length === 0) {
          return taken;
        }

        lane.release();

        const first = taken.findIndex((message) => !message.notice);
        const extra = first < 0 ? [] : pictures();

        if (extra.length === 0) {
          return taken;
        }

        const withScreen = (message: SteeredMessage): SteeredMessage => ({
          ...message,
          prompt: `${message.prompt}
${SPOKEN_SCREEN_NOTE}`,
          images: [...message.images, ...extra],
        });

        return taken.map((message, index) => (index === first ? withScreen(message) : message));
      },
      restore: (messages) => inbox.restore(messages),
      subscribe: (listener) => inbox.subscribe(listener),
    };
  }
}
