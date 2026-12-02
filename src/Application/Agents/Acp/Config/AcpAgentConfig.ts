import type { AcpKnownAgent } from "../Interfaces/AcpKnownAgent";
import type { AcpRegistryEntry } from "../Interfaces/AcpRegistryEntry";
import { AcpClaudeServers } from "../Models/AcpClaudeServers";

export const ACP_REGISTRY_URL = "https://cdn.agentclientprotocol.com/registry/v1/latest/registry.json";

/** The registry and each icon are waited for this long before the built-in agents and no icon stand in. */
export const ACP_REGISTRY_TIMEOUT_MS = 8000;

export const ACP_DEFAULT_AGENT_ID = "claude-acp";

/** Hearing audio and reminders stay Droppy's. */
export const CODING_AGENT_REPLACES: readonly string[] = ["read_file", "write_file", "edit_file", "list_files", "search_files", "move_path", "delete_path", "run_command", "job_output", "job_stop"];

const NO_META = (): Readonly<Record<string, unknown>> => ({});

const CODING_AGENT = { model: null, replaces: CODING_AGENT_REPLACES, switchedWith: {}, sessionMeta: NO_META, ownServers: null } as const;

/** Claude Code's adapter then sends the Agent SDK's `init` message of each turn, which names its own MCP servers. */
const CLAUDE_SERVERS_META = { emitRawSDKMessages: [{ type: "system", subtype: "init" }] } as const;

/**
 * Claude Code runs on the user's own installed `claude` (`CLAUDE_CODE_EXECUTABLE`) and the sign-in made there:
 * Anthropic's terms forbid apps to offer Claude.ai sign-in or route plan credentials, and allow an end user to sign in
 * to the unmodified Claude Code binary; whether an Agent SDK based adapter counts as that binary they do not say.
 * Droppy never offers a sign-in of its own.
 */
export const ACP_KNOWN_AGENTS: Readonly<Record<string, AcpKnownAgent>> = {
  "claude-acp": {
    title: "Claude Code",
    cli: "claude",
    acp: null,
    bundled: "${DROPPY_DIR}/acp/claude-agent-acp/claude-agent-acp.exe",
    env: { CLAUDE_CODE_EXECUTABLE: "claude" },
    model: /sonnet/i,
    replaces: CODING_AGENT_REPLACES,
    switchedWith: {
      read_file: ["Read"],
      write_file: ["Write"],
      edit_file: ["Edit", "MultiEdit", "NotebookEdit"],
      list_files: ["Glob", "LS"],
      search_files: ["Grep"],
      run_command: ["Bash", "BashOutput", "KillShell", "PowerShell"],
      web_fetch: ["WebFetch"],
      web_search: ["WebSearch"],
    },
    sessionMeta: (disallowed) => ({
      claudeCode: { ...CLAUDE_SERVERS_META, ...(disallowed.length === 0 ? {} : { options: { disallowedTools: [...disallowed] } }) },
    }),
    ownServers: { meta: { claudeCode: CLAUDE_SERVERS_META }, notification: "_claude/sdkMessage", survey: "/mcp", read: (params) => AcpClaudeServers.read(params), tools: (server) => `mcp__${server}` },
  },
  "codex-acp": { title: "Codex", cli: "codex", acp: null, bundled: null, env: {}, ...CODING_AGENT },
  gemini: { title: "Gemini CLI", cli: "gemini", acp: ["--acp"], bundled: null, env: {}, ...CODING_AGENT },
  opencode: { title: "OpenCode", cli: "opencode", acp: ["acp"], bundled: null, env: {}, ...CODING_AGENT },
  goose: { title: "Goose", cli: "goose", acp: ["acp"], bundled: null, env: {}, ...CODING_AGENT },
  "qwen-code": { title: "Qwen Code", cli: "qwen", acp: ["--acp", "--experimental-skills"], bundled: null, env: {}, ...CODING_AGENT },
  "github-copilot-cli": { title: "GitHub Copilot", cli: "copilot", acp: ["--acp"], bundled: null, env: {}, ...CODING_AGENT },
  cursor: { title: "Cursor", cli: "cursor-agent", acp: ["acp"], bundled: null, env: {}, ...CODING_AGENT },
};

/** For when the registry cannot be read (offline). */
export const ACP_FALLBACK_REGISTRY: readonly AcpRegistryEntry[] = [
  { id: "claude-acp", name: "Claude Agent", version: "0.113.0", distribution: { npx: { package: "@agentclientprotocol/claude-agent-acp" } } },
  { id: "codex-acp", name: "Codex", version: "2.12.1", distribution: { npx: { package: "@agentclientprotocol/codex-acp" } } },
  { id: "gemini", name: "Gemini CLI", version: "0.71.1", distribution: { npx: { package: "@google/gemini-cli", args: ["--acp"] } } },
];

/** No `:` in the id: it splits a picked id. */
export const ACP_PROFILE_PREFIX = "acp-";

/** Served over the ACP connection itself: `mcp__droppy__say`. */
export const ACP_TOOL_SERVER = "droppy";

/** npx may fetch the adapter the first time. */
export const ACP_START_TIMEOUT_MS = 180_000;

/** Claude Code's adapter offers it, saying so in its introduction's `_meta.steering.supported`. */
export const ACP_STEER_METHOD = "_session/steering";
