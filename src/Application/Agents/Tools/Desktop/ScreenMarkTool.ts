import type { DesktopMark } from "@/Application/Ports/Interfaces/DesktopMark";
import type { DesktopPort } from "@/Application/Ports/Interfaces/DesktopPort";

import type { DroppyBoundTool } from "../../Interfaces/DroppyBoundTool";
import { AgentToolValidation } from "../AgentToolValidation";
import { DesktopToolBinding } from "./DesktopToolBinding";

/**
 * Marks are drawn on the see-through glow (kept out of screen captures) without moving the mouse; they stay while the
 * user looks, and the agent's next action on the screen wipes them.
 */
export class ScreenMarkTool
{
  private static readonly SHAPES = ["box", "ellipse", "arrow", "number", "label"] as const;
  private static readonly COLORS = ["red", "yellow", "green", "blue"] as const;

  static create(port: DesktopPort): DroppyBoundTool
  {
    return DesktopToolBinding.bind(
      port,
      AgentToolValidation.defineTool({
        name: "screen_mark",
        description:
          "Draw on the user's screen to show and explain something, without moving the mouse or pressing anything (when asked where something is or how something is done, or to point out a few things at once). marks: each a shape: box (a rectangle around something; fill: true shades it) or ellipse (x, y, width, height), arrow (from x, y to toX, toY), number (a numbered bubble at x, y showing number: steps 1, 2, 3) or label (a few words, text, at x, y). Coordinates are pixels of the last picture (zoomed: true for the last close-up); or give n, a thing's number from screen_look, and the box, ellipse or number goes around it, an arrow points at it (from x, y), a label goes beside it. color: red (default), yellow, green or blue. They stay while the user looks (at least 6 seconds, until 5 seconds after the user moves the mouse) or until your next action on the screen; marks: [] wipes them. Say what they show as you draw them.",
        inputSchema: AgentToolValidation.objectSchema({
          marks: {
            type: "array",
            maxItems: 12,
            items: {
              type: "object",
              properties: {
                shape: { type: "string", enum: [...ScreenMarkTool.SHAPES] },
                x: { type: "number" },
                y: { type: "number" },
                width: { type: "number" },
                height: { type: "number" },
                toX: { type: "number" },
                toY: { type: "number" },
                n: { type: "integer", minimum: 1 },
                number: { type: "integer", minimum: 1 },
                text: { type: "string" },
                color: { type: "string", enum: [...ScreenMarkTool.COLORS] },
                fill: { type: "boolean" },
                zoomed: { type: "boolean" },
              },
              required: ["shape"],
            },
          },
        }, ["marks"]),
        validateFields: (input) => (Array.isArray(input["marks"]) ? null : "marks must be a list (an empty one wipes the marks)"),
      }),
      async (input) => {
        const marks = (input["marks"] as readonly Readonly<Record<string, unknown>>[]).map((mark) => ScreenMarkTool.mark(mark));
        const done = await port.desktopMark({ marks });

        return { ok: true, summary: `${done}.` };
      },
    );
  }

  /** Only the fields the native side takes. */
  private static mark(mark: Readonly<Record<string, unknown>>): DesktopMark
  {
    const numbers = Object.fromEntries(["x", "y", "width", "height", "toX", "toY", "n", "number"].filter((key) => typeof mark[key] === "number").map((key) => [key, Number(mark[key])]));
    const shape = ScreenMarkTool.SHAPES.find((known) => known === mark["shape"]) ?? "box";
    const color = ScreenMarkTool.COLORS.find((known) => known === mark["color"]);

    return {
      shape,
      ...numbers,
      ...(typeof mark["text"] === "string" ? { text: mark["text"] } : {}),
      ...(color === undefined ? {} : { color }),
      ...(mark["fill"] === true ? { fill: true } : {}),
      ...(mark["zoomed"] === true ? { zoomed: true } : {}),
    };
  }
}
