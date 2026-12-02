import type { DesktopPort } from "@/Application/Ports/Interfaces/DesktopPort";

import type { DesktopWaitAsk } from "../../Interfaces/DesktopWaitAsk";
import type { DroppyBoundTool } from "../../Interfaces/DroppyBoundTool";
import { AgentToolValidation } from "../AgentToolValidation";
import type { DesktopSession } from "./DesktopSession";
import { DesktopToolBinding } from "./DesktopToolBinding";
import { DesktopWait } from "./DesktopWait";

/** Answers, like an action, with what changed and a picture. */
export class ScreenWaitTool
{
  static readonly SCHEMA = {
    text: { type: "string" },
    window: { type: "string" },
    gone: { type: "boolean" },
    seconds: { type: "number", exclusiveMinimum: 0 },
  } as const;

  static create(port: DesktopPort, session: DesktopSession): DroppyBoundTool
  {
    return DesktopToolBinding.bind(
      port,
      AgentToolValidation.defineReadTool({
        name: "screen_wait",
        description:
          `Wait on the screen in one call instead of looking again and again. text: words to wait for in a window (its buttons, fields, labels and the text on its picture, as screen_look reads them): the window of the last look, or the one window names. window alone: wait until a window with those words in its title or program opens. gone: true waits for it to go instead (a "Loading" label, a dialog closing). seconds: how long at most (${DesktopWait.DEFAULT_SECONDS} if not given). Answers whether it came and when, what changed and a picture.`,
        inputSchema: AgentToolValidation.objectSchema(ScreenWaitTool.SCHEMA, []),
        validateFields: (input) => ScreenWaitTool.problem(input),
      }),
      async (input, context) => {
        const waited = await DesktopWait.until(port, ScreenWaitTool.ask(input), session.window, context.signal);

        if (waited.window !== null) {
          session.follow(waited.window);
        } else if (typeof input["window"] === "string" && input["text"] === undefined) {
          session.follow(null);
        }

        return session.answer(`${waited.said}.`);
      },
    );
  }

  private static problem(input: Readonly<Record<string, unknown>>): string | null
  {
    const named = AgentToolValidation.nonEmptyString(input["text"]) || AgentToolValidation.nonEmptyString(input["window"]);

    return named ? null : "give text (words to wait for in a window) or window (a window to wait for)";
  }

  static ask(input: Readonly<Record<string, unknown>>): DesktopWaitAsk
  {
    return {
      ...(typeof input["text"] === "string" ? { text: input["text"] } : {}),
      ...(typeof input["window"] === "string" ? { window: input["window"] } : {}),
      ...(input["gone"] === true ? { gone: true } : {}),
      ...(typeof input["seconds"] === "number" ? { seconds: input["seconds"] } : {}),
    };
  }
}
