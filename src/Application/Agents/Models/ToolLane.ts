import { CONTROL_TOOL_NAMES, WAITING_TOOL_NAMES } from "../Config/ToolLaneConfig";
import type { ToolYield } from "../Types/ToolYield";
import { TurnInterruption } from "./TurnInterruption";

/**
 * A message makes a call give way (it ends between steps, a command going on in the background) while the turn goes on.
 * Giving way holds until the message is taken (`release`): a call of that kind begun meanwhile gives way at once.
 */
export class ToolLane
{
  private readonly calls = new Map<number, { readonly name: string; readonly controller: AbortController }>();
  private readonly listeners = new Set<() => void>();
  private readonly held = new Set<ToolYield>();
  private counter = 0;
  private controlled = false;

  /** Its signal is aborted with a `TurnInterruption` when it gives way. */
  begin(name: string): { readonly signal: AbortSignal; readonly end: () => void }
  {
    this.counter += 1;
    const id = this.counter;
    const controller = new AbortController();
    this.calls.set(id, { name, controller });
    this.controlled ||= CONTROL_TOOL_NAMES.has(name);

    if ([...this.held].some((scope) => ToolLane.gives(name, scope))) {
      controller.abort(new TurnInterruption());
    }

    return {
      signal: controller.signal,
      end: () => {
        if (this.calls.delete(id)) {
          this.changed();
        }
      },
    };
  }

  /** Answers how many under way gave way. */
  yield(scope: ToolYield): number
  {
    this.held.add(scope);
    let count = 0;

    for (const call of this.calls.values()) {
      if (!call.controller.signal.aborted && ToolLane.gives(call.name, scope)) {
        call.controller.abort(new TurnInterruption());
        count += 1;
      }
    }

    return count;
  }

  release(): void
  {
    this.held.clear();
  }

  reset(): void
  {
    this.held.clear();
    this.controlled = false;
  }

  get busy(): boolean
  {
    return this.calls.size > 0;
  }

  /** A call doing so is under way, or one did. */
  get controlling(): boolean
  {
    return this.controlled;
  }

  /** So a message waiting for the calls to end goes once they have. */
  subscribe(listener: () => void): () => void
  {
    this.listeners.add(listener);

    return () => this.listeners.delete(listener);
  }

  private changed(): void
  {
    for (const listener of [...this.listeners]) {
      listener();
    }
  }

  private static gives(name: string, scope: ToolYield): boolean
  {
    if (scope === "any") {
      return true;
    }

    return scope === "control" ? CONTROL_TOOL_NAMES.has(name) : WAITING_TOOL_NAMES.has(name);
  }
}
