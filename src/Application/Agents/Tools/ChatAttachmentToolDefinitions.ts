import { STRING } from "../Config/ToolSchemaFragments";
import type { DroppyToolDefinition } from "../Interfaces/DroppyToolDefinition";
import { MagnifierArguments } from "../Models/MagnifierArguments";
import { AgentToolValidation } from "./AgentToolValidation";

export class ChatAttachmentToolDefinitions
{
  static create(): readonly DroppyToolDefinition[]
  {
    return [
      AgentToolValidation.defineReadTool({
        name: "list_chat_attachments",
        description: "List the pictures, SVG files and documents the user attached to this chat, newest message last, with their attachment ids and sizes.",
        inputSchema: AgentToolValidation.objectSchema({}),
        validateFields: () => null,
      }),
      AgentToolValidation.defineReadTool({
        name: "view_chat_attachment",
        description:
          "Look at one attachment of this chat again: returns the picture (an SVG file is shown rendered) with its exact name, type and size. Use it for attachments from earlier messages, which are not repeated in the conversation, and with region to look at a detail up close (grid adds rulers, pick reads exact colors).",
        inputSchema: AgentToolValidation.objectSchema({ attachmentId: STRING, ...MagnifierArguments.properties }, ["attachmentId"]),
        validateFields: (input) => AgentToolValidation.nonEmptyString(input["attachmentId"]) ? MagnifierArguments.validate(input) : "attachmentId must be an attachment id from list_chat_attachments",
      }),
    ];
  }
}
