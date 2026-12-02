import type { PiImageAttachment } from "../Pi/Types/PiImageAttachment";

export interface SteeredMessage
{
  readonly id: string;
  /** The words with notes on what is attached. */
  readonly prompt: string;
  /** As the chat shows it. */
  readonly text: string;
  readonly images: readonly PiImageAttachment[];
  /** News (a job ended, a reminder came due), not the user's words: never shown as a request. */
  readonly notice: boolean;
}
