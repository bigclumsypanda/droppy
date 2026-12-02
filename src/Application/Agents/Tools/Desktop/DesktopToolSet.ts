import type { DesktopPort } from "@/Application/Ports/Interfaces/DesktopPort";

import type { DroppyBoundTool } from "../../Interfaces/DroppyBoundTool";
import type { DroppyToolHandlerContext } from "../../Interfaces/DroppyToolHandlerContext";
import type { DroppyToolOutcome } from "../../Types/DroppyToolOutcome";
import { AgentToolValidation } from "../AgentToolValidation";
import { DesktopSession } from "./DesktopSession";
import { DesktopShotLines } from "./DesktopShotLines";
import { DesktopSteps } from "./DesktopSteps";
import { DesktopToolBinding } from "./DesktopToolBinding";
import { OpenAppTool } from "./OpenAppTool";
import { ScreenFramesTool } from "./ScreenFramesTool";
import { ScreenMarkTool } from "./ScreenMarkTool";
import { ScreenWaitTool } from "./ScreenWaitTool";
import { ScreenWindowTool } from "./ScreenWindowTool";

/**
 * Cheap enough for a small model: a window is read as numbered lines and acted on by number, and every action answers
 * with what changed and a picture once the window settled, so no extra look is needed.
 */
export class DesktopToolSet
{
  private static readonly OTHER_WINDOWS = 8;

  /** For picking several things of a list. */
  static readonly WITH = { type: "string", enum: ["ctrl", "shift", "ctrl+shift", "alt", "cmd"] } as const;

  private readonly port: DesktopPort;
  private readonly session: DesktopSession;

  constructor(port: DesktopPort)
  {
    this.port = port;
    this.session = new DesktopSession(port);
  }

  create(): readonly DroppyBoundTool[]
  {
    return [
      this.look(),
      this.act(),
      this.keys(),
      this.shot(),
      this.point(),
      ScreenFramesTool.create(this.port, () => this.session.window),
      ScreenMarkTool.create(this.port),
      ScreenWindowTool.create(this.port, this.session),
      ScreenWaitTool.create(this.port, this.session),
      OpenAppTool.create(this.port, this.session),
    ];
  }

  private look(): DroppyBoundTool
  {
    return this.bind(
      AgentToolValidation.defineReadTool({
        name: "screen_look",
        description:
          'Read a window of the user\'s computer as numbered lines of its buttons, fields, menus and text (#7 button "Save"), its open menus and popups first, and list the other open windows; its second line is the keyboard layout of the window and the installed ones. A thing keeps its number while the window lives and the thing stays where it is (after a scroll, look again). window: words of its title or program ("blender", "chrome"); without it, the window in front. front: bring that window to the front. find narrows to lines with those words.',
        inputSchema: AgentToolValidation.objectSchema({ window: { type: "string" }, find: { type: "string" }, front: { type: "boolean" } }, []),
        validateFields: () => null,
      }),
      async (input) => {
        if (input["front"] === true && typeof input["window"] === "string") {
          await this.port.desktopFocus(input["window"]);
        }

        const answer = await this.port.desktopLook({ ...DesktopToolSet.text(input, "window"), ...DesktopToolSet.text(input, "find") });
        const others = answer.windows.filter((window) => window.handle !== answer.look.window.handle).slice(0, DesktopToolSet.OTHER_WINDOWS);

        this.session.follow(answer.look.window.handle);

        if (input["find"] === undefined) {
          this.session.saw(answer.look.window.handle, answer.look.text);
        }

        const listed = others.map((window) => `"${window.title}" (${window.app}${window.minimized ? ", not on screen" : ""})`).join("; ");

        const inFront = answer.windows[0] === undefined || answer.windows[0].handle === answer.look.window.handle;
        const covered = inFront ? "" : "\nNot in front: another window is over it. Actions bring it forward first; front: true does it now.";

        return { ok: true, summary: `${answer.look.text}${covered}${others.length > 0 ? `\nOther windows: ${listed}` : ""}` };
      },
    );
  }

