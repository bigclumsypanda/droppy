import type { DesktopPort } from "@/Application/Ports/Interfaces/DesktopPort";

import type { DroppyBoundTool } from "../../Interfaces/DroppyBoundTool";
import { AgentToolValidation } from "../AgentToolValidation";
import { DesktopSession } from "./DesktopSession";
import { DesktopToolBinding } from "./DesktopToolBinding";

/** Moving and sizing do not bring the window forward. It is then the one the next actions answer about. */
export class ScreenWindowTool
{
  private static readonly ACTIONS = ["list", "front", "minimize", "maximize", "restore", "close", "move", "resize", "left", "right"] as const;

  static create(port: DesktopPort, session: DesktopSession): DroppyBoundTool
  {
    return DesktopToolBinding.bind(
      port,
      AgentToolValidation.defineTool({
        name: "screen_window",
        description:
          "A window of the user's computer as a whole. do: list (every window with its place, size, screen and state, and the screens with their sizes and scale), front, minimize, maximize, restore, close (as its close button: it may ask to save first), move (x, y: where its top-left corner goes), resize (width, height), left or right (the left or right half of its screen, to put two side by side). screen: the screen it goes to (1 is the main one) for move, maximize, left and right. Places and sizes are in the desktop's own units, as list tells them. window: words of its title or program; without it, the window of the last look. Answers where it is now, then what changed and a picture of it.",
        inputSchema: AgentToolValidation.objectSchema({
          do: { type: "string", enum: [...ScreenWindowTool.ACTIONS] },
          window: { type: "string" },
          x: { type: "integer" },
          y: { type: "integer" },
          width: { type: "integer", minimum: 1 },
          height: { type: "integer", minimum: 1 },
          screen: { type: "integer", minimum: 1 },
        }, ["do"]),
        validateFields: (input) =>
          typeof input["do"] === "string" && (ScreenWindowTool.ACTIONS as readonly string[]).includes(input["do"]) ? null : `do: one of ${ScreenWindowTool.ACTIONS.join(", ")}`,
      }),
      async (input) => {
        const action = String(input["do"]);
        const window = typeof input["window"] === "string" && input["window"].trim().length > 0 ? input["window"] : session.window;
        const numbers = Object.fromEntries(["x", "y", "width", "height", "screen"].filter((key) => typeof input[key] === "number").map((key) => [key, Number(input[key])]));
        const done = await port.desktopWindow({ action, ...(window === null ? {} : { window }), ...numbers });

        if (action === "list") {
          return { ok: true, summary: done.done };
        }

        // A closed or minimized window leaves the one in front.
        session.follow(action === "minimize" ? null : (done.window?.handle ?? null));

        return session.answer(`${done.done}.`);
      },
    );
  }
}
