import type { PromptCommand } from "../Interfaces/PromptCommand";

/**
 * As opencode does: `$ARGUMENTS` is everything after the name, `$1`, `$2`… the words (quotes keep words together, the
 * highest number takes the rest), `${path}` the chat's folder, `` !`command` `` that command's output run in it. Words
 * with no place in the template follow it. Only a whole registered name counts (`/usr/bin` is text).
 */
export class PromptCommandExpander
{
  /** Null when it opens with none. */
  static parse(text: string): { readonly name: string; readonly rest: string } | null
  {
    const match = /^\/([A-Za-z0-9][\w-]*)(?:\s+([\s\S]*))?$/u.exec(text.trim());

    return match === null ? null : { name: match[1] ?? "", rest: (match[2] ?? "").trim() };
  }

  /** Null when it is not one of `commands`. */
  static async expand(text: string, commands: readonly PromptCommand[], options: { readonly folder: string; readonly shell: ((command: string) => Promise<string>) | null }): Promise<string | null>
  {
    const parsed = PromptCommandExpander.parse(text);
    const command = parsed === null ? undefined : commands.find((candidate) => candidate.name === parsed.name);

    if (parsed === null || command === undefined) {
      return null;
    }

    const filled = PromptCommandExpander.fill(command.template.replaceAll("${path}", () => options.folder), parsed.rest);

    return (await PromptCommandExpander.run(filled, options.shell)).trim();
  }

  static fill(template: string, input: string): string
  {
    const words = (input.match(/(?:[^\s"']+|"[^"]*"|'[^']*')+/gu) ?? []).map((word) => word.replace(/^["']|["']$/gu, ""));
    const numbers = [...template.matchAll(/\$([1-9]\d*)/gu)].map((match) => Number(match[1]));
    const last = Math.max(0, ...numbers);

    const filled = template.replace(/\$(?:ARGUMENTS|([1-9]\d*))/gu, (match: string, number?: string) => {
      if (match === "$ARGUMENTS") {
        return input;
      }

      const index = Number(number);

      return index === last ? words.slice(index - 1).join(" ") : words[index - 1] ?? "";
    });

    return numbers.length === 0 && !template.includes("$ARGUMENTS") && input.length > 0 ? `${filled}\n\n${input}` : filled;
  }

  /** Commands run one after another. */
  private static async run(text: string, shell: ((command: string) => Promise<string>) | null): Promise<string>
  {
    let result = "";
    let from = 0;

    for (const match of text.matchAll(/!`([^`]+)`/gu)) {
      const command = match[1] ?? "";
      const output = shell === null ? `(not run: ${command})` : await shell(command).catch((error: unknown) => `(${command} failed: ${error instanceof Error ? error.message : String(error)})`);

      result += text.slice(from, match.index) + output.trimEnd();
      from = match.index + match[0].length;
    }

    return result + text.slice(from);
  }
}