  private act(): DroppyBoundTool
  {
    return this.bind(
      AgentToolValidation.defineTool({
        name: "screen_act",
        description:
          'Use a thing of the window in front of the user: n (its number in screen_look) or name (its words, or a menu path "View > Show > Hidden items", clicked item by item). do: click (default), double, right, hover, focus, set (replace a field\'s text with text), type (click, then type text), toggle, expand, collapse, select, point (show the user where it is: the pointer goes there and it lights up; nothing is pressed). with: keys held through a click, "ctrl" to add one more thing of a list (or a file) to the ones picked, "shift" for all from the last picked to it. steps: several things in a row in one call when you know them all (fill several fields with do: set). Answers with what changed and a picture of the window after it.',
        inputSchema: AgentToolValidation.objectSchema({
          n: { type: "integer", minimum: 1 },
          name: { type: "string" },
          do: { type: "string", enum: ["click", "double", "right", "hover", "focus", "set", "type", "toggle", "expand", "collapse", "select", "point"] },
          text: { type: "string" },
          with: DesktopToolSet.WITH,
          steps: DesktopSteps.SCHEMA,
        }, []),
        validateFields: (input) => {
          if (input["steps"] !== undefined) {
            return DesktopSteps.check(input["steps"]);
          }

          return typeof input["n"] === "number" || (typeof input["name"] === "string" && input["name"].trim().length > 0) ? null : "give n (a number from screen_look) or name (its words), or steps";
        },
      }),
      async (input, context) => {
        if (Array.isArray(input["steps"])) {
          return this.session.answer(await DesktopSteps.run(this.port, input["steps"] as readonly Readonly<Record<string, unknown>>[], context.isDisabled, context.signal, this.session.window));
        }

        const target = typeof input["n"] === "number" ? { number: input["n"] } : { name: String(input["name"]) };

        const done = await this.port.desktopAct({
          ...target,
          action: typeof input["do"] === "string" ? input["do"] : "click",
          ...DesktopToolSet.text(input, "text"),
          ...DesktopToolSet.text(input, "with"),
        });

        return this.session.answer(`${done}.`, JSON.stringify(input));
      },
    );
  }

  private keys(): DroppyBoundTool
  {
    return this.bind(
      AgentToolValidation.defineTool({
        name: "screen_keys",
        description:
          'Press keys in the window of the last screen_look: keys are chords apart by spaces ("ctrl+s", "alt+f4", "f3", "ctrl+shift+n tab enter"), pressed before text; on macOS shortcuts take cmd ("cmd+s", "cmd+q", "cmd+shift+n") and alt is Option. text is typed as it is, as key presses (a line break is Enter), right whatever keyboard layout the window has: a character its layout lacks is typed on another installed one for a moment, and a window that does not tell its layout (a console) gets the text pasted line by line. via "paste" pastes it through the clipboard instead (a long text, or when typed text did not arrive). layout ("en", "uk", "ru-RU", one screen_look lists as installed) switches the keyboard layout of the window first and leaves it so. Answers with which window got it, what changed and a picture of the window after it.',
        inputSchema: AgentToolValidation.objectSchema({ keys: { type: "string" }, text: { type: "string" }, via: { type: "string", enum: ["keys", "paste"] }, layout: { type: "string" } }, []),
        validateFields: (input) => input["keys"] === undefined && input["text"] === undefined && input["layout"] === undefined ? "give keys, text or layout" : null,
      }),
      async (input) => {
        const via = input["via"] === "paste" ? { via: "paste" as const } : {};
        const done = await this.port.desktopKeys({ ...DesktopToolSet.text(input, "keys"), ...DesktopToolSet.text(input, "text"), ...DesktopToolSet.text(input, "layout"), ...via });

        return this.session.answer(`${done}.`, JSON.stringify(input));
      },
    );
  }

