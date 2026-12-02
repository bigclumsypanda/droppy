import { describe, expect, it } from "vitest";

import {
  COMPANION_EARS,
  COMPANION_EYES,
  COMPANION_FACEWEAR,
  COMPANION_HAIR,
  COMPANION_HATS,
  COMPANION_HEADWEAR,
  COMPANION_OUTFITS,
  COMPANION_SHAPES,
  COMPANION_TINTS,
  DEFAULT_COMPANION_LOOK,
} from "@/Application/Preferences/Config/SpeechPreferenceConfig";
import type { CompanionLook } from "@/Application/Preferences/Interfaces/CompanionLook";
import type { CompanionHat } from "@/Application/Preferences/Types/CompanionHat";
import { CompanionFigure } from "@/Views/Models/Voice/CompanionFigure";
import { CompanionShaderSource } from "@/Views/Models/Voice/CompanionShaderSource";
import { CompanionThumbnails } from "@/Views/Models/Voice/CompanionThumbnails";
import { CompanionTileLooks } from "@/Views/Models/Voice/CompanionTileLooks";
import { COMPANION_PROGRAM_LIMIT } from "@/Views/Models/Voice/Config/CompanionProgramConfig";
import { COMPANION_THUMBNAILS } from "@/Views/Models/Voice/Config/CompanionThumbnailConfig";
import { COMPANION_BUILDS } from "@/Views/Models/Voice/Config/CompanionWardrobeConfig";
import type { CompanionPalette } from "@/Views/Models/Voice/Interfaces/CompanionPalette";
import type { CompanionThumbnailTools } from "@/Views/Models/Voice/Interfaces/CompanionThumbnailTools";
import type { CompanionPicture } from "@/Views/Models/Voice/Types/CompanionPicture";

const PALETTE: CompanionPalette = { core: [0.4, 0.4, 0.9], flow: [0.7, 0.8, 1], glow: [1, 0.6, 0.7] };

function tile(connected = true): HTMLCanvasElement
{
  return { isConnected: connected } as HTMLCanvasElement;
}

function disk(kept: Map<string, HTMLCanvasElement> | undefined, stored: string[]): Partial<CompanionThumbnailTools>
{
  if (kept === undefined) {
    return {};
  }

  return {
    recall: (key) => Promise.resolve(kept.get(key) ?? null),
    keep: (key) => {
      stored.push(key);
    },
  };
}

/**
 * The maker with stand-ins for the canvases, the clock and the disk: what was drawn, what each tile got, the frames to
 * run by hand, the looks whose programs are still being built, what is on disk and what was kept there.
 */
function bench(options: { readonly costs?: number; readonly disk?: Map<string, HTMLCanvasElement> } = {}): {
  readonly thumbnails: CompanionThumbnails;
  readonly drawn: CompanionLook[];
  readonly shown: Map<HTMLCanvasElement, CompanionPicture>;
  readonly rests: number[];
  readonly building: Set<string>;
  readonly stored: string[];
  readonly frame: () => boolean;
}
{
  const drawn: CompanionLook[] = [];
  const shown = new Map<HTMLCanvasElement, CompanionPicture>();
  const rests: number[] = [];
  const frames: (() => void)[] = [];
  const building = new Set<string>();
  const stored: string[] = [];
  let clock = 0;

  const thumbnails = new CompanionThumbnails({
    paint: (look) => {
      if (building.has(look.head)) {
        return "building";
      }

      drawn.push(look);
      clock += options.costs ?? 0;

      return { isConnected: false } as HTMLCanvasElement;
    },
    copy: (picture, target) => shown.set(target, picture),
    later: (run, rest) => {
      rests.push(rest);
      frames.push(run);
    },
    now: () => clock,
    ...disk(options.disk, stored),
  });

  return {
    thumbnails,
    drawn,
    shown,
    rests,
    building,
    stored,
    frame: () => {
      const run = frames.shift();

      run?.();

      return run !== undefined;
    },
  };
}

