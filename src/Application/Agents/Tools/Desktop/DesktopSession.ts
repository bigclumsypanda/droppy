import type { DesktopPort } from "@/Application/Ports/Interfaces/DesktopPort";
import type { DesktopShot } from "@/Application/Ports/Interfaces/DesktopShot";

import type { DroppyToolOutcome } from "../../Types/DroppyToolOutcome";
import { DesktopLookDiff } from "./DesktopLookDiff";
import { DesktopNoEffect } from "./DesktopNoEffect";
import { DesktopShotLines } from "./DesktopShotLines";

export class DesktopSession
{
  private readonly port: DesktopPort;
  private readonly seen = new Map<number, string>();
  private current: string | null = null;
  private readonly noEffect = new DesktopNoEffect();

  constructor(port: DesktopPort)
  {
    this.port = port;
  }

  /** Null for the one in front. */
  get window(): string | null
  {
    return this.current;
  }

  follow(handle: number | null): void
  {
    this.current = handle === null ? null : String(handle);
  }

  saw(handle: number, text: string): void
  {
    this.seen.set(handle, text);
  }

  async answer(done: string, key: string | null = null): Promise<DroppyToolOutcome>
  {
    const changes = await this.changes();
    const hint = key === null ? null : this.noEffect.note(key, changes.text.startsWith("Nothing in the window changed"));

    const text = hint === null ? changes.text : `${changes.text}
${hint}`;

    const shot = changes.shot;

    if (shot === null) {
      return { ok: true, summary: `${done}\n${text}` };
    }

    const rings = "a ring where the pointer acted (numbered in order when it acted in several places)";
    const lead = shot.frame?.closeUp === true ? `With ${rings}.` : `The window after it, ${rings}; screen_point takes its pixels.`;

    return { ok: true, summary: `${done}\n${text}\n${lead} ${DesktopShotLines.picture(shot)}`, data: { image: { mediaType: "image/jpeg", dataBase64: shot.data } } };
  }

  /** The one in front when the last look's window is gone. */
  private async changes(): Promise<{ readonly text: string; readonly shot: DesktopShot | null }>
  {
    const remembered = this.current;
    const answer = await this.port.desktopAfter(remembered === null ? {} : { window: remembered });
    const handle = answer.look.window.handle;
    const told = DesktopLookDiff.describe(this.seen.get(handle) ?? null, answer.look.text);

    this.current = String(handle);
    this.seen.set(handle, answer.look.text);

    if (remembered !== null && remembered !== String(handle)) {
      return { text: `The window of the last look is gone or a new one opened over it; this is "${answer.look.window.title}", in front now.\n${told}`, shot: answer.shot };
    }

    return { text: told, shot: answer.shot };
  }
}
