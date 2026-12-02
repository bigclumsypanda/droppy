import type { PiImageAttachment } from "../Pi/Types/PiImageAttachment";

export interface ObserverNews
{
  readonly summary: string;
  readonly image?: PiImageAttachment;
}
