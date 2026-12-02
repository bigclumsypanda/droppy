import { afterEach, describe, expect, it } from "vitest";

import { BlockText } from "@/Views/Models/Voice/BlockText";

function card(html: string): HTMLElement
{
  const element = document.createElement("section");

  element.innerHTML = html;
  document.body.append(element);

  return element;
}

function select(node: Node): void
{
  const range = document.createRange();

  range.selectNodeContents(node);
  document.getSelection()?.removeAllRanges();
  document.getSelection()?.addRange(range);
}

describe("BlockText", () => {
  afterEach(() => {
    document.getSelection()?.removeAllRanges();
    document.body.replaceChildren();
  });

  it("copies the selection only where it reaches into the block", () => {
    const inside = card("<p>Hello, world</p>");
    const outside = card("<p>elsewhere</p>");

    select(inside.querySelector("p") ?? inside);

    expect(BlockText.picked(inside)).toBe("Hello, world");
    expect(BlockText.picked(outside)).toBe("");
  });

  it("copies a block's own text when it has one, nothing for a picture", () => {
    const block = card("<p>rendered</p>");

    expect(BlockText.of(block, "# Source\n\nwith **markdown**").whole).toBe("# Source\n\nwith **markdown**");
    expect(BlockText.of(block, null).whole).toBeNull();
    expect(BlockText.of(block).whole).toBe("rendered");
    expect(BlockText.of(card("  ")).whole).toBeNull();
  });

  it("copies a card's heading and what it shows, not its header's kind and detail", () => {
    const shown = card("<header><span>Markdown</span><h3>Title</h3><span>3 questions</span></header><div>First</div><div>Second</div>");

    expect(BlockText.card(shown, "Title")).toBe("Title\n\nFirst\n\nSecond");
    expect(BlockText.card(card("<header>Kind</header>"), null)).toBeNull();
  });
});
