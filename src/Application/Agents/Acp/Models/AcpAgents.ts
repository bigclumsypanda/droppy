import { ACP_KNOWN_AGENTS, CODING_AGENT_REPLACES } from "../Config/AcpAgentConfig";
import type { AcpAgentDefinition } from "../Interfaces/AcpAgentDefinition";
import type { AcpCustomAgent } from "../Interfaces/AcpCustomAgent";
import type { AcpLaunch } from "../Interfaces/AcpLaunch";
import type { AcpRegistryEntry } from "../Interfaces/AcpRegistryEntry";

/**
 * Ways to start, in order: the program Droppy ships, the agent's own CLI where that speaks ACP, then the registry's
 * package through npx or uvx. A known agent that signs in through its own CLI cannot start without it (Droppy offers no
 * sign-in of its own).
 */
export class AcpAgents
{
  static programs(entries: readonly AcpRegistryEntry[], custom: readonly AcpCustomAgent[] = []): readonly string[]
  {
    const known = entries.flatMap((entry) => {
      const agent = ACP_KNOWN_AGENTS[entry.id];

      return agent === undefined ? [] : [agent.cli, ...(agent.bundled === null ? [] : [agent.bundled])];
    });

    return [...new Set([...known, ...custom.map((agent) => agent.command), "npx", "uvx"])];
  }

  static custom(agent: AcpCustomAgent, found: Readonly<Record<string, string | null>>): AcpAgentDefinition
  {
    const installed = (found[agent.command] ?? null) !== null;

    return {
      id: agent.id,
      title: agent.name,
      launches: installed ? [{ command: agent.command, args: agent.args, env: agent.env }] : [],
      icon: null,
      installed,
      custom: true,
      version: null,
      description: null,
      model: null,
      replaces: CODING_AGENT_REPLACES,
      switchedWith: {},
      sessionMeta: () => ({}),
      ownServers: null,
    };
  }

  /** The registry mostly names the version already (`pkg@1.2.3`, `@scope/pkg@1.2.3`). */
  static pinned(spec: string, version: string): string
  {
    return spec.lastIndexOf("@") > 0 ? spec : `${spec}@${version}`;
  }

  static define(entry: AcpRegistryEntry, found: Readonly<Record<string, string | null>>, icon: string | null): AcpAgentDefinition
  {
    const known = ACP_KNOWN_AGENTS[entry.id];
    const here = (program: string | null): boolean => program !== null && (found[program] ?? null) !== null;
    const cli = known !== undefined && here(known.cli);
    const bundled = known !== undefined && here(known.bundled);
    const env = known?.env ?? {};
    const launches: AcpLaunch[] = [];

    if (known?.bundled !== undefined && known.bundled !== null && bundled) {
      launches.push({ command: known.bundled, args: [], env });
    }

    if (known?.acp !== undefined && known.acp !== null && cli) {
      launches.push({ command: known.cli, args: known.acp, env });
    }

    const npx = entry.distribution.npx;

    if (npx !== undefined && here("npx")) {
      launches.push({ command: "npx", args: ["-y", AcpAgents.pinned(npx.package, entry.version), ...(npx.args ?? [])], env: { ...npx.env, ...env } });
    }

    const uvx = entry.distribution.uvx;

    if (uvx !== undefined && here("uvx")) {
      launches.push({ command: "uvx", args: [uvx.package, ...(uvx.args ?? [])], env });
    }

    const runnable = known === undefined || cli;

    return {
      id: entry.id,
      title: known?.title ?? entry.name,
      launches: runnable ? launches : [],
      icon,
      installed: cli || bundled,
      custom: false,
      version: entry.version,
      description: entry.description ?? null,
      model: known?.model ?? null,
      replaces: known?.replaces ?? [],
      switchedWith: known?.switchedWith ?? {},
      sessionMeta: known?.sessionMeta ?? (() => ({})),
      ownServers: known?.ownServers ?? null,
    };
  }
}
