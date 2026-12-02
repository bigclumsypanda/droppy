import { FILE_MENTION_TYPE } from "@/Application/Chat/Mentions/Config/FileMentionConfig";
import type { MentionItem } from "@/Application/Chat/Mentions/Interfaces/MentionItem";
import type { WorkspaceFile } from "@/Domain/Project/Interfaces/WorkspaceFile";
import { WorkspaceFiles } from "@/Domain/Project/Models/WorkspaceFiles";

/** Identity is the file id, the label its name. */
export class WorkspaceFileMentions
{
  static item(file: WorkspaceFile): MentionItem
  {
    return { type: FILE_MENTION_TYPE, id: file.id, label: file.name, description: WorkspaceFiles.typeOf(file)?.kind ?? "document" };
  }
}
