import type { McpServerDraft } from "../Interfaces/McpServerDraft";

/**
 * Edits one server and keeps the rest of the file as it was (other servers, keys the form does not know).
 * Two-space indentation, as the other tools sharing the file write it.
 */
export class McpJsonEditing
{
  static readonly EMPTY = `${JSON.stringify({ mcpServers: {} }, null, 2)}\n`;

  static draft(text: string, name: string | null): McpServerDraft
  {
    const entry = name === null ? null : McpJsonEditing.record(McpJsonEditing.servers(McpJsonEditing.document(text))[name]);

    if (entry === null || name === null) {
      return { name: "", kind: "command", command: "", args: "", env: "", url: "", headers: "", disabled: false };
    }

    const lines = (value: unknown, separator: string): string => Object.entries(McpJsonEditing.record(value) ?? {}).map(([key, item]) => `${key}${separator}${String(item)}`).join("\n");

    return {
      name,
      kind: McpJsonEditing.kind(entry),
      command: typeof entry["command"] === "string" ? entry["command"] : "",
      args: Array.isArray(entry["args"]) ? entry["args"].map((arg) => McpJsonEditing.quote(String(arg))).join(" ") : "",
      env: lines(entry["env"], "="),
      url: typeof entry["url"] === "string" ? entry["url"] : "",
      headers: lines(entry["headers"], ": "),
      disabled: entry["disabled"] === true || entry["enabled"] === false,
    };
  }

  private static kind(entry: Readonly<Record<string, unknown>>): McpServerDraft["kind"]
  {
    if (typeof entry["url"] !== "string" || typeof entry["command"] === "string") {
      return "command";
    }

    return entry["type"] === "sse" ? "sse" : "http";
  }

  /** `previous`: the server's old name when it was renamed. */
  static save(text: string, draft: McpServerDraft, previous: string | null): string
  {
    const document = McpJsonEditing.document(text);
    const servers = McpJsonEditing.servers(document);
    const old = McpJsonEditing.record(servers[previous ?? draft.name]) ?? {};
    const { command: _command, args: _args, env: _env, url: _url, headers: _headers, type: _type, disabled: _disabled, enabled: _enabled, ...kept } = old;

    const local = { command: draft.command.trim(), ...McpJsonEditing.nonEmpty("args", McpJsonEditing.split(draft.args)), ...McpJsonEditing.nonEmpty("env", McpJsonEditing.pairs(draft.env, "=")) };
    const remote = { type: draft.kind, url: draft.url.trim(), ...McpJsonEditing.nonEmpty("headers", McpJsonEditing.pairs(draft.headers, ":")) };
    const entry: Record<string, unknown> = { ...kept, ...(draft.kind === "command" ? local : remote) };

    if (draft.disabled) {
      entry["disabled"] = true;
    }

    // A renamed server keeps its place among the others.
    const order = Object.keys(servers).map((key) => key === previous ? draft.name : key).filter((key, index, all) => all.indexOf(key) === index);
    const next = Object.fromEntries([...order, draft.name].filter((key, index, all) => all.indexOf(key) === index).map((key) => [key, key === draft.name ? entry : servers[key]]));

    return McpJsonEditing.write({ ...document, mcpServers: next });
  }

  static remove(text: string, name: string): string
  {
    const document = McpJsonEditing.document(text);
    const { [name]: _removed, ...rest } = McpJsonEditing.servers(document);

    return McpJsonEditing.write({ ...document, mcpServers: rest });
  }

  static problem(draft: McpServerDraft, taken: readonly string[]): "name" | "taken" | "command" | "url" | null
  {
    if (!/^[A-Za-z0-9_.-]{1,64}$/u.test(draft.name.trim())) {
      return "name";
    }

    if (taken.includes(draft.name.trim())) {
      return "taken";
    }

    if (draft.kind === "command") {
      return draft.command.trim().length === 0 ? "command" : null;
    }

    return /^https?:\/\/\S+$/u.test(draft.url.trim()) ? null : "url";
  }

  static split(line: string): readonly string[]
  {
    return [...line.matchAll(/"([^"]*)"|'([^']*)'|(\S+)/gu)].map((match) => match[1] ?? match[2] ?? match[3] ?? "");
  }

  private static quote(arg: string): string
  {
    return /\s/u.test(arg) || arg.length === 0 ? `"${arg}"` : arg;
  }

  private static pairs(text: string, separator: string): Readonly<Record<string, string>>
  {
    return Object.fromEntries(
      text.split(/\r?\n/u).flatMap((line) => {
        const at = line.indexOf(separator);

        return at <= 0 ? [] : [[line.slice(0, at).trim(), line.slice(at + 1).trim()]];
      }),
    );
  }

  private static nonEmpty(key: string, value: readonly string[] | Readonly<Record<string, string>>): Readonly<Record<string, unknown>>
  {
    return Object.keys(value).length === 0 ? {} : { [key]: value };
  }

  private static document(text: string): Readonly<Record<string, unknown>>
  {
    if (text.trim().length === 0) {
      return {};
    }

    const parsed = McpJsonEditing.record(JSON.parse(text) as unknown);

    if (parsed === null) {
      throw new Error(".mcp.json does not hold a JSON object");
    }

    return parsed;
  }

  private static servers(document: Readonly<Record<string, unknown>>): Readonly<Record<string, unknown>>
  {
    return McpJsonEditing.record(document["mcpServers"]) ?? {};
  }

  private static write(document: Readonly<Record<string, unknown>>): string
  {
    return `${JSON.stringify(document, null, 2)}\n`;
  }

  private static record(value: unknown): Readonly<Record<string, unknown>> | null
  {
    return typeof value === "object" && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : null;
  }
}
