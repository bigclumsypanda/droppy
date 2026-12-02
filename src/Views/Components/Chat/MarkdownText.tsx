import { memo, useMemo } from "react";
import Markdown, { type Components } from "react-markdown";
import rehypeKatex from "rehype-katex";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import "katex/dist/katex.min.css";

import { cn } from "@/Views/Lib/Cn/cn";
import { MarkdownBlockSplitter } from "@/Views/Models/Chat/Markdown/MarkdownBlockSplitter";
import { MathDelimiters } from "@/Views/Models/Chat/Markdown/MathDelimiters";

const REMARK_PLUGINS = [remarkGfm, remarkMath];
const REHYPE_PLUGINS = [rehypeKatex];

/**
 * `react-markdown` builds React elements (never `innerHTML`): raw HTML in untrusted model text is escaped and unsafe
 * link protocols are dropped.
 */
const COMPONENTS: Components = {
  a({ children, href, node: _node, ...props })
  {
    // react-markdown's URL transform blanks unsafe protocols (e.g.
    // `javascript:`); such a link degrades to plain text rather than a
    // non-navigable anchor.
    if (href === undefined || href.length === 0) {
      return <span>{children}</span>;
    }

    return (
      <a href={href} target="_blank" rel="noopener noreferrer" {...props}>
        {children}
      </a>
    );
  },
  table({ children, node: _node, ...props })
  {
    return (
      <div className="my-2 overflow-x-auto">
        <table className="w-full border-collapse text-xs" {...props}>
          {children}
        </table>
      </div>
    );
  },
  input({ checked, node: _node, ...props })
  {
    return <input type="checkbox" checked={checked === true} readOnly {...props} />;
  },
};

const MARKDOWN_CLASSES = [
  "chat-markdown break-words [&>:first-child]:mt-0",
  "[&_a]:underline [&_a]:underline-offset-2",
  "[&_blockquote]:border-l-2 [&_blockquote]:pl-3 [&_blockquote]:text-muted-foreground",
  "[&_code]:rounded [&_code]:bg-background/60 [&_code]:px-1 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[0.85em]",
  "[&_h1]:mt-3 [&_h1]:mb-1.5 [&_h1]:text-base [&_h1]:font-semibold",
  "[&_h2]:mt-3 [&_h2]:mb-1.5 [&_h2]:text-sm [&_h2]:font-semibold",
  "[&_h3]:mt-2 [&_h3]:mb-1 [&_h3]:text-sm [&_h3]:font-medium",
  "[&_hr]:my-3 [&_hr]:border-border",
  "[&_li]:my-0.5",
  "[&_ol]:my-1 [&_ol]:list-decimal [&_ol]:pl-4",
  "[&_ul]:my-1 [&_ul]:list-disc [&_ul]:pl-4",
  "[&_p]:mb-2 [&_p:last-child]:mb-0",
  "[&_pre]:my-2 [&_pre]:overflow-x-auto [&_pre]:rounded [&_pre]:bg-background/60 [&_pre]:p-2",
  "[&_pre_code]:bg-transparent [&_pre_code]:p-0",
  "[&_table]:border-collapse [&_td]:border [&_td]:border-border [&_td]:px-2 [&_td]:py-1 [&_th]:border [&_th]:border-border [&_th]:bg-muted/60 [&_th]:px-2 [&_th]:py-1 [&_th]:text-left",
].join(" ");

/** Memoized by its text: while a reply streams only the growing last block is parsed again. */
const MarkdownBlock = memo(function MarkdownBlock({ text }: { readonly text: string }) {
  return (
    <Markdown remarkPlugins={REMARK_PLUGINS} rehypePlugins={REHYPE_PLUGINS} components={COMPONENTS}>
      {text}
    </Markdown>
  );
});

export const MarkdownText = memo(function MarkdownText({
  text,
  className,
}: {
  readonly text: string;
  readonly className?: string;
}) {
  const blocks = useMemo(() => MarkdownBlockSplitter.split(MathDelimiters.normalize(text)), [text]);

  return (
    <div className={cn(MARKDOWN_CLASSES, className)} data-testid="markdown-text">
      {blocks.map((block, index) => (
        // Blocks only ever grow at the end of the text, so an index keeps every
        // finished block's element (and its memoized parse) stable.
        <MarkdownBlock key={index} text={block} />
      ))}
    </div>
  );
});
