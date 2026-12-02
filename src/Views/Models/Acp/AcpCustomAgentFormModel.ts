import type { AcpCustomAgent } from "@/Application/Agents/Acp/Interfaces/AcpCustomAgent";

import type { AcpCustomAgentFormState } from "./Interfaces/AcpCustomAgentFormState";

/**
 * Arguments one per line (an argument may hold spaces), environment one `NAME=value` per line. Saving returns the i18n
 * key of what is missing instead of storing a broken agent.
 */
export class AcpCustomAgentFormModel
{
  static empty(): AcpCustomAgentFormState
  {
    return { id: null, name: "", command: "", args: "", env: "" };
  }

  static from(agent: AcpCustomAgent): AcpCustomAgentFormState
  {
    return {
      id: agent.id,
      name: agent.name,
      command: agent.command,
      args: agent.args.join("\n"),
      env: Object.entries(agent.env).map(([name, value]) => `${name}=${value}`).join("\n"),
    };
  }

  static toAgent(state: AcpCustomAgentFormState, newId: () => string, now: string): { readonly agent: AcpCustomAgent } | { readonly error: string }
  {
    const name = state.name.trim();
    const command = state.command.trim();

    if (name.length === 0) {
      return { error: "acp.page.form.needName" };
    }

    if (command.length === 0) {
      return { error: "acp.page.form.needCommand" };
    }

    const env: Record<string, string> = {};

    for (const line of AcpCustomAgentFormModel.lines(state.env)) {
      const equals = line.indexOf("=");

      if (equals <= 0) {
        return { error: "acp.page.form.badEnv" };
      }

      env[line.slice(0, equals).trim()] = line.slice(equals + 1);
    }

    return { agent: { id: state.id ?? `custom-${newId()}`, name, command, args: AcpCustomAgentFormModel.lines(state.args), env, updatedAt: now } };
  }

  private static lines(text: string): string[]
  {
    return text.split(/\r?\n/u).map((line) => line.trim()).filter((line) => line.length > 0);
  }
}
