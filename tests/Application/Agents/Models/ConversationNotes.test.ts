import { describe, expect, it } from "vitest";

import { ConversationNotes } from "@/Application/Agents/Models/ConversationNotes";

describe("ConversationNotes", () => {
  it("keeps the desktop for the next turn once, after the user cut in by voice", () => {
    const notes = new ConversationNotes();

    expect(notes.takeDesktopKept()).toBe(false);

    notes.keepDesktop();

    expect(notes.takeDesktopKept()).toBe(true);
    expect(notes.takeDesktopKept()).toBe(false);

    notes.keepDesktop();
    notes.reset();

    expect(notes.takeDesktopKept()).toBe(false);
  });

  it("tells the next turn once that the user interrupted, with what they heard", () => {
    const notes = new ConversationNotes();

    notes.interruptedAfter("Opening  now");

    expect(notes.take().at(-1)).toContain('they heard only: "Opening now"');
    expect(notes.take()).toEqual([]);
  });

  it("tells the next turn once that the user's new message interrupted it while it worked, and what went on in the background", () => {
    const notes = new ConversationNotes();

    notes.workInterrupted(["job7 (npm run build)"]);

    const told = notes.take().at(-1) ?? "";

    expect(told).toContain("interrupted your last turn while you were still working; the user did not stop it");
    expect(told).toContain("job7 (npm run build) went on in the background");
    expect(notes.take()).toEqual([]);

    notes.workInterrupted([]);

    expect(notes.take().at(-1)).not.toContain("background");
  });

  it("tells every turn while the whiteboard is out of sight to answer by voice and show only what is asked for", async () => {
    let seen = false;
    const notes = new ConversationNotes(() => Promise.resolve(seen));

    expect((await notes.outOfSight()).at(-1)).toContain("the user does not see the whiteboard. Answer by voice; call show_* or new_whiteboard only if they ask");
    expect(await notes.outOfSight()).toHaveLength(1);

    seen = true;

    expect(await notes.outOfSight()).toEqual([]);
    expect(await new ConversationNotes(() => Promise.reject(new Error("no window"))).outOfSight()).toEqual([]);
  });

  it("tells the next turn once that the user stopped the last one", () => {
    const notes = new ConversationNotes();

    notes.stoppedByUser(new Date(2026, 10, 30, 3, 0, 0));

    expect(notes.take().join(" ")).toContain("The user stopped your last turn");
    expect(notes.take()).toEqual([]);
  });
});
