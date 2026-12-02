import type { FrameMenuRequest } from "./Interfaces/FrameMenuRequest";

/**
 * The frame's document runs apart from Droppy's (an opaque origin), so a right click would open the webview's own menu:
 * the probe reports it instead. A document that handles the right click itself keeps it.
 */
export class FrameMenuProbe
{
  static readonly MESSAGE_KEY = "vtFrameMenu";

  static inject(html: string): string
  {
    const probe =
      `<script>addEventListener("contextmenu",(e)=>{if(e.defaultPrevented)return;e.preventDefault();parent.postMessage({${FrameMenuProbe.MESSAGE_KEY}:{x:e.clientX,y:e.clientY,picked:String(getSelection()),whole:document.body?document.body.innerText:""}},"*");})</script>`;

    const end = html.toLowerCase().lastIndexOf("</body>");

    return end < 0 ? `${html}${probe}` : `${html.slice(0, end)}${probe}${html.slice(end)}`;
  }

  static read(data: unknown): FrameMenuRequest | null
  {
    if (typeof data !== "object" || data === null) {
      return null;
    }

    const request = (data as Record<string, unknown>)[FrameMenuProbe.MESSAGE_KEY];

    if (typeof request !== "object" || request === null) {
      return null;
    }

    const { x, y, picked, whole } = request as Record<string, unknown>;

    if (typeof x !== "number" || typeof y !== "number" || !Number.isFinite(x) || !Number.isFinite(y) || typeof picked !== "string" || typeof whole !== "string") {
      return null;
    }

    return { x, y, picked, whole: whole.trim().length === 0 ? null : whole.trim() };
  }
}
