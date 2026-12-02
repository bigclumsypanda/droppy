import { DESKTOP_HOLD_MS } from "../Config/DesktopHoldConfig";
import type { DocumentAgentRuntimeDependencies } from "../Interfaces/DocumentAgentRuntimeDependencies";

/**
 * A turn that drove the desktop gives it back; cut off by the user's voice it keeps it while the agent thinks, and the
 * next turn takes it on or it is given back after a while.
 */
export class DesktopHold
{
  private held: ReturnType<typeof setTimeout> | null = null;

  take(): void
  {
    if (this.held !== null) {
      clearTimeout(this.held);
      this.held = null;
    }
  }

  release(dependencies: DocumentAgentRuntimeDependencies): void
  {
    const desktop = dependencies.getWorkspaceTools?.()?.desktop;
    const giveBack = (): void => void desktop?.desktopEndControl().catch(() => undefined);

    if (dependencies.conversationNotes?.takeDesktopKept() === true) {
      this.held = setTimeout(giveBack, DESKTOP_HOLD_MS);
    } else {
      giveBack();
    }
  }
}
