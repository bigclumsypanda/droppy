import type { AcpSwitchParts } from "./Interfaces/AcpSwitchParts";
import type { AcpSwitchState } from "./Types/AcpSwitchState";

/**
 * On, the ACP agent starts at once so the first turn does not wait for it; an agent that could not start turns the mode
 * back off.
 */
export class AcpSwitch
{
  private readonly parts: AcpSwitchParts;
  private turning: "starting" | "stopping" | null = null;
  private readonly listeners = new Set<() => void>();

  constructor(parts: AcpSwitchParts)
  {
    this.parts = parts;
  }

  state(): AcpSwitchState
  {
    if (this.turning !== null) {
      return this.turning;
    }

    if (this.parts.host.state() === "starting") {
      return "starting";
    }

    return this.parts.settings.current().acpOn ? "on" : "off";
  }

  subscribe(listener: () => void): () => void
  {
    this.listeners.add(listener);
    const settings = this.parts.settings.subscribe(listener);
    const host = this.parts.host.subscribe(listener);

    return () => {
      this.listeners.delete(listener);
      settings();
      host();
    };
  }

  /** Nothing while it is turning. */
  async toggle(): Promise<void>
  {
    if (this.turning !== null) {
      return;
    }

    const on = !this.parts.settings.current().acpOn;

    this.turn(on ? "starting" : "stopping");

    try {
      if (on) {
        await this.parts.settings.update({ acpOn: true });

        await this.parts.host.start().catch(async (error: unknown) => {
          await this.parts.settings.update({ acpOn: false });

          throw error;
        });
      } else {
        await this.parts.settings.update({ acpOn: false });
        await this.parts.host.stop();
      }
    } finally {
      this.turn(null);
    }
  }

  /**
   * Starts the agent quietly once the stored settings are read (after the window opens); a failure shows on the switch
   * and is not retried until the user switches. Returns the end of the watch.
   */
  resume(): () => void
  {
    const wake = (): void => {
      if (this.turning === null && this.parts.settings.current().acpOn && this.parts.host.state() === "off") {
        void this.parts.host.start().catch(() => undefined);
      }
    };

    wake();

    return this.parts.settings.subscribe(wake);
  }

  private turn(state: "starting" | "stopping" | null): void
  {
    this.turning = state;

    for (const listener of this.listeners) {
      listener();
    }
  }
}