describe("CompanionThumbnails", () => {
  it("draws a look once, however often and on however many tiles it is shown", () => {
    const { thumbnails, drawn, shown, frame } = bench();
    const first = tile();
    const second = tile();

    thumbnails.show(first, DEFAULT_COMPANION_LOOK, PALETTE);
    // The same tile asking again (every render does) asks for nothing.
    thumbnails.show(first, { ...DEFAULT_COMPANION_LOOK }, PALETTE);
    thumbnails.show(first, DEFAULT_COMPANION_LOOK, PALETTE);

    expect(drawn).toHaveLength(0);

    while (frame()) {
      // Every frame that was asked for.
    }

    expect(drawn).toHaveLength(1);
    expect(shown.has(first)).toBe(true);

    // Another tile with the same look, and the same look livelier, get the picture that is there, at once.
    thumbnails.show(second, { ...DEFAULT_COMPANION_LOOK, energy: 1 }, PALETTE);

    expect(shown.get(second)).toBe(shown.get(first));
    expect(drawn).toHaveLength(1);
    expect(frame()).toBe(false);
  });

  it("never waits for a program being built: draws the pictures that can be drawn and the rest once they can", () => {
    const { thumbnails, drawn, shown, building, rests, frame } = bench();
    const capped = tile();
    const plain = tile();

    building.add("cap");
    thumbnails.show(capped, { ...DEFAULT_COMPANION_LOOK, head: "cap" }, PALETTE);
    thumbnails.show(plain, { ...DEFAULT_COMPANION_LOOK, tint: "rain" }, PALETTE);

    expect(frame()).toBe(true);
    // The cap's program is still building: the plain tile is drawn, the cap's waits and is looked at again a little later.
    expect(drawn.map((look) => look.head)).toEqual(["none"]);
    expect(shown.has(plain)).toBe(true);
    expect(rests.at(-1)).toBe(0);

    building.delete("cap");

    while (frame()) {
      // Every frame that was asked for.
    }

    expect(shown.has(capped)).toBe(true);
    expect(drawn).toHaveLength(2);
  });

  it("draws as many pictures a frame as its budget lets, and goes on in the next frame", () => {
    const { thumbnails, drawn, frame } = bench({ costs: COMPANION_THUMBNAILS.frameBudget / 2 + 0.1 });

    for (const tint of ["rain", "mint", "rose", "gold"] as const) {
      thumbnails.show(tile(), { ...DEFAULT_COMPANION_LOOK, tint }, PALETTE);
    }

    // Two fit in a frame's budget; the frame stops once it is spent.
    frame();
    expect(drawn).toHaveLength(2);
    frame();
    expect(drawn).toHaveLength(4);
  });

  it("makes ahead what a tab not open yet will show, after the tiles on the page, and serves it at once later", () => {
    const { thumbnails, drawn, shown, frame } = bench();
    const ahead = { ...DEFAULT_COMPANION_LOOK, outfit: "lei" as const };
    const onPage = { ...DEFAULT_COMPANION_LOOK, head: "chef" as const };

    thumbnails.prewarm([ahead], PALETTE);
    thumbnails.show(tile(), onPage, PALETTE);

    while (frame()) {
      // Every frame that was asked for.
    }

    expect(drawn.map((look) => `${look.head}/${look.outfit}`)).toEqual(["chef/none", "none/lei"]);

    const later = tile();

    thumbnails.show(later, ahead, PALETTE);
    expect(shown.has(later)).toBe(true);
    expect(drawn).toHaveLength(2);
  });

  it("reads a picture kept on an earlier run back instead of drawing it, and keeps what it draws", async () => {
    const kept = { ...DEFAULT_COMPANION_LOOK, head: "tophat" as const };
    const disk = new Map([[CompanionThumbnails.key(kept, PALETTE), { isConnected: false } as HTMLCanvasElement]]);
    const { thumbnails, drawn, shown, stored, frame } = bench({ disk });
    const fromDisk = tile();
    const drawnNow = tile();

    thumbnails.show(fromDisk, kept, PALETTE);
    thumbnails.show(drawnNow, { ...DEFAULT_COMPANION_LOOK, head: "fedora" }, PALETTE);
    await Promise.resolve();
    await Promise.resolve();

    while (frame()) {
      // Every frame that was asked for.
    }

    expect(shown.get(fromDisk)).toBe(disk.get(CompanionThumbnails.key(kept, PALETTE)));
    expect(drawn.map((look) => look.head)).toEqual(["fedora"]);
    expect(stored).toEqual([CompanionThumbnails.key({ ...DEFAULT_COMPANION_LOOK, head: "fedora" }, PALETTE)]);
  });

  it("draws nothing for a tile that left the page or asked for another look meanwhile", () => {
    const { thumbnails, drawn, shown, frame } = bench();
    const gone = tile(false);
    const changed = tile();

    thumbnails.show(gone, { ...DEFAULT_COMPANION_LOOK, tint: "rose" }, PALETTE);
    thumbnails.show(changed, { ...DEFAULT_COMPANION_LOOK, tint: "coral" }, PALETTE);
    thumbnails.show(changed, { ...DEFAULT_COMPANION_LOOK, tint: "lilac" }, PALETTE);

    while (frame()) {
      // Every frame that was asked for.
    }

    expect(drawn.map((look) => look.tint)).toEqual(["lilac"]);
    expect(shown.has(gone)).toBe(false);
  });

  it("names a picture in the theme's colors by those colors", () => {
    const other: CompanionPalette = { ...PALETTE, core: [0.1, 0.2, 0.3] };

    expect(CompanionThumbnails.key(DEFAULT_COMPANION_LOOK, PALETTE)).not.toBe(CompanionThumbnails.key(DEFAULT_COMPANION_LOOK, other));
    expect(CompanionThumbnails.key({ ...DEFAULT_COMPANION_LOOK, tint: "mint" }, PALETTE)).toBe(CompanionThumbnails.key({ ...DEFAULT_COMPANION_LOOK, tint: "mint" }, other));
  });
});

