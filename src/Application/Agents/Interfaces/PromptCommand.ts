/** The user's `/name words` sends `template` with the words in it. */
export interface PromptCommand
{
  readonly name: string;
  /** "" for Droppy's own (their words are the app's). */
  readonly description: string;
  /** With `$ARGUMENTS`, `$1`, `$2`…, `${path}` (the chat's folder) and `` !`command` `` (its output). */
  readonly template: string;
  readonly source: "built-in" | "project" | "global" | "skill";
  readonly path?: string;
}
