import { $createParagraphNode, $createTextNode, $getRoot, createEditor, type LexicalEditor } from "lexical";
import { describe, expect, it } from "vitest";

import { ComposerMentionSpacer } from "@/Views/Models/Chat/Mentions/ComposerMentionSpacer";

function editorWith(text: string, caret: number): LexicalEditor
{
  const editor = createEditor({
    onError: (error) => {
      throw error;
    },
  });

  editor.update(() => {
    const node = $createTextNode(text);
    $getRoot().append($createParagraphNode().append(node));
    node.select(caret, caret);
  }, { discrete: true });

  return editor;
}

function textOf(editor: LexicalEditor): string
{
  return editor.getEditorState().read(() => $getRoot().getTextContent());
}

describe("ComposerMentionSpacer", () => {
  it("puts a space after a picked mention, and none where one already follows", () => {
    const spacer = new ComposerMentionSpacer();
    const atEnd = editorWith("draw @Frame", 11);
    const beforeSpace = editorWith("draw @Frame now", 11);

    spacer.attach(atEnd);
    spacer.afterPick();
    spacer.attach(beforeSpace);
    spacer.afterPick();

    expect(textOf(atEnd)).toBe("draw @Frame ");
    expect(textOf(beforeSpace)).toBe("draw @Frame now");
  });
});
