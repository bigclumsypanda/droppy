import { describe, expect, it } from "vitest";

import { ObserverAnnouncement } from "@/Application/Agents/Models/ObserverAnnouncement";

describe("ObserverAnnouncement", () => {
  it("is due until the agent speaks, and says whether hearing the sound is part of it", () => {
    const announcement = new ObserverAnnouncement();

    announcement.requested(false);
    announcement.began(true, true);
    expect(announcement.pending).toEqual({ sound: true, fresh: true });

    announcement.spoke();
    expect(announcement.pending).toBeNull();
  });

  it("counts a say in the same step as the watch that began it", () => {
    const announcement = new ObserverAnnouncement();

    announcement.requested(true);
    announcement.began(false, true);

    expect(announcement.pending).toBeNull();
  });

  it("forgets what was due when observer mode ends", () => {
    const announcement = new ObserverAnnouncement();

    announcement.began(false, true);
    announcement.reset();

    expect(announcement.pending).toBeNull();
  });

  it("keeps what is due through reminders, and lets the agent go on after two", () => {
    const announcement = new ObserverAnnouncement();

    announcement.began(true, true);
    announcement.remind();
    announcement.remind();
    expect(announcement.pending).toEqual({ sound: true, fresh: true });

    announcement.remind();
    expect(announcement.pending).toBeNull();
  });
});
