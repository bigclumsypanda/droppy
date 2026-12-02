/**
 * The frame never scrolls inside. Growth is bounded, so a document whose height follows its frame (100 % plus a
 * margin) cannot push it on forever.
 */
export class FrameHeightProbe
{
  static readonly MESSAGE_KEY = "vtFrameHeight";

  /** A margin, not content: below this the frame keeps its size. */
  static readonly SLACK_PX = 48;

  /** How close two overshoots are to count as the document following its frame, in px. */
  static readonly FOLLOW_TOLERANCE_PX = 6;

  static readonly MAX_GROWTHS = 3;

  static readonly MAX_HEIGHT_PX = 1600;

  static inject(html: string): string
  {
    const probe =
      `<style>html,body{overflow:hidden!important}</style><script>(()=>{const post=()=>parent.postMessage({${FrameHeightProbe.MESSAGE_KEY}:Math.ceil(Math.max(document.documentElement.scrollHeight,document.body?document.body.scrollHeight:0))},"*");new ResizeObserver(post).observe(document.documentElement);addEventListener("load",post);setTimeout(post,400);})()</script>`;

    const end = html.toLowerCase().lastIndexOf("</body>");

    return end < 0 ? `${html}${probe}` : `${html.slice(0, end)}${probe}${html.slice(end)}`;
  }

  static read(data: unknown): number | null
  {
    if (typeof data !== "object" || data === null) {
      return null;
    }

    const height = (data as Record<string, unknown>)[FrameHeightProbe.MESSAGE_KEY];

    return typeof height === "number" && Number.isFinite(height) && height > 0 ? height : null;
  }

  /**
   * Asking for the same overshoot again after growing (`lastOvershoot`) means the document follows its frame, and the
   * frame stays.
   */
  static next(current: number, reported: number, growths: number, lastOvershoot: number | null): number | null
  {
    const overshoot = reported - current;
    const following = lastOvershoot !== null && Math.abs(overshoot - lastOvershoot) <= FrameHeightProbe.FOLLOW_TOLERANCE_PX;

    if (growths >= FrameHeightProbe.MAX_GROWTHS || overshoot <= FrameHeightProbe.SLACK_PX || following) {
      return null;
    }

    return Math.min(reported, FrameHeightProbe.MAX_HEIGHT_PX);
  }
}
