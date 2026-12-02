import { memo } from "react";
import Markdown, { type Components } from "react-markdown";
import rehypeKatex from "rehype-katex";
import remarkMath from "remark-math";
import "katex/dist/katex.min.css";

import { MathDelimiters } from "@/Views/Models/Chat/Markdown/MathDelimiters";

const REMARK_PLUGINS = [remarkMath];
const REHYPE_PLUGINS = [rehypeKatex];

/** A heading or a label is not clicked through: a link is only its words. */
const COMPONENTS: Components = {
  p: ({ children }) => <>{children}</>,
  a: ({ children }) => <span>{children}</span>,
};

/** Built as React elements, so raw HTML stays text. */
export const InlineMarkdown = memo(function InlineMarkdown({ text }: { readonly text: string }) {
  return (
    <Markdown remarkPlugins={REMARK_PLUGINS} rehypePlugins={REHYPE_PLUGINS} components={COMPONENTS}>
      {MathDelimiters.normalize(text)}
    </Markdown>
  );
});
