/** "1 block", "3 blocks", never "3 block(s)". Regular plurals only; pass the plural when it is not just "s". */
export class EnglishCount
{
  static of(count: number, noun: string, plural = `${noun}s`): string
  {
    return `${count} ${count === 1 ? noun : plural}`;
  }
}
