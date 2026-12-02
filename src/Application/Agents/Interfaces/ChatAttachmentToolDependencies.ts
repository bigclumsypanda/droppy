import type { PictureMagnifier } from "@/Application/Chat/Interfaces/PictureMagnifier";
import type { ChatAttachmentSourceRecord } from "@/Application/Persistence/Interfaces/ChatAttachmentSourceRecord";

import type { ChatAttachmentEntry } from "./ChatAttachmentEntry";

export interface ChatAttachmentToolDependencies
{
  /** Oldest message first. */
  readonly attachments: () => readonly ChatAttachmentEntry[];
  readonly loadSource: (attachmentId: string) => Promise<ChatAttachmentSourceRecord | null>;
  readonly magnifier: PictureMagnifier;
}
