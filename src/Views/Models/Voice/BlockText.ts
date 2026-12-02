import type { CopyableText } from "./Interfaces/CopyableText";

export class BlockText
{
  static readonly NONE: CopyableText = { picked: "", whole: null };

  /** `whole`: a text block's own source, null for a picture; else the text it shows. */
  static of(block: HTMLElement, whole?: string | null): CopyableText
  {
    return { picked: BlockText.picked(block), whole: whole === undefined ? BlockText.shown(block) : BlockText.filled(whole) };
  }

  /** The header's kind and detail are left out. */
  static card(card: HTMLElement, heading: string | null): string | null
  {
    const shown = Array.from(card.children)
      .filter((child): child is HTMLElement => child instanceof HTMLElement && child.tagName !== "HEADER")
      .map((child) => BlockText.shown(child) ?? "");

    return BlockText.filled([heading ?? "", ...shown].map((part) => part.trim()).filter((part) => part.length > 0).join("\n\n"));
  }

  static picked(block: HTMLElement): string
  {
    const selection = block.ownerDocument.getSelection();

    if (selection === null || selection.isCollapsed || selection.rangeCount === 0) {
      return "";
    }

    return selection.getRangeAt(0).intersectsNode(block) ? selection.toString() : "";
  }

  /** `innerText`; a document without layout gives its text content. */
  private static shown(block: HTMLElement): string | null
  {
    const text: string | undefined = block.innerText;

    return BlockText.filled(text ?? block.textContent);
  }

  private static filled(text: string | null): string | null
  {
    return text === null || text.trim().length === 0 ? null : text.trim();
  }
}
