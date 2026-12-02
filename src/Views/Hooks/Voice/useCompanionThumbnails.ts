import { CompanionPictureStore } from "@/Views/Models/Voice/CompanionPictureStore";
import { CompanionShaderSource } from "@/Views/Models/Voice/CompanionShaderSource";
import { CompanionThumbnailPainter } from "@/Views/Models/Voice/CompanionThumbnailPainter";
import { CompanionThumbnails } from "@/Views/Models/Voice/CompanionThumbnails";
import { COMPANION_THUMBNAILS } from "@/Views/Models/Voice/Config/CompanionThumbnailConfig";

/** One per window: it holds a WebGL context and the pictures made. */
let shared: CompanionThumbnails | null = null;

function create(): CompanionThumbnails
{
  const painter = new CompanionThumbnailPainter();
  const store = new CompanionPictureStore(`${CompanionShaderSource.version()}.${COMPANION_THUMBNAILS.pixels}`);

  return new CompanionThumbnails({
    paint: (look, palette) => painter.paint(look, palette),
    copy: (picture, target) => {
      const context = target.getContext("2d");

      context?.clearRect(0, 0, target.width, target.height);
      context?.drawImage(picture, 0, 0, target.width, target.height);
    },
    later: (run, rest) => {
      const frame = (): number => requestAnimationFrame(run);

      if (rest > 0) {
        window.setTimeout(frame, rest);
      } else {
        frame();
      }
    },
    now: () => performance.now(),
    recall: (key) => store.recall(key),
    keep: (key, picture) => store.keep(key, picture),
  });
}

export function useCompanionThumbnails(): CompanionThumbnails
{
  shared ??= create();

  return shared;
}
