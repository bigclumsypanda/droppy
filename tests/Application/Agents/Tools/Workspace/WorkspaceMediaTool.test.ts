import { describe, expect, it } from "vitest";

import type { AgentRecognizer } from "@/Application/Agents/Interfaces/AgentRecognizer";
import type { DroppyBoundTool } from "@/Application/Agents/Interfaces/DroppyBoundTool";
import { WorkspaceToolSet } from "@/Application/Agents/Tools/Workspace/WorkspaceToolSet";
import type { MediaPart } from "@/Application/Ports/Interfaces/MediaPart";
import type { MediaReadRequest } from "@/Application/Ports/Interfaces/MediaReadRequest";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";

const FOLDER = "/home/user/talks";

const VIDEO: MediaPart = {
  file: { duration: 600, sound: { duration: 600, rate: 48_000, channels: 2 }, pictures: { width: 1920, height: 1080, duration: 600, frameRate: 30 } },
  from: 0,
  to: 120,
  lines: [{ start: 1.2, end: 4, text: "Welcome to the review." }, { start: 65, end: 70, text: "Now the numbers." }],
  sheet: { data: "c2hlZXQ=", width: 1600, height: 900, columns: 3, rows: 3, times: [6.7, 20, 33.3], skipped: 6 },
  texts: [{ frame: 1, lines: ["Quarterly review", "Q3"] }],
  notes: [],
  timings: { probeMs: 20, loadMs: 0, decodeMs: 150, hearMs: 6000, picturesMs: 400, textMs: 300 },
};

function media(answer: MediaPart, recognizer: AgentRecognizer | null = { id: "parakeet-v3", language: "auto" }): { readonly tool: DroppyBoundTool; readonly asked: MediaReadRequest[] }
{
  const bridge = new MockNativeBridge({});
  const asked: MediaReadRequest[] = [];

  bridge.readMedia = (request) => {
    asked.push(request);

    return Promise.resolve(answer);
  };

  const set = WorkspaceToolSet.create({
    port: bridge,
    web: {
      search: () => Promise.resolve({ results: [], answeredBy: [], note: null, unavailable: false }),
      read: () => Promise.reject(new Error("offline")),
      download: () => Promise.reject(new Error("offline")),
    },
    place: () => Promise.resolve({ folder: FOLDER, home: "/home/user" }),
    media: { hearing: () => recognizer },
  }, false);

  const tool = set.find((candidate) => candidate.name === "read_media");

  if (tool === undefined) {
    throw new Error("read_media is missing");
  }

  return { tool, asked };
}

describe("read_media", () => {
  it("hears a part with the chosen recognizer and says what is said, the sheet and where to go on", async () => {
    const { tool, asked } = media(VIDEO);
    const outcome = await tool.handle({ path: "review.mp4" }, { contextKey: "test", isCurrent: () => true });

    expect(asked).toEqual([{ path: `${FOLDER}/review.mp4`, frames: 9, recognizer: "parakeet-v3", language: "auto", readText: false }]);
    expect(outcome).toMatchObject({ ok: true, data: { image: { mediaType: "image/jpeg", dataBase64: "c2hlZXQ=" } } });

    const summary = outcome.ok ? outcome.summary ?? "" : "";

    expect(summary).toContain("review.mp4: video 1920×1080, 10:00, 30 fps, sound 48 kHz 2 channels.");
    expect(summary).toContain("Read 0:00–2:00 of 10:00; the next part: from 120.");
    expect(summary).toContain("[0:01] Welcome to the review.");
    expect(summary).toContain("[1:05] Now the numbers.");
    expect(summary).toContain("1 at 0:06, 2 at 0:20, 3 at 0:33; 6 more looked the same");
    expect(summary).toContain("1: Quarterly review | Q3");
    expect(summary).toContain("20× faster than it plays");
    expect(summary).toContain("Reading this part took");
    expect(summary).toContain("a word may be misheard");
  });

  it("asks for pictures only without hearing, and says no recognizer is chosen when there is none", async () => {
    const pictures = media({ ...VIDEO, lines: null, to: 600 });

    await pictures.tool.handle({ path: "review.mp4", hear: false, frames: 16, read_text: true }, { contextKey: "test", isCurrent: () => true });
    expect(pictures.asked[0]).toEqual({ path: `${FOLDER}/review.mp4`, frames: 16, readText: true });

    const unheard = media({ ...VIDEO, lines: null }, null);
    const outcome = await unheard.tool.handle({ path: "review.mp4" }, { contextKey: "test", isCurrent: () => true });

    expect(outcome.ok ? outcome.summary : "").toContain("no recognizer is chosen");
  });

  it("reads an audio part to its end and refuses a span that ends before it starts", async () => {
    const audio: MediaPart = { ...VIDEO, file: { ...VIDEO.file, pictures: null }, sheet: null, texts: [], from: 540, to: 600, lines: [] };
    const { tool } = media(audio);
    const outcome = await tool.handle({ path: "talk.m4a", from: 540 }, { contextKey: "test", isCurrent: () => true });
    const summary = outcome.ok ? outcome.summary ?? "" : "";

    expect(summary).toContain("talk.m4a: audio, 10:00, sound 48 kHz 2 channels.");
    expect(summary).toContain("Read 9:00–10:00, the end of 10:00.");
    expect(summary).toContain("Said: nothing");
    expect(outcome).not.toHaveProperty("data");
    expect(tool.validate({ path: "talk.m4a", from: 0, to: 0 })).toMatchObject({ ok: true });
    expect(tool.validate({ path: "talk.m4a", from: 30, to: 10 })).toMatchObject({ ok: false, reason: expect.stringContaining("to must be after from") as unknown });
  });
});
