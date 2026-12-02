/**
 * `push` takes the whole text so far and yields the sentences completed since; a text that does not start with what was
 * seen (the model revised it) is ignored, so nothing is spoken twice. `flush` hands over the rest once final.
 */
export class SentenceStream
{
  /** Terminal punctuation followed by space, or a line break. */
  private static readonly BOUNDARY = /([.!?…]+["»”')\]]*)(\s+)|(\n+)/gu;

  /** Shorter sentences join the next one ("Yes." is too short to speak alone well). */
  private static readonly MIN_CHARS = 12;

  private seen = "";
  private consumed = 0;

  push(text: string): readonly string[]
  {
    if (!text.startsWith(this.seen)) {
      return [];
    }

    this.seen = text;
    const sentences: string[] = [];
    const pending = text.slice(this.consumed);
    let start = 0;

    SentenceStream.BOUNDARY.lastIndex = 0;

    for (let match = SentenceStream.BOUNDARY.exec(pending); match !== null; match = SentenceStream.BOUNDARY.exec(pending)) {
      const end = match.index + (match[1]?.length ?? 0);
      const sentence = pending.slice(start, end).trim();

      if (sentence.length >= SentenceStream.MIN_CHARS) {
        sentences.push(sentence);
        start = match.index + match[0].length;
      }
    }

    this.consumed += start;

    return sentences;
  }

  /** Possibly empty. */
  flush(): readonly string[]
  {
    const rest = this.seen.slice(this.consumed).trim();

    this.consumed = this.seen.length;

    return rest.length === 0 ? [] : [rest];
  }
}
