import { AtSign, FileText, type LucideIcon, Paperclip } from "lucide-react";

import { ATTACHMENT_MENTION_TYPE } from "@/Application/Chat/Mentions/Config/AttachmentMentionConfig";
import { FILE_MENTION_TYPE } from "@/Application/Chat/Mentions/Config/FileMentionConfig";

export const MENTION_TYPE_ICONS: Readonly<Record<string, LucideIcon>> = {
  [FILE_MENTION_TYPE]: FileText,
  [ATTACHMENT_MENTION_TYPE]: Paperclip,
};

export const UNKNOWN_MENTION_ICON: LucideIcon = AtSign;
