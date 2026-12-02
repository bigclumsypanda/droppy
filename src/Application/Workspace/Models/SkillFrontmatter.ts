/** Reads only `name` and `description` (plain, quoted or folded scalars); the rest is left alone. */
export class SkillFrontmatter
{
  static read(text: string): { readonly name?: string; readonly description?: string }
  {
    const match = /^---\r?\n([\s\S]*?)\r?\n---/u.exec(text.charCodeAt(0) === 0xfeff ? text.slice(1) : text);

    if (match === null) {
      return {};
    }

    const lines = match[1]!.split(/\r?\n/u);
    const fields: Record<string, string> = {};

    for (let index = 0; index < lines.length; index += 1) {
      const field = /^([A-Za-z_-]+):\s*(.*)$/u.exec(lines[index]!);

      if (field === null) {
        continue;
      }

      const key = field[1]!;
      let value = field[2]!.trim();

      // A folded or literal block: the indented lines after it.
      if (/^[>|][-+]?$/u.test(value)) {
        const block: string[] = [];

        while (index + 1 < lines.length && /^\s+\S/u.test(lines[index + 1]!)) {
          index += 1;
          block.push(lines[index]!.trim());
        }

        value = block.join(" ");
      }

      fields[key] = SkillFrontmatter.unquote(value);
    }

    return {
      ...(fields["name"] ? { name: fields["name"] } : {}),
      ...(fields["description"] ? { description: fields["description"] } : {}),
    };
  }

  private static unquote(value: string): string
  {
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      return value.slice(1, -1).trim();
    }

    return value;
  }
}
