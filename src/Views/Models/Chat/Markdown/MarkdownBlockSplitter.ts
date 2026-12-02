import { MARKDOWN_BLOCK_PATTERNS } from "../Config/MarkdownBlockConfig";

/**
 * Each block renders the same alone as inside the whole text, so a streaming renderer memoizes finished blocks and
 * re-parses only the growing one. A block ends at a blank line followed by an unindented non-list line; fenced code is
 * never split and loose lists stay one list.
 */
export class MarkdownBlockSplitter
{
  static split(text: string): string[]
  {
    const blocks: string[] = [];
    let current: string[] = [];
    let openFence: string | null = null;
    let afterBlankLine = false;

    for (const line of text.split("\n")) {
      const startsNewBlock = openFence === null && afterBlankLine && MarkdownBlockSplitter.opensBlock(line);

      if (startsNewBlock && current.length > 0) {
        blocks.push(current.join("\n"));
        current = [];
      }

      current.push(line);
      openFence = MarkdownBlockSplitter.nextFence(openFence, line);
      afterBlankLine = MARKDOWN_BLOCK_PATTERNS.blankLine.test(line);
    }

    blocks.push(current.join("\n"));

    return blocks;
  }

  private static opensBlock(line: string): boolean
  {
    return MARKDOWN_BLOCK_PATTERNS.unindented.test(line) && !MARKDOWN_BLOCK_PATTERNS.listItem.test(line);
  }

  /** A fence closes only on a run of the same character at least as long. */
  private static nextFence(openFence: string | null, line: string): string | null
  {
    const fence = MARKDOWN_BLOCK_PATTERNS.fence.exec(line)?.[1];

    if (fence === undefined) {
      return openFence;
    }

    if (openFence === null) {
      return fence;
    }

    const closes = fence[0] === openFence[0] && fence.length >= openFence.length && line.trim() === fence;

    return closes ? null : openFence;
  }
}
