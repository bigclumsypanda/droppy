import { describe, expect, it } from "vitest";

import { LauncherPicture } from "@/Views/Models/Launcher/LauncherPicture";

describe("LauncherPicture", () => {
  it("turns the screen behind the bar into a JPEG file named for when it was taken", async () => {
    const bytes = [0xff, 0xd8, 0xff, 0xd9];
    const file = LauncherPicture.file({ data: btoa(String.fromCharCode(...bytes)), width: 2, height: 1 }, new Date("2026-11-26T18:05:09Z"));

    expect(file.name).toBe("Screen 2026-11-26 18-05-09.jpg");
    expect(file.type).toBe("image/jpeg");
    expect([...new Uint8Array(await file.arrayBuffer())]).toEqual(bytes);
  });
});
