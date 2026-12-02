/** A tool call a model wrote as a text tag instead of calling the tool. */
export interface TextToolCall
{
  readonly name: string;
  readonly args: Readonly<Record<string, unknown>>;
}
