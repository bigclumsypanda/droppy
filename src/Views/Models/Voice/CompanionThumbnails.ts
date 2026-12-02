import type { CompanionLook } from "@/Application/Preferences/Interfaces/CompanionLook";

import { COMPANION_THUMBNAILS } from "./Config/CompanionThumbnailConfig";
import type { CompanionPalette } from "./Interfaces/CompanionPalette";
import type { CompanionThumbnailJob } from "./Interfaces/CompanionThumbnailJob";
import type { CompanionThumbnailTools } from "./Interfaces/CompanionThumbnailTools";
import type { CompanionPicture } from "./Types/CompanionPicture";

/**
 * Nothing ever waits for a shader to build: a picture not made yet starts its program building in the background, a
 * few at a time, and each frame draws the pictures whose programs are built within a small budget. Pictures are kept
 * in memory and on disk for the next run.
 */
export class CompanionThumbnails
{
  private readonly tools: CompanionThumbnailTools;
  /** The one asked for longest ago goes first when there are too many. */
  private readonly made = new Map<string, CompanionPicture>();
  private readonly waiting: CompanionThumbnailJob[] = [];
  private readonly warming: CompanionThumbnailJob[] = [];
  /** A tile that asked for another look meanwhile is not painted with the old one. */
  private readonly wanted = new WeakMap<HTMLCanvasElement, string>();
  private readonly recalling = new Set<string>();
  private readonly unknown = new Set<string>();
  private pumping = false;

  constructor(tools: CompanionThumbnailTools)
  {
    this.tools = tools;
  }

  /** Not how lively it is; the theme's colors only where it wears them. */
  static key(look: CompanionLook, palette: CompanionPalette): string
  {
    const { energy: _energy, ...dress } = look;

    return `${JSON.stringify(dress)}|${look.tint === "theme" ? [...palette.core, ...palette.flow, ...palette.glow].join(",") : ""}`;
  }

  show(target: HTMLCanvasElement, look: CompanionLook, palette: CompanionPalette): void
  {
    const key = CompanionThumbnails.key(look, palette);

    if (this.wanted.get(target) === key) {
      return;
    }

    this.wanted.set(target, key);

    const picture = this.made.get(key);

    if (picture !== undefined) {
      this.made.delete(key);
      this.made.set(key, picture);
      this.tools.copy(picture, target);

      return;
    }

    this.enqueue(this.waiting, { target, key, look, palette });
  }

  prewarm(looks: readonly CompanionLook[], palette: CompanionPalette): void
  {
    const queued = new Set([...this.waiting, ...this.warming].map((job) => job.key));

    for (const look of looks) {
      const key = CompanionThumbnails.key(look, palette);

      if (!this.made.has(key) && !queued.has(key)) {
        queued.add(key);
        this.enqueue(this.warming, { target: null, key, look, palette });
      }
    }
  }

  private enqueue(queue: CompanionThumbnailJob[], job: CompanionThumbnailJob): void
  {
    queue.push(job);
    this.recall(job.key);
    this.pump(0);
  }

  private recall(key: string): void
  {
    const { recall } = this.tools;

    if (recall === undefined || this.recalling.has(key) || this.unknown.has(key)) {
      return;
    }

    this.recalling.add(key);

    void recall(key)
      .catch(() => null)
      .then((picture) => {
        this.recalling.delete(key);

        if (picture === null) {
          this.unknown.add(key);
        } else {
          this.keepMade(key, picture);
        }

        this.pump(0);
      });
  }

  private pump(rest: number): void
  {
    if (this.pumping || this.waiting.length + this.warming.length === 0) {
      return;
    }

    this.pumping = true;

    this.tools.later(() => {
      this.pumping = false;

      const { drew, pending } = this.frame();

      if (pending) {
        this.pump(drew ? 0 : COMPANION_THUMBNAILS.poll);
      }
    }, rest);
  }

  private frame(): { readonly drew: boolean; readonly pending: boolean }
  {
    const start = this.tools.now();
    let building = 0;
    let drew = false;
    let pending = false;

    for (const queue of [this.waiting, this.warming]) {
      for (let index = 0; index < queue.length;) {
        const job = queue[index];

        if (job === undefined) {
          break;
        }

        const gone = job.target !== null && (!job.target.isConnected || this.wanted.get(job.target) !== job.key);
        const made = this.made.get(job.key);

        if (gone || made !== undefined) {
          if (made !== undefined && job.target !== null && !gone) {
            this.tools.copy(made, job.target);
          }

          queue.splice(index, 1);
          continue;
        }

        // Still being read from disk, over the frame's budget, or enough programs building already: next frame.
        if (this.recalling.has(job.key) || building >= COMPANION_THUMBNAILS.building || this.tools.now() - start > COMPANION_THUMBNAILS.frameBudget) {
          pending = true;
          index += 1;
          continue;
        }

        const picture = this.tools.paint(job.look, job.palette);

        if (picture === "building") {
          building += 1;
          pending = true;
          index += 1;
          continue;
        }

        queue.splice(index, 1);

        if (picture !== null) {
          drew = true;

          if (job.target !== null) {
            this.tools.copy(picture, job.target);
          }

          this.keepMade(job.key, picture);
          this.tools.keep?.(job.key, picture);
        }
      }
    }

    return { drew, pending: pending || this.waiting.length + this.warming.length > 0 };
  }

  private keepMade(key: string, picture: CompanionPicture): void
  {
    this.made.set(key, picture);

    for (const job of this.waiting) {
      if (job.key === key && job.target !== null && this.wanted.get(job.target) === key) {
        this.tools.copy(picture, job.target);
      }
    }

    for (const oldest of this.made.keys()) {
      if (this.made.size <= COMPANION_THUMBNAILS.kept) {
        break;
      }

      this.made.delete(oldest);
    }
  }
}
