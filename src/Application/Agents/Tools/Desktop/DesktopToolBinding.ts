import type { DesktopPort } from "@/Application/Ports/Interfaces/DesktopPort";

import { CONTROL_TOOL_NAMES } from "../../Config/ToolLaneConfig";
import type { DroppyBoundTool } from "../../Interfaces/DroppyBoundTool";
import type { DroppyToolHandlerContext } from "../../Interfaces/DroppyToolHandlerContext";
import type { DroppyToolOutcome } from "../../Types/DroppyToolOutcome";

/**
 * Only for the conversation still on screen; the glow and label only once a tool takes the mouse or keys; a failure is
 * told back as the tool's error.
 */
export class DesktopToolBinding
{
  static bind(
    port: DesktopPort,
    definition: Omit<DroppyBoundTool, "handle">,
    run: (input: Readonly<Record<string, unknown>>, context: DroppyToolHandlerContext) => Promise<DroppyToolOutcome>,
  ): DroppyBoundTool
  {
    return {
      ...definition,
      handle: async (input, context) => {
        if (!context.isCurrent()) {
          return { ok: false, error: "the conversation moved on; nothing was done" };
        }

        try {
          // Idempotent after the first touch of a turn.
          await port.desktopBeginControl(CONTROL_TOOL_NAMES.has(definition.name));

          return await run(input, context);
        } catch (error) {
          return { ok: false, error: error instanceof Error ? error.message : String(error) };
        }
      },
    };
  }
}
