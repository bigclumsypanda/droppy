import type { AcpLaunch } from "./AcpLaunch";
import type { AcpOwnServers } from "./AcpOwnServers";

export interface AcpAgentDefinition
{
  readonly id: string;
  readonly title: string;
  /** Tried in order until one starts. */
  readonly launches: readonly AcpLaunch[];
  /** A sanitized SVG data URL. */
  readonly icon: string | null;
  /** Its CLI is on PATH, or it is shipped beside Droppy. */
  readonly installed: boolean;
  /** Added by hand; the others come from the ACP registry. */
  readonly custom: boolean;
  readonly version: string | null;
  readonly description: string | null;
  /** Matched against the agent's model choices for a chat that chose none; null: the agent's own. */
  readonly model: RegExp | null;
  /** Droppy's tools whose work the agent does with its own: it is not offered them. */
  readonly replaces: readonly string[];
  /** For a Droppy tool the user can switch off, the agent's own tools doing the same work: off for it too. */
  readonly switchedWith: Readonly<Record<string, readonly string[]>>;
  readonly sessionMeta: (disallowed: readonly string[]) => Readonly<Record<string, unknown>>;
  /** Null for an agent that cannot tell them (ACP has no way to ask). */
  readonly ownServers: AcpOwnServers | null;
}
