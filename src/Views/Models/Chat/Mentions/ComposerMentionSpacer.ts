import { $getSelection, $isElementNode, $isRangeSelection, $isTextNode, type LexicalEditor, type LexicalNode } from "lexical";

/**
 * The composer's own inserts already end with a space; this covers a pick from the `@` list, which only moves the caret
 * past the chip.
 */
export class ComposerMentionSpacer
{
  private static readonly whitespace = /\s/u;
  private editor: LexicalEditor | null = null;

  attach(editor: LexicalEditor): () => void
  {
    this.editor = editor;

    return () => {
      if (this.editor === editor) {
        this.editor = null;
      }
    };
  }

  /** Called once the picked mention is in place and the caret sits right after it. */
  afterPick(): void
  {
    this.editor?.update(() => {
      const selection = $getSelection();

      if (!$isRangeSelection(selection) || !selection.isCollapsed()) {
        return;
      }

      if (!ComposerMentionSpacer.whitespace.test(ComposerMentionSpacer.nextCharacter(selection.anchor.getNode(), selection.anchor.offset))) {
        selection.insertText(" ");
      }
    }, { tag: "history-merge", discrete: true });
  }

  private static nextCharacter(node: LexicalNode, offset: number): string
  {
    if ($isTextNode(node)) {
      return node.getTextContent().charAt(offset);
    }

    if ($isElementNode(node)) {
      return node.getChildAtIndex(offset)?.getTextContent().charAt(0) ?? "";
    }

    return "";
  }
}
