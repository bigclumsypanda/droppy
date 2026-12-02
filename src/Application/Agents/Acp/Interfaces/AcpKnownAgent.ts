import type { AcpAgentDefinition } from "./AcpAgentDefinition";

export interface AcpKnownAgent extends Pick<AcpAgentDefinition, "model" | "replaces" | "switchedWith" | "sessionMeta" | "ownServers">
{
  readonly title: string;
  /** Its sign-in is the agent's: "claude", "codex", "gemini". */
  readonly cli: string;
  /** Arguments under which the CLI speaks ACP itself; null: it needs the registry's adapter. */
  readonly acp: readonly string[] | null;
  /** A program the installer lays beside Droppy (`${DROPPY_DIR}/…`). */
  readonly bundled: string | null;
  /** Set whichever way the agent starts. */
  readonly env: Readonly<Record<string, string>>;
}
