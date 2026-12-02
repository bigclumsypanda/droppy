import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { useEffect } from "react";

import type { ComposerMentionSpacer } from "@/Views/Models/Chat/Mentions/ComposerMentionSpacer";

export function ComposerMentionSpacerPlugin({ spacer }: { readonly spacer: ComposerMentionSpacer })
{
  const [editor] = useLexicalComposerContext();

  useEffect(() => spacer.attach(editor), [editor, spacer]);

  return null;
}
