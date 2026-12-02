import type { DesktopPort } from "@/Application/Ports/Interfaces/DesktopPort";

import type { DroppyBoundTool } from "../../Interfaces/DroppyBoundTool";
import { AgentToolValidation } from "../AgentToolValidation";
import { DesktopToolBinding } from "./DesktopToolBinding";

/** Only for what moves; its pixels are not the pointer's. */
export class ScreenFramesTool
{
  static create(port: DesktopPort, window: () => string | null): DroppyBoundTool
  {
    return DesktopToolBinding.bind(
      port,
      AgentToolValidation.defineReadTool({
        name: "screen_frames",
        description:
          "See motion: frames of a window (the last looked at, or window) taken one after another and put on one picture, numbered left to right, top to bottom, with when each was taken. Only for what moves and one picture cannot tell (a game in play, a video, an animation). count: how many frames (6 if not given); every: milliseconds between them (200 if not given). Its pixels are not for screen_point.",
        inputSchema: AgentToolValidation.objectSchema({ window: { type: "string" }, count: { type: "integer", minimum: 2 }, every: { type: "integer", minimum: 0 } }, []),
        validateFields: () => null,
      }),
      async (input) => {
        const named = typeof input["window"] === "string" ? input["window"] : window();

        const sheet = await port.desktopFrames({
          ...(named === null ? {} : { window: named }),
          ...(typeof input["count"] === "number" ? { count: input["count"] } : {}),
          ...(typeof input["every"] === "number" ? { everyMs: input["every"] } : {}),
        });

        return {
          ok: true,
          summary: `Frames 1–${sheet.times.length}, ${sheet.columns} across, taken at ${sheet.times.join(", ")} ms (picture ${sheet.width}×${sheet.height})${
            sheet.skipped > 0 ? `; ${sheet.skipped} more were the same as the frame before them and left out` : ""
          }.`,
          data: { image: { mediaType: "image/jpeg", dataBase64: sheet.data } },
        };
      },
    );
  }
}
