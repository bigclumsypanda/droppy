import type { ChatAttachmentRef } from "@/Application/Chat/Interfaces/ChatAttachmentRef";
import { ATTACHMENT_MENTION_TYPE } from "@/Application/Chat/Mentions/Config/AttachmentMentionConfig";
import { AttachmentMentionLabels } from "@/Application/Chat/Mentions/Models/AttachmentMentionLabels";
import { MentionDirectiveCodec } from "@/Domain/Mention/MentionDirectiveCodec";

/**
 * The text keeps the chips the user saw (`[Image #1]`) and a legend ties each label to its file and attachment id, so
 * the model can pass the id to `view_chat_attachment` (or a project file id to the file tools). Pictures go only with
 * the turn they arrived in, in legend order; documents travel inline under their label.
 */
export class ChatAttachmentPromptNotes
{
  static compose(text: string, attachments: readonly ChatAttachmentRef[]): string
  {
    const labels = AttachmentMentionLabels.of(text);
    const notes = attachments.filter((attachment) => !ChatAttachmentPromptNotes.isDocument(attachment)).map((attachment) => ChatAttachmentPromptNotes.note(attachment, labels.get(attachment.id)));

    return [MentionDirectiveCodec.toPlainText(text, [ATTACHMENT_MENTION_TYPE]).trim(), ...notes].filter((part) => part.trim().length > 0).join("\n");
  }

  static documents(text: string, attachments: readonly ChatAttachmentRef[]): readonly string[]
  {
    const labels = AttachmentMentionLabels.of(text);

    return attachments.filter((attachment) => ChatAttachmentPromptNotes.isDocument(attachment)).map((attachment) => {
      const label = labels.get(attachment.id);
      const name = attachment.fileId == null ? attachment.name : `${attachment.name} (project file ${attachment.fileId})`;
      const heading = label === undefined ? `[Attached document: ${name}]` : `[${label}: ${name}]`;

      return `${heading}\n${attachment.documentText ?? ""}`;
    });
  }

  private static note(attachment: ChatAttachmentRef, label: string | undefined): string
  {
    const kind = attachment.mediaType === "image/svg+xml" ? "SVG file" : "image";
    const size = attachment.width === null || attachment.height === null ? "" : `, ${attachment.width}×${attachment.height}`;
    const identity = attachment.fileId == null ? `attachment id ${attachment.id}` : `project file ${attachment.fileId}`;
    const details = `${attachment.name} (${kind}, ${identity}${size})`;

    return label === undefined ? `[Attached ${kind}: ${details}]` : `[${label}] = ${details}`;
  }

  private static isDocument(attachment: ChatAttachmentRef): boolean
  {
    return attachment.documentText !== undefined && attachment.documentText !== null && attachment.documentText.length > 0;
  }
}