describe("CompanionTileLooks", () => {
  it("needs one program per thing on the head, per outfit and per body for all the tiles of any look, never one per combination", () => {
    const kept: CompanionLook = { ...DEFAULT_COMPANION_LOOK, shape: "tall", tint: "rainbow", eyes: "shiny", head: "ponytail", face: "shades", outfit: "cape" };

    const programs = (choices: readonly Partial<CompanionLook>[]): Set<string> =>
      new Set(choices.map((choice) => CompanionShaderSource.key(CompanionFigure.uniforms(CompanionTileLooks.of(kept, choice)).parts)));

    const tabs = {
      body: COMPANION_SHAPES.map((shape) => ({ shape })),
      color: COMPANION_TINTS.map((tint) => ({ tint })),
      face: [...COMPANION_EYES.map((eyes) => ({ eyes })), ...COMPANION_FACEWEAR.map((face) => ({ face })), { sparkle: true }, { cheeks: true }, ...COMPANION_EARS.map((head) => ({ head }))],
      head: COMPANION_HEADWEAR.filter((head) => !COMPANION_EARS.includes(head as CompanionHat)).map((head) => ({ head })),
      outfit: COMPANION_OUTFITS.map((outfit) => ({ outfit })),
    };

    const bodies = new Set(COMPANION_SHAPES.map((shape) => COMPANION_BUILDS[shape].body)).size;

    expect(programs(Object.values(tabs).flat()).size).toBe(1 + (COMPANION_HATS.length - 1) + COMPANION_HAIR.length + 1 + COMPANION_EARS.length + (COMPANION_OUTFITS.length - 1) + (bodies - 1));

    // Only the open tab's tiles are drawn: the programs of each fit on the canvas together, with the portrait's own.
    for (const [tab, choices] of Object.entries(tabs)) {
      expect(programs(choices).size, tab).toBeLessThan(COMPANION_PROGRAM_LIMIT);
    }

    // A tile keeps what costs nothing: the color, the shape and the face Droppy has.
    expect(CompanionTileLooks.of(kept, { head: "cap" })).toMatchObject({ shape: "tall", tint: "rainbow", eyes: "shiny", face: "shades", head: "cap", outfit: "none" });
    // Another animal's tile shows it in its own coat.
    expect(CompanionTileLooks.of({ ...kept, shape: "kitten", coat: "tuxedo" }, { shape: "panda" }).coat).toBe("giant");
    expect(CompanionTileLooks.of({ ...kept, shape: "kitten", coat: "tuxedo" }, { shape: "chonk" }).coat).toBe("tuxedo");
  });
});
