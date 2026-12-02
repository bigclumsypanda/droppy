import type { DesktopPort } from "@/Application/Ports/Interfaces/DesktopPort";

import { ToolSwitchAdvice } from "../../Models/ToolSwitchAdvice";
import { DesktopWait } from "./DesktopWait";
import { ScreenWaitTool } from "./ScreenWaitTool";

/**
 * So a small model does in one step what would take it three. Steps run in order with a short pause and stop at the
 * first that fails.
 */
export class DesktopSteps
{
  /** Long enough for a menu to open or a tool to be picked before the next step. */
  private static readonly PAUSE_MS = 220;
  static readonly MAX = 12;

  static readonly SCHEMA = {
    type: "array",
    minItems: 1,
    maxItems: DesktopSteps.MAX,
    description:
      'Several things in a row instead of one (pick a tool, a color, then drag): each step is what one screen_act (n or name, do, text, with), screen_point (x, y, do, toX, toY, amount, zoomed, with) or screen_keys (keys, text, via, layout) call takes, or wait: what one screen_wait takes, e.g. [{"n": 27}, {"n": 19}, {"x": 400, "y": 300, "do": "drag", "toX": 520, "toY": 380}] or [{"n": 4, "do": "set", "text": "Ann"}, {"n": 5, "do": "set", "text": "Lee"}, {"name": "Save"}, {"wait": {"text": "Saved"}}]. They stop at the first that fails.',
    items: {
      type: "object",
      additionalProperties: false,
      properties: {
        n: { type: "integer", minimum: 1 },
        name: { type: "string" },
        do: { type: "string" },
        text: { type: "string" },
        keys: { type: "string" },
        via: { type: "string", enum: ["keys", "paste"] },
        layout: { type: "string" },
        x: { type: "number" },
        zoomed: { type: "boolean" },
        y: { type: "number" },
        toX: { type: "number" },
        toY: { type: "number" },
        amount: { type: "integer" },
        with: { type: "string", enum: ["ctrl", "shift", "ctrl+shift", "alt", "cmd"] },
        wait: { type: "object", additionalProperties: false, properties: ScreenWaitTool.SCHEMA },
      },
    },
  } as const;

  /** Null when they can run. */
  static check(steps: unknown): string | null
  {
    if (!Array.isArray(steps) || steps.length === 0 || steps.length > DesktopSteps.MAX) {
      return `steps: 1 to ${DesktopSteps.MAX} steps`;
    }

    const wrong = steps.findIndex((step) => DesktopSteps.kind(step) === null);

    return wrong === -1 ? null : `step ${wrong + 1} needs n or name, x and y, keys, text or layout, or wait`;
  }

  /** A step of a tool the user switched off is refused. */
  private static readonly TOOL_OF = { act: "screen_act", point: "screen_point", keys: "screen_keys", wait: "screen_wait" } as const;

  /**
   * A failed step is said first, so the steps are not taken as done (the picture after them still comes). Stopped or
   * interrupted, the step under way finishes (a press is not half done) and the rest are not done.
   */
  static async run(
    port: DesktopPort,
    steps: readonly Readonly<Record<string, unknown>>[],
    isDisabled: (name: string) => boolean = () => false,
    signal?: AbortSignal,
    window: string | null = null,
  ): Promise<string>
  {
    const done: string[] = [];

    for (const [index, step] of steps.entries()) {
      if (index > 0) {
        await new Promise((resolve) => setTimeout(resolve, DesktopSteps.PAUSE_MS));
      }

      if (signal?.aborted === true) {
        return `NOT DONE: the turn was stopped after step ${index} of ${steps.length}; the steps after it were not done.\n${done.join("\n")}`;
      }

      try {
        const kind = DesktopSteps.kind(step);

        if (kind !== null && isDisabled(DesktopSteps.TOOL_OF[kind])) {
          throw new Error(ToolSwitchAdvice.refusal(DesktopSteps.TOOL_OF[kind], isDisabled));
        }

        done.push(`${index + 1}. ${await DesktopSteps.one(port, step, window, signal)}`);
      } catch (error) {
        const why = error instanceof Error ? error.message : String(error);
        done.push(`${index + 1}. failed: ${why}; the steps after it were not done`);

        return `NOT DONE: the steps stopped at step ${index + 1} of ${steps.length} (${why}). Look at the picture before going on.\n${done.join("\n")}`;
      }
    }

    return done.join("\n");
  }

  private static async one(port: DesktopPort, step: Readonly<Record<string, unknown>>, window: string | null, signal?: AbortSignal): Promise<string>
  {
    const action = typeof step["do"] === "string" ? step["do"] : null;
    const text = typeof step["text"] === "string" ? { text: step["text"] } : {};
    const held = typeof step["with"] === "string" ? { with: step["with"] } : {};

    switch (DesktopSteps.kind(step)) {
      case "wait": {
        const waited = await DesktopWait.until(port, ScreenWaitTool.ask(step["wait"] as Readonly<Record<string, unknown>>), window, signal);

        if (!waited.met) {
          throw new Error(waited.said);
        }

        return waited.said;
      }

      case "point": {
        const extra = Object.fromEntries(["toX", "toY", "amount"].filter((key) => typeof step[key] === "number").map((key) => [key, Number(step[key])]));

        const zoomed = step["zoomed"] === true ? { zoomed: true } : {};

        return port.desktopPointer({ x: Number(step["x"]), y: Number(step["y"]), action: action ?? "click", ...extra, ...zoomed, ...held });
      }

      case "act":
        return port.desktopAct({ ...(typeof step["n"] === "number" ? { number: step["n"] } : { name: String(step["name"]) }), action: action ?? "click", ...text, ...held });
      default:
        return port.desktopKeys({
          ...(typeof step["keys"] === "string" ? { keys: step["keys"] } : {}),
          ...text,
          ...(step["via"] === "paste" ? { via: "paste" as const } : {}),
          ...(typeof step["layout"] === "string" ? { layout: step["layout"] } : {}),
        });
    }
  }

  private static kind(step: unknown): "act" | "point" | "keys" | "wait" | null
  {
    if (typeof step !== "object" || step === null) {
      return null;
    }

    const fields = step as Readonly<Record<string, unknown>>;
    const wait = fields["wait"];

    if (typeof wait === "object" && wait !== null) {
      const asked = wait as Readonly<Record<string, unknown>>;

      return typeof asked["text"] === "string" || typeof asked["window"] === "string" ? "wait" : null;
    }

    if (typeof fields["n"] === "number" || (typeof fields["name"] === "string" && fields["name"].trim().length > 0)) {
      return "act";
    }

    if (typeof fields["x"] === "number" && typeof fields["y"] === "number") {
      return "point";
    }

    return typeof fields["keys"] === "string" || typeof fields["text"] === "string" || typeof fields["layout"] === "string" ? "keys" : null;
  }
}
