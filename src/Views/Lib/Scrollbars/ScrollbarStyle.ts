/**
 * Styling `::-webkit-scrollbar` makes WebKit swap its overlay bars for classic ones that reserve 16 px; WebView2 has no
 * overlay bars. So the engine is measured once before any custom style: one that keeps a scrolling box's full width
 * keeps its native bar, and only one that reserves the space gets the thin themed bar (`html[data-scrollbars="thin"]`).
 */
export class ScrollbarStyle
{
  static apply(document: Document): void
  {
    const reservesSpace = ScrollbarStyle.reservesSpace(document);

    document.documentElement.dataset.scrollbars = reservesSpace ? "thin" : "overlay";
  }

  private static reservesSpace(document: Document): boolean
  {
    const probe = document.createElement("div");

    probe.style.cssText = "position:absolute;top:-9999px;left:-9999px;width:100px;height:100px;overflow:scroll;visibility:hidden";
    document.body.append(probe);

    const reserved = probe.offsetWidth - probe.clientWidth > 0;

    probe.remove();

    return reserved;
  }
}
