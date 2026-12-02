import { describe, expect, it, vi } from "vitest";

import { Observer } from "@/Application/Agents/Models/Observer";
import type { DesktopPort } from "@/Application/Ports/Interfaces/DesktopPort";
import { ObserverTurn } from "@/Views/Models/Chat/Runtime/ObserverTurn";

function desktop(data: string)
{
  const desktopGlance = vi.fn(() => Promise.resolve({ data, width: 10, height: 10, print: [], front: null }));

  return { desktopGlance, port: { desktopGlance } as unknown as DesktopPort };
}

describe("ObserverTurn", () => {
  it("brings the screen as the user spoke with words said while it watched", async () => {
    const observer = new Observer(() => undefined);
    const { desktopGlance, port } = desktop("ZnJlc2g=");

    observer.watched("turn-spoken");
    observer.heardUser({ mediaType: "image/jpeg", dataBase64: "c3Bva2Vu" });

    const turn = new ObserverTurn({ observer, chatId: "turn-spoken", desktop: port });

    expect(await turn.pictures()).toEqual([{ mediaType: "image/jpeg", dataBase64: "c3Bva2Vu" }]);
    expect(turn.notes()).toHaveLength(1);
    expect(desktopGlance).not.toHaveBeenCalled();
  });

  it("takes the screen now when none was kept, and brings nothing when it does not watch", async () => {
    const observer = new Observer(() => undefined);
    const { port } = desktop("ZnJlc2g=");

    observer.watched("turn-fresh");

    expect(await new ObserverTurn({ observer, chatId: "turn-fresh", desktop: port }).pictures()).toEqual([{ mediaType: "image/jpeg", dataBase64: "ZnJlc2g=" }]);
    expect(await new ObserverTurn({ observer: new Observer(() => undefined), chatId: "turn-none", desktop: port }).pictures()).toEqual([]);
  });

  it("keeps observer mode on while the agent works, handing it what changed with its calls' results", async () => {
    const observer = new Observer(() => undefined);
    const { port } = desktop("d29yaw==");

    observer.watched("turn-work");

    const turn = new ObserverTurn({ observer, chatId: "turn-work", desktop: port });
    const requested = (toolName: string) => ({ type: "tool-requested", toolName }) as never;

    turn.heard(requested("say"));
    turn.heard(requested("screen_act"));

    expect(observer.on).toBe(true);

    const news = await turn.observe("mcp__game__spawn", false);

    expect(news?.summary).toContain("while you worked");
    expect(news?.image).toEqual({ mediaType: "image/jpeg", dataBase64: "d29yaw==" });
    // Nothing for talking or watching, and nothing again before the next look is due.
    expect(await turn.observe("say", false)).toBeNull();
    expect(await turn.observe("watch_screen", false)).toBeNull();
    expect(await turn.observe("mcp__game__spawn", false)).toBeNull();
  });

  it("counts a say in the same step as the first watch as telling the user, and a later one too", () => {
    const observer = new Observer(() => undefined);
    const turn = new ObserverTurn({ observer, chatId: "turn-told", desktop: undefined });
    const requested = (toolName: string, stepNumber: number) => ({ type: "tool-requested", toolName, stepNumber }) as never;

    turn.heard(requested("say", 1));
    turn.heard(requested("watch_screen", 1));
    observer.watched("turn-told");
    observer.announcement.began(false, true);

    expect(observer.announcement.pending).toBeNull();

    observer.stop();
    turn.heard(requested("watch_screen", 2));
    observer.watched("turn-told");
    observer.announcement.began(true, true);

    expect(observer.announcement.pending).toEqual({ sound: true, fresh: true });

    turn.heard(requested("say", 3));

    expect(observer.announcement.pending).toBeNull();
  });

  it("ends observer mode at once when the user stops the turn", () => {
    const observer = new Observer(() => undefined);

    observer.watched("turn-stopped");
    new ObserverTurn({ observer, chatId: "turn-stopped", desktop: undefined }).ended("cancelled", true, true);

    expect(observer.on).toBe(false);
  });
});