  private shot(): DroppyBoundTool
  {
    return this.bind(
      AgentToolValidation.defineReadTool({
        name: "screen_shot",
        description:
          "See a picture of a window (the last looked at, or window) with the numbers of screen_look drawn on its controls; screen_point takes this picture's pixels. Only when the numbered lines and the picture your last action answered with are not enough (a drawing, a canvas, a game). numbers: false for a clean picture, best for aiming at pixels, when the numbers hide what you aim at; the pictures after your actions stay clean until you ask for numbers again (after screen_point they are always clean). zoom: [left, top, right, bottom] in the last picture's pixels sees that part up close, enlarged (small text, overlapping cards, a small target); screen_point with zoomed: true then aims in the close-up's own pixels, more precisely.",
        inputSchema: AgentToolValidation.objectSchema({
          window: { type: "string" },
          numbers: { type: "boolean" },
          zoom: { type: "array", items: { type: "number" }, minItems: 4, maxItems: 4 },
        }, []),
        validateFields: () => null,
      }),
      async (input) => {
        const zoom = input["zoom"];

        if (Array.isArray(zoom) && zoom.length === 4) {
          const region = zoom.map(Number) as [number, number, number, number];
          const close = await this.port.desktopShot({ region });

          return { ok: true, summary: DesktopShotLines.closeUp(region, close), data: { image: { mediaType: "image/jpeg", dataBase64: close.data } } };
        }

        const window = typeof input["window"] === "string" ? input["window"] : this.session.window;
        const shot = await this.port.desktopShot({ ...(window === null ? {} : { window }), numbered: input["numbers"] !== false });

        // A window named by words was brought to the front: the next actions answer about the window in front, not the last
        // look's, nor a name taken for its handle.
        if (typeof input["window"] === "string") {
          this.session.follow(null);
        }

        return { ok: true, summary: DesktopShotLines.picture(shot), data: { image: { mediaType: "image/jpeg", dataBase64: shot.data } } };
      },
    );
  }

  private point(): DroppyBoundTool
  {
    return this.bind(
      AgentToolValidation.defineTool({
        name: "screen_point",
        description:
          "Use the mouse at a pixel of the last picture (a screen_shot, or the picture an action answered with), for what has no number: hover (the pointer goes there and waits, nothing pressed: see the highlight or tooltip and what is under it before you click), click (default), double, right, scroll (amount notches, + down), sideways (scroll across, + right), drag (to toX, toY). with: keys held through the click or drag (ctrl adds to what is picked, shift picks a range). zoomed: true takes x, y (and toX, toY) in the last close-up's pixels (screen_shot zoom) instead: aim there at small or overlapping targets, at an uncovered edge. Answers with what changed and a clean picture after it, a ring where it acted and where the pointer is now; check it before the next try.",
        inputSchema: AgentToolValidation.objectSchema({
          x: { type: "number" },
          y: { type: "number" },
          do: { type: "string", enum: ["hover", "move", "click", "double", "right", "scroll", "sideways", "drag"] },
          toX: { type: "number" },
          toY: { type: "number" },
          amount: { type: "integer" },
          zoomed: { type: "boolean" },
          with: DesktopToolSet.WITH,
        }, ["x", "y"]),
        validateFields: (input) => typeof input["x"] === "number" && typeof input["y"] === "number" ? null : "x and y must be numbers",
      }),
      async (input) => {
        const extra = Object.fromEntries(["toX", "toY", "amount"].filter((key) => typeof input[key] === "number").map((key) => [key, Number(input[key])]));
        const zoomed = input["zoomed"] === true ? { zoomed: true } : {};
        const action = typeof input["do"] === "string" ? input["do"] : "click";
        const done = await this.port.desktopPointer({ x: Number(input["x"]), y: Number(input["y"]), action, ...extra, ...zoomed, ...DesktopToolSet.text(input, "with") });

        return this.session.answer(`${done}.`, JSON.stringify(input));
      },
    );
  }

  private bind(definition: Omit<DroppyBoundTool, "handle">, run: (input: Readonly<Record<string, unknown>>, context: DroppyToolHandlerContext) => Promise<DroppyToolOutcome>): DroppyBoundTool
  {
    return DesktopToolBinding.bind(this.port, definition, run);
  }

  private static text(input: Readonly<Record<string, unknown>>, key: string): Readonly<Record<string, string>>
  {
    const value = input[key];

    return typeof value === "string" && value.trim().length > 0 ? { [key]: value } : {};
  }
}
