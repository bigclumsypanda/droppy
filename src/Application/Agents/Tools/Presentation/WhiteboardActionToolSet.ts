import { WHITEBOARD_ACTION_KEYS } from "../../Config/PresentationToolConfig";
import type { DroppyBoundTool } from "../../Interfaces/DroppyBoundTool";
import { AgentToolValidation } from "../AgentToolValidation";
import { PresentationToolChecks } from "./PresentationToolChecks";
import { PresentationToolSet } from "./PresentationToolSet";

/** What came of the block arrives as the user's next message, so the agent says what it is for and ends its turn. */
export class WhiteboardActionToolSet
{
  static create(): readonly DroppyBoundTool[]
  {
    return [WhiteboardActionToolSet.showAction()];
  }

  private static showAction(): DroppyBoundTool
  {
    return PresentationToolSet.bind(
      AgentToolValidation.defineReadTool({
        name: "show_action",
        description:
          "Show a block with one thing for the user to do themselves: a command to run (they see it exactly, can copy it or press Run, which runs it in the chat's folder without a terminal: one that asks questions, like a login, is for them to copy), an https page to open (to sign up, create a token, read docs), or a sign-in to an MCP server set with \"oauth\": true in .mcp.json. Give exactly one of command, url, sign_in. Say what it is for, then end your turn: what came of it (the command's exit code and output, that the page was done, the sign-in) arrives as their next message.",
        inputSchema: AgentToolValidation.objectSchema({
          area: PresentationToolChecks.areaSchema(),
          title: { type: "string", description: 'A few words naming the step, like "Install the GitHub server".' },
          text: { type: "string", description: "Optional: one or two sentences on what it does and why." },
          command: { type: "string", description: "A command line for the user's shell, run in the chat's folder." },
          url: { type: "string", description: "An https link to open in the user's browser." },
          sign_in: { type: "string", description: 'The name of an MCP server in .mcp.json that has "oauth": true.' },
        }, ["title"]),
        validateFields: (input) => PresentationToolChecks.area(input) ?? PresentationToolChecks.text(input["title"], "title", 120) ?? WhiteboardActionToolSet.check(input),
      }),
      "Shown; what the user does with it comes as their next message. Say what it is for if you have not, and end your turn.",
    );
  }

  private static check(input: Readonly<Record<string, unknown>>): string | null
  {
    const given = WHITEBOARD_ACTION_KEYS.filter((key) => input[key] !== undefined && input[key] !== null && input[key] !== "");

    if (given.length !== 1) {
      return `give exactly one of ${WHITEBOARD_ACTION_KEYS.join(", ")}`;
    }

    if (input["text"] !== undefined && PresentationToolChecks.text(input["text"], "text", 600) !== null) {
      return "text must be at most 600 characters";
    }

    switch (given[0]) {
      case "command":
        return PresentationToolChecks.text(input["command"], "command", 2000);
      case "url":
        return typeof input["url"] === "string" && /^https:\/\/[^\s/?#]+[^\s]*$/iu.test(input["url"]) ? null : "url must be an https:// link";
      default:
        return typeof input["sign_in"] === "string" && /^[A-Za-z0-9_.-]{1,64}$/u.test(input["sign_in"]) ? null : "sign_in must be the name of a server in .mcp.json";
    }
  }
}
