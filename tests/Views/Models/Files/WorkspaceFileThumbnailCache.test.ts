import { afterEach, describe, expect, it, vi } from "vitest";

import type { WorkspaceFile } from "@/Domain/Project/Interfaces/WorkspaceFile";
import { WorkspaceFileThumbnailCache } from "@/Views/Models/Files/WorkspaceFileThumbnailCache";

function file(sha256: string): WorkspaceFile
{
  return { id: `f_${sha256}`, name: `${sha256}.png`, mediaType: "image/png", sizeBytes: 3, sha256, addedAt: "2026-11-04T00:00:00.000Z" };
}

afterEach(() => {
  vi.useRealTimers();
});

describe("WorkspaceFileThumbnailCache.whenLoaded", () => {
  it("answers a picture's URL once it loads, and null for one whose bytes are missing", async () => {
    const cache = new WorkspaceFileThumbnailCache((wanted) =>
      wanted.sha256 === "gone" ? Promise.reject(new Error("not here")) : Promise.resolve({ url: `blob:${wanted.sha256}`, tile: `blob:${wanted.sha256}` })
    );

    await expect(cache.whenLoaded(file("fox"), 1000)).resolves.toBe("blob:fox");
    await expect(cache.whenLoaded(file("gone"), 1000)).resolves.toBeNull();
  });

  it("gives up after the time limit, so a slow picture never holds a render up", async () => {
    vi.useFakeTimers();

    const cache = new WorkspaceFileThumbnailCache(() => new Promise(() => undefined));
    const waiting = cache.whenLoaded(file("slow"), 3000);

    vi.advanceTimersByTime(3000);

    await expect(waiting).resolves.toBeNull();
  });
});
